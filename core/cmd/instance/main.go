package main

import (
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"time"

	"light-launcher/core/internal/adapter"
	"light-launcher/core/internal/config"
	"light-launcher/core/internal/logger"

	"github.com/getlantern/systray"
)

var (
	// Game and launcher paths
	gamePath      string
	launcherPath  string
	prefixPath    string
	protonPath    string
	protonPattern string
	gameName      string

	discordClientID string
	trackPlaytime   bool
	showLogs        bool
	envVars         string
	customArgs      string
	useNativeDotNet bool
	disableXalia    bool
	forceX11        bool
	useWineWayland  bool
)

func main() {
	flag.StringVar(&gamePath, "game", "", "Path to the game executable")
	flag.StringVar(&launcherPath, "launcher", "", "Path to the launcher executable")
	flag.StringVar(&prefixPath, "prefix", "", "Path to the WINEPREFIX")
	flag.StringVar(&protonPath, "proton-path", "", "Full path to the Proton tool")
	flag.StringVar(&protonPattern, "proton-pattern", "", "Proton pattern for UMU")
	flag.StringVar(&gameName, "game-name", "", "Friendly game/profile name")
	flag.StringVar(&envVars, "env", "", "Environment variables, KEY=VALUE pairs separated by spaces")
	flag.StringVar(&customArgs, "custom-args", "", "Extra arguments passed to the game")
	flag.BoolVar(&useNativeDotNet, "native-dotnet", false, "Force the native .NET runtime")
	flag.BoolVar(&disableXalia, "disable-xalia", false, "Disable Proton's Xalia accessibility")
	flag.BoolVar(&forceX11, "force-x11", false, "Drop WAYLAND_DISPLAY so the game uses X11")
	flag.BoolVar(&useWineWayland, "wine-wayland", false, "Enable Proton's Wine Wayland driver (PROTON_ENABLE_WAYLAND=1)")
	flag.StringVar(&discordClientID, "discord-client-id", "", "Discord application client ID for Rich Presence")
	flag.BoolVar(&trackPlaytime, "track-playtime", true, "Persist recent game activity and playtime")
	flag.BoolVar(&showLogs, "logs", true, "Show terminal logs")

	for _, a := range adapter.GetAdapters() {
		a.RegisterFlags(flag.CommandLine)
	}

	flag.Parse()

	if gamePath == "" {
		sendNotification("Launch Error", "No game executable specified to launch.")
		os.Exit(1)
	}

	cleanGamePath := config.ExpandPath(gamePath)
	if _, err := os.Stat(cleanGamePath); os.IsNotExist(err) {
		sendNotification("Launch Error", fmt.Sprintf("Executable not found: %s", filepath.Base(gamePath)))
		os.Exit(1)
	}

	if prefixPath == "" {
		prefixPath = filepath.Join(config.GetPrefixBaseDirectory(), "Default")
	}

	timestamp := time.Now().Format("20060102-150405")
	exeName := filepath.Base(gamePath)
	logFileName := fmt.Sprintf("%s-%s.log", exeName, timestamp)

	if err := logger.Init(config.GetLogsDirectory(), logFileName, 10); err != nil {
		log.Printf("Warning: failed to initialize logger: %v\n", err)
	}

	logPath := logger.GetLogPath()
	logger.SetNotificationIcon(getIconPath())
	logger.SetNotifier(logger.NotifySend)
	logger.Info("Instance", "Starting LightLauncher Go instance [PID=%d] [Game=%s]", os.Getpid(), exeName)

	_ = logger.TrimCurrentLogFile(500)

	systray.Run(func() { onReady(logPath) }, onExit)
}
