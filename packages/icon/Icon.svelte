<script>
  /**
   * @component Icon
   * @description The reactive icon. It resolves `icon` through the same token table as
   * `Icon.astro`, shows an embedded SVG when it has one and otherwise fetches
   * `/icons/{prefix}/{name}.svg`. A response that is not an SVG (an SPA fallback
   * answering a missing file with its own page) is refused, so it never injects a
   * page into the document. The glyph takes `currentColor`.
   *
   * @property {string} [icon] - `prefix:name` or a short token.
   * @property {string} [name] - Alias of `icon`.
   * @property {string | number} [size] - Sets width and height together; a bare number is
   *   pixels.
   * @property {string} [width] - Width. Defaults to "1em".
   * @property {string} [height] - Height. Defaults to "1em".
   * @property {string} [class] - Extra classes on the icon.
   *
   * @example svelte
   * <Icon icon="ph:house" size="1.5em" />
   */
  import { normalizeIcon } from "./normalize.js";
  import { tokens } from "./tokens.js";
  import { embeddedIcons } from "./embedded.js";
  import config from "virtual:stnd/config";

  let {
    icon = "",
    name = "",
    size = undefined,
    width = "1em",
    height = "1em",
    class: className = "",
    ...props
  } = $props();

  const appTokens = config?.icon?.tokens ?? {};
  const tokenMap = { ...tokens, ...appTokens };
  const library = config?.icon?.library ?? "";

  let resolved = $derived(normalizeIcon(icon || name, tokenMap, library));

  let src = $derived.by(() => {
    if (!resolved || !resolved.includes(":")) return null;
    const colonIdx = resolved.indexOf(":");
    const prefix = resolved.substring(0, colonIdx);
    const iconName = resolved.substring(colonIdx + 1);
    return `/icons/${prefix}/${iconName}.svg`;
  });

  function formatDimension(dim) {
    if (dim == null) return "1em";
    const s = String(dim).trim();
    if (/^\d+(\.\d+)?$/.test(s)) {
      return `${s}px`;
    }
    return s;
  }

  let formattedWidth = $derived(formatDimension(size ?? width));
  let formattedHeight = $derived(formatDimension(size ?? height));

  let fetchedSvg = $state(null);
  let svgContent = $derived(
    (resolved && embeddedIcons[resolved]) ? embeddedIcons[resolved] : fetchedSvg
  );

  $effect(() => {
    if (resolved && embeddedIcons[resolved]) {
      fetchedSvg = null;
      return;
    }
    const currentSrc = src;
    if (!currentSrc) {
      fetchedSvg = null;
      return;
    }

    let isCancelled = false;

    fetch(currentSrc)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load SVG: ${res.statusText}`);
        return res.text();
      })
      .then((text) => {
        if (!isCancelled) {
          // An app with an SPA fallback answers a missing icon with its own
          // index.html and a 200, so `res.ok` proves nothing. Injecting that
          // page via {@html} drops its <link rel="stylesheet"> into the
          // document — a second copy of the app CSS, last in tree order, that
          // re-asserts the framework defaults over the active theme for as
          // long as the icon is mounted (Reveal's photo menu, 2026-09-30).
          if (!/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(text)) {
            throw new Error(`Not an SVG: ${currentSrc}`);
          }
          // Ensure SVG scales properly by injecting a viewBox if missing
          if (!text.includes("viewBox=")) {
            const widthMatch = text.match(/<svg[^>]*\swidth="([^"]+)"/);
            const heightMatch = text.match(/<svg[^>]*\sheight="([^"]+)"/);
            if (widthMatch && heightMatch) {
              const w = parseFloat(widthMatch[1]);
              const h = parseFloat(heightMatch[1]);
              if (!isNaN(w) && !isNaN(h)) {
                text = text.replace("<svg", `<svg viewBox="0 0 ${w} ${h}"`);
              }
            }
          }
          fetchedSvg = text;
        }
      })
      .catch((err) => {
        console.error(err);
        if (!isCancelled) {
          fetchedSvg = null;
        }
      });

    return () => {
      isCancelled = true;
    };
  });
</script>

{#if svgContent}
  <span
    class="stnd-icon {className}"
    style="display: inline-flex; width:{formattedWidth}; height:{formattedHeight}; align-items: center; justify-content: center;"
    role="img"
    aria-hidden="true"
    {...props}
  >
    {@html svgContent}
  </span>
{:else if src}
  <img
    {src}
    style="width:{formattedWidth};height:{formattedHeight};"
    class="stnd-icon {className}"
    aria-hidden="true"
    alt=""
    {...props}
  />
{/if}

<style>
  span.stnd-icon :global(svg) {
    width: 100%;
    height: 100%;
    max-width: 100%;
    max-height: 100%;
    display: block;
  }
</style>
