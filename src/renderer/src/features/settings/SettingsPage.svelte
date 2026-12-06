<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import PageToolbar from "@components/shared/PageToolbar.svelte";
	import RangeSlider from "@components/shared/RangeSlider.svelte";
	import SearchInput from "@components/shared/SearchInput.svelte";
	import Section from "@components/shared/Section.svelte";
	import SettingRow from "@components/shared/SettingRow.svelte";
	import NumberStepper from "@components/shared/NumberStepper.svelte";
	import ToggleRow from "@components/settings/ToggleRow.svelte";
	import SplitLayout from "@components/shared/SplitLayout.svelte";
	import Slider from "@components/shared/Slider.svelte";
	import { activeSectionId, navSectionIds, SPY_LINE_PX } from "@lib/features/settingsScrollSpy";
	import {
		settingsNavFilter,
		settingsNavGroups,
		type SettingsNavGroup
	} from "@lib/features/settingsSection";
	import { routeTitle } from "../../app/routes";
	import { pendingSettingsSection } from "@stores/navigationStore";
	import { platform } from "@stores/platformStore";
	import { onMount } from "svelte";
	import { get } from "svelte/store";
	import type { PlatformInfo } from "@shared";
	import BlacklistSetting from "./BlacklistSetting.svelte";
	import DownloadsSettings from "./DownloadsSettings.svelte";
	import GamingIntegrationsSetting from "./GamingIntegrationsSetting.svelte";
	import PluginRegistrySetting from "./PluginRegistrySetting.svelte";
	import PrefixStorageSetting from "./PrefixStorageSetting.svelte";
	import ScanFoldersSetting from "./ScanFoldersSetting.svelte";
	import SettingsNav from "./SettingsNav.svelte";
	import TrustedKeysSetting from "./TrustedKeysSetting.svelte";
	import UpdatesSettings from "./UpdatesSettings.svelte";
	import {
		COVER_MAX_SIZE_MB,
		COVER_TIMEOUT_SECONDS,
		LIBRARY_CARD_SIZE_MAX,
		LIBRARY_CARD_SIZE_MIN,
		blurCoversUntilHover,
		libraryCardSize,
		rangedSetting
	} from "./libraryAppearance";
	import { SettingsState } from "./settingsState.svelte";

	const settings = new SettingsState();
	let platformInfo = $state<PlatformInfo>(get(platform));
	let scroller = $state<HTMLElement>();
	let activeId = $state<string | null>(null);
	let navCollapsed = $state(true);

	const navGroups = $derived(
		settingsNavGroups({
			linux: platformInfo.os === "linux",
			prefix: platformInfo.features.prefix
		})
	);
	const navIds = $derived(navSectionIds(navGroups));

	const SEARCH_PLACEHOLDER = "Search settings";
	const SUBTITLE = "Changes save as you make them";

	interface SearchResult {
		id: string;
		label: string;
		group: string;
	}

	let query = $state("");
	const searching = $derived(query.trim() !== "");
	const results = $derived(searching ? flattenMatches(settingsNavFilter(navGroups, query)) : []);
	const hasNoResults = $derived(searching && results.length === 0);

	function flattenMatches(groups: SettingsNavGroup[]): SearchResult[] {
		return groups.flatMap((group) =>
			group.items.map((item) => ({ id: item.id, label: item.label, group: group.label }))
		);
	}

	function jumpFromSearch(id: string): void {
		pickSection(id);
		query = "";
	}

	function onSearchKeydown(event: KeyboardEvent): void {
		if (event.key === "Enter" && results[0]) {
			event.preventDefault();
			jumpFromSearch(results[0].id);
		}
	}

	function toPercent(value: number): string {
		return `${Math.round(value * 100)}%`;
	}

	function measureTops(root: HTMLElement, ids: string[]): Record<string, number> {
		const origin = root.getBoundingClientRect().top;
		const tops: Record<string, number> = {};
		for (const id of ids) {
			const element = document.getElementById(id);
			if (element) tops[id] = element.getBoundingClientRect().top - origin;
		}
		return tops;
	}

	function isAtBottom(root: HTMLElement): boolean {
		return root.scrollTop + root.clientHeight >= root.scrollHeight - 4;
	}

	function refreshActive(): void {
		if (!scroller) return;
		const tops = measureTops(scroller, navIds);
		activeId = activeSectionId(navIds, tops, SPY_LINE_PX, isAtBottom(scroller));
	}

	function jumpTo(id: string): void {
		activeId = id;
		settings.scrollToSection(id, scroller);
	}

	function pickSection(id: string): void {
		jumpTo(id);
		navCollapsed = true;
	}

	onMount(() => {
		void settings.start();
		return settings.subscribeUserSettings();
	});

	onMount(() => platform.subscribe((value) => (platformInfo = value)));

	onMount(() =>
		pendingSettingsSection.subscribe((section) => {
			if (settings.scrollToSection(section, scroller)) pendingSettingsSection.set(null);
		})
	);

	// The observer covers sections entering the top of the scroll area. The scroll
	// handler covers the bottom of the page, where a short last section never crosses the line.
	$effect(() => {
		const root = scroller;
		if (!root) return;
		const observer = new IntersectionObserver(refreshActive, {
			root,
			rootMargin: "-24px 0px -60% 0px"
		});
		for (const id of navIds) {
			const element = document.getElementById(id);
			if (element) observer.observe(element);
		}
		refreshActive();
		return () => observer.disconnect();
	});
