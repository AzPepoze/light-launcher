package config

import (
	"errors"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"sync"

	"light-launcher/core/internal/logger"
	"light-launcher/core/internal/store"
	"light-launcher/core/internal/types"
)

// ============================
// Types
// ============================

// GameStore owns the per-game config.json files under one executables directory.
// Its configs are read once into memory and kept up to date by Save and Remove.
type GameStore struct {
	directory string
	index     *gameIndex
}

// gameIndex holds the configs of one executables directory. Every GameStore on the same
// directory shares it, so a save through one store is seen by the others.
type gameIndex struct {
	mu        sync.Mutex
	directory string
	loaded    bool
	entries   map[string]types.LaunchOptions
	// byPath maps a game or launcher path key to its folder name. It is nil when stale.
	byPath map[string]string
}

// ============================
// State
// ============================

var gameIndexes = struct {
	mu          sync.Mutex
	byDirectory map[string]*gameIndex
}{byDirectory: map[string]*gameIndex{}}

// ============================
// Helpers
// ============================

// sharedGameIndex returns the index of a directory, creating it on first use.
func sharedGameIndex(directory string) *gameIndex {
	key := filepath.Clean(directory)
	gameIndexes.mu.Lock()
	defer gameIndexes.mu.Unlock()
	index, ok := gameIndexes.byDirectory[key]
	if !ok {
		index = &gameIndex{directory: key, entries: map[string]types.LaunchOptions{}}
		gameIndexes.byDirectory[key] = index
	}
	return index
}

// ensureLoaded reads every game config the first time the index is used. The caller holds mu.
func (x *gameIndex) ensureLoaded() {
	if x.loaded {
		return
	}
	x.loaded = true
	if _, err := os.Stat(x.directory); err != nil {
		return
	}
	entries, err := os.ReadDir(x.directory)
	if err != nil {
		logger.Error("Config", "Error listing game configs: %v", err)
		return
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		cfg, err := readGameConfig(x.directory, entry.Name())
		if err != nil {
			if errors.Is(err, store.ErrVersion) {
				logger.Warn("Config", "Ignoring game config with an unknown version: %v", err)
			} else if !os.IsNotExist(err) {
				logger.Error("Config", "Failed to parse %s: %v", filepath.Join(x.directory, entry.Name(), "config.json"), err)
			}
			continue
		}
		x.entries[entry.Name()] = cfg
	}
}

// pathIndex returns the path map, building it from the configs in folder-name order so that the
// first config wins a shared path, as before. The caller holds mu.
func (x *gameIndex) pathIndex() map[string]string {
	if x.byPath != nil {
		return x.byPath
	}
	x.byPath = map[string]string{}
	for _, name := range slices.Sorted(maps.Keys(x.entries)) {
		cfg := x.entries[name]
		for _, key := range []string{PathKey(cfg.GamePath), PathKey(cfg.LauncherPath)} {
			if _, taken := x.byPath[key]; !taken && key != "" {
				x.byPath[key] = name
			}
		}
	}
	return x.byPath
}

// readGameConfig reads the config.json of one game folder.
func readGameConfig(directory, folderName string) (types.LaunchOptions, error) {
	var cfg types.LaunchOptions
	file := store.NewFile(filepath.Join(directory, folderName, "config.json"), DataVersion)
	found, err := file.Load(&cfg)
	if err != nil {
		return types.LaunchOptions{}, err
	}
	if !found {
		return types.LaunchOptions{}, os.ErrNotExist
	}
	return cfg, nil
}

// ============================
// Main logic
// ============================

// NewGameStore opens the executables directory.
func NewGameStore(directory string) *GameStore {
	return &GameStore{directory: directory, index: sharedGameIndex(directory)}
}

// Path is the config folder for one saved game. The id wins when set, as in the Electron app.
func (s *GameStore) Path(name, id string) string {
	key := name
	if id != "" {
		key = id
	}
	return filepath.Join(s.directory, key)
}

// ConfigPath is the config.json for one saved game.
func (s *GameStore) ConfigPath(name, id string) string {
	return filepath.Join(s.Path(name, id), "config.json")
}

// List returns every saved game config in folder-name order. Folders that are missing or broken are skipped.
func (s *GameStore) List() []types.LaunchOptions {
	s.index.mu.Lock()
	defer s.index.mu.Unlock()
	s.index.ensureLoaded()
	configs := []types.LaunchOptions{}
	for _, name := range slices.Sorted(maps.Keys(s.index.entries)) {
		configs = append(configs, s.index.entries[name])
	}
	return configs
}

// Find returns the config whose game or launcher path matches executablePath, or nil.
func (s *GameStore) Find(executablePath string) *types.LaunchOptions {
	target := PathKey(executablePath)
	if target == "" {
		return nil
	}
	s.index.mu.Lock()
	defer s.index.mu.Unlock()
	s.index.ensureLoaded()
	name, ok := s.index.pathIndex()[target]
	if !ok {
		return nil
	}
	found := s.index.entries[name]
	return &found
}

// Save stores the config under its id, generating an id for new configs.
func (s *GameStore) Save(options *types.LaunchOptions) error {
	if options.ID == "" {
		options.ID = NewID()
	}
	s.index.mu.Lock()
	defer s.index.mu.Unlock()
	file := store.NewFile(s.ConfigPath(options.Name, options.ID), DataVersion)
	if err := file.Save(options); err != nil {
		return err
	}
	if s.index.loaded {
		s.index.entries[filepath.Base(s.Path(options.Name, options.ID))] = *options
		s.index.byPath = nil
	}
	return nil
}

// Remove deletes the config folder of one saved game. A missing folder is not an error.
func (s *GameStore) Remove(name, id string) error {
	folder := s.Path(name, id)
	s.index.mu.Lock()
	defer s.index.mu.Unlock()
	if _, err := os.Stat(folder); err != nil {
		return nil
	}
	if err := os.RemoveAll(folder); err != nil {
		return err
	}
	if s.index.loaded {
		delete(s.index.entries, filepath.Base(folder))
		s.index.byPath = nil
	}
	return nil
}
