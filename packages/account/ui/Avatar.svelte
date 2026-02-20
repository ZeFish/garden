<script>
    /**
     * Standard Avatar — A premium, reusable avatar component.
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

        // We create a harmonious triadic/analogous range in OKLCH
        return [
            `oklch(70% 0.12 ${hue})`, // Base
            `oklch(85% 0.15 ${(hue + 40) % 360})`, // Accent 1
            `oklch(60% 0.2 ${(hue - 30) % 360})`, // Accent 2
            `oklch(95% 0.05 ${hue})`, // Highlight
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
                </defs>

                <!-- Background -->
                <rect width="100" height="100" fill={colors[0]} />

                <!-- Organic Blobs -->
                <circle
                    cx={20 + (hash % 60)}
                    cy={20 + ((hash >> 2) % 60)}
                    r={40 + (hash % 30)}
                    fill={colors[1]}
                    opacity="0.6"
                />
                <circle
                    cx={80 - (hash % 50)}
                    cy={80 - ((hash >> 4) % 50)}
                    r={30 + (hash % 40)}
                    fill={colors[2]}
                    opacity="0.5"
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
        box-shadow: var(--shadow), var(--shadow-ring);
    }

    .stnd-avatar.has-border {
        border: 1px solid var(--color-border, rgba(0, 0, 0, 0.1));
    }

    .stnd-avatar.has-shadow {
        box-shadow: var(--shadow-sm, 0 2px 4px rgba(0, 0, 0, 0.05));
    }

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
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
        filter: saturate(1.2);
    }

    .initials {
        position: relative;
        z-index: 1;
        font-size: calc(var(--avatar-size) * 0.35);
        font-weight: 700;
        letter-spacing: -0.02em;
        color: white;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
        font-family: var(--font-interface, sans-serif);
    }
</style>
