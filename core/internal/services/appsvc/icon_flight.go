package appsvc

import "sync"

// flightCall is one extraction in progress. Waiters read icon and err after done is closed.
type flightCall struct {
	done chan struct{}
	icon string
	err  error
}

// flightGroup runs one call per key at a time. A caller that asks for a key already in flight waits for that result.
type flightGroup struct {
	mu    sync.Mutex
	calls map[string]*flightCall
}

func newFlightGroup() *flightGroup {
	return &flightGroup{calls: map[string]*flightCall{}}
}

func (g *flightGroup) do(key string, fn func() (string, error)) (string, error) {
	g.mu.Lock()
	if call, ok := g.calls[key]; ok {
		g.mu.Unlock()
		<-call.done
		return call.icon, call.err
	}
	call := &flightCall{done: make(chan struct{})}
	g.calls[key] = call
	g.mu.Unlock()

	call.icon, call.err = fn()

	g.mu.Lock()
	delete(g.calls, key)
	g.mu.Unlock()
	close(call.done)
	return call.icon, call.err
}
