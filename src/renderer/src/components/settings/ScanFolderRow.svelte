<script lang="ts">
	import { UpdateScanFolderConfig } from "@lib/api";
	import {
		depthError,
		excludeNamesText,
		gamesFoundText,
		normalizeExcludeNames,
		validateDepth
	} from "@lib/features/scanFolders";
	import { createLogger } from "@lib/logger";
	import { notifications } from "@stores/notificationStore";
	import Button from "@components/shared/Button.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import NumberStepper from "@components/shared/NumberStepper.svelte";
	import SettingRow from "@components/shared/SettingRow.svelte";
	import SettingsTextField from "@components/settings/SettingsTextField.svelte";

	const log = createLogger("ScanFolderRow");

	let {
		folder,
		depth,
		excludeNames,
		gamesFound,
		pluginWarnings,
		rescanNote,
		rescanning,
		onRescan,
		onRemove,
		onSaved
	} = $props<{
		folder: string;
		depth: number;
		excludeNames: string[];
		gamesFound: number | null;
		/** Warnings for plugin games folders this folder overlaps. They never block saving. */
		pluginWarnings: string[];
		rescanNote: string;
		rescanning: boolean;
		onRescan: () => void;
		onRemove: () => void;
		onSaved: () => Promise<void>;
	}>();

	// null means the user has not edited the field, so the saved value is shown.
	let depthDraft = $state<string | null>(null);
	let excludeDraft = $state<string | null>(null);
	let saving = $state(false);

	const depthText = $derived(depthDraft ?? String(depth));
	const depthCheck = $derived(validateDepth(depthText));
	const depthMessage = $derived(depthError(depthText));
	const excludeText = $derived(excludeDraft ?? excludeNamesText(excludeNames));
	const dirty = $derived(depthDraft !== null || excludeDraft !== null);
	const countText = $derived(gamesFound === null ? "Not scanned yet" : gamesFoundText(gamesFound));

	async function save() {
		if (!depthCheck.ok) return;
		saving = true;
		try {
			const names = normalizeExcludeNames(excludeText);
			await UpdateScanFolderConfig(folder, depthCheck.depth, names);
			depthDraft = null;
			excludeDraft = null;
			await onSaved();
		} catch (err) {
			log.error("Failed to save folder settings", err);
			notifications.error("Could not save these settings. Try again.", { source: "Settings" });
		} finally {
			saving = false;
		}
	}
</script>

<li class="folder-row">
	<SettingRow title={folder} help={rescanNote || countText} icon="folder">
		<div class="folder-actions">
			<Button variant="secondary" onclick={onRescan} disabled={rescanning}>
				{rescanning ? "Scanning..." : "Rescan"}
			</Button>
			<Button variant="danger" onclick={onRemove}>Remove</Button>
		</div>
	</SettingRow>

	{#each pluginWarnings as warning (warning)}
		<Notice tone="warning" icon="warning">{warning}</Notice>
	{/each}

	<SettingRow title="Scan depth" help="How many folder levels to search. Use -1 for no limit.">
		<div class="field">
			<NumberStepper
				id="depth-{folder}"
				label="Scan depth"
				value={depthText}
				invalid={!depthCheck.ok}
				oninput={(value) => (depthDraft = value)}
				onChange={(value) => (depthDraft = String(value))}
			/>
			{#if depthMessage}
				<p class="error" role="alert">{depthMessage}</p>
			{/if}
		</div>
	</SettingRow>

	<SettingRow title="Ignore names" help="Comma-separated regex patterns or wildcards.">
		<SettingsTextField
			value={excludeText}
			placeholder="e.g. Unity.*, *64, redist"
			aria-label="Ignore names"
			oninput={(text) => (excludeDraft = text)}
		/>
	</SettingRow>

	<div class="folder-save">
		<Button variant="primary" onclick={save} disabled={!dirty || saving || !depthCheck.ok}>
			{saving ? "Saving..." : "Save settings"}
		</Button>
	</div>
</li>

<style lang="scss">
	.folder-row {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 4px 20px 16px;
		background: var(--bg-base);
		border: 2px solid rgba(255, 255, 255, 0.05);
		border-radius: var(--radius-md);
		list-style: none;
	}

	.folder-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		justify-content: flex-end;
	}

	.field {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 6px;
		width: min(220px, 100%);
		min-width: 0;

		:global(.number-stepper) {
			width: 100%;
			min-width: 0;
		}
	}

	.error {
		margin: 0;
		font-size: 0.85rem;
		color: var(--danger);
	}

	.folder-save {
		display: flex;
		justify-content: flex-end;
		padding-top: 8px;
	}
</style>
