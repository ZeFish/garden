<script>
  /**
   * @component Avatar (art)
   * @description The procedural, identity-aware avatar of `@stnd/art`: a deterministic SVG
   * generator driven by the Garden OKLCH colour science, with no canvas and no
   * dependencies, so it renders on the server as well. It falls back to the
   * procedural drawing if `src` is missing or fails to load, and reads the
   * identity from an `IdentityProvider` when there is one.
   *
   * @property {string | null} [src] - An image URL. When it is missing or fails to load, the
   *   procedural avatar takes its place.
   * @property {string} [name] - The name the avatar is drawn from.
   * @property {string} [username] - Used when `name` is empty.
   * @property {string} [email] - Used when neither name nor username is given.
   * @property {string | null} [seed] - Overrides what the avatar is drawn from.
   * @property {string} [size] - Any CSS length, a token such as `var(--space-12)` included.
   * @property {string} [variant] - The procedural style. "auto" picks one from the seed.
   * @property {boolean} [showInitials] - Draw the initials over the art.
   * @property {boolean} [border] - Draw a ring around it.
   * @property {boolean} [shadow] - Cast a shadow.
   * @property {string} [class] - Extra classes.
   *
   * @example svelte
   * <Avatar name="alice" size="48px" />
   * <Avatar seed="bob@example.com" variant="aura" border shadow />
   * <Avatar src="/photo.jpg" name="Charlie" size="3rem" />
   */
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
    background: var(--color-surface);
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
    outline: 2px solid var(--identity-primary, var(--color-accent));
    outline-offset: -2px;
  }

  .has-shadow {
    box-shadow: 0 4px 14px var(--identity-glow, var(--color-shadow));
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
