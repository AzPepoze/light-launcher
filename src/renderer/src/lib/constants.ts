import * as core from "@shared";

export const DEFAULT_LAUNCH_OPTIONS: core.LaunchOptions = {
	...({
		Name: "Launcher",
		LauncherPath: "",
		GamePath: "",
		UseGamePath: false,
		PrefixPath: "",
		ProtonPath: "",
		CustomArgs: "",
		EnvVars: "",
		Extras: {
			EnableMangoHud: false,
			EnableGamemode: false,
			UseNativeDotNet: false,
			DisableXalia: false,
			ForceX11: false,
			UseWineWayland: false,
			Lsfg: {
				Enabled: false,
				Multiplier: core.DefaultMultiplier,
				PerfMode: false,
				DllPath: "",
				Gpu: "",
				FlowScale: "0.8",
				Pacing: "none",
				AllowFp16: false
			},
			Gamescope: {
				Enabled: false,
				Width: "1920",
				Height: "1080",
				RefreshRate: "60",
				ForceGrabCursor: false
			},
			Memory: {
				Enabled: false,
				Value: "4G"
			}
		}
	} as core.LaunchOptions)
};

/** Hosts the in-app downloader can fetch. The preferred-host setting offers these. */
export const RESOLVABLE_HOSTS: string[] = [
	"pixeldrain",
	"mediafire",
	"workupload",
	"datanodes",
	"krakenfiles",
	"buzzheavier",
	"mixdrop",
	"mega"
];

/** The stored value for "no preferred host". */
export const NO_PREFERRED_HOST = "";

/** Shown on a file the source says needs a sign-in the person has not given. */
export const NEEDS_SIGN_IN_TEXT = "Needs sign-in";

/** Tooltip on a file whose host the in-app downloader cannot fetch. */
export const UNRESOLVABLE_HOST_TEXT = "This host can't be downloaded in the app. Opens in browser.";
