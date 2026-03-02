<script>
  /**
   * Standard Avatar — A premium, reusable avatar component.
   * Handles:
   * 1. Profile Image (src)
   * 2. Generative Art Fallback (via @stnd/art)
   * 3. Initials overlay
   *
   * When used inside an <IdentityProvider>, it auto-reads
   * the user's visual identity. Otherwise, falls back to
   * name/email props as the seed.
   */
  import { getContext } from "svelte";
  import GenerativeArt from "@stnd/art/components/GenerativeArt.svelte";
  import { hashCode } from "@stnd/art/lib/seed.js";
  import { all as allStyles } from "@stnd/art/lib/styles/index.js";

  let {
    src = null,
    name = "",
    email = "",
    size = "var(--space-12)",
    border = false,
    shadow = false,
  } = $props();

  // Try to read identity from context (IdentityProvider)
  // Falls back to local seed derivation if not wrapped
  const getIdentity = getContext("identity") ?? null;

  const localSeed = $derived(name || email || "guest");
  const localHash = $derived(hashCode(localSeed));
  const localStyle = $derived(allStyles[localHash % allStyles.length].name);

  // Use identity context if available, otherwise derive locally
  const seed = $derived(
    getIdentity ? getIdentity().seed("avatar") : localSeed,
  );
  const style = $derived(
    getIdentity ? getIdentity().signatureStyle : localStyle,
  );

  const initial = $derived(
    (name || (getIdentity ? getIdentity().username : "") || email || "?")
      .split(/[ @._-]/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
  );
</script>

<div
  class="stnd-avatar"
  style:--avatar-size={size}
  class:has-border={border}
  class:has-shadow={shadow}
>
  {#if src}
    <img {src} alt={name || "User Avatar"} loading="lazy" />
  {:else}
    <GenerativeArt {seed} variant={style} resolution={200}>
      <span class="initials">{initial}</span>
    </GenerativeArt>
  {/if}
</div>

<style>
  .stnd-avatar {
    width: var(--avatar-size);
    height: var(--avatar-size);
    border-radius: 50%;
    overflow: hidden;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--color-background);
    flex-shrink: 0;
  }

  .has-border {
    outline: 2px solid var(--identity-primary, oklch(100% 0 0 / 0.3));
    outline-offset: -2px;
  }

  .has-shadow {
    box-shadow: 0 2px 12px var(--identity-glow, oklch(0% 0 0 / 0.25));
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: saturate(0.9);
    display: block;
  }

  img:hover {
    filter: saturate(1);
  }

  .initials {
    font-size: calc(var(--avatar-size) * 0.35);
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--color-on-accent, white);
    text-shadow:
      0 1px 4px rgba(0, 0, 0, 0.4),
      0 0 12px rgba(0, 0, 0, 0.15);
    font-family: var(--font-interface);
    pointer-events: none;
  }
</style>
