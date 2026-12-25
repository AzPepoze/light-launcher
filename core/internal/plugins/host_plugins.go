package plugins

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"sort"
	"time"

	"light-launcher/core/internal/contract"
)

// PluginInfo is what the UI shows for one plugin.
type PluginInfo struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	Version        string `json:"version"`
	Previous       string `json:"previous,omitempty"`
	Status         string `json:"status"`
	Enabled        bool   `json:"enabled"`
	Running        bool   `json:"running"`
	Idle           bool   `json:"idle"`
	LastActiveAt   string `json:"lastActiveAt,omitempty"`
	Error          string `json:"error,omitempty"`
	DisabledReason string `json:"disabledReason,omitempty"`
	Source         string `json:"source,omitempty"`
	Unsigned       bool   `json:"unsigned"`
	// Dev is true when the plugin runs from a source folder linked for development.
	Dev         bool                  `json:"dev"`
	DevPath     string                `json:"devPath,omitempty"`
	Permissions Permissions           `json:"permissions"`
	Sources     []contract.SourceInfo `json:"sources"`
	Author      string                `json:"author"`
	Description string                `json:"description"`
	Homepage    string                `json:"homepage"`
	Repository  string                `json:"repository,omitempty"`
	HasSettings bool                  `json:"hasSettings"`
	// Commands are the palette actions the plugin declares. They call the plugin when picked.
	Commands []CommandContribution `json:"commands"`
	// Guide is the plugin's setup guide, or nil when it has none.
	Guide *Guide `json:"guide,omitempty"`
}

// InstallRequest asks for one package, from a local path, an https package URL, a git URL or a plugin folder to build.
// AcceptedPermissions must list the permissions the plugin asks for, as the preview's consent list.
type InstallRequest struct {
	Source              string   `json:"source"`
	AllowUnsigned       bool     `json:"allowUnsigned"`
	AcceptedPermissions []string `json:"acceptedPermissions"`
}

// UpdateRequest installs a newer version. An empty Source uses the recorded install source.
// A GitHub update passes the checked asset URL and, when the release lists it, its SHA256.
type UpdateRequest struct {
	ID                  string   `json:"id"`
	Source              string   `json:"source,omitempty"`
	SHA256              string   `json:"sha256,omitempty"`
	AllowUnsigned       bool     `json:"allowUnsigned"`
	AcceptedPermissions []string `json:"acceptedPermissions"`
}

// List returns every installed plugin, sorted by id.
func (h *Host) List() []PluginInfo {
	ids, err := h.pluginIDs()
	if err != nil {
		return nil
	}
	sort.Strings(ids)
	infos := make([]PluginInfo, 0, len(ids))
	for _, id := range ids {
		infos = append(infos, h.info(id))
	}
	return markSourceCollisions(infos)
}

// pluginIDs lists the installed plugin folders and the dev-linked plugins that have no installed copy.
func (h *Host) pluginIDs() ([]string, error) {
	ids, err := h.layout.installedIDs()
	if err != nil {
		return nil, err
	}
	for _, id := range h.install.state.devIDs() {
		if !slices.Contains(ids, id) {
			ids = append(ids, id)
		}
	}
	return ids, nil
}

// markSourceCollisions keeps the first enabled plugin that claims a source id and marks later ones
// broken. Without this, two plugins could shadow each other and the UI would silently pick one.
func markSourceCollisions(infos []PluginInfo) []PluginInfo {
	owners := map[string]string{}
	for i := range infos {
		info := &infos[i]
		if !info.Enabled || info.Status == "broken" {
			continue
		}
		for _, source := range info.Sources {
			if owner, taken := owners[source.SourceID]; taken && owner != info.ID {
				info.Status = "broken"
				info.Error = fmt.Sprintf("source id %q is already provided by plugin %s", source.SourceID, owner)
				break
			}
			owners[source.SourceID] = info.ID
		}
	}
	return infos
}

// PermissionsPreview verifies a package and returns it for the consent screen. Nothing is installed.
// A non-empty expectedSHA must match the package file, as the release SHA256SUMS says.
func (h *Host) PermissionsPreview(ctx context.Context, source, expectedSHA string) (Preview, error) {
	preview, err := h.install.Preview(ctx, source, expectedSHA)
	if err != nil {
		return Preview{}, err
	}
	h.flagRepositoryChange(&preview)
	return preview, nil
}

