<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import { notifications } from "@stores/notificationStore";
	import { plainMessage } from "../../lib/plainMessage";
	import { pluginsApi } from "../../lib/features/pluginsApi";
	import type { AuthState, PluginGuide, PluginInfo } from "../../lib/features/types";
	import { LEGAL_NOTICE } from "./pluginCopy";
	import { statusText, statusTone } from "./pluginAccountStatus";
	import PluginGuideSteps from "./PluginGuideSteps.svelte";

	let {
		plugin,
		guide,
		statuses,
		onRefresh,
	}: {
		plugin: PluginInfo;
		guide: PluginGuide | undefined;
		statuses: Record<string, AuthState>;
		onRefresh: (source: string) => Promise<void>;
	} = $props();

	let credentials = $state<Record<string, string>>({});
	let revealed = $state<Record<string, boolean>>({});
	let busySource = $state("");
	const accountSteps = $derived(guide?.account?.steps ?? []);
	const accountIntro = $derived(guide?.account?.intro ?? "");
	const actionButtons = $derived(
		(guide?.account?.actions ?? [])
			.map((id) => plugin.commands.find((command) => command.id === id))
			.filter((command) => command !== undefined)
	);
	let runningAction = $state("");

	async function run(source: string, action: () => Promise<unknown>) {
		busySource = source;
		try {
			await action();
			await onRefresh(source);
		} catch (err) {
			notifications.error(plainMessage(err));
		} finally {
			busySource = "";
		}
	}

	async function refreshAllSources() {
		await Promise.all(plugin.sources.map((source) => onRefresh(source)));
	}

	async function runAction(commandId: string) {
		runningAction = commandId;
		try {
			await pluginsApi.command(plugin.id, commandId);
			await refreshAllSources();
		} catch (err) {
			notifications.error(plainMessage(err));
		} finally {
			runningAction = "";
		}
	}

	function saveCredential(source: string) {
		const value = credentials[source]?.trim();
		if (!value) return;
		run(source, () => pluginsApi.call(plugin.id, "source.setCredential", { source, value }));
		credentials[source] = "";
	}

	function clearCredential(source: string) {
		run(source, () => pluginsApi.call(plugin.id, "source.clearCredential", { source }));
	}

	function toggleReveal(source: string) {
		revealed[source] = !revealed[source];
	}

	function revealLabel(source: string): string {
		return revealed[source] ? "Hide" : "Show";
	}
</script>

<section class="accounts">
	{#if accountSteps.length > 0}
		<h3>How to sign in</h3>
	{/if}
	{#if accountIntro}
		<p class="intro">{accountIntro}</p>
	{/if}
	{#if actionButtons.length > 0}
		<div class="actions">
			{#each actionButtons as command (command.id)}
				<Button
					variant="primary"
					loading={runningAction === command.id}
					disabled={runningAction !== ""}
					onclick={() => runAction(command.id)}
				>
					{command.label}
				</Button>
			{/each}
		</div>
	{/if}
	{#if accountSteps.length > 0}
		<PluginGuideSteps steps={accountSteps} />
	{:else}
		<p class="muted">Paste the session token from the site.</p>
	{/if}

	<ul class="sources">
		{#each plugin.sources as source (source)}
			{@const auth = statuses[source]}
			<li>
				<div class="status-line">
					<span class="dot {statusTone(auth)}" aria-hidden="true"></span>
					<span>{statusText(auth)}</span>
				</div>
				<div class="row">
					<label class="sr-only" for="credential-{source}">Credential for {source}</label>
					<input
						id="credential-{source}"
						class="input"
						type={revealed[source] ? "text" : "password"}
						autocomplete="off"
						placeholder="Paste a session token"
						bind:value={credentials[source]}
					/>
					<Button size="sm" onclick={() => toggleReveal(source)}>{revealLabel(source)}</Button>
					<Button
						variant="primary"
						size="sm"
						disabled={busySource === source || !credentials[source]?.trim()}
						onclick={() => saveCredential(source)}
					>
						Save
					</Button>
					{#if auth && auth.status !== "unconfigured"}
						<Button size="sm" disabled={busySource === source} onclick={() => clearCredential(source)}>
							Clear
						</Button>
					{/if}
				</div>
				<p class="legal">{LEGAL_NOTICE}</p>
			</li>
		{/each}
	</ul>
</section>

<style lang="scss">
	.accounts {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	h3 {
		margin: 0;
		font-size: 0.9375rem;
		font-weight: 600;
	}

	p {
		margin: 0;
	}

	.muted {
		font-size: 0.9375rem;
		color: var(--text-muted);
	}

	.intro {
		max-width: 68ch;
		font-size: 0.875rem;
		line-height: 1.5;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.sources {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 16px;

		li {
			display: flex;
			flex-direction: column;
			gap: 10px;
		}
	}

	.status-line {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 0.9375rem;
		font-weight: 500;
	}

	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;

		&.success {
			background: var(--success);
		}

		&.warning {
			background: var(--warning);
		}

		&.muted {
			background: var(--text-dim);
		}
	}

	.row {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;

		.input {
			flex: 1 1 200px;
			min-width: 0;
		}
	}

	.legal {
		font-size: 0.75rem;
		color: var(--text-muted);
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
