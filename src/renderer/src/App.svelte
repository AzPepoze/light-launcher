<script lang="ts">
	import {
		GetAppSettings,
		GetImageBase64,
		GetInitialGamePath,
		GetInitialLauncherPath,
		GetShouldEditLsfg,
	} from "@lib/api";
	import Navbar from "@components/shared/Navbar.svelte";
	import NotificationHost from "@components/shared/NotificationHost.svelte";
	import GlobalSearchButton from "@components/shared/GlobalSearchButton.svelte";
	import StatusChip from "@components/status/StatusChip.svelte";
	import { navigationCommand } from "@stores/navigationStore";
	import { confirmLeave } from "@stores/leaveGuard";
	import UnsavedChangesDialog from "@components/shared/UnsavedChangesDialog.svelte";
	import { runState } from "@stores/runState";
	import { currentFeatures, isPageAvailable, loadPlatform } from "@stores/platformStore";
	import { settingsStore } from "@stores/settingsStore";
	import { onMount, type Component } from "svelte";
	import { cubicOut } from "svelte/easing";
	import { fly } from "svelte/transition";
	import EditLsfg from "./pages/EditLsfg.svelte";
	import HomePage from "./features/home/HomePage.svelte";
	import GameManager from "./pages/GameManager.svelte";
	import Prefix from "./pages/Prefix.svelte";
	import DriveSetup from "./pages/DriveSetup.svelte";
	import Run from "./pages/Run.svelte";
	import SettingsPage from "./features/settings/SettingsPage.svelte";
	import Utils from "./pages/Utils.svelte";
	import Versions from "./pages/Versions.svelte";
	import LibraryPage from "./features/library/LibraryPage.svelte";
	import PluginsPage from "./features/plugins/PluginsPage.svelte";
	import NotificationsPage from "./features/notifications/NotificationsPage.svelte";
	import CommandPalette from "@components/shared/CommandPalette.svelte";
	import { commandPaletteState } from "@components/shared/CommandPaletteState.svelte";
	import { commandPaletteRequests } from "@components/shared/commandPaletteRequest";
	import { createLogger } from "@lib/logger";
	import {
		isFpsMeterShortcut,
		isTypingTarget,
		loadFpsMeterVisible,
		saveFpsMeterVisible,
	} from "@lib/fpsMeterPreference";
	import FpsMeter from "@components/dev/FpsMeter.svelte";
	import { routeOrder } from "./app/routes";

	const log = createLogger("App");

	const NAV_PIN_KEY = "ll.nav.pinned";

	let bgBase64 = "";
	let transparency = 1.0;
	let theme: "light" | "dark" = "dark";

	$: bgColor = `rgba(var(--bg-base-rgb), ${transparency})`;

	settingsStore.subscribe(async (val) => {
		transparency = val.transparency;
		theme = val.theme;
		if (val.backgroundImagePath) {
			try {
				bgBase64 = await GetImageBase64(val.backgroundImagePath);
			} catch (e) {
				bgBase64 = "";
			}
		} else {
			bgBase64 = "";
		}
	});

	function toggleTheme() {
		settingsStore.update((s) => ({
			...s,
			theme: s.theme === "light" ? "dark" : "light",
		}));
	}

	const pageComponents: Record<string, Component> = {
		home: HomePage,
		manager: GameManager,
		run: Run,
		versions: Versions,
		prefix: Prefix,
		drives: DriveSetup,
		utils: Utils,
		settings: SettingsPage,
		library: LibraryPage,
		plugins: PluginsPage,
		notifications: NotificationsPage,
	};

	let activePage = "home";
	let navDirection = 1;
	let editLsfgGamePath = "";

	async function changePage(newPage: string) {
		if (!newPage || newPage === activePage) return;
		if (!isPageAvailable(newPage, currentFeatures())) return;
		if (!(await confirmLeave())) return;
		navDirection = routeOrder(newPage) >= routeOrder(activePage) ? 1 : -1;
		activePage = newPage;
	}

	onMount(async () => {
		try {
			await loadPlatform();
			const appSettings = await GetAppSettings();
			document.documentElement.dataset.transparent =
				appSettings.TransparentMode.toString();

			const shouldEditLsfg = currentFeatures().lsfg && (await GetShouldEditLsfg());
			const launcherPath = await GetInitialLauncherPath();

			if (shouldEditLsfg) {
				const gamePath = await GetInitialGamePath();
				if (gamePath) {
					editLsfgGamePath = gamePath;
					changePage("editlsfg");
				}
			} else if (launcherPath) {
				runState.update((state) => ({
					...state,
					options: {
						...state.options,
						LauncherPath: launcherPath,
					},
				}));
				changePage("run");
			}
		} catch (e) {
			log.error("Error in App onMount", e);
		}
	});

	// Subscribe to navigation commands
	navigationCommand.subscribe((cmd) => {
		if (cmd) {
			if (cmd.page === "editlsfg" && cmd.gamePath) {
				editLsfgGamePath = cmd.gamePath;
				changePage("editlsfg");
			} else if (cmd.page) {
				changePage(cmd.page);
			}
			navigationCommand.set(null);
		}
	});

	let showCommandPalette = false;
	let navPinned = localStorage.getItem(NAV_PIN_KEY) === "true";

	function toggleNavPinned() {
		navPinned = !navPinned;
		localStorage.setItem(NAV_PIN_KEY, String(navPinned));
	}

	function openCommandPalette() {
		if (showCommandPalette) {
			commandPaletteState.focusInput();
			return;
		}
		const activeElement = document.activeElement as HTMLElement | null;
		if (
			activeElement &&
			activeElement !== commandPaletteState.inputElement &&
			activeElement instanceof HTMLElement
		) {
			commandPaletteState.previousFocusElement = activeElement;
		}
		showCommandPalette = true;
		setTimeout(() => commandPaletteState.focusInput(), 0);
	}

	function handleGlobalKeydown(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
			openCommandPalette();
			e.preventDefault();
		}
	}

	let fpsMeterVisible = loadFpsMeterVisible();

	function toggleFpsMeter(e: KeyboardEvent) {
		if (!isFpsMeterShortcut(e) || isTypingTarget(e.target)) return;
		e.preventDefault();
		fpsMeterVisible = !fpsMeterVisible;
		saveFpsMeterVisible(fpsMeterVisible);
	}

	onMount(() => {
		document.addEventListener("keydown", toggleFpsMeter);
		return () => document.removeEventListener("keydown", toggleFpsMeter);
	});

	onMount(() =>
		commandPaletteRequests.subscribe((count) => {
			if (count > 0) openCommandPalette();
		}),
	);

	function handleNavigate(page: string) {
		changePage(page);
	}
