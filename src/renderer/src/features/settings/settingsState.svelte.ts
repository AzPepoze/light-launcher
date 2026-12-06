import { get } from "svelte/store";
import { notifications } from "@stores/notificationStore";
import { plainMessage } from "@lib/plainMessage";
import { settingsStore, type UserSettings } from "@stores/settingsStore";
import { folderInputError, gamesFoundText, gamesInFolder } from "@lib/features/scanFolders";
import { sectionScroll } from "@lib/features/settingsSection";
import { createLogger } from "@lib/logger";
import { libraryApi } from "@lib/features/libraryApi";
import type { AppSettings, ScanFolderConfig, ScannedFolderGroup } from "@shared";
import type { LibrarySource } from "@lib/features/types";
import type { WireUpdateCheckSettings } from "@lib/features/wire";
import * as service from "@lib/settingsService";
import {
	COVER_MAX_SIZE_MB,
	COVER_TIMEOUT_SECONDS,
	clampLibraryCardSize,
	clampToRange
} from "./libraryAppearance";
import { savedNoticeDue } from "./savedNotice";
import { normalizePluginRegistryUrl } from "./pluginRegistry";
import {
	DEFAULT_APP_SETTINGS,
	appSettingsWith,
	mergeAppSettings,
	scanFolderConfig,
	toggledTheme,
	withAddedScanFolder,
	withRemovedScanFolder,
} from "./settingsData";

const log = createLogger("Settings");
const RESTART_DELAY_MS = 1500;
/** How long a slider or switch waits after the last change before it saves. */
const SAVE_DELAY_MS = 300;
/** Keeps a jumped-to section clear of the top edge of the scroller. */
const SECTION_TOP_PX = 24;

/** What the Settings page shows and the actions behind its controls. */
export class SettingsState {
	appSettings = $state<AppSettings>({ ...DEFAULT_APP_SETTINGS });
	userSettings = $state<UserSettings>(get(settingsStore));
	loading = $state(true);
	saving = $state(false);
	savingDiscordId = $state(false);
	discordClientId = $state("");
	pluginRegistryUrl = $state("");
	savingRegistryUrl = $state(false);
	savingPrefixDir = $state(false);
	private cardSizeSaveTimer: ReturnType<typeof setTimeout> | undefined;
	private coverLimitSaveTimer: ReturnType<typeof setTimeout> | undefined;
	private updateCheckSaveTimer: ReturnType<typeof setTimeout> | undefined;
	private lastSavedNoticeAt = Number.NEGATIVE_INFINITY;

	groups = $state<ScannedFolderGroup[]>([]);
	/** The library sources the Updates section lists. Loaded from the overview, never PluginsList. */
	sources = $state<LibrarySource[]>([]);
	rescanNotes = $state<Record<string, string>>({});
	rescanningFolder = $state<string | null>(null);
	pathInput = $state("");
	addError = $state("");
	adding = $state(false);

	watched = $derived(this.appSettings.ScanFolders ?? []);

	get canPickFolder(): boolean {
		return typeof window !== "undefined" && typeof window.llShell?.pickFolder === "function";
	}

	async start(): Promise<void> {
		await Promise.all([this.loadSettings(true), this.loadGroups(false)]);
	}

	/** Reloads the saved settings and the scan results after a nested editor saves. */
	async refresh(): Promise<void> {
		await Promise.all([this.loadSettings(false), this.loadGroups(false)]);
	}

	subscribeUserSettings(): () => void {
		return settingsStore.subscribe((value) => {
			this.userSettings = value;
		});
	}

	async setTransparentMode(enabled: boolean): Promise<void> {
		const next = appSettingsWith(this.appSettings, { TransparentMode: enabled });
		await this.saveAndRestart(next, "Restarting app to apply transparency changes...");
	}

	async toggleNativeWayland(): Promise<void> {
		const next = appSettingsWith(this.appSettings, {
			NativeWayland: !this.appSettings.NativeWayland
		});
		await this.saveAndRestart(next, "Restarting app to apply display platform changes...");
	}

	/** Saves the browser switch. The change applies on the next start, so the app does not restart. */
	async setOpenInBrowser(enabled: boolean): Promise<void> {
		const next = appSettingsWith(this.appSettings, { OpenInBrowser: enabled });
		try {
			await this.persist(next);
			notifications.info("Takes effect the next time you start LightLauncher");
		} catch (err) {
			log.error("Failed to save setting", err);
			notifications.error("Failed to save setting");
		}
	}

	toggleTheme(): void {
		this.applyUserSettings({ ...this.userSettings, theme: toggledTheme(this.userSettings.theme) });
		this.announceSaved();
	}

	setTransparency(value: number): void {
		this.applyUserSettings({ ...this.userSettings, transparency: value });
		this.announceSaved();
	}

