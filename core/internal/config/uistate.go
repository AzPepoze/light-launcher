package config

import (
	"maps"
	"sync"

	"light-launcher/core/internal/logger"
	"light-launcher/core/internal/store"
)

// UIStateStore owns ui-state.json: small values the UI remembers, such as theme and list views.
// The browser's own storage is tied to the port, and the launcher gets a new port on each start.
type UIStateStore struct {
	mu   sync.Mutex
	file *store.File
}

type uiStateFile struct {
	Values map[string]string `json:"values"`
}

// NewUIStateStore opens ui-state.json at path.
func NewUIStateStore(path string) *UIStateStore {
	return &UIStateStore{file: store.NewFile(path, DataVersion)}
}

// Load returns every saved value. A missing or broken file gives an empty map.
func (s *UIStateStore) Load() map[string]string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.loadLocked()
}

// Merge saves the changed values and keeps the others.
func (s *UIStateStore) Merge(changed map[string]string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	values := s.loadLocked()
	maps.Copy(values, changed)
	return s.file.Save(uiStateFile{Values: values})
}

func (s *UIStateStore) loadLocked() map[string]string {
	var state uiStateFile
	if _, err := s.file.Load(&state); err != nil {
		logger.Warn("Config", "Ignoring the saved UI state: %v", err)
		return map[string]string{}
	}
	if state.Values == nil {
		return map[string]string{}
	}
	return state.Values
}