</script>

<svelte:window on:keydown={handleGlobalKeydown} />

<main
	style="background-image: {bgBase64
		? `url(${bgBase64})`
		: 'none'}; background-size: cover; background-position: center; background-repeat: no-repeat; background-color: {bgColor};"
>
	<div class="app-layout" class:fullscreen={activePage === "editlsfg"} class:nav-pinned={navPinned}>
		{#if activePage !== "editlsfg"}
			<div class="navbar-container">
				<Navbar
					{activePage}
					onNavigate={handleNavigate}
					pinned={navPinned}
					onTogglePin={toggleNavPinned}
				/>
			</div>
		{/if}

		<div class="content-container">
			{#if activePage !== "editlsfg"}
				<header class="app-bar">
					<div class="app-bar-side"></div>
					<div class="app-bar-search">
						<GlobalSearchButton />
					</div>
					<div class="app-bar-side end">
						<StatusChip />
					</div>
				</header>
			{/if}

			<div class="palette-anchor">
				<CommandPalette bind:show={showCommandPalette} onClose={() => (showCommandPalette = false)} />
			</div>

			{#key activePage}
				<div
					class="page-wrapper"
					class:home-mode={activePage === "home"}
					class:prefix-mode={activePage === "prefix"}
					in:fly={{
						y: 35 * navDirection,
						duration: 280,
						easing: cubicOut,
					}}
					out:fly={{
						y: -35 * navDirection,
						duration: 200,
						easing: cubicOut,
					}}
				>
					<div class="content-zone">
						{#if activePage === "editlsfg"}
							<EditLsfg gamePath={editLsfgGamePath} />
						{:else if Object.hasOwn(pageComponents, activePage)}
							<svelte:component this={pageComponents[activePage]} />
						{:else}
							<div class="placeholder">
								Page "{activePage}" not implemented yet.
							</div>
						{/if}
					</div>
				</div>
			{/key}
		</div>
	</div>

	<NotificationHost />
	<UnsavedChangesDialog />
	{#if fpsMeterVisible}
		<FpsMeter />
	{/if}
</main>

<style lang="scss">
	main {
		position: relative;
		height: 100vh;
		width: 100vw;
		color: var(--text-main);
		user-select: none;
		overflow: hidden;
	}

	.app-layout {
		display: flex;
		flex-direction: row !important;
		justify-content: flex-start !important;
		height: 100vh;
		width: 100vw;
		position: relative;
		z-index: 1;

		&.fullscreen {
			.navbar-container {
				display: none;
			}

			.content-container {
				--app-bar-height: 0px;
			}
		}
	}

	/* A column beside the content, so a pinned rail pushes the page instead of covering it. */
	.navbar-container {
		width: var(--nav-rail-width);
		height: 100%;
		flex-shrink: 0;
		position: relative;
		z-index: 100;
		transition: width var(--transition-normal);
	}

	.app-layout.nav-pinned .navbar-container {
		width: var(--nav-pinned-width);
	}

	.content-container {
		--page-pad-x: 32px;
		--app-bar-height: 48px;

		flex: 1;
		min-width: 0;
		height: 100%;
		position: relative;
		background: transparent;
		overflow: hidden;

		@media (max-width: 1000px) {
			--page-pad-x: 20px;
		}
	}

	/* The same thin bar on every page: search centred, status on the right. */
	.app-bar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 480px) minmax(0, 1fr);
		align-items: center;
		gap: 20px;
		height: var(--app-bar-height);
		padding: 0 var(--page-pad-x);
		box-sizing: border-box;
	}

	.app-bar-side.end {
		display: flex;
		justify-content: flex-end;
	}

	.app-bar-search {
		width: 100%;
		min-width: 0;
	}

	/* Sits under the app bar, centred under the search. */
	.palette-anchor {
		position: absolute;
		top: var(--app-bar-height);
		left: 50%;
		transform: translateX(-50%);
		width: min(520px, calc(100% - 2 * var(--page-pad-x)));
		z-index: 150;
		pointer-events: none;
	}

	.page-wrapper {
		position: absolute;
		top: var(--app-bar-height);
		left: 0;
		width: 100%;
		height: calc(100% - var(--app-bar-height));
		overflow-y: auto;
		padding: 24px var(--page-pad-x) 40px;
		box-sizing: border-box;

		&.home-mode {
			overflow: hidden;
			display: flex;
			flex-direction: column;
			padding-bottom: 0;
		}

		&.prefix-mode {
			overflow: hidden;
			display: flex;
			flex-direction: column;
			padding-bottom: 20px;
		}
	}

	.content-zone {
		width: 100%;
		height: 100%;
		margin: 0 auto;
		box-sizing: border-box;

		.home-mode > &,
		.prefix-mode > & {
			flex: 1;
			min-height: 0;
			display: flex;
			flex-direction: column;
		}
	}

	.placeholder {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		color: var(--text-dim);
		font-size: 0.9rem;
		font-style: italic;
	}
</style>