	async browseBackgroundImage(): Promise<void> {
		try {
			const path = await service.pickBackgroundImage();
			if (!path) return;
			this.applyUserSettings({ ...this.userSettings, backgroundImagePath: path });
			notifications.success("Background image updated");
		} catch (err) {
			log.error("Failed to pick image", err);
			notifications.error("Failed to pick image");
		}
	}

	clearBackgroundImage(): void {
		this.applyUserSettings({ ...this.userSettings, backgroundImagePath: "" });
		notifications.info("Background image cleared");
	}

	async togglePlaytimeTracking(): Promise<void> {
		const enabled = this.appSettings.TrackPlaytime === false;
		const next = appSettingsWith(this.appSettings, { TrackPlaytime: enabled });
		try {
			await this.persist(next);
			notifications.success(enabled ? "Playtime tracking enabled" : "Playtime tracking disabled");
		} catch (err) {
			log.error("Failed to save playtime setting", err);
			notifications.error(`Failed to save settings: ${plainMessage(err)}`);
		}
	}

	/** Shows the new card width at once and saves it after the drag settles. */
	setLibraryCardSize(value: number): void {
		this.appSettings = appSettingsWith(this.appSettings, {
			LibraryCardSize: clampLibraryCardSize(value)
		});
		clearTimeout(this.cardSizeSaveTimer);
		this.cardSizeSaveTimer = setTimeout(() => void this.saveLibraryCardSize(), SAVE_DELAY_MS);
	}

	/** Shows the new cover size cap at once and saves it after a short pause. */
	setCoverMaxSizeMB(value: number): void {
		this.patchCoverLimit({ CoverMaxSizeMB: clampToRange(value, COVER_MAX_SIZE_MB) });
	}

	/** Shows the new cover download timeout at once and saves it after a short pause. */
	setCoverTimeoutSeconds(value: number): void {
		this.patchCoverLimit({ CoverTimeoutSeconds: clampToRange(value, COVER_TIMEOUT_SECONDS) });
	}

	/** Shows the new update check values at once and saves them after a short pause. */
	setUpdateChecks(next: WireUpdateCheckSettings): void {
		this.appSettings = appSettingsWith(this.appSettings, { updateChecks: next });
		clearTimeout(this.updateCheckSaveTimer);
		this.updateCheckSaveTimer = setTimeout(() => void this.saveUpdateChecks(), SAVE_DELAY_MS);
	}

	/** Saves a pending update check change at once, for example when the page closes. */
	flushUpdateChecks(): void {
		if (this.updateCheckSaveTimer === undefined) return;
		clearTimeout(this.updateCheckSaveTimer);
		void this.saveUpdateChecks();
	}

	async toggleBlurCoversUntilHover(enabled: boolean): Promise<void> {
		const next = appSettingsWith(this.appSettings, { BlurCoversUntilHover: enabled });
		try {
			await this.persist(next);
			notifications.success(enabled ? "Covers blur until hovered" : "Covers stay sharp");
		} catch (err) {
			log.error("Failed to save cover blur setting", err);
			notifications.error(`Failed to save settings: ${plainMessage(err)}`);
		}
	}

	async toggleDiscordPresence(): Promise<void> {
		const enabled = this.appSettings.DiscordRichPresence === false;
		const next = appSettingsWith(this.appSettings, { DiscordRichPresence: enabled });
		try {
			await this.persist(next);
			notifications.success(
				enabled ? "Discord Rich Presence enabled" : "Discord Rich Presence disabled"
			);
		} catch (err) {
			log.error("Failed to save Discord presence setting", err);
			notifications.error(`Failed to save settings: ${plainMessage(err)}`);
		}
	}

	setDiscordClientId(value: string): void {
		this.discordClientId = value;
	}

	async saveDiscordClientId(): Promise<void> {
		if (this.savingDiscordId) return;
		this.savingDiscordId = true;
		try {
			const clientId = this.discordClientId.trim();
			const next = appSettingsWith(this.appSettings, { DiscordClientId: clientId });
			await this.persist(next);
			this.discordClientId = clientId;
			notifications.success("Discord Application ID saved");
		} catch (err) {
			log.error("Failed to save Discord client id", err);
			notifications.error(`Failed to save settings: ${plainMessage(err)}`);
		} finally {
			this.savingDiscordId = false;
		}
	}

	setPluginRegistryUrl(value: string): void {
		this.pluginRegistryUrl = value;
	}

