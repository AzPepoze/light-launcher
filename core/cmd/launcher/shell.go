package main

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"

	"light-launcher/core/internal/logger"
	"light-launcher/core/internal/shellbin"
	"light-launcher/core/internal/shellio"
)

const shellExitTimeout = 3 * time.Second

// applyDisplayBackend makes the NativeWayland setting real for the GTK shell. GDK needs the choice
// before the child starts; the Go process itself is not a GTK app.
func applyDisplayBackend(native bool) {
	if runtime.GOOS != "linux" {
		return
	}
	_ = os.Setenv("GDK_BACKEND", gdkBackend(native))
}

// gdkBackend maps the setting to GDK's backend name. The off state is X11/Xwayland.
func gdkBackend(native bool) string {
	if native {
		return "wayland"
	}
	return "x11"
}

// resolveShell turns "auto" into the window type for this OS.
func resolveShell(name string) string {
	if name != "auto" {
		return name
	}
	switch runtime.GOOS {
	case "linux":
		return "gtk"
	case "windows":
		return "webview2"
	}
	return "browser"
}

// openWindow runs the native shell until it exits, or the default browser when the shell is missing.
func openWindow(ctx context.Context, shell, url string, transparent bool) error {
	if shell == "browser" {
		return openInBrowser(ctx, url)
	}
	bin, err := shellPath()
	if err != nil {
		logger.Warn("shell", "%v, opening the default browser instead", err)
		return openInBrowser(ctx, url)
	}
	return runShell(ctx, bin, url, transparent)
}

// shellPath returns the sibling shell binary and fails if it is not next to the launcher.
func shellPath() (string, error) {
	return shellbin.Path()
}

// shellURLEnv carries the UI URL, with its token fragment, to the shell. argv would show it in the process list.
const shellURLEnv = "LL_URL"

// transparentFlag makes the shell draw its window without a background.
const transparentFlag = "--transparent"

// shellCommand builds the shell process with the URL in its environment.
func shellCommand(ctx context.Context, bin, url string, transparent bool) *exec.Cmd {
	var args []string
	if transparent {
		args = append(args, transparentFlag)
	}
	cmd := exec.CommandContext(ctx, bin, args...)
	cmd.Env = append(os.Environ(), shellURLEnv+"="+url)
	return cmd
}

// runShell waits for the shell to exit. A stop request from ctx is not an error.
func runShell(ctx context.Context, bin, url string, transparent bool) error {
	logger.Info("shell", "starting %s", filepath.Base(bin))
	cmd := shellCommand(ctx, bin, url, transparent)
	cmd.Cancel = closeProcess(cmd)
	cmd.WaitDelay = shellExitTimeout
	cmd.Stdout = os.Stdout
	finishStderr := shellio.RelayStderr(cmd)
	err := cmd.Run()
	finishStderr()
	if ctx.Err() != nil {
		return nil
	}
	return err
}

// closeProcess asks the shell to close with an interrupt. Windows has no such signal, so it kills.
func closeProcess(cmd *exec.Cmd) func() error {
	if runtime.GOOS == "windows" {
		return func() error { return cmd.Process.Kill() }
	}
	return func() error { return cmd.Process.Signal(os.Interrupt) }
}

func openInBrowser(ctx context.Context, url string) error {
	logger.Info("shell", "opening the default browser")
	if err := openBrowser(url); err != nil {
		return err
	}
	<-ctx.Done()
	return nil
}