// flagRepositoryChange warns when an update would point future updates at another repository.
func (h *Host) flagRepositoryChange(preview *Preview) {
	installed, err := h.loadInstalled(preview.Manifest.ID)
	if err != nil {
		return
	}
	if installed.manifest.Repository == preview.Manifest.Repository {
		return
	}
	preview.RepositoryChanged = true
	preview.InstalledRepository = installed.manifest.Repository
}

// Install adds a plugin from a package. Unsigned packages need AllowUnsigned.
func (h *Host) Install(ctx context.Context, req InstallRequest) (PluginInfo, error) {
	id, err := h.install.Install(ctx, req.Source, req.AllowUnsigned, req.AcceptedPermissions)
	if err != nil {
		return PluginInfo{}, err
	}
	h.emitState(id)
	return h.info(id), nil
}

// InstallOrUpdate adds a plugin, or updates the installed plugin with the same id in place.
// A local package the user dropped or picked is trusted as the update source; an https package
// still needs a checked release, as Update requires. A package for the version that is already
// installed returns ErrNoUpdate instead of replacing it. Updating keeps the plugin data folder
// and its secrets.
func (h *Host) InstallOrUpdate(ctx context.Context, req InstallRequest) (PluginInfo, error) {
	// The consent screen has previewed the package in the usual flow. Reuse that verified copy
	// so the package is unpacked once and the installed bytes are the ones the user consented to.
	id, previewed := h.install.previewedID(req.Source, "")
	if !previewed {
		preview, err := h.install.Preview(ctx, req.Source, "")
		if err != nil {
			return PluginInfo{}, err
		}
		id = preview.Manifest.ID
	}
	if !exists(h.layout.PluginDir(id)) {
		return h.Install(ctx, req)
	}
	if isURL(req.Source) && !isGitURL(req.Source) {
		// An https package is an update only when it is the release the last check found.
		return h.Update(ctx, UpdateRequest{
			ID:                  id,
			Source:              req.Source,
			AllowUnsigned:       req.AllowUnsigned,
			AcceptedPermissions: req.AcceptedPermissions,
		})
	}
	return h.applyUpdate(ctx, id, req.Source, "", req.AllowUnsigned, req.AcceptedPermissions)
}

// Update installs a newer version. A version that asks for new permissions needs the request to list
// all of them. A version that fails to start is rolled back to the previous one.
func (h *Host) Update(ctx context.Context, req UpdateRequest) (PluginInfo, error) {
	if err := requireID(req.ID); err != nil {
		return PluginInfo{}, err
	}
	source, sha256, err := h.updateSource(req.ID, req.Source, req.SHA256)
	if err != nil {
		return PluginInfo{}, err
	}
	return h.applyUpdate(ctx, req.ID, source, sha256, req.AllowUnsigned, req.AcceptedPermissions)
}

// applyUpdate installs the package prepared from source over the current version, starts the plugin
// when it was running, and rolls back when the new version fails to start. The caller has already
// decided that the source may be used, either a checked release or a package the user chose.
func (h *Host) applyUpdate(ctx context.Context, id, source, sha256 string, allowUnsigned bool, accepted []string) (PluginInfo, error) {
	// Checks run first, so a refused update leaves the running plugin alone.
	prepared, source, err := h.install.prepareUpdate(ctx, id, source, sha256, allowUnsigned, accepted)
	if err != nil {
		return PluginInfo{}, err
	}
	defer prepared.discard()
	wasRunning := h.running(id)
	h.stopPlugin(id)
	if err := h.install.commitUpdate(prepared, source); err != nil {
		return PluginInfo{}, err
	}
	if err := h.startUpdateTarget(ctx, id, wasRunning); err != nil {
		return PluginInfo{}, h.rollbackFailedUpdate(ctx, id, wasRunning, err)
	}
	h.forgetUpdate(id)
	h.emitState(id)
	return h.info(id), nil
}

// Rollback makes the previous version current again.
func (h *Host) Rollback(id string) (PluginInfo, error) {
	if err := requireID(id); err != nil {
		return PluginInfo{}, err
	}
	h.stopPlugin(id)
	if err := h.install.Rollback(id); err != nil {
		return PluginInfo{}, err
	}
	h.forgetUpdate(id)
	h.emitState(id)
	return h.info(id), nil
}

