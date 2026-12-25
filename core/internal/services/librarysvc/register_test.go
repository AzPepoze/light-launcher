package librarysvc

import (
	"context"
	"encoding/json"
	"errors"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"testing"

	"light-launcher/core/internal/api"
	"light-launcher/core/internal/contract"
	"light-launcher/core/internal/library"
)

// fakeSources answers the search method with one game, and nothing else.
type fakeSources struct{}

func (fakeSources) Sources() []contract.SourceInfo {
	return []contract.SourceInfo{{Plugin: "f95plugin", SourceID: "f95", Label: "F95", Capabilities: []string{library.CapabilityBrowse}}}
}

func (fakeSources) Call(_ context.Context, _, method string, _ any, out any) error {
	if method != "source.search" {
		return nil
	}
	raw, _ := json.Marshal(map[string][]contract.GameDTO{"games": {{Source: "f95", SourceID: "9", URL: "https://f95/9", Title: "Found Game"}}})
	return json.Unmarshal(raw, out)
}

func (fakeSources) StartDownload(context.Context, string, any, int64) (int64, error) {
	return 0, errors.New("downloads are not faked here")
}

func (fakeSources) Browse(context.Context, string, contract.BrowseRequest) (contract.BrowsePage, error) {
	return contract.BrowsePage{}, errors.New("browse is not faked here")
}

func (fakeSources) CallAction(context.Context, string, string, any, any) error {
	return nil
}

func (fakeSources) ListFilters(context.Context, string, contract.FiltersRequest) (contract.FiltersPage, error) {
	return contract.FiltersPage{}, errors.New("list filters is not faked here")
}

// recordingEvents keeps the events the service emits.
type recordingEvents struct {
	mu     sync.Mutex
	events []string
}

func (r *recordingEvents) Emit(channel string, _ any) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.events = append(r.events, channel)
}

