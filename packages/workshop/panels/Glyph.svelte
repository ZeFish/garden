<script>
  /**
   * @component Glyph
   * @description The few glyphs the Workshop needs, inline, so there is nothing to fetch and
   * nothing to resolve. Paths are Phosphor (256 box, filled) and Lucide (24 box,
   * stroked).
   *
   * @property {string} name - The glyph: "anvil", "layout", "info"…
   * @property {string} [size] - Width and height. Defaults to "1.15em".
   */
    let { name, size = "1.15em" } = $props();

  const GLYPHS = {
    anvil: {
      box: 24,
      stroke: true,
      d: "M7 10H6a4 4 0 0 1-4-4a1 1 0 0 1 1-1h4m0 0a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1a7 7 0 0 1-7 7H8a1 1 0 0 1-1-1zm2 7v5m6-5v5M5 20a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1",
    },
    layout: {
      box: 24,
      stroke: true,
      d: "M4 3h16a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM4 14h7a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zM17 14h3a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z",
    },
    info: {
      box: 256,
      d: "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm16-40a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176ZM112,84a12,12,0,1,1,12,12A12,12,0,0,1,112,84Z",
    },
    type: {
      box: 256,
      d: "M208,56V88a8,8,0,0,1-16,0V64H136V192h24a8,8,0,0,1,0,16H96a8,8,0,0,1,0-16h24V64H64V88a8,8,0,0,1-16,0V56a8,8,0,0,1,8-8H200A8,8,0,0,1,208,56Z",
    },
    palette: {
      box: 256,
      d: "M128,24a104,104,0,0,0,0,208c14.28,0,24-11.72,24-24a24.16,24.16,0,0,0-5.71-15.42,2.83,2.83,0,0,1-.53-.78c-2.48-4.22-3.76-8.52-3.76-12.8,0-13.23,10.77-24,24-24h18a48.05,48.05,0,0,0,48-48C232,58.83,185.38,24,128,24Zm0,192c-48.52,0-88-39.48-88-88s39.48-88,88-88,88,32.24,88,72a32,32,0,0,1-32,32H166c-22.06,0-40,17.94-40,40,0,7.1,2.16,14.26,6.23,20.73a8.12,8.12,0,0,1,1.77,5.27C134,213.28,131.28,216,128,216Z",
    },
  };
  const glyph = $derived(GLYPHS[name]);
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="0 0 {glyph.box} {glyph.box}"
  width={size}
  height={size}
  fill={glyph.stroke ? "none" : "currentColor"}
  stroke={glyph.stroke ? "currentColor" : undefined}
  stroke-width={glyph.stroke ? 2 : undefined}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={glyph.d} />
</svg>
