<!--
  ArtButton.svelte — Button with generative art background.

  Art intensity responds to hover and press states.
  Reads identity from context.

  Usage:
    <ArtButton field="save" onclick={handleSave}>Save ✨</ArtButton>
-->
<script>
  import { getContext } from "svelte";
  import GenerativeArt from "./GenerativeArt.svelte";

  const getIdentity = getContext("identity");

  let {
    field = "button",
    onclick = null,
    disabled = false,
    intensity = 0.5,
    children,
  } = $props();

  const id = $derived(getIdentity());
  let hovered = $state(false);
  let pressed = $state(false);
</script>

<button type="button"
  class="art-btn"
  class:hovered
  class:pressed
  {disabled}
  {onclick}
  onpointerenter={() => (hovered = true)}
  onpointerleave={() => {
    hovered = false;
    pressed = false;
  }}
  onpointerdown={() => (pressed = true)}
  onpointerup={() => (pressed = false)}
  style:--intensity={pressed ? 1 : hovered ? 0.75 : intensity}
>
  <GenerativeArt seed={id.seed(field)} variant={id.signatureStyle} resolution={200} grain={false}>
    <span class="label">{@render children()}</span>
  </GenerativeArt>
</button>

<style>
  .art-btn {
    border: none;
    border-radius: var(--radius-lg);
    overflow: hidden;
    padding: 0;
    cursor: pointer;
    height: 48px;
    min-width: 120px;
    position: relative;
    transition: transform 0.15s, box-shadow 0.3s;
  }

  .art-btn :global(.generative-art) {
    height: 100%;
  }

  .art-btn :global(.canvas-layer) {
    opacity: var(--intensity);
    transition: opacity 0.3s ease;
  }

  .art-btn.hovered {
    transform: translateY(-1px);
    box-shadow: 0 4px 20px var(--identity-glow);
  }

  .art-btn.pressed {
    transform: scale(0.97);
  }

  .art-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
  }

  .label {
    font-size: 15px;
    font-weight: 600;
    color: white;
    text-shadow: 0 1px 3px var(--color-shadow);
    padding: 0 var(--space);
    font-family: var(--font-interface);
    letter-spacing: 0.01em;
  }
</style>
