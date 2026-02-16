<script>
	import Iconify from "@iconify/svelte";
	import { normalizeIcon } from "./icons/normalize.js";

	let { icon = "", width = "1.2em", height = "1.2em", ...props } = $props();

	let iconName = $derived(normalizeIcon(icon));
</script>

{#if iconName}
	<Iconify icon={iconName} {width} {height} {...props} />
{/if}
