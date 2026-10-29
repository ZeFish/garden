<script>
  /**
   * @component GenerativeArt
   * @description The Art Lab: a pure generative canvas from a seed, with no opinion about
   * shape, size or context. Seed in, canvas out; layer HTML on top through the
   * default snippet. The `strategy` decides how the seed becomes a picture (a
   * hash, a number that moves, or a blend of two seeds).
   *
   * @property {string | number | { a: string, b: string, blend: number }} [seed] - What the
   *   picture is drawn from. Defaults to "default".
   * @property {"hash" | "parametric" | "lerp"} [strategy] - How the seed is read: "hash" for a
   *   string, "parametric" for a moving number, "lerp" for a blend of two seeds.
   * @property {string | null} [variant] - The drawing style; by default one is chosen from the
   *   seed.
   * @property {number} [resolution] - Canvas resolution in pixels. Defaults to 512.
   * @property {boolean} [grain] - Add film grain. Defaults to true.
   * @property {boolean} [interactive] - Let the pointer move the art.
   * @property {import('svelte').Snippet} [children] - HTML layered over the canvas.
   * @property {string} [class] - Extra classes.
   *
   * @example svelte
   * <GenerativeArt seed="anything" variant="waves">
   *   <h1>HTML on top</h1>
   * </GenerativeArt>
   */
  import { onMount, onDestroy } from "svelte";
  import { createRng, createUtils } from "../lib/seed.js";
  import { all as allStyles } from "../lib/styles/index.js";

  let {
    seed = "default",
    strategy = "hash",
    variant = null,
    resolution = 512,
    grain = true,
    interactive = false,
    children,
    class: className = "",
  } = $props();

  let container;
  let sketch;

  function createP5(p5, seed) {
    return (p) => {
      const rng = createRng(seed, strategy);
      const u = createUtils(rng);
      const S = resolution;
      const px = (n) => n * S;

      // Pick style — explicit or deterministic from seed
      const styleFn = variant
        ? allStyles.find((s) => s.name === variant)?.draw ?? allStyles[0].draw
        : allStyles[u.randInt(0, allStyles.length - 1)].draw;

      const baseHue = u.rand(0, 360);

      // Pre-render static art to an offscreen buffer
      let artBuffer;

      p.setup = () => {
        p.createCanvas(S, S);
        p.colorMode(p.HSB, 360, 100, 100, 100);
        p.pixelDensity(2);

        // Draw static art ONCE into a buffer
        artBuffer = p.createGraphics(S, S);
        artBuffer.colorMode(p.HSB, 360, 100, 100, 100);
        artBuffer.pixelDensity(2);

        // Background gradient
        for (let y = 0; y < S; y++) {
          const t = y / S;
          artBuffer.stroke(baseHue, 40 + t * 20, 85 - t * 25);
          artBuffer.line(0, y, S, y);
        }

        // Run style on buffer
        styleFn(artBuffer, S, baseHue, u);

        // Grain overlay
        if (grain) {
          const grainRng = createRng(
            typeof seed === "object" ? JSON.stringify(seed) + "-grain" : seed + "-grain",
          );
          artBuffer.loadPixels();
          for (let i = 0; i < artBuffer.pixels.length; i += 4) {
            const n = (grainRng() - 0.5) * 20;
            artBuffer.pixels[i] += n;
            artBuffer.pixels[i + 1] += n;
            artBuffer.pixels[i + 2] += n;
          }
          artBuffer.updatePixels();
        }

        // If not interactive, draw once and stop
        if (!interactive) {
          p.image(artBuffer, 0, 0);
          p.noLoop();
        }
      };

      p.draw = () => {
        if (!interactive) return;

        // Redraw the cached static art
        p.image(artBuffer, 0, 0);
      };
    };
  }

  // p5 needs `window` — dynamic import only on the client
  let p5Module;

  onMount(async () => {
    p5Module = (await import("p5")).default;
    sketch = new p5Module(createP5(p5Module, seed), container);
  });

  onDestroy(() => {
    sketch?.remove();
  });

  // Recreate on seed or style change
  $effect(() => {
    variant;
    if (sketch && p5Module && seed) {
      sketch.remove();
      sketch = new p5Module(createP5(p5Module, seed), container);
    }
  });
</script>

<div class="generative-art {className}">
  <div class="canvas-layer" bind:this={container}></div>
  <div class="html-layer">
    {#if children}
      {@render children()}
    {/if}
  </div>
</div>

<style>
  .generative-art {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }

  .canvas-layer {
    position: absolute;
    inset: 0;
  }

  .canvas-layer :global(canvas) {
    width: 100% !important;
    height: 100% !important;
    display: block;
  }

  /* HTML floats on top of the canvas */
  .html-layer {
    position: relative;
    z-index: var(--z-base);
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>
