<script>
  /**
   * @component Lottie
   * @description The reactive Lottie animation: a `dotlottie-player` web component fed from
   * `/lottie/{name}.json` (copied to `dist/lottie/` at build time). It renders
   * nothing until it has a `name`.
   *
   * @property {string} name - The animation: the file name under `/lottie/`, without `.json`.
   * @property {boolean} [autoplay] - Start playing on load. Defaults to true.
   * @property {boolean} [loop] - Loop the animation. Defaults to true.
   * @property {string} [width] - Width. Defaults to "100%".
   * @property {string} [height] - Height. Defaults to "100%".
   * @property {string} [class] - Extra classes.
   *
   * @example svelte
   * <Lottie name="loading" loop={false} width="200px" />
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