// Remove uninstalls a plugin and deletes its secrets. Its data folder is kept unless deleteData is set.
func (h *Host) Remove(id string, deleteData bool) error {
	if err := requireID(id); err != nil {
		return err
	}
	h.stopDevWatch(id)
	h.stopPlugin(id)
	if err := h.deleteSecrets(id); err != nil {
		return err
	}
	if err := h.install.Remove(id, deleteData); err != nil {
		return err
	}
	h.forgetUpdate(id)
	h.emitRemoved(id)
	return nil
}

// deleteSecrets removes every secret the plugin stored, including keys saved before the state
// recorded them. A store that cannot list keys falls back to deleting the keys the state knows.
func (h *Host) deleteSecrets(id string) error {
	ctx := context.Background()
	err := h.deps.secrets.DeleteAll(ctx, id)
	if err == nil {
		return nil
	}
	if !errors.Is(err, contract.ErrSecretsNotListable) {
		return fmt.Errorf("delete secrets of %s: %w", id, err)
	}
	keys := slices.Clone(h.install.state.get(id).SecretKeys)
	for _, key := range keys {
		if err := h.deps.secrets.Delete(ctx, id, key); err != nil {
			return fmt.Errorf("delete secret %q: %w", key, err)
		}
	}
	return nil
}

// DevLink runs the plugin in the folder at path instead of its installed version. The folder's manifest
// must pass the same checks as a package. Linked plugins skip checksums, signatures and consent, and
// restart when their files change.
func (h *Host) DevLink(path string) (PluginInfo, error) {
	dir, err := filepath.Abs(path)
	if err != nil {
		return PluginInfo{}, err
	}
	if err := requireFolder(dir); err != nil {
		return PluginInfo{}, err
	}
	manifest, err := readFolderManifest(dir)
	if err != nil {
		return PluginInfo{}, err
	}
	if err := checkPlatformCompatibility(manifest, dir, h.hostVersion); err != nil {
		return PluginInfo{}, err
	}
	id := manifest.ID
	err = h.install.state.update(id, func(state *PluginState) {
		state.Dev = true
		state.DevPath = dir
		state.Enabled = true
		state.DisabledReason = ""
	})
	if err != nil {
		return PluginInfo{}, err
	}
	h.stopDevWatch(id)
	h.stopPlugin(id)
	h.emitState(id)
	return h.info(id), nil
}

// DevUnlink stops running a plugin from its source folder. The installed copy, if any, runs again.
func (h *Host) DevUnlink(id string) error {
	if err := requireID(id); err != nil {
		return err
	}
	if !h.install.state.get(id).Dev {
		return ErrNotDevLinked
	}
	h.stopDevWatch(id)
	h.stopPlugin(id)
	if !exists(h.layout.PluginDir(id)) {
		return h.forgetDevOnly(id)
	}
	err := h.install.state.update(id, func(state *PluginState) {
		state.Dev = false
		state.DevPath = ""
	})
	if err != nil {
		return err
	}
	h.emitState(id)
	return nil
}

// forgetDevOnly removes a plugin that only existed as a dev link.
func (h *Host) forgetDevOnly(id string) error {
	if err := h.install.state.remove(id); err != nil {
		return err
	}
	h.forgetUpdate(id)
	h.emitRemoved(id)
	return nil
}

// requireFolder returns an error unless path is an existing folder.
func requireFolder(path string) error {
	info, err := os.Stat(path)
	if err != nil {
		return err
	}
	if !info.IsDir() {
		return ErrNotFolder
	}
	return nil
}

// SetEnabled turns a plugin on or off. Turning it on also clears an auto-disable.
func (h *Host) SetEnabled(id string, enabled bool) (PluginInfo, error) {
	if err := requireID(id); err != nil {
		return PluginInfo{}, err
	}
	if _, err := h.loadInstalled(id); err != nil {
		return PluginInfo{}, err
	}
	err := h.install.state.update(id, func(state *PluginState) {
		state.Enabled = enabled
		state.DisabledReason = ""
	})
	if err != nil {
		return PluginInfo{}, err
	}
	h.stopPlugin(id)
	h.emitState(id)
	return h.info(id), nil
}

// Logs returns the last lines a plugin wrote. A count of 0 returns all kept lines.
func (h *Host) Logs(id string, lines int) ([]LogLine, error) {
	if err := requireID(id); err != nil {
		return nil, err
	}
	return h.linesFor(id).tail(lines), nil
}

