<!--
  ArtInput.svelte — Input with generative art background.

  Art fades in on focus. Reads identity from context.
  Each field gets its own unique art from its `field` name.

  Usage:
    <ArtInput field="email" type="email" placeholder="your@email.com" bind:value={email} />
-->
<script>
  import { getContext } from "svelte";
  import GenerativeArt from "./GenerativeArt.svelte";

  const getIdentity = getContext("identity");

  let {
    field = "input",
    value = $bindable(""),
    placeholder = "",
    type = "text",
    intensity = 0.25,
    ...rest
  } = $props();

  const id = $derived(getIdentity());
  let focused = $state(false);
</script>

<div
  class="art-input"
  class:focused
  style:--intensity={focused ? Math.min(intensity * 2.5, 1) : intensity}
>
  <GenerativeArt seed={id.seed(field)} variant={id.signatureStyle} resolution={256} grain={false}>
    <input
      {type}
      {placeholder}
      bind:value
      onfocus={() => (focused = true)}
      onblur={() => (focused = false)}
      {...rest}
    />
  </GenerativeArt>
</div>

<style>
  .art-input {
    border-radius: var(--radius-lg);
    overflow: hidden;
    height: 48px;
    outline: 2px solid transparent;
    transition: all 0.3s;
  }

  .art-input.focused {
    outline-color: var(--identity-primary);
    box-shadow: 0 0 20px var(--identity-glow);
  }

  .art-input :global(.canvas-layer) {
    opacity: var(--intensity);
    transition: opacity 0.4s ease;
  }

  input {
    width: 100%;
    height: 100%;
    background: transparent;
    border: none;
    outline: none;
    padding: 0 var(--space-d2);
    font-size: 16px;
    /* Over the generated art the text is light, whatever the theme: `--art-ink` is this component's own to override. */
    color: var(--art-ink, white);
    font-family: var(--font-interface);
    position: relative;
    z-index: var(--z-base);
  }

  input::placeholder {
    color: color-mix(in oklch, var(--art-ink, white) 55%, transparent);
  }
</style>