</script>

<div class="settings-page" aria-busy={settings.loading}>
	<PageHeader title={routeTitle("settings")} subtitle={SUBTITLE} icon="settings" />

	<SplitLayout sideLabel="Settings sections" bind:collapsed={navCollapsed}>
		{#snippet side()}
			<SettingsNav groups={navGroups} active={activeId} onSelect={pickSection} />
		{/snippet}

		{#snippet main()}
			<PageToolbar>
				{#snippet end()}
					<div class="search">
						<SearchInput
							label={SEARCH_PLACEHOLDER}
							placeholder={SEARCH_PLACEHOLDER}
							value={query}
							oninput={(text) => (query = text)}
							onkeydown={onSearchKeydown}
						/>

						{#if searching}
							<div class="results">
								{#if hasNoResults}
									<EmptyState
										icon="search_off"
										title="No matching settings"
										hint="Try a shorter word, such as theme, folder or update."
									/>
								{:else}
									<ul>
										{#each results as result (result.id)}
											<li>
												<button
													type="button"
													class="result"
													onclick={() => jumpFromSearch(result.id)}
												>
													<span class="result-label">{result.label}</span>
													<span class="result-group">{result.group}</span>
												</button>
											</li>
										{/each}
									</ul>
								{/if}
							</div>
						{/if}
					</div>
				{/snippet}
			</PageToolbar>

			<div class="zones-stack" bind:this={scroller} onscroll={refreshActive}>
				<div class="anchor" id="theme-opacity">
					<Section title="Theme & opacity" icon="palette" help="How the launcher looks.">
						<SettingRow title="Theme mode" help="Switch between dark and light themes.">
							<Button variant="secondary" icon="contrast" onclick={() => settings.toggleTheme()}>
								Switch to {settings.userSettings.theme === "light" ? "Dark" : "Light"} Mode
							</Button>
						</SettingRow>

						<SettingRow
							title="Background opacity"
							help="Lower values make the background more see-through while text and UI stay fully visible."
						>
							<Slider
								value={settings.userSettings.transparency}
								min={0.1}
								max={1}
								step={0.05}
								format={toPercent}
								onChange={(value) => settings.setTransparency(value)}
							/>
						</SettingRow>

						<ToggleRow
							title="Transparent background"
							help="Restarts the app to apply."
							checked={settings.appSettings.TransparentMode}
							onChange={(enabled) => settings.setTransparentMode(enabled)}
						/>
					</Section>
				</div>

				<div class="anchor" id="wallpaper">
					<Section
						title="Wallpaper background"
						icon="wallpaper"
						help="A custom image behind the translucent glass surfaces."
					>
						<SettingRow
							title="Background image"
							help={settings.userSettings.backgroundImagePath || "No image set. The plain background is used."}
						>
							<Button variant="primary" icon="folder" onclick={() => settings.browseBackgroundImage()}>
								Browse image
							</Button>
							{#if settings.userSettings.backgroundImagePath}
								<Button variant="danger" icon="delete" onclick={() => settings.clearBackgroundImage()}>
									Clear image
								</Button>
							{/if}
						</SettingRow>
					</Section>
				</div>

				<div class="anchor" id="library-covers">
					<Section title="Library covers" icon="grid_view" help="How game covers look in the Library.">
						<SettingRow title="Card size" help="Minimum width of a Library card in pixels.">
							<RangeSlider
								value={libraryCardSize(settings.appSettings)}
								min={LIBRARY_CARD_SIZE_MIN}
								max={LIBRARY_CARD_SIZE_MAX}
								unit="px"
								label={`${libraryCardSize(settings.appSettings)} px`}
								snapValues={[]}
								showWarning={false}
								onChange={(value) => settings.setLibraryCardSize(value)}
							/>
						</SettingRow>

						<SettingRow title="Max cover size" help="Bigger covers are skipped.">
							<NumberStepper
								id="cover-max-size-mb"
								label="Max cover size in MB"
								value={rangedSetting(settings.appSettings.CoverMaxSizeMB, COVER_MAX_SIZE_MB)}
								min={COVER_MAX_SIZE_MB.min}
								max={COVER_MAX_SIZE_MB.max}
								onChange={(value) => settings.setCoverMaxSizeMB(value)}
							/>
						</SettingRow>

						<SettingRow title="Cover download timeout" help="How long one cover may take to download.">
							<NumberStepper
								id="cover-timeout-seconds"
								label="Cover download timeout in seconds"
								value={rangedSetting(settings.appSettings.CoverTimeoutSeconds, COVER_TIMEOUT_SECONDS)}
								min={COVER_TIMEOUT_SECONDS.min}
								max={COVER_TIMEOUT_SECONDS.max}
								onChange={(value) => settings.setCoverTimeoutSeconds(value)}
							/>
						</SettingRow>

						<ToggleRow
							title="Blur covers until hover"
							help="Blur Library covers until you hover or focus them."
							checked={blurCoversUntilHover(settings.appSettings)}
							onChange={(enabled) => settings.toggleBlurCoversUntilHover(enabled)}
						/>
					</Section>
				</div>

				<div class="anchor" id="game-folders">
					<ScanFoldersSetting {settings} />
				</div>

				<div class="anchor" id="hidden-games">
					<BlacklistSetting {settings} />
				</div>

				<div class="anchor" id="game-activity">
					<GamingIntegrationsSetting {settings} />
				</div>

				<div class="anchor" id="downloads">
					<DownloadsSettings />
				</div>

				<div class="anchor" id="updates">
					<UpdatesSettings {settings} />
				</div>

				<div class="anchor" id="trusted-keys">
					<TrustedKeysSetting />
				</div>

				<div class="anchor" id="community-plugins">
					<PluginRegistrySetting {settings} />
				</div>

				{#if platformInfo.features.prefix}
					<div class="anchor" id="prefix-storage">
						<PrefixStorageSetting {settings} />
					</div>
				{/if}

				<div class="anchor" id="window-type">
					<Section title="Window type" icon="open_in_browser" help="How the launcher opens.">
						<ToggleRow
							title="Open in browser"
							help="Use your default browser instead of the app window. Applies on the next start."
							checked={settings.appSettings.OpenInBrowser}
							onChange={(enabled) => settings.setOpenInBrowser(enabled)}
						/>
					</Section>
				</div>

				{#if platformInfo.os === "linux"}
					<div class="anchor" id="display-platform">
						<Section
							title="Display & window platform"
							icon="desktop_windows"
							help="Run natively on Wayland, or through X11 and Xwayland."
						>
							<SettingRow
								title="Ozone platform (Wayland / X11)"
								help="Configure whether LightLauncher runs natively on Wayland or via X11/Xwayland."
							>
								<Button
									variant={settings.appSettings.NativeWayland ? "primary" : "secondary"}
									icon={settings.appSettings.NativeWayland ? "layers" : "view_in_ar"}
									onclick={() => settings.toggleNativeWayland()}
								>
									{settings.appSettings.NativeWayland
										? "Platform: Native Wayland"
										: "Platform: X11 / Xwayland"} (Restarts App)
								</Button>
							</SettingRow>
						</Section>
					</div>
				{/if}
			</div>
		{/snippet}
	</SplitLayout>
</div>

<style lang="scss">
	.settings-page {
		height: 100%;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		padding: 40px 48px 0;
	}

	.settings-page :global(.split-layout) {
		flex: 1;
		min-height: 0;
		align-items: stretch;
	}

	.settings-page :global(.split-main) {
		height: 100%;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	.search {
		position: relative;
		width: min(360px, 100%);
	}

	/* Floats over the sections, so it does not push them down. */
	.results {
		position: absolute;
		top: calc(100% + 8px);
		left: 0;
		right: 0;
		z-index: 20;
		max-height: 50vh;
		overflow-y: auto;
		padding: 8px;
		background: var(--bg-surface);
		border: 2px solid rgba(255, 255, 255, 0.05);
		border-radius: var(--radius-lg);
	}

	.results ul {
		display: flex;
		flex-direction: column;
		gap: 2px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.result {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 8px;
		width: 100%;
		padding: 10px 12px;
		border: 0;
		border-radius: var(--radius-md);
		background: transparent;
		color: var(--text-main);
		font: inherit;
		font-size: 0.9rem;
		font-weight: 600;
		text-align: left;
		cursor: pointer;
		transition: background var(--transition-fast);

		&:hover,
		&:focus-visible {
			background: var(--bg-elevated);
		}

		&:focus-visible {
			outline: 2px solid var(--accent-primary);
			outline-offset: 2px;
		}
	}

	.result-group {
		color: var(--text-dim);
		font-size: 0.8rem;
		font-weight: 600;

		&::before {
			content: "·";
			margin-right: 8px;
		}
	}

	.zones-stack {
		flex: 1;
		min-width: 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 32px;
		padding-bottom: 40px;
		overflow-y: auto;

		&::-webkit-scrollbar {
			width: 8px;
		}
		&::-webkit-scrollbar-track {
			background: transparent;
		}
		&::-webkit-scrollbar-thumb {
			background: rgba(255, 102, 171, 0.2);
			border-radius: 10px;
		}
	}

	/* Keeps a section clear of the top edge when the nav jumps to it. */
	.anchor {
		scroll-margin-top: 24px;
	}

	@media (max-width: 599px) {
		.settings-page {
			padding: 24px 16px 0;
		}

		/* Keeps each section's header and rows inside the phone width. */
		.zones-stack :global(.section) {
			padding: 20px 16px;
		}

		.zones-stack :global(.section-header) {
			flex-wrap: wrap;
		}

		.zones-stack :global(.setting-row) {
			flex-direction: column;
			align-items: stretch;
			gap: 12px;
		}

		.zones-stack :global(.setting-row .control) {
			flex-wrap: wrap;
			min-width: 0;
		}

		.zones-stack :global(.setting-row .button) {
			max-width: 100%;
			white-space: normal;
			text-align: center;
		}

		.zones-stack :global(.title),
		.zones-stack :global(.help) {
			overflow-wrap: anywhere;
		}
	}
</style>
