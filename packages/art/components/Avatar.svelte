<!--
  Avatar.svelte — Identity-aware avatar component.

  Uses GenerativeArt as its visual engine.
  Reads identity from IdentityProvider context.
  Falls back to image if src is provided.

  Usage:
    <Avatar size={64} border shadow />
    <Avatar src="/photo.jpg" size={48} />
-->
<script>
  import { getContext } from "svelte";
  import GenerativeArt from "./GenerativeArt.svelte";

  const getIdentity = getContext("identity");

  let { src = null, size = 128, border = false, shadow = false } = $props();

  const id = $derived(getIdentity());

  const initial = $derived(
    id.username
      .split(/[ @._-]/)
      .filter(Boolean)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
  );
</script>

<div
  class="avatar"
  style:--size="{size}px"
  class:has-border={border}
  class:has-shadow={shadow}
>
  {#if src}
    <img {src} alt={id.username} loading="lazy" />
  {:else}
    <GenerativeArt
      seed={id.seed("avatar")}
      variant={id.signatureStyle}
      resolution={200}
    >
      <span class="initials">{initial}</span>
    </GenerativeArt>
  {/if}
</div>

<style>
  .avatar {
    width: var(--size);
    height: var(--size);
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
  }

  .has-border {
    outline: 2px solid var(--identity-primary);
    outline-offset: -2px;
  }

  .has-shadow {
    box-shadow: 0 2px 12px var(--identity-glow);
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .initials {
    font-size: calc(var(--size) * 0.35);
    font-weight: var(--font-weight-header);
    color: var(--color-background);
    text-shadow: var(--shadow-inset);
    font-family: var(--font-interface);
    pointer-events: none;
  }
</style>
