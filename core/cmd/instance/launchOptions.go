package main

import (
	"light-launcher/core/internal/adapter"
	"light-launcher/core/internal/types"
)

// buildLaunchOptions creates the launch options from command line flags
func buildLaunchOptions() types.LaunchOptions {
	opts := types.LaunchOptions{
		GamePath:     gamePath,
		LauncherPath: launcherPath,
		PrefixPath:   prefixPath,
		ProtonPath:   protonPath,
		EnvVars:      envVars,
		CustomArgs:   customArgs,
		Extras: types.ExtrasConfig{
			UseNativeDotNet: useNativeDotNet,
			DisableXalia:    disableXalia,
			ForceX11:        forceX11,
			UseWineWayland:  useWineWayland,
		},
	}

	for _, a := range adapter.GetAdapters() {
		a.ExtractOptions(&opts)
	}

	return opts
}
