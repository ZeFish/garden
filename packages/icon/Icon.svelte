<script>
	import { normalizeIcon } from "./normalize.js";
	import { tokens } from "./tokens.js";
	import config from "virtual:stnd/config";

	let { icon = "", width = "1.2em", height = "1.2em", class: className = "", ...props } = $props();

	const appTokens = config?.icon?.tokens ?? {};
	const tokenMap = { ...tokens, ...appTokens };
	const library = config?.icon?.library ?? "";

	let resolved = $derived(normalizeIcon(icon, tokenMap, library));

	let src = $derived(() => {
		if (!resolved || !resolved.includes(":")) return null;
		const colonIdx = resolved.indexOf(":");
		const prefix = resolved.substring(0, colonIdx);
		const name = resolved.substring(colonIdx + 1);
		return `/icons/${prefix}/${name}.svg`;
	});
</script>

{#if src()}
	<span class="stnd-icon {className}">
		<img
			src={src()}
			{width}
			{height}
			role="img"
			aria-hidden="true"
			alt=""
			{...props}
		/>
	</span>
{/if}