	/** Saves the trimmed community plugin index URL. An empty URL disables the community list. */
	async savePluginRegistryUrl(): Promise<void> {
		const url = normalizePluginRegistryUrl(this.pluginRegistryUrl);
		this.pluginRegistryUrl = url;
		if (this.savingRegistryUrl || url === (this.appSettings.pluginRegistryURL ?? "")) return;

		this.savingRegistryUrl = true;
		try {
			const next = appSettingsWith(this.appSettings, { pluginRegistryURL: url });
			await this.persist(next);
			notifications.success(
				url ? "Community plugin index saved" : "Community plugin index disabled"
			);
		} catch (err) {
			log.error("Failed to save community plugin index", err);
			notifications.error(`Failed to save settings: ${plainMessage(err)}`);
		} finally {
			this.savingRegistryUrl = false;
		}
	}

	async clearPluginRegistryUrl(): Promise<void> {
		this.pluginRegistryUrl = "";
		await this.savePluginRegistryUrl();
	}

	/** Saves the trimmed Wine prefix folder. An empty path uses the default folder. */
	async savePrefixDirectory(path: string): Promise<void> {
		const folder = path.trim();
		if (this.savingPrefixDir || folder === (this.appSettings.CustomPrefixDir ?? "")) return;

		this.savingPrefixDir = true;
		try {
			const next = appSettingsWith(this.appSettings, { CustomPrefixDir: folder });
			await this.persist(next);
			notifications.success(
				folder
					? "Updated Wine prefix storage directory"
					: "Reset Wine prefix storage to default (~/.config/light-launcher/prefixes)"
			);
		} catch (err) {
			log.error("Failed to save prefix directory", err);
			notifications.error(`Failed to save prefix directory: ${plainMessage(err)}`);
		} finally {
			this.savingPrefixDir = false;
		}
	}

	async browsePrefixDirectory(): Promise<void> {
		try {
			const folder = await service.pickPrefixDirectory();
			if (!folder) return;
			const next = appSettingsWith(this.appSettings, { CustomPrefixDir: folder });
			await this.persist(next);
			notifications.success("Updated Wine prefix storage directory");
		} catch (err) {
			log.error("Failed to select prefix directory", err);
			notifications.error(`Failed to select prefix directory: ${plainMessage(err)}`);
		}
	}

	async resetPrefixDirectory(): Promise<void> {
		try {
			const next = appSettingsWith(this.appSettings, { CustomPrefixDir: "" });
			await this.persist(next);
			notifications.success(
				"Reset Wine prefix storage to default (~/.config/light-launcher/prefixes)"
			);
		} catch (err) {
			log.error("Failed to reset prefix directory", err);
			notifications.error(`Failed to reset prefix directory: ${plainMessage(err)}`);
		}
	}

	async restoreGame(path: string): Promise<void> {
		try {
			await service.unblacklistGame(path);
			this.appSettings = appSettingsWith(this.appSettings, {
				Blacklist: (this.appSettings.Blacklist ?? []).filter((item) => item !== path)
			});
			notifications.success("Game restored to library");
			await this.loadSettings(false);
		} catch (err) {
			log.error("Failed to restore game", err);
			notifications.error(`Failed to restore game: ${plainMessage(err)}`);
		}
	}

	configFor(folder: string): ScanFolderConfig {
		return scanFolderConfig(this.appSettings, folder);
	}

	async loadGroups(force: boolean): Promise<boolean> {
		try {
			this.groups = await service.loadScannedFolders(force);
			return true;
		} catch (err) {
			log.error("Failed to scan game folders", err);
			notifications.error("Could not scan the game folders. Try again.", { source: "Settings" });
			return false;
		}
	}

	/**
	 * Loads the sources the Updates section lists, from the same overview the Library reads.
	 * A page that already has the overview should pass its sources to UpdatesSettings instead.
	 */
	async loadSources(): Promise<boolean> {
		try {
			this.sources = (await libraryApi.overview()).sources;
			return true;
		} catch (err) {
			log.error("Failed to load the library sources", err);
			notifications.error("Could not load the update sources. Try again.", {
				source: "Settings"
			});
			return false;
		}
	}

	async rescanFolder(folder: string): Promise<void> {
		this.rescanningFolder = folder;
		try {
			if (!(await this.loadGroups(true))) return;
			const count = gamesInFolder(this.groups, folder) ?? 0;
			this.rescanNotes = { ...this.rescanNotes, [folder]: gamesFoundText(count) };
		} finally {
			this.rescanningFolder = null;
		}
	}

	async addFolder(path: string): Promise<void> {
		const folder = path.trim();
		this.addError = folderInputError(folder, this.watched) ?? "";
		if (this.addError) return;

		this.adding = true;
		try {
			if (!(await service.isDirectory(folder))) {
				this.addError = "That folder does not exist.";
				return;
			}
			await service.addScanFolder(folder);
			this.appSettings = withAddedScanFolder(this.appSettings, folder);
			this.pathInput = "";
			notifications.success("Monitored folder added");
			await Promise.all([this.loadSettings(false), this.loadGroups(false)]);
		} catch (err) {
			log.error("Failed to add game folder", err);
			notifications.error("Could not add this folder. Try again.", { source: "Settings" });
		} finally {
			this.adding = false;
		}
	}

