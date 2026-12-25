package builder

import (
	"light-launcher/core/internal/platform"
	"light-launcher/core/internal/types"
	"path/filepath"
	"slices"
	"testing"
)

func TestLaunchExecutablePrefersLauncher(t *testing.T) {
	options := types.LaunchOptions{GamePath: "/games/Game.exe", LauncherPath: "/games/GameLauncher.exe"}
	if got := launchExecutable(options); got != "/games/GameLauncher.exe" {
		t.Fatalf("launchExecutable() = %q, want launcher path", got)
	}
}

func TestLaunchExecutableFallsBackToGame(t *testing.T) {
	options := types.LaunchOptions{GamePath: "/games/Game.exe"}
	if got := launchExecutable(options); got != "/games/Game.exe" {
		t.Fatalf("launchExecutable() = %q, want game path", got)
	}
}

func TestWorkingDirectoryIsExecutableFolder(t *testing.T) {
	options := types.LaunchOptions{GamePath: "/games/Example/Game.exe", LauncherPath: "/games/Example/GameLauncher.exe"}
	want := filepath.Dir(options.LauncherPath)
	if !platform.Current().Proton {
		want = filepath.Dir(options.GamePath)
	}
	if got := WorkingDirectory(options); got != want {
		t.Fatalf("WorkingDirectory() = %q, want %q", got, want)
	}
}

func TestProtonCommandStartsLauncher(t *testing.T) {
	if !platform.Current().Proton {
		t.Skip("Proton command is only used on Proton platforms")
	}
	options := types.LaunchOptions{GamePath: "/games/Example/Game.exe", LauncherPath: "/games/Example/GameLauncher.exe"}
	arguments, _ := protonCommand(options)
	if len(arguments) < 2 || arguments[0] != "umu-run" || arguments[1] != "/games/Example/GameLauncher.exe" {
		t.Fatalf("protonCommand() arguments = %v, want umu-run with launcher path", arguments)
	}
}

func TestProtonCommandSetsRunVerb(t *testing.T) {
	options := types.LaunchOptions{GamePath: "/games/Game.exe"}
	_, environment := protonCommand(options)
	if !slices.Contains(environment, "PROTON_VERB=run") {
		t.Fatalf("protonCommand() environment missing PROTON_VERB=run")
	}
}

func TestProtonCommandUserVerbOverridesRunVerb(t *testing.T) {
	options := types.LaunchOptions{
		GamePath: "/games/Game.exe",
		EnvVars:  "PROTON_VERB=waitforexitandrun",
	}
	_, environment := protonCommand(options)
	runIndex := slices.Index(environment, "PROTON_VERB=run")
	userIndex := slices.Index(environment, "PROTON_VERB=waitforexitandrun")
	if runIndex == -1 || userIndex == -1 || userIndex < runIndex {
		t.Fatalf("run index %d, user index %d: user PROTON_VERB must come after PROTON_VERB=run", runIndex, userIndex)
	}
}

func TestUserEnvKeepsOnlyAssignments(t *testing.T) {
	options := types.LaunchOptions{EnvVars: "USE_FAKE_EPIC_EXE=true  stray DXVK_HUD=fps"}
	want := []string{"USE_FAKE_EPIC_EXE=true", "DXVK_HUD=fps"}
	got := userEnv(options)
	if len(got) != len(want) || got[0] != want[0] || got[1] != want[1] {
		t.Fatalf("userEnv() = %v, want %v", got, want)
	}
}

func TestWineFixEnv(t *testing.T) {
	base := []string{"HOME=/home/user", "WAYLAND_DISPLAY=wayland-0", "WINEPREFIX=/prefix"}
	tests := []struct {
		name   string
		extras types.ExtrasConfig
		want   []string
	}{
		{
			name:   "all off leaves env unchanged",
			extras: types.ExtrasConfig{},
			want:   base,
		},
		{
			name:   "native dotnet adds override",
			extras: types.ExtrasConfig{UseNativeDotNet: true},
			want:   append(slices.Clone(base), "WINEDLLOVERRIDES=mscoree=n"),
		},
		{
			name:   "disable xalia adds variable",
			extras: types.ExtrasConfig{DisableXalia: true},
			want:   append(slices.Clone(base), "PROTON_USE_XALIA=0"),
		},
		{
			name:   "force x11 removes wayland display and keeps other vars",
			extras: types.ExtrasConfig{ForceX11: true},
			want:   []string{"HOME=/home/user", "WINEPREFIX=/prefix"},
		},
		{
			name:   "wine wayland enables the wayland driver",
			extras: types.ExtrasConfig{UseWineWayland: true},
			want:   append(slices.Clone(base), "PROTON_ENABLE_WAYLAND=1"),
		},
		{
			name:   "force x11 wins over wine wayland",
			extras: types.ExtrasConfig{ForceX11: true, UseWineWayland: true},
			want:   []string{"HOME=/home/user", "WINEPREFIX=/prefix"},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := wineFixEnv(slices.Clone(base), tt.extras)
			if !slices.Equal(got, tt.want) {
				t.Fatalf("wineFixEnv() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestProtonCommandUserEnvOverridesWineFix(t *testing.T) {
	options := types.LaunchOptions{
		GamePath: "/games/Game.exe",
		EnvVars:  "WINEDLLOVERRIDES=foo",
		Extras:   types.ExtrasConfig{UseNativeDotNet: true},
	}
	_, environment := protonCommand(options)
	toggleIndex, userIndex := -1, -1
	for i, entry := range environment {
		switch entry {
		case "WINEDLLOVERRIDES=mscoree=n":
			toggleIndex = i
		case "WINEDLLOVERRIDES=foo":
			userIndex = i
		}
	}
	if toggleIndex == -1 || userIndex == -1 || userIndex < toggleIndex {
		t.Fatalf("toggle index %d, user index %d: user EnvVars must come after the toggle", toggleIndex, userIndex)
	}
}
