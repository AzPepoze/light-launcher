package plugins

import (
	"context"
	"fmt"
	"os"
	"path/filepath"

	"light-launcher/core/internal/semver"
)

// preparedPackage is an unpacked and verified package that is not installed yet.
type preparedPackage struct {
	Work     string // scratch folder that holds the download and the unpacked files
	Dir      string // root of the unpacked package, or of the source tree when NeedsBuild is set
	Manifest Manifest
	Unsigned bool
	// NeedsBuild marks Dir as a source tree that the launcher builds into a package before install.
	NeedsBuild bool
}

func (p preparedPackage) discard() {
	_ = os.RemoveAll(p.Work)
}

// Preview is what the consent screen shows before an install.
type Preview struct {
	Manifest Manifest `json:"manifest"`
	Unsigned bool     `json:"unsigned"`
	// Consent is the permission list to send back as acceptedPermissions.
	Consent []string `json:"consent"`
	// RepositoryChanged warns when the package names a different repository than the installed version.
	RepositoryChanged   bool   `json:"repositoryChanged"`
	InstalledRepository string `json:"installedRepository,omitempty"`
	// NeedsBuild is true when the launcher builds the plugin from its source after consent.
	NeedsBuild bool `json:"needsBuild"`
}

// preparePackage downloads (for URLs), unpacks and verifies a package without installing it.
// A git URL or a buildable plugin folder is staged as a source tree instead, and nothing in it runs.
// A non-empty expectedSHA must match the downloaded package file.
// The caller must call discard on the result.
func (in *installer) preparePackage(ctx context.Context, source, expectedSHA string) (prepared preparedPackage, err error) {
	if err := os.MkdirAll(in.layout.Root, 0o755); err != nil {
		return preparedPackage{}, err
	}
	work, err := os.MkdirTemp(in.layout.Root, ".staging-*")
	if err != nil {
		return preparedPackage{}, err
	}
	defer func() {
		if err != nil {
			_ = os.RemoveAll(work)
		}
	}()

	builds, err := buildsFromSource(source)
	if err != nil {
		return preparedPackage{}, err
	}
	if builds {
		return in.prepareSource(ctx, source, expectedSHA, work)
	}

	archive, err := in.archiveFor(ctx, source, work)
	if err != nil {
		return preparedPackage{}, err
	}
	if err := checkPackageChecksum(archive, expectedSHA); err != nil {
		return preparedPackage{}, err
	}
	prepared = preparedPackage{Work: work, Dir: filepath.Join(work, "package")}
	if err := extractZip(archive, prepared.Dir); err != nil {
		return preparedPackage{}, err
	}
	return in.verifyUnpacked(prepared, checkCompatibility)
}

// verifyUnpacked checks an unpacked package against its SHA256SUMS and signature, then against this launcher.
func (in *installer) verifyUnpacked(prepared preparedPackage, compatible func(Manifest, string, string) error) (preparedPackage, error) {
	manifest, checksums, err := verifyPackage(prepared.Dir)
	if err != nil {
		return preparedPackage{}, err
	}
	keys, err := loadTrustedKeys(in.layout.TrustedKeysPath())
	if err != nil {
		return preparedPackage{}, err
	}
	signed, err := verifySignature(prepared.Dir, checksums, keys)
	if err != nil {
		return preparedPackage{}, err
	}
	if err := compatible(manifest, prepared.Dir, in.hostVersion); err != nil {
		return preparedPackage{}, err
	}
	prepared.Manifest = manifest
	prepared.Unsigned = !signed
	return prepared, nil
}

// archiveFor returns a local path to the package file. It downloads URLs, and packs a folder
// into a zip in the work folder.
func (in *installer) archiveFor(ctx context.Context, source, work string) (string, error) {
	if isURL(source) {
		return fetchPackage(ctx, in.client, source, work)
	}
	info, err := os.Stat(source)
	if err != nil {
		return "", fmt.Errorf("package not found: %w", err)
	}
	if !info.IsDir() {
		return source, nil
	}
	archive := filepath.Join(work, "folder.zip")
	if err := packLocalFolder(source, archive); err != nil {
		return "", err
	}
	return archive, nil
}

// verifyPackage reads plugin.json and checks every file against SHA256SUMS.
func verifyPackage(dir string) (Manifest, []byte, error) {
	data, err := os.ReadFile(filepath.Join(dir, "plugin.json"))
	if err != nil {
		return Manifest{}, nil, fmt.Errorf("package has no plugin.json")
	}
	manifest, err := ParseManifest(data)
	if err != nil {
		return Manifest{}, nil, err
	}
	checksums, err := verifyChecksums(dir)
	if err != nil {
		return Manifest{}, nil, err
	}
	return manifest, checksums, nil
}

// checkCompatibility rejects packages this launcher cannot run and packages whose entries are missing.
func checkCompatibility(manifest Manifest, dir, hostVersion string) error {
	if err := checkManifestCompatibility(manifest, hostVersion); err != nil {
		return err
	}
	return checkEntryFiles(dir, manifest.Entry)
}

// checkPlatformCompatibility is checkCompatibility for a source build or a dev link, which only needs
// the program for this platform.
func checkPlatformCompatibility(manifest Manifest, dir, hostVersion string) error {
	if err := checkManifestCompatibility(manifest, hostVersion); err != nil {
		return err
	}
	entry, _ := manifest.EntryFor(PlatformKey())
	return checkEntryFiles(dir, map[string]string{PlatformKey(): entry})
}

// checkManifestCompatibility checks the protocol, the minimum launcher and the program for this platform.
func checkManifestCompatibility(manifest Manifest, hostVersion string) error {
	if manifest.APIVersion != SupportedAPIVersion {
		return fmt.Errorf("plugin needs protocol %s, this launcher speaks %s", manifest.APIVersion, SupportedAPIVersion)
	}
	order, err := semver.CompareStrings(hostVersion, manifest.MinHost)
	if err != nil {
		return fmt.Errorf("launcher version %q: %w", hostVersion, err)
	}
	if order < 0 {
		return fmt.Errorf("plugin needs launcher %s or newer, this is %s", manifest.MinHost, hostVersion)
	}
	if _, ok := manifest.EntryFor(PlatformKey()); !ok {
		return fmt.Errorf("package has no build for %s", PlatformKey())
	}
	return nil
}

// checkEntryFiles returns an error when an entry program is missing from dir.
func checkEntryFiles(dir string, entries map[string]string) error {
	for key, entry := range entries {
		if info, err := os.Stat(filepath.Join(dir, filepath.FromSlash(entry))); err != nil || info.IsDir() {
			return fmt.Errorf("entry %s points at %q, which is not in the package", key, entry)
		}
	}
	return nil
}
