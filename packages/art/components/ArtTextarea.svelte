<script>
  /**
   * @component ArtTextarea
   * @description A textarea with a generative art background that fades in on focus. Each field
   * gets its own art from its `field` name, in the identity of the nearest
   * `IdentityProvider`. The text is light over the art in any theme; override it
   * with the `--art-ink` custom property.
   *
   * @property {string} [field] - Names the field; each name gets its own art. Defaults to
   *   "textarea".
   * @property {string} [value] - The value. Bindable.
   * @property {string} [placeholder] - Placeholder text.
   * @property {number} [intensity] - How strong the art is at rest, from 0 to 1. Defaults to
   *   0.2.
   * @property {number} [rows] - Visible rows. Defaults to 4.
   *
   * @example svelte
   * <ArtTextarea field="bio" placeholder="About you…" bind:value={bio} />
   */
  import { getContext } from "svelte";
  import GenerativeArt from "./GenerativeArt.svelte";

  const getIdentity = getContext("identity");

  let {
    field = "textarea",
    value = $bindable(""),
    placeholder = "",
    intensity = 0.2,
    rows = 4,
  } = $props();

  const id = $derived(getIdentity());
  let focused = $state(false);
</script>

<div
  class="art-textarea"
  class:focused
  style:--intensity={focused ? intensity * 2.5 : intensity}
>
  <GenerativeArt seed={id.seed(field)} variant={id.signatureStyle} resolution={400} grain={false}>
    <textarea
      bind:value
      {placeholder}
      {rows}
      onfocus={() => (focused = true)}
      onblur={() => (focused = false)}
    ></textarea>
  </GenerativeArt>
</div>

<style>
  .art-textarea {
    border-radius: var(--radius-lg);
    overflow: hidden;
    outline: 2px solid transparent;
    transition: all 0.3s;
  }

  .art-textarea.focused {
    outline-color: var(--identity-primary);
    box-shadow: 0 0 24px var(--identity-glow);
  }

  .art-textarea :global(.canvas-layer) {
    opacity: var(--intensity);
    transition: opacity 0.4s ease;
  }

  textarea {
    width: 100%;
    height: 100%;
    background: transparent;
    border: none;
    outline: none;
    padding: var(--space-d2) var(--space-d2);
    font-size: 15px;
    /* Over the generated art the text is light, whatever the theme: `--art-ink` is this component's own to override. */
    color: var(--art-ink, white);
    font-family: var(--font-interface);
    resize: vertical;
    position: relative;
    z-index: var(--z-base);
  }

  textarea::placeholder {
    color: color-mix(in oklch, var(--art-ink, white) 55%, transparent);
  }
</style>
