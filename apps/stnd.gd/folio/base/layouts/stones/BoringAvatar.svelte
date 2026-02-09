<script>
  /**
   * BoringAvatar - Gradient avatar generator
   * Based on https://github.com/boringdesigners/boring-avatars
   * Generates deterministic gradient avatars from a name/ID
   */

  let { name, size = 80, square = false } = $props();

  // Simple hash function to generate consistent colors from name
  function hashCode(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  // Generate colors from hash
  function getColors(name) {
    const hash = hashCode(name || "default");
    const colors = [];
    
    // Generate 5 colors with varying hue but similar saturation/lightness
    for (let i = 0; i < 5; i++) {
      const hue = ((hash + i * 70) % 360);
      const saturation = 60 + ((hash + i * 13) % 20);
      const lightness = 50 + ((hash + i * 17) % 20);
      colors.push(`hsl(${hue}, ${saturation}%, ${lightness}%)`);
    }
    
    return colors;
  }

  // Generate gradient stops
  function getGradientStops(colors) {
    return colors.map((color, i) => {
      const offset = (i / (colors.length - 1)) * 100;
      return { color, offset };
    });
  }

  let colors = $derived(getColors(name));
  let gradientStops = $derived(getGradientStops(colors));
  let maskId = $derived(`mask-${hashCode(name || "default")}`);
  let gradientId = $derived(`gradient-${hashCode(name || "default")}`);
</script>

<svg
  viewBox="0 0 80 80"
  fill="none"
  role="img"
  xmlns="http://www.w3.org/2000/svg"
  width={size}
  height={size}
  class="boring-avatar"
  style:border-radius={square ? '0' : '50%'}
>
  <title>{name || 'Avatar'}</title>
  <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="80" height="80">
    <rect width="80" height="80" rx={square ? '0' : '80'} fill="#FFFFFF" />
  </mask>
  <g mask={`url(#${maskId})`}>
    <rect width="80" height="80" fill={colors[0]} />
    <rect
      x="0"
      y="0"
      width="80"
      height="80"
      transform={`translate(${hashCode(name + '1') % 40 - 20} ${hashCode(name + '2') % 40 - 20}) rotate(${hashCode(name + '3') % 360} 40 40) scale(${1 + (hashCode(name + '4') % 50) / 100})`}
      fill={`url(#${gradientId})`}
      rx={square ? '0' : '80'}
    />
  </g>
  <defs>
    <linearGradient id={gradientId} gradientTransform={`rotate(${hashCode(name + '5') % 360})`}>
      {#each gradientStops as stop}
        <stop offset={`${stop.offset}%`} stop-color={stop.color} />
      {/each}
    </linearGradient>
  </defs>
</svg>

<style>
  .boring-avatar {
    display: block;
  }
</style>
