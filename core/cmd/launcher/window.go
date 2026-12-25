package main

import (
	"context"

	"light-launcher/core/internal/api"
	"light-launcher/core/internal/logger"
	"light-launcher/core/internal/services/appsvc"
)

// runWindow keeps a window open and opens it again after each restart request. It returns when the
// window closes by itself or ctx ends. open must block until the window is gone.
func runWindow(ctx context.Context, hub *api.Hub, open func(context.Context) error) error {
	events, unsubscribe := hub.Subscribe()
	defer unsubscribe()
	for {
		restart, err := openUntilRestart(ctx, events, open)
		if !restart {
			return err
		}
		logger.Info("shell", "reopening the window")
	}
}

// openUntilRestart reports true when a restart request closed the window.
func openUntilRestart(ctx context.Context, events <-chan api.Event, open func(context.Context) error) (bool, error) {
	windowCtx, closeWindow := context.WithCancel(ctx)
	defer closeWindow()
	closed := make(chan error, 1)
	go func() { closed <- open(windowCtx) }()
	for {
		select {
		case err := <-closed:
			return false, err
		case event := <-events:
			if event.Channel != appsvc.RestartChannel {
				continue
			}
			closeWindow()
			<-closed
			return ctx.Err() == nil, nil
		}
	}
}
