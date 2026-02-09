<script>
  import { onMount, onDestroy } from "svelte";
  import { scaleBlurFade } from "@stnd/launcher/transitions";
  import Icon from "@stnd/compo/ui/Icon.svelte";

  // MidShape class for p5.js animation - needs to be at top level for performance
  class MidShape {
    constructor(p, colors) {
      this.p = p;
      this.palette = colors;
      this.init();
      // Start at random position
      this.pos = p.createVector(p.random(p.width), p.random(p.height));
    }

    init() {
      this.type = this.p.random(["rect", "circle", "arc"]);
      this.size = this.p.random(50, 200);
      this.color = this.p.color(this.p.random(this.palette));
      // Set alpha for overlay effects
      this.color.setAlpha(180);

      // Very slow movement
      this.vel = this.p.createVector(
        this.p.random(-0.2, 0.2),
        this.p.random(-0.2, 0.2),
      );
      this.angle = this.p.random(this.p.TWO_PI);
      this.aVel = this.p.random(-0.005, 0.005);
    }

    move() {
      this.pos.add(this.vel);
      this.angle += this.aVel;

      // Gentle bounce
      if (this.pos.x < -this.size || this.pos.x > this.p.width + this.size)
        this.vel.x *= -1;
      if (this.pos.y < -this.size || this.pos.y > this.p.height + this.size)
        this.vel.y *= -1;
    }

    display() {
      this.p.fill(this.color);
      this.p.push();
      this.p.translate(this.pos.x, this.pos.y);
      this.p.rotate(this.angle);

      if (this.type === "rect") {
        this.p.rectMode(this.p.CENTER);
        // Rounded corners for that midcentury furniture feel
        this.p.rect(0, 0, this.size * 0.8, this.size * 1.2, 20);
      } else if (this.type === "circle") {
        this.p.circle(0, 0, this.size);
      } else if (this.type === "arc") {
        this.p.arc(
          0,
          0,
          this.size,
          this.size,
          0,
          this.p.PI + this.p.QUARTER_PI,
          this.p.PIE,
        );
      }
      this.p.pop();
    }
  }

  let { onStartTyping } = $props();
  let container;
  let p5Instance;

  onMount(async () => {
    if (typeof window !== "undefined") {
      const p5Module = await import("p5");
      const p5 = p5Module.default;

      const sketch = (p) => {
        let shapes = [];
        let palette = [];

        // Fetch CSS variables
        const getColors = () => {
          const style = getComputedStyle(document.documentElement);
          const cssVars = [
            "--color-red",
            "--color-orange",
            "--color-yellow",
            "--color-green",
            "--color-cyan",
            "--color-blue",
            "--color-magenta",
          ];
          // Also get background/foreground for context
          const bg = style.getPropertyValue("--color-background").trim();
          const fg = style.getPropertyValue("--color-foreground").trim();

          return cssVars
            .map((v) => style.getPropertyValue(v).trim())
            .filter((c) => c);
        };

        p.setup = () => {
          const canvas = p.createCanvas(
            container.clientWidth,
            container.clientHeight,
          );
          canvas.parent(container);
          palette = getColors();
          p.noStroke();

          // Initialize Midcentury Shapes (Standard = Rects, Garden = Arcs/Circles)
          // Slowly floating, intersecting
          const numShapes = 15;
          for (let i = 0; i < numShapes; i++) {
            shapes.push(new MidShape(p, palette));
          }
        };

        p.draw = () => {
          p.clear(); // Use CSS background of container
          p.blendMode(p.BLEND);

          shapes.forEach((shape) => {
            shape.move();
            shape.display();
          });
        };

        p.windowResized = () => {
          p.resizeCanvas(container.clientWidth, container.clientHeight);
        };
      };

      p5Instance = new p5(sketch);
    }
  });

  onDestroy(() => {
    if (p5Instance) {
      p5Instance.remove();
    }
  });
</script>

<div
  class="arty-view"
  in:scaleBlurFade={{ duration: 400 }}
  role="button"
  tabindex="0"
  onclick={() => onStartTyping("")}
  onkeydown={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onStartTyping("");
    }
  }}
  aria-label="Start search"
>
  <div class="canvas-container" bind:this={container}></div>
  <!-- No Text, No UI. Just click anywhere to search. -->
</div>

<style>
  .arty-view {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 400px;
    background: var(--color-background); /* Uses theme background */
    border-radius: var(--radius);
    overflow: hidden;
    cursor: pointer; /* Suggests interactivity */
  }

  .canvas-container {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    /* Let the colors pop */
    opacity: 0.8;
  }
</style>
