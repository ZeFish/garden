<script>
  import { normalizeIcon } from "./normalize.js";
  import { tokens } from "./tokens.js";
  import config from "virtual:stnd/config";

  let {
    icon = "",
    width = "100%",
    height = "100%",
    class: className = "",
    ...props
  } = $props();

  const appTokens = config?.icon?.tokens ?? {};
  const tokenMap = { ...tokens, ...appTokens };
  const library = config?.icon?.library ?? "";

  let resolved = $derived(normalizeIcon(icon, tokenMap, library));

  let src = $derived.by(() => {
    if (!resolved || !resolved.includes(":")) return null;
    const colonIdx = resolved.indexOf(":");
    const prefix = resolved.substring(0, colonIdx);
    const name = resolved.substring(colonIdx + 1);
    return `/icons/${prefix}/${name}.svg`;
  });

  let svgContent = $state(null);

  $effect(() => {
    const currentSrc = src;
    if (!currentSrc) {
      svgContent = null;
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
          svgContent = text;
        }
      })
      .catch((err) => {
        console.error(err);
        if (!isCancelled) {
          svgContent = null;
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
    style="display: inline-flex; width:{width}; height:{height}; align-items: center; justify-content: center;"
    role="img"
    aria-hidden="true"
    {...props}
  >
    {@html svgContent}
  </span>
{:else if src}
  <img
    {src}
    style="width:{width};height:{height};"
    class="stnd-icon {className}"
    role="img"
    aria-hidden="true"
    alt=""
    {...props}
  />
{/if}

<style>
  span.stnd-icon :global(svg) {
    width: 100% !important;
    height: 100% !important;
    max-width: 100% !important;
    max-height: 100% !important;
    fill: currentColor;
    display: block;
  }
</style>
