const { Plugin, MarkdownRenderChild } = require("obsidian");

module.exports = class P5RendererPlugin extends Plugin {
  p5Loaded = false;

  async onload() {
    console.log("Loading p5.js Renderer plugin");
    this.activeSketches = new Set();

    // Load p5.js library with a timeout
    try {
      await Promise.race([
        this.loadP5Library(),
        new Promise((resolve, reject) =>
          setTimeout(() => reject(new Error("p5.js loading timed out")), 5000),
        ),
      ]);
    } catch (error) {
      console.error("P5.js loading error or timeout:", error);
      this.p5Loaded = false;
    }

    // Only register the processor if p5 is loaded
    if (this.p5Loaded) {
      this.registerP5CodeBlockProcessor();

      // Register event listener for active leaf changes
      this.registerEvent(
        this.app.workspace.on("active-leaf-change", async (leaf) => {
          if (leaf && leaf.view && leaf.view.getState) {
            const viewState = leaf.view.getState();
            if (viewState.mode === "source") {
              // Editing mode
              console.log("Detected editing mode. Suspending sketches.");
              this.activeSketches.forEach((sketchManager) => {
                sketchManager.suspend();
              });
            } else if (viewState.mode === "preview") {
              // Reading mode
              console.log("Detected reading mode. Resuming sketches.");
              this.activeSketches.forEach((sketchManager) => {
                sketchManager.resume();
              });
            }
          }
        }),
      );
    } else {
      console.error("p5.js failed to load. Plugin will not function.");
    }
  }

  async loadP5Library() {
    // Check if p5 is already loaded
    if (typeof window.p5 !== "undefined") {
      console.log("p5.js already loaded");
      this.p5Loaded = true;
      return;
    }

    try {
      // First try loading from local file
      await this.loadLocalP5();
    } catch (error) {
      console.warn("Failed to load local p5.js, trying CDN fallback:", error);
      try {
        await this.loadP5FromCDN();
      } catch (cdnError) {
        console.error(
          "Failed to load p5.js from both local and CDN:",
          cdnError,
        );
      }
    }
  }

  loadLocalP5() {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const pluginDir = this.manifest.dir;
      script.src = this.app.vault.adapter.getResourcePath(`${pluginDir}/p5.js`);
      console.log("Loading local p5.js from:", script.src);

      script.onload = () => {
        console.log("Local p5.js loaded successfully");
        this.p5Loaded = true;
        resolve();
      };

      script.onerror = (e) => {
        reject(new Error(`Failed to load local p5.js: ${e.message}`));
      };

      document.head.appendChild(script);
    });
  }

  loadP5FromCDN() {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.7.0/p5.min.js";
      console.log("Loading p5.js from CDN:", script.src);

      script.onload = () => {
        console.log("CDN p5.js loaded successfully");
        this.p5Loaded = true;
        resolve();
      };

      script.onerror = (e) => {
        reject(new Error(`Failed to load CDN p5.js: ${e.message}`));
      };

      document.head.appendChild(script);
    });
  }

  registerP5CodeBlockProcessor() {
    console.log('Registering markdown code block processor for "jsp5"');
    this.registerMarkdownCodeBlockProcessor(
      "p5",
      async (source, el, ctx) => {
        const container = el.createDiv({ cls: "p5-container" });
        const sketchId = `p5-sketch-${Math.random().toString(36).substr(2, 9)}`;
        container.id = sketchId;

        // Ensure it's displayed
        container.style.display = "block";

        const sketchManager = new P5SketchManager(this, source, container);
        ctx.addChild(sketchManager);
        this.activeSketches.add(sketchManager);
      },
      1000,
    ); // High priority
  }

  onunload() {
    console.log("Unloading p5.js Renderer plugin");
  }
};

class P5SketchManager extends MarkdownRenderChild {
  constructor(plugin, source, container) {
    super(container);
    this.plugin = plugin;
    this.source = source;
    this.container = container;
    this.sketch = null;
  }

  onload() {
    console.log(
      "P5SketchManager: onload - Attempting to create new p5 sketch...",
    );
    this.createSketch();
  }

  createSketch() {
    try {
      // Clear the container before creating a new sketch to ensure a fresh render
      this.container.innerHTML = "";

      // Add a small delay to ensure the DOM is ready
      setTimeout(() => {
        console.log("P5SketchManager: window.p5 type:", typeof window.p5);

        // Define a basic theme object for the sketch
        const theme = {
          background: "#2e2e2e",
          red: "#ff6b6b",
          orange: "#ffa07a",
          yellow: "#ffe66d",
          green: "#6bff6b",
          cyan: "#6be6e6",
          blue: "#6b6bff",
          purple: "#a06bffa",
          pink: "#ff6be6",
        };

        this.sketch = new p5((p) => {
          // Attach the theme to the p5 instance
          p.theme = theme;
          // Execute the user's code directly within the p5 instance's scope
          // This allows the user to define setup() and draw() directly.
          try {
            console.log("Fucker 1");
            new Function("p", this.source).call(p, p);
            console.log("Fucker 2");
          } catch (execError) {
            console.error(
              "P5SketchManager: Error executing user p5.js sketch code:",
              execError,
            );
            this.container.createEl("pre", {
              text: "Error in user p5.js sketch code: " + execError.message,
              cls: "p5-error",
            });
          }
        }, this.container);
      }, 100); // 100ms delay
    } catch (e) {
      console.error("P5SketchManager: Error rendering p5.js sketch:", e);
      this.container.createEl("pre", {
        text: "Error rendering p5.js sketch: " + e.message,
        cls: "p5-error",
      });
    }
  }

  suspend() {
    if (this.sketch) {
      this.sketch.remove();
      this.sketch = null;
      console.log("P5SketchManager: Sketch suspended.");
    }
  }

  resume() {
    console.log("P5SketchManager: Resuming sketch.");
    // Ensure any existing sketch is removed before creating a new one
    if (this.sketch) {
      this.sketch.remove();
      this.sketch = null;
    }
    this.createSketch();
  }

  onunload() {
    console.log("P5SketchManager: onunload - Removing p5.js sketch.");
    if (this.sketch) {
      this.sketch.remove();
      this.sketch = null;
    }
    this.plugin.activeSketches.delete(this);
  }
}