func openLibrary(t *testing.T) *library.Library {
	t.Helper()
	lib, err := library.Open(context.Background(), library.Options{
		DBPath:   filepath.Join(t.TempDir(), "library.db"),
		Sources:  fakeSources{},
		MediaDir: t.TempDir(),
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { lib.Close() })
	return lib
}

func setup(t *testing.T) (*api.Router, *recordingEvents) {
	t.Helper()
	lib := openLibrary(t)
	router := api.NewRouter()
	events := &recordingEvents{}
	Register(router, events, lib, fakeSources{}, nil)
	return router, events
}

func call(t *testing.T, router *api.Router, method string, payload string) any {
	t.Helper()
	result, err := router.Dispatch(context.Background(), method, json.RawMessage(payload))
	if err != nil {
		t.Fatalf("%s: %v", method, err)
	}
	return result
}

func TestRegisterAddsEveryLibraryMethod(t *testing.T) {
	router, _ := setup(t)
	want := []string{
		"LibraryList", "LibraryGet", "LibraryRefreshFiles", "LibraryUpdate", "LibraryRemove", "LibrarySearch", "LibraryBrowse", "LibraryFilters", "LibraryPreview",
		"LibraryAddFromUrl", "LibraryLinkLocal", "LibraryCheckUpdates", "LibrarySetFavorite",
		"LibraryOverview", "LibrarySyncSource",
		"LibraryLaunch", "LibraryLinkFolder", "LibraryUpdatesSummary",
		"LibraryUpdateHistory", "LibraryUpdateStatus", "LibraryDownloadFile", "LibraryRunAction",
		"IncomingList", "IncomingLink", "IncomingIgnore", "IncomingCreateLocal", "LibraryInstallFile",
	}
	got := router.Methods()
	sort.Strings(got)
	sort.Strings(want)
	if len(got) != len(want) {
		t.Fatalf("methods = %v, want %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("method %d = %s, want %s", i, got[i], want[i])
		}
	}
}

func TestLibraryUpdateChangesNotesAndEmitsEvent(t *testing.T) {
	router, events := setup(t)
	id := createManual(t, router)

	game := call(t, router, "LibraryUpdate", idJSON(id, `"notes":"loved it"`)).(library.Game)
	if game.Notes == nil || *game.Notes != "loved it" {
		t.Errorf("notes = %v", game.Notes)
	}
	if len(events.events) == 0 || events.events[len(events.events)-1] != "library.game" {
		t.Errorf("events = %v, want library.game", events.events)
	}
}

func TestLibraryUpdateRejectsEmptyTitle(t *testing.T) {
	router, _ := setup(t)
	id := createManual(t, router)
	if _, err := router.Dispatch(context.Background(), "LibraryUpdate", json.RawMessage(idJSON(id, `"title":"  "`))); err == nil {
		t.Error("an empty title must be rejected")
	}
}

func TestLibrarySearchAggregatesBrowsableSources(t *testing.T) {
	router, _ := setup(t)
	results := call(t, router, "LibrarySearch", `{"query":"found"}`).([]library.SearchResult)
	if len(results) != 1 || len(results[0].Games) != 1 || results[0].Games[0].Title != "Found Game" {
		t.Errorf("results = %+v", results)
	}
}

func TestLibraryBrowseAndFiltersRefuseBadSources(t *testing.T) {
	cases := []struct {
		name    string
		method  string
		payload string
		wantErr string
	}{
		{"browse unknown source", "LibraryBrowse", `{"source":"nope","limit":10}`, "unknown source"},
		{"browse without browse:filters", "LibraryBrowse", `{"source":"f95","limit":10}`, "does not offer browse filters"},
		{"filters unknown source", "LibraryFilters", `{"source":"nope","group":"tags","limit":10}`, "unknown source"},
		{"filters without browse:filters", "LibraryFilters", `{"source":"f95","group":"tags","limit":10}`, "does not offer browse filters"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			router, _ := setup(t)
			_, err := router.Dispatch(context.Background(), tc.method, json.RawMessage(tc.payload))
			if err == nil || !strings.Contains(err.Error(), tc.wantErr) {
				t.Fatalf("err = %v, want it to mention %q", err, tc.wantErr)
			}
		})
	}
}

func TestLibraryListAndRemoveKeepHistory(t *testing.T) {
	router, _ := setup(t)
	id := createManual(t, router)

	page := call(t, router, "LibraryList", `{"search":"manual"}`).(library.Page)
	if page.Total == nil || *page.Total != 1 {
		t.Errorf("list total = %v, want 1", page.Total)
	}
	call(t, router, "LibraryRemove", idJSON(id, ""))
	page = call(t, router, "LibraryList", `{}`).(library.Page)
	if page.Total == nil || *page.Total != 0 {
		t.Errorf("list total after remove = %v, want 0", page.Total)
	}
}

func TestIncomingListWithoutWatchFolderIsNotConfigured(t *testing.T) {
	router, _ := setup(t)
	report := call(t, router, "IncomingList", ``).(library.IncomingReport)
	if report.Configured {
		t.Error("no watch folder means not configured")
	}
}

func TestBadPayloadIsAnError(t *testing.T) {
	router, _ := setup(t)
	if _, err := router.Dispatch(context.Background(), "LibraryGet", json.RawMessage(`{"id":"nope"}`)); err == nil {
		t.Error("a string id must be rejected")
	}
}

// idJSON builds a payload with an id and optional extra members, such as `"notes":"x"`.
func idJSON(id int64, extra string) string {
	if extra == "" {
		return `{"id":` + strconv.FormatInt(id, 10) + `}`
	}
	return `{"id":` + strconv.FormatInt(id, 10) + `,` + extra + `}`
}

// createManual saves a manual game through the UI method and returns its id.
func createManual(t *testing.T, router *api.Router) int64 {
	t.Helper()
	game := call(t, router, "IncomingCreateLocal", `{"name":"Manual_Game_v1.zip"}`).(library.Game)
	return game.ID
}