// info builds the UI view of one plugin. A plugin whose files cannot be read has status "broken".
func (h *Host) info(id string) PluginInfo {
	state := h.install.state.get(id)
	info := PluginInfo{
		ID:             id,
		Enabled:        state.Enabled,
		Source:         state.Source,
		Unsigned:       state.Unsigned,
		Dev:            state.Dev,
		DevPath:        state.DevPath,
		DisabledReason: state.DisabledReason,
		Status:         "stopped",
	}
	inst, err := h.loadInstalled(id)
	if err != nil {
		info.Status = "broken"
		info.Error = err.Error()
		return info
	}
	info.Name = inst.manifest.Name
	info.Version = inst.version
	info.Previous = inst.previous
	info.Permissions = inst.manifest.Permissions
	info.Author = inst.manifest.Author
	info.Description = inst.manifest.Description
	info.Homepage = inst.manifest.Homepage
	info.Repository = inst.manifest.Repository
	info.HasSettings = inst.manifest.Contributes.Settings != nil
	info.Commands = inst.manifest.Contributes.Commands
	info.Guide = inst.manifest.Guide
	info.Sources = sourceInfosWithFolders(id, inst.manifest, h.deps.folders)
	sup := h.supervisor(id)
	info.Running = sup != nil && sup.Running()
	if sup != nil {
		info.Idle = sup.Idle()
		if lastActive := sup.LastActive(); !lastActive.IsZero() {
			info.LastActiveAt = lastActive.UTC().Format(time.RFC3339Nano)
		}
	}
	switch {
	case !state.Enabled:
		info.Status = "disabled"
	case info.Running:
		info.Status = "running"
	}
	return info
}

// supervisor returns the supervisor of a plugin, or nil when it never started or was reset.
func (h *Host) supervisor(id string) *Supervisor {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.supervisors[id]
}

// running reports whether the plugin process is up.
func (h *Host) running(id string) bool {
	sup := h.supervisor(id)
	return sup != nil && sup.Running()
}

func (h *Host) emitRemoved(id string) {
	if h.deps.events != nil {
		h.deps.events.Emit("plugin-state", map[string]any{"id": id, "removed": true})
	}
}

// sourceInfos builds the source view without resolved folders. Tests and callers that only read the
// manifest use it; the host uses sourceInfosWithFolders so the UI knows the plugin's games folder.
func sourceInfos(id string, manifest Manifest) []contract.SourceInfo {
	return sourceInfosWithFolders(id, manifest, nil)
}

// sourceInfosWithFolders builds the source view and resolves the $GAMES grant, when the plugin holds
// it, to the folder the host handed the plugin. A plugin without the grant gets an empty folder.
func sourceInfosWithFolders(id string, manifest Manifest, folders map[string]string) []contract.SourceInfo {
	gamesFolder := gamesFolderFor(manifest.Permissions, folders)
	var sources []contract.SourceInfo
	for _, source := range manifest.Contributes.Sources {
		sources = append(sources, contract.SourceInfo{
			Plugin:       id,
			SourceID:     source.ID,
			Label:        source.Label,
			Capabilities: source.Capabilities,
			Tile:         tileOrDefault(source.Tile),
			Cover:        contract.NormalizeCover(coverRatio(source.Cover), source.Tile),
			Actions:      actionsWithScope(source.Actions),
			Card:         source.Card,
			Sidebar:      source.Sidebar,
			GamesFolder:  gamesFolder,
		})
	}
	return sources
}

// gamesFolderFor returns the resolved games folder when the manifest asks for the $GAMES grant.
func gamesFolderFor(permissions Permissions, folders map[string]string) string {
	if !slices.Contains(permissions.FS, "$GAMES") {
		return ""
	}
	return folders["$GAMES"]
}

// tileOrDefault returns the card shape of a source, poster when the manifest names none.
func tileOrDefault(tile string) string {
	if tile == "" {
		return TilePoster
	}
	return tile
}

// coverRatio returns the declared cover ratio, or "" when the manifest has no cover.
func coverRatio(cover *CoverContribution) string {
	if cover == nil {
		return ""
	}
	return cover.Ratio
}

// actionsWithScope returns a copy of the actions with the library scope filled in where none is set.
func actionsWithScope(actions []contract.SourceAction) []contract.SourceAction {
	out := slices.Clone(actions)
	for i := range out {
		if out[i].Scope == "" {
			out[i].Scope = contract.ActionScopeLibrary
		}
	}
	return out
}
