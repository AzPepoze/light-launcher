package main

import (
	"context"
	"errors"
	"testing"
	"time"

	"light-launcher/core/internal/api"
	"light-launcher/core/internal/services/appsvc"
)

func TestRunWindowReopensOnRestartOnly(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	hub := api.NewHub()
	errClosed := errors.New("closed by the user")
	opened := 0

	err := runWindow(ctx, hub, func(windowCtx context.Context) error {
		opened++
		if opened == 2 {
			return errClosed
		}
		hub.Emit("download-progress", nil)
		hub.Emit(appsvc.RestartChannel, nil)
		<-windowCtx.Done()
		return nil
	})

	if !errors.Is(err, errClosed) {
		t.Fatalf("runWindow = %v, want the error of the last window", err)
	}
	if opened != 2 {
		t.Fatalf("window opened %d times, want 2", opened)
	}
}

func TestRunWindowStopsWithTheLauncher(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	opened := 0

	err := runWindow(ctx, api.NewHub(), func(windowCtx context.Context) error {
		opened++
		cancel()
		<-windowCtx.Done()
		return nil
	})

	if err != nil || opened != 1 {
		t.Fatalf("runWindow = %v after %d windows, want nil after 1", err, opened)
	}
}
