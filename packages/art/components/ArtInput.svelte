<script>
  /**
   * @component ArtInput
   * @description A text input with a generative art background that fades in on focus. Each
   * field gets its own art from its `field` name, in the identity of the nearest
   * `IdentityProvider`. The text is light over the art in any theme; override it
   * with the `--art-ink` custom property.
   *
   * @property {string} [field] - Names the field; each name gets its own art. Defaults to
   *   "input".
   * @property {string} [value] - The value. Bindable.
   * @property {string} [placeholder] - Placeholder text.
   * @property {string} [type] - The input type. Defaults to "text".
   * @property {number} [intensity] - How strong the art is at rest, from 0 to 1. Defaults to
   *   0.25.
   *
   * @example svelte
   * <ArtInput field="email" type="email" placeholder="your@email.com" bind:value={email} />
   */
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
