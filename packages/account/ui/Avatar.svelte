
<script>
  /**
   * Standard Avatar -- A premium, reusable avatar component.
   * Handles:
   * 1. Profile Image (src)
   * 2. Artistic "Standard" Fallback (generative pattern)
   * 3. Initials
   */
  let {
    src = null,
    name = "",
    email = "",
    size = "var(--space)",
    border = false,
    shadow = false,
  } = $props();

  // Safe modulo -- always returns positive
  const mod = (n, m) => ((n % m) + m) % m;

  // Simple hash for determinism
  function hashCode(str) {
    let hash = 0;
    const s = str || "default";
    for (let i = 0; i < s.length; i++) {
      hash = (hash << 5) - hash + s.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  // Generate a premium OKLCH color palette based on hash
  function getStandardColors(seed) {
    const hash = hashCode(seed);
    const hue = hash % 360;

    return [
      `oklch(70% 0.12 ${mod(hue, 360)})`,        // Base
      `oklch(85% 0.15 ${mod(hue + 40, 360)})`,   // Accent 1 -- triadic shift
      `oklch(60% 0.20 ${mod(hue - 30, 360)})`,   // Accent 2 -- ✅ safe negative hue
      `oklch(95% 0.05 ${mod(hue, 360)})`,         // Highlight
    ];
  }

  const seed = $derived(name || email || "guest");
  const colors = $derived(getStandardColors(seed));
  const initial = $derived(
    (name || email || "?")
      .split(/[ @._-]/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
  );

  const hash = $derived(hashCode(seed));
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
    <div class="avatar-art">
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <defs>
          <!-- Grain overlay -->
          <filter id="grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.65"
              numOctaves="3"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncR type="linear" slope="0.1" />
              <feFuncG type="linear" slope="0.1" />
              <feFuncB type="linear" slope="0.1" />
            </feComponentTransfer>
            <feBlend mode="overlay" in2="SourceGraphic" />
          </filter>

          <!-- Soft blob blur -->
          <filter id="blob-blur">
            <feGaussianBlur stdDeviation="10" />
          </filter>
        </defs>

        <!-- Background -->
        <rect width="100" height="100" fill={colors[0]} />

        <!-- Organic Blobs -- now soft and glowy ✨ -->
        <circle
          cx={20 + (hash % 60)}
          cy={20 + ((hash >> 2) % 60)}
          r={40 + (hash % 30)}
          fill={colors[1]}
          opacity="0.75"
          filter="url(#blob-blur)"
        />
        <circle
          cx={80 - (hash % 50)}
          cy={80 - ((hash >> 4) % 50)}
          r={30 + (hash % 40)}
          fill={colors[2]}
          opacity="0.65"
          filter="url(#blob-blur)"
        />

        <!-- Grain Overlay -->
        <rect
          width="100"
          height="100"
          fill="transparent"
          filter="url(#grain)"
          opacity="0.3"
        />
      </svg>

      <span class="initials">{initial}</span>
    </div>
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
    outline: 2px solid oklch(100% 0 0 / 0.3);
    outline-offset: -2px;
  }

  .has-shadow {
    box-shadow: 0 2px 8px oklch(0% 0 0 / 0.25);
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

  .avatar-art {
    width: 100%;
    height: 100%;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: saturate(1.5) contrast(1.1); /* 👈 vivid + crisp to compensate blur */
  }

  .initials {
    position: relative;
    z-index: 1;
    font-size: calc(var(--avatar-size) * 0.35);
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--color-on-accent);
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.3); /* 👈 slightly stronger for legibility */
    font-family: var(--font-interface);
  }
</style>