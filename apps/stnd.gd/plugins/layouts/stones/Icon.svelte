<script>
  /**
   * STANDARD GARDEN ICON COMPONENT
   * Centralized icon wrapper using @iconify/svelte with on-demand loading.
   *
   * Architecture:
   * - Uses Iconify API for dynamic icon loading (no bundling)
   * - Falls back to embedded SVG for critical icons
   * - Respects Standard Garden design philosophy
   *
   * Usage:
   *   <Icon icon="ph:user" />
   *   <Icon icon={ICONS.action.save} />
   *   <Icon icon="ph:spinner" class="spin" />
   */

  import IconifyIcon from "@iconify/svelte";
  import { getIconName, EMOJI_TO_SVG } from "./icons.js";

  // Props
  let { icon = "", class: className = "", ...restProps } = $props();

  // Resolve icon name (supports both direct names and token lookups)
  const resolvedIcon = $derived(getIconName(icon));

  // Check if this is an embedded SVG emoji icon
  const isEmbeddedSvg = $derived(EMOJI_TO_SVG[resolvedIcon]);
</script>

{#if isEmbeddedSvg}
  <!-- Embedded SVG for emoji icons (no network request) -->
  <!-- SAFETY: Using {@html} here is safe because EMOJI_TO_SVG is a statically
       defined constant with hardcoded SVG paths from @iconify-json/ph package.
       No user input or dynamic content is involved. -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="1em"
    height="1em"
    viewBox="0 0 256 256"
    class="icon-svg {className}"
    {...restProps}
  >
    {@html isEmbeddedSvg}
  </svg>
{:else}
  <!-- Iconify component with on-demand loading -->
  <IconifyIcon icon={resolvedIcon} class={className} {...restProps} />
{/if}

<style>
  /* Ensure icons inherit color and size from parent */
  /* Only target our specific icon SVGs, not all SVGs on the page */
  :global(.icon-svg),
  :global(.iconify) {
    display: inline-block;
    vertical-align: middle;
    width: 1em;
    height: 1em;
  }

  .spin {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }
</style>
