<script>
	/**
	 * Lottie.svelte — Reactive Lottie animation component
	 *
	 * Renders a dotlottie-player web component. The animation JSON is served
	 * from /lottie/{name}.json (copied to dist/lottie/ at build time).
	 *
	 * Usage:
	 *   <Lottie name="loading" />
	 *   <Lottie name="confetti" loop={false} autoplay width="200px" />
	 */
	import { onMount } from "svelte";

	let {
		name = "",
		autoplay = true,
		loop = true,
		width = "100%",
		height = "100%",
		class: className = "",
		...props
	} = $props();

	let src = $derived(`/lottie/${name}.json`);

	onMount(() => {
		if (!customElements.get("dotlottie-player")) {
			import("https://cdn.jsdelivr.net/npm/@dotlottie/player-component@latest/dist/dotlottie-player.mjs");
		}
	});
</script>

{#if name}
	<dotlottie-player
		{src}
		autoplay={autoplay ? "" : undefined}
		loop={loop ? "" : undefined}
		style="width:{width};height:{height};"
		class="stnd-lottie {className}"
		{...props}
	/>
{/if}
