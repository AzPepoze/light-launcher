package library

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"light-launcher/core/internal/contract"
)

// failingThenOKServer answers the first request with 403, like a dead CDN object, and every later one with an image.
func failingThenOKServer(t *testing.T) (*httptest.Server, *atomic.Int32) {
	t.Helper()
	var hits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if hits.Add(1) == 1 {
			w.Header().Set("Content-Type", "text/html")
			w.WriteHeader(http.StatusForbidden)
			return
		}
		w.Header().Set("Content-Type", "image/jpeg")
		w.Write([]byte("jpeg-bytes"))
	}))
	t.Cleanup(server.Close)
	return server, &hits
}

// setCoverState writes the cover columns of a game directly, to set up a case.
func setCoverState(t *testing.T, lib *Library, id int64, path, failedURL, retryAt *string) {
	t.Helper()
	if _, err := lib.db.Exec(`update games set cover_path = ?, cover_failed_url = ?, cover_retry_at = ? where id = ?`,
		path, failedURL, retryAt, id); err != nil {
		t.Fatal(err)
	}
}

func TestCoverRetryDelayDoublesAndCaps(t *testing.T) {
	cases := map[int]time.Duration{
		0:  coverRetryBase,
		1:  coverRetryBase,
		2:  2 * coverRetryBase,
		3:  4 * coverRetryBase,
		20: coverRetryMax,
	}
	for failures, want := range cases {
		if got := coverRetryDelay(failures); got != want {
			t.Errorf("coverRetryDelay(%d) = %v, want %v", failures, got, want)
		}
	}
}

func TestMissingCoversQueuesOnlyDueGames(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	ctx := context.Background()
	now := "2026-06-01T00:00:00.000Z"
	later := "2026-06-02T00:00:00.000Z"
	earlier := "2026-05-31T00:00:00.000Z"

	missing := mustSaveCoverGame(t, lib, "missing", "https://cdn.example/missing.jpg")
	withPath := mustSaveCoverGame(t, lib, "has-path", "https://cdn.example/has-path.jpg")
	setCoverState(t, lib, withPath, strPtr("covers/x.jpg"), nil, nil)
	noURL := mustSaveCoverGame(t, lib, "no-url", "")
	backingOff := mustSaveCoverGame(t, lib, "backing-off", "https://cdn.example/dead.jpg")
	setCoverState(t, lib, backingOff, nil, strPtr("https://cdn.example/dead.jpg"), &later)
	dueAgain := mustSaveCoverGame(t, lib, "due-again", "https://cdn.example/due.jpg")
	setCoverState(t, lib, dueAgain, nil, strPtr("https://cdn.example/due.jpg"), &earlier)
	newURL := mustSaveCoverGame(t, lib, "new-url", "https://cdn.example/new.jpg")
	setCoverState(t, lib, newURL, nil, strPtr("https://cdn.example/old.jpg"), &later)

	ids, err := lib.missingCoverIDs(ctx, now)
	if err != nil {
		t.Fatal(err)
	}
	want := []int64{missing, dueAgain, newURL}
	if !sameIDs(ids, want) {
		t.Errorf("missing covers = %v, want %v (no-url %d, has-path %d, backing-off %d stay out)", ids, want, noURL, withPath, backingOff)
	}
}

