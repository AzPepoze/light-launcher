package library

import (
	"context"
	"sync"

	"light-launcher/core/internal/contract"
	"light-launcher/core/internal/logger"
)

// artworkSlots is how many games download artwork at the same time.
const artworkSlots = 4

// artworkJob is one game's artwork download. The id keeps a game from waiting in the queue twice.
type artworkJob struct {
	id  int64
	run func(ctx context.Context)
}

// artworkQueue runs artwork jobs in the background, at most artworkSlots at a time, until it is stopped.
// Waiting jobs sit in a list instead of each holding a goroutine, so a large import stays cheap.
type artworkQueue struct {
	ctx     context.Context
	cancel  context.CancelFunc
	mu      sync.Mutex
	pending []artworkJob
	queued  map[int64]bool
	workers int
	wg      sync.WaitGroup
}

func newArtworkQueue() *artworkQueue {
	ctx, cancel := context.WithCancel(context.Background())
	return &artworkQueue{ctx: ctx, cancel: cancel, queued: map[int64]bool{}}
}

// start queues the job of game id. A game that already waits in the queue is not queued again.
// Jobs still waiting when the queue stops are dropped.
func (q *artworkQueue) start(id int64, job func(ctx context.Context)) {
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.queued[id] {
		return
	}
	q.queued[id] = true
	q.pending = append(q.pending, artworkJob{id: id, run: job})
	if q.workers < artworkSlots {
		q.workers++
		q.wg.Add(1)
		go q.work()
	}
}

// work runs queued jobs until none are left or the queue stops.
func (q *artworkQueue) work() {
	defer q.wg.Done()
	for {
		job, ok := q.next()
		if !ok {
			return
		}
		job.run(q.ctx)
	}
}

// next takes the next queued job. It reports false when the worker should exit.
func (q *artworkQueue) next() (artworkJob, bool) {
	q.mu.Lock()
	defer q.mu.Unlock()
	if len(q.pending) == 0 || q.ctx.Err() != nil {
		q.workers--
		return artworkJob{}, false
	}
	job := q.pending[0]
	q.pending[0] = artworkJob{}
	q.pending = q.pending[1:]
	delete(q.queued, job.id)
	return job, true
}

// stop cancels running downloads and waits until they end.
func (q *artworkQueue) stop() {
	q.cancel()
	q.wg.Wait()
}

// Upsert saves a plugin game and caches its artwork in the background. Sync and plugin uploads go through here.
func (l *Library) Upsert(ctx context.Context, dto contract.GameDTO) (int64, error) {
	id, err := l.Store.Upsert(ctx, dto)
	if err != nil {
		return 0, err
	}
	l.startArtwork(id)
	return id, nil
}

// UpsertMany saves a batch of plugin games in one transaction and caches the covers that changed.
// It implements contract.Library.
func (l *Library) UpsertMany(ctx context.Context, games []contract.GameDTO) ([]int64, error) {
	batch, err := l.saveBatch(ctx, games)
	if err != nil {
		return nil, err
	}
	l.startArtworkFor(batch.CoverIDs)
	l.StartCoverSweep()
	return batch.IDs, nil
}

// startArtworkFor queues the artwork of each saved game.
func (l *Library) startArtworkFor(ids []int64) {
	for _, id := range ids {
		l.startArtwork(id)
	}
}

// startArtwork caches the cover and screenshots of a saved game in the background.
func (l *Library) startArtwork(id int64) {
	l.artwork.start(id, func(ctx context.Context) {
		l.cacheArtwork(ctx, id)
	})
}

// cacheArtwork downloads the artwork of one game. It tells the UI when a new cover file arrives.
func (l *Library) cacheArtwork(ctx context.Context, id int64) {
	game, err := l.Get(ctx, id)
	if err != nil {
		warnUnlessStopped(ctx, "artwork for game %d: %v", id, err)
		return
	}
	if l.cacheCover(ctx, game) {
		l.notify("library.game", map[string]any{"id": id})
	}
	l.CacheScreenshots(ctx, game)
}

// cacheCover stores the cover of a game that has a remote cover but no local file. It reports whether it did.
func (l *Library) cacheCover(ctx context.Context, game Game) bool {
	if game.CoverURL == nil || game.CoverPath != nil {
		return false
	}
	if _, err := l.AttachCover(ctx, game); err != nil {
		warnUnlessStopped(ctx, "cover for %s: %v", game.Title, err)
		l.noteCoverFailure(ctx, game)
		return false
	}
	return true
}

// warnUnlessStopped logs a failed artwork step. Steps cut short by a shutdown are expected and stay quiet.
func warnUnlessStopped(ctx context.Context, format string, args ...any) {
	if ctx.Err() == nil {
		logger.Warn(logCategory, format, args...)
	}
}