	async pickAndAddFolder(): Promise<void> {
		try {
			const picked = await window.llShell?.pickFolder?.();
			if (picked) await this.addFolder(picked);
		} catch (err) {
			log.error("Folder picker failed", err);
			notifications.error("Could not open the folder picker. Type the path instead.", {
				source: "Settings"
			});
		}
	}

	async removeFolder(folder: string): Promise<void> {
		try {
			await service.removeScanFolder(folder);
			this.appSettings = withRemovedScanFolder(this.appSettings, folder);
			notifications.info("Monitored folder removed");
			await Promise.all([this.loadSettings(false), this.loadGroups(false)]);
		} catch (err) {
			log.error("Failed to remove game folder", err);
			notifications.error("Could not remove this folder. Try again.", { source: "Settings" });
		}
	}

	/** Reloads after a folder row saves its own settings, then confirms the save. */
	async folderSaved(): Promise<void> {
		await this.refresh();
		this.announceSaved();
	}

	/**
	 * Scrolls the sections scroller to a section, so the page header and app shell stay put.
	 * Returns false when there is no scroller yet, so the request stays pending.
	 */
	scrollToSection(section: string | null, root: HTMLElement | undefined): boolean {
		const reducedMotion =
			typeof window.matchMedia === "function" &&
			window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		const scroll = sectionScroll(section, reducedMotion);
		if (!scroll) return false;
		if (!root) return false;
		const target = document.getElementById(scroll.id);
		if (target) {
			const top = target.getBoundingClientRect().top - root.getBoundingClientRect().top;
			root.scrollTo({ top: root.scrollTop + top - SECTION_TOP_PX, behavior: scroll.behavior });
		}
		return true;
	}

	private async loadSettings(showLoading: boolean): Promise<void> {
		if (showLoading) this.loading = true;
		try {
			const loaded = await service.loadAppSettings();
			this.appSettings = mergeAppSettings(loaded, this.appSettings);
			this.discordClientId = this.appSettings.DiscordClientId ?? "";
			this.pluginRegistryUrl = this.appSettings.pluginRegistryURL ?? "";
		} finally {
			if (showLoading) this.loading = false;
		}
	}

	private async persist(next: AppSettings): Promise<void> {
		this.saving = true;
		try {
			await service.saveAppSettings(next);
			this.appSettings = next;
		} finally {
			this.saving = false;
		}
	}

	/** Shows a short "Saved" notice for an auto-saved change that has no notice of its own. */
	private announceSaved(): void {
		const now = Date.now();
		if (!savedNoticeDue(this.lastSavedNoticeAt, now)) return;
		this.lastSavedNoticeAt = now;
		notifications.success("Saved");
	}

	private async saveUpdateChecks(): Promise<void> {
		this.updateCheckSaveTimer = undefined;
		try {
			await this.persist(this.appSettings);
			this.announceSaved();
		} catch (err) {
			log.error("Failed to save update checks", err);
			notifications.error(`Failed to save update settings: ${plainMessage(err)}`);
		}
	}

	private patchCoverLimit(patch: Partial<AppSettings>): void {
		this.appSettings = appSettingsWith(this.appSettings, patch);
		clearTimeout(this.coverLimitSaveTimer);
		this.coverLimitSaveTimer = setTimeout(() => void this.saveCoverLimits(), SAVE_DELAY_MS);
	}

	private async saveCoverLimits(): Promise<void> {
		try {
			await this.persist(this.appSettings);
			this.announceSaved();
		} catch (err) {
			log.error("Failed to save cover limits", err);
			notifications.error(`Failed to save settings: ${plainMessage(err)}`);
		}
	}

	private async saveLibraryCardSize(): Promise<void> {
		try {
			await this.persist(this.appSettings);
			this.announceSaved();
		} catch (err) {
			log.error("Failed to save library card size", err);
			notifications.error(`Failed to save settings: ${plainMessage(err)}`);
		}
	}

	private async saveAndRestart(next: AppSettings, message: string): Promise<void> {
		this.saving = true;
		try {
			await service.saveAppSettings(next);
			notifications.info(message);
			setTimeout(() => {
				void service.restartApp().catch((err) => log.error("Failed to restart app", err));
			}, RESTART_DELAY_MS);
		} catch (err) {
			log.error("Failed to save setting", err);
			notifications.error("Failed to save setting");
		} finally {
			this.saving = false;
		}
	}

	private applyUserSettings(next: UserSettings): void {
		this.userSettings = next;
		settingsStore.set(next);
	}
}