func TestSyncRequeuesCoverNeverStored(t *testing.T) {
	server, hits := failingThenOKServer(t)
	notify, notices := gameNotices()
	lib := openTestLibrary(t, Options{Notify: notify})
	ctx := context.Background()
	dto := contract.GameDTO{
		Source: "itch", SourceID: "retry-1", URL: "https://itch.example/retry-1", Title: "Retry",
		CoverURL: server.URL + "/c.jpg", UpdatedAt: "2026-06-01T00:00:00Z", Version: "1",
	}

	if _, err := lib.UpsertMany(ctx, []contract.GameDTO{dto}); err != nil {
		t.Fatal(err)
	}
	waitForCoverFailure(t, lib, dto.SourceID)
	if _, err := lib.UpsertMany(ctx, []contract.GameDTO{dto}); err != nil {
		t.Fatal(err)
	}
	if ids, err := lib.missingCoverIDs(ctx, stamp(time.Now())); err != nil || len(ids) != 0 {
		t.Fatalf("a failed cover must wait for its backoff, got ids %v, err %v", ids, err)
	}

	setCoverState(t, lib, gameIDOf(t, lib, dto.SourceID), nil, strPtr(dto.CoverURL), strPtr("2000-01-01T00:00:00.000Z"))
	if _, err := lib.UpsertMany(ctx, []contract.GameDTO{dto}); err != nil {
		t.Fatal(err)
	}
	select {
	case <-notices:
	case <-time.After(5 * time.Second):
		t.Fatal("a sync with an unchanged game must retry its cover once the backoff has passed")
	}
	if hits.Load() != 2 {
		t.Errorf("image server hits = %d, want 2 (one failed try, one retry)", hits.Load())
	}
}

func TestStartupSweepCachesOnlyMissingCovers(t *testing.T) {
	server, hits := imageServer(t)
	notify, notices := gameNotices()
	lib := openTestLibrary(t, Options{Notify: notify})
	ctx := context.Background()

	mustSaveCoverGame(t, lib, "sweep-missing", server.URL+"/missing.jpg")
	cached := mustSaveCoverGame(t, lib, "sweep-cached", server.URL+"/cached.jpg")
	setCoverState(t, lib, cached, strPtr("covers/already.jpg"), nil, nil)

	if err := lib.enqueueMissingCovers(ctx); err != nil {
		t.Fatal(err)
	}
	select {
	case <-notices:
	case <-time.After(5 * time.Second):
		t.Fatal("the sweep must cache the missing cover")
	}
	time.Sleep(100 * time.Millisecond)
	if hits.Load() != 1 {
		t.Errorf("image server hits = %d, want 1: the cached game must not be fetched again", hits.Load())
	}
}

func TestArtworkQueueSkipsGameAlreadyQueued(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	release := make(chan struct{})
	ran := make(chan string, 2)
	lib.artwork.start(9, func(ctx context.Context) {
		<-release
		ran <- "first"
	})
	lib.artwork.start(9, func(ctx context.Context) {
		ran <- "second"
	})
	close(release)
	if got := <-ran; got != "first" {
		t.Fatalf("first job ran %q", got)
	}
	select {
	case got := <-ran:
		t.Errorf("a game already queued ran again: %s", got)
	case <-time.After(200 * time.Millisecond):
	}
}

// mustSaveCoverGame saves a plugin game with a cover URL, or without one when coverURL is empty.
func mustSaveCoverGame(t *testing.T, lib *Library, sourceID, coverURL string) int64 {
	t.Helper()
	id, err := lib.Store.Upsert(context.Background(), contract.GameDTO{
		Source: "itch", SourceID: sourceID, URL: "https://itch.example/" + sourceID, Title: sourceID, CoverURL: coverURL,
	})
	if err != nil {
		t.Fatal(err)
	}
	return id
}

func gameIDOf(t *testing.T, lib *Library, sourceID string) int64 {
	t.Helper()
	var id int64
	if err := lib.db.QueryRow(`select id from games where source = 'itch' and source_id = ?`, sourceID).Scan(&id); err != nil {
		t.Fatal(err)
	}
	return id
}

// waitForCoverFailure waits until the failed try of a game's cover is recorded.
func waitForCoverFailure(t *testing.T, lib *Library, sourceID string) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		var failures int
		if err := lib.db.QueryRow(`select cover_fail_count from games where source = 'itch' and source_id = ?`, sourceID).Scan(&failures); err == nil && failures == 1 {
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatal("the failed cover download was not recorded")
}

func sameIDs(got, want []int64) bool {
	if len(got) != len(want) {
		return false
	}
	for i := range got {
		if got[i] != want[i] {
			return false
		}
	}
	return true
}
