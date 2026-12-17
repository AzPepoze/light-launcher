<script lang="ts">
	import type { GameActivity } from "@shared";
	import type { Game } from "@lib/features/types";
	import Icon from "@components/shared/Icon.svelte";

	let {
		activity,
		game,
		icon,
		rgb,
		subtitle,
		durationText,
		compact = false,
		onOpen
	}: {
		activity: GameActivity;
		/** The library game this row belongs to. Null makes the row a plain, unclickable line. */
		game: Game | null;
		icon?: string;
		rgb: string;
		subtitle: string;
		durationText: string;
		compact?: boolean;
		onOpen: (game: Game) => void;
	} = $props();

	const label = $derived(game ? `Open details for ${activity.gameName}` : undefined);

	function open() {
		if (game) onOpen(game);
	}
</script>

<svelte:element
	this={game ? "button" : "div"}
	type={game ? "button" : undefined}
	class="row"
	class:compact
	class:clickable={game !== null}
	style="--row-rgb:{rgb}"
	aria-label={label}
	onclick={game ? open : undefined}
>
	<div class="row-icon">
		{#if icon}
			<img src={icon} alt="" />
		{:else}
			<Icon name="sports_esports" size={18} class="row-icon-glyph" />
		{/if}
	</div>
	<div class="row-main">
		<strong>{activity.gameName}</strong>
		<span>{subtitle}</span>
	</div>
	<div class="row-meta">
		<Icon name="schedule" size={16} />
		{durationText}
	</div>
</svelte:element>

<style lang="scss">
	.row{
		display:flex; align-items:center; gap:12px; padding:12px 14px; box-sizing:border-box; width:100%;
		font:inherit; color:inherit; text-align:left;
		background: var(--bg-elevated); border:1px solid rgba(var(--row-rgb),0.0);
		border-radius:var(--radius-md);
		transition: background-color 120ms ease, border-color 120ms ease;
		&.compact{ padding:8px 12px; gap:10px; }
		&.clickable{ cursor:pointer; }
		&.clickable:hover,
		&.clickable:focus-visible{
			background: linear-gradient(var(--row-hover), var(--row-hover)), var(--bg-elevated);
			border-color: rgba(var(--row-rgb),0.22);
		}
		&.clickable:focus-visible{ outline:2px solid var(--accent-primary); outline-offset:2px; }
	}
	.row-icon{
		width:40px; height:40px; border-radius:10px; overflow:hidden; background:var(--bg-surface); border:1px solid rgba(255,255,255,0.06);
		display:grid; place-items:center; flex-shrink:0;
		.compact &{ width:32px; height:32px; border-radius:8px; }
		img{ width:100%; height:100%; object-fit:cover; }
		:global(.row-icon-glyph){ color:var(--text-dim); }
	}
	.row-main{ flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; strong{ font-size:0.88rem; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } span{ font-size:0.74rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } }
	.row-meta{ display:flex; align-items:center; gap:6px; font-weight:800; font-size:0.8rem; color:var(--text-muted); white-space:nowrap; }
</style>
