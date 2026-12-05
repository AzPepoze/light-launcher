<script lang="ts">
	import SettingRow from "@components/shared/SettingRow.svelte";
	import Switch from "@components/shared/Switch.svelte";

	let {
		title,
		help,
		icon,
		checked,
		disabled = false,
		onChange
	}: {
		title: string;
		help?: string;
		icon?: string;
		checked: boolean;
		disabled?: boolean;
		onChange: (enabled: boolean) => void;
	} = $props();
</script>

<SettingRow {title} {help} {icon}>
	<Switch {checked} {disabled} {onChange}>{checked ? "On" : "Off"}</Switch>
</SettingRow>
