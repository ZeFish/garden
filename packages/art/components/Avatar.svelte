<!--
  Avatar.svelte — Procedural Identity-Aware Avatar Component (@stnd/art)

  Deterministic, zero-dependency SVG generator powered by Garden OKLCH color science.
  Falls back gracefully if image src fails to load or is not provided.
  Works in SSR (Astro / Svelte) without client canvas or p5 overhead.

  Usage:
    <Avatar name="alice" size="48px" />
    <Avatar seed="bob@example.com" variant="aura" border shadow />
    <Avatar src="/photo.jpg" name="Charlie" size="3rem" />
-->
<script>
  import { getContext } from "svelte";
  import { generateAvatarData } from "../lib/avatar.js";

  // Context reader (if wrapped by IdentityProvider)
  const getIdentity = getContext("identity") ?? null;

  let {
    src = null,
    name = "",
    username = "",
    email = "",
    seed = null,
    variant = "auto",
    size = "var(--space-12, 48px)",
    showInitials = false,
    border = false,
    shadow = false,
    class: className = "",
  } = $props();

  let imgError = $state(false);

  // Compute effective seed
  const effectiveSeed = $derived.by(() => {
    if (seed) return seed;
    if (getIdentity) {
      try {
        const id = getIdentity();
        if (id?.username) return id.seed ? id.seed("avatar") : id.username;
      } catch (e) {
        // fail-safe fallback
      }
    }
    return username || name || email || "guest";
  });

  // Compute initials
  const initials = $derived.by(() => {
    const raw = name || username || (getIdentity ? getIdentity()?.username : "") || email || "?";
    return raw
      .split(/[ @._-]/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  });

  // Generate procedural SVG data
  const avatarData = $derived(
    generateAvatarData({
      seed: effectiveSeed,
      variant,
      initials,
      showInitials,
      size: 128,
    }),
  );

  // Normalize size CSS string
  const cssSize = $derived(
    typeof size === "number" ? `${size}px` : size,
  );
</script>

<div
  class="stnd-avatar {className}"
  style:--avatar-size={cssSize}
  class:has-border={border}
  class:has-shadow={shadow}
  title={name || username || email || "Avatar"}
>
  {#if src && !imgError}
    <img
      {src}
      alt={name || username || "Avatar"}
      loading="lazy"
      onerror={() => (imgError = true)}
    />
  {:else}
    {@html avatarData.svg}
  {/if}
</div>

<style>
  .stnd-avatar {
    width: var(--avatar-size);
    height: var(--avatar-size);
    border-radius: 50%;
    overflow: hidden;
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--color-surface, #1e1e1e);
    flex-shrink: 0;
    user-select: none;
    line-height: 0;
  }

  .stnd-avatar :global(svg) {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    display: block;
  }

  .has-border {
    outline: 2px solid var(--identity-primary, var(--color-accent, oklch(70% 0.15 140)));
    outline-offset: -2px;
  }

  .has-shadow {
    box-shadow: 0 4px 14px var(--identity-glow, rgba(0, 0, 0, 0.2));
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    border-radius: 50%;
    transition: filter 0.2s ease;
  }

  img:hover {
    filter: brightness(1.05);
  }
</style>
