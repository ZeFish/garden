<script>
	import Iconify from "@iconify/svelte";
	import { normalizeIcon } from "./normalize.js";
	import { tokens } from "./tokens.js";
	import config from "virtual:stnd/config";

	let { icon = "", width = "1.2em", height = "1.2em", ...props } = $props();

	const appTokens = config?.icon?.tokens ?? {};
	const tokenMap = { ...tokens, ...appTokens };
	const library = config?.icon?.library ?? "";

	let iconName = $derived(normalizeIcon(icon, tokenMap, library));
</script>

{#if iconName}
	<Iconify icon={iconName} {width} {height} {...props} />
{/if}
