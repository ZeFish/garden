<script>
  import { onMount, onDestroy } from "svelte";
  import { scaleBlurFade } from "@stnd/launcher/transitions";
  import Icon from "@stnd/compo/ui/Icon.svelte";

  // Mold class for p5.js animation - needs to be at top level for performance
  class Mold {
    constructor(p) {
      // Mold variables - start clustered in center
      this.x = p.random(p.width / 2 - 20, p.width / 2 + 20);
      this.y = p.random(p.height / 2 - 20, p.height / 2 + 20);
      this.r = 0.5;

      this.heading = p.random(360);
      this.vx = p.cos(this.heading);
      this.vy = p.sin(this.heading);
      this.rotAngle = 45;

      // Sensor variables
      this.rSensorPos = p.createVector(0, 0);
      this.lSensorPos = p.createVector(0, 0);
      this.fSensorPos = p.createVector(0, 0);
      this.sensorAngle = 45;
      this.sensorDist = 10;
      this.p = p; // Store p5 instance
    }

    update(d) {
      this.vx = this.p.cos(this.heading);
      this.vy = this.p.sin(this.heading);

      // Using % Modulo expression to wrap around the canvas
      this.x = (this.x + this.vx + this.p.width) % this.p.width;
      this.y = (this.y + this.vy + this.p.height) % this.p.height;

      // Get 3 sensor positions based on current position and heading
      this.getSensorPos(this.rSensorPos, this.heading + this.sensorAngle);
      this.getSensorPos(this.lSensorPos, this.heading - this.sensorAngle);
      this.getSensorPos(this.fSensorPos, this.heading);

      // Get indices of the 3 sensor positions and get the color values from those indices
      let index, l, r, f;
      index =
        4 * (d * Math.floor(this.rSensorPos.y)) * (d * this.p.width) +
        4 * (d * Math.floor(this.rSensorPos.x));
      r = this.p.pixels[index];

      index =
        4 * (d * Math.floor(this.lSensorPos.y)) * (d * this.p.width) +
        4 * (d * Math.floor(this.lSensorPos.x));
      l = this.p.pixels[index];

      index =
        4 * (d * Math.floor(this.fSensorPos.y)) * (d * this.p.width) +
        4 * (d * Math.floor(this.fSensorPos.x));
      f = this.p.pixels[index];

      // Compare values of f, l, and r to determine movement
      if (f > l && f > r) {
        this.heading += 0;
      } else if (f < l && f < r) {
        if (this.p.random(1) < 0.5) {
          this.heading += this.rotAngle;
        } else {
          this.heading -= this.rotAngle;
        }
      } else if (l > r) {
        this.heading += -this.rotAngle;
      } else if (r > l) {
        this.heading += this.rotAngle;
      }
    }

    display() {
      this.p.noStroke();
      this.p.fill(255);
      this.p.ellipse(this.x, this.y, this.r * 2, this.r * 2);
    }

    getSensorPos(sensor, angle) {
      sensor.x =
        (this.x + this.sensorDist * this.p.cos(angle) + this.p.width) %
        this.p.width;
      sensor.y =
        (this.y + this.sensorDist * this.p.sin(angle) + this.p.height) %
        this.p.height;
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
        // https://openprocessing.org/sketch/2213463/#code

        /*
                ----- Coding Tutorial by Patt Vira -----
                Name: Slime Molds (Physarum)
                Video Tutorial: https://youtu.be/VyXxSNcgDtg

                References:
                1. Algorithm by Jeff Jones: https://uwe-repository.worktribe.com/output/980579/characteristics-of-pattern-formation-and-evolution-in-approximations-of-physarum-transport-networks

                Connect with Patt: @pattvira
                https://www.pattvira.com/
                ----------------------------------------
                */

        let molds = [];
        const num = 4000;
        let d;

        p.setup = () => {
          // Create canvas that fills the container
          const canvas = p.createCanvas(
            container.clientWidth,
            container.clientHeight,
          );
          canvas.parent(container);
          p.background(0);
          p.angleMode(p.DEGREES);
          d = p.pixelDensity();

          // Initialize molds
          for (let i = 0; i < num; i++) {
            molds[i] = new Mold(p);
          }
        };

        p.draw = () => {
          p.background(0, 5);
          p.loadPixels();

          for (let i = 0; i < num; i++) {
            molds[i].update(d);
            molds[i].display();
          }
        };

        // Handle window resize
        p.windowResized = () => {
          p.resizeCanvas(container.clientWidth, container.clientHeight);
          // Reset mold positions to new center
          molds = [];
          for (let i = 0; i < num; i++) {
            molds[i] = new Mold();
          }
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

<div class="molds-view" transition:scaleBlurFade={{ delay: 200 }}>
  <div class="molds-container" bind:this={container}>
    <!-- Canvas will be inserted here by p5.js -->
  </div>
</div>

<style>
  .molds-view {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .molds-container {
    width: 100%;
    height: 100%;
    background: #000;
    position: relative;
  }
</style>
