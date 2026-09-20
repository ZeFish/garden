const { Plugin, MarkdownView, Setting, PluginSettingTab } = require("obsidian");

const DEFAULT_SETTINGS = {
  position: "right",
  scrollbarWidth: 2,
  behavior: "map",
  opacity: 0.25,
};

class ScrollMapPlugin extends Plugin {
  settings = null;
  scrollIndicator = null; // Store the indicator element
  scrollMapContainer = null;
  currentScroller = null; // Store the currently observed scroller

  async onload() {
    console.log("Loading Scroll Map plugin");

    await this.loadSettings();

    this.addSettingTab(new ScrollMapSettingTab(this.app, this));

    this.app.workspace.on(
      "active-leaf-change",
      this.handleActiveLeafChange.bind(this),
    );
    this.app.workspace.on("resize", this.updateScrollMap.bind(this));

    // Initial setup for the currently active leaf
    this.handleActiveLeafChange();
  }

  onunload() {
    console.log("Unloading Scroll Map plugin");
    this.removeScrollMap();
    if (this.currentScroller) {
      this.currentScroller.removeEventListener("scroll", this.onScrollHandler);
    }
  }

  removeScrollMap() {
    if (this.scrollMapContainer) {
      this.scrollMapContainer.remove();
      this.scrollMapContainer = null;
      this.scrollIndicator = null;
    } else if (this.scrollIndicator) {
      this.scrollIndicator.remove();
      this.scrollIndicator = null;
    }
  }

  handleActiveLeafChange() {
    // Remove old listener if exists
    if (this.currentScroller) {
      this.currentScroller.removeEventListener("scroll", this.onScrollHandler);
      this.currentScroller = null;
    }
    this.removeScrollMap(); // Remove indicator from previous view

    const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!activeView) {
      return;
    }

    const editorEl = activeView.editor.containerEl;
    const scroller = editorEl.querySelector(".cm-scroller");

    if (scroller) {
      this.currentScroller = scroller;
      this.onScrollHandler = this.updateScrollMap.bind(this); // Bind once
      this.currentScroller.addEventListener("scroll", this.onScrollHandler);
      this.updateScrollMap(); // Initial update for the new view
    }
  }

  updateScrollMap() {
    const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!activeView || !this.currentScroller) {
      this.removeScrollMap();
      return;
    }

    const scroller = this.currentScroller;
    const editorEl = activeView.editor.containerEl;

    const scrollHeight = scroller.scrollHeight;
    const clientHeight = scroller.clientHeight;
    const scrollTop = scroller.scrollTop;

    if (scrollHeight <= clientHeight) {
      // No scrollbar needed if content fits
      this.removeScrollMap();
      return;
    }

    const scrollbarWidth = this.settings.scrollbarWidth;

    // Calculate indicator height and top position
    const indicatorHeight = (clientHeight / scrollHeight) * 100;
    let indicatorTop;
    if (this.settings.behavior === "reveal") {
      indicatorTop =
        (scrollTop / (scrollHeight - clientHeight)) * 100 - indicatorHeight;
    } else {
      // full
      indicatorTop =
        (scrollTop / (scrollHeight - clientHeight)) * (100 - indicatorHeight);
    }

    if (!this.scrollMapContainer) {
      this.scrollMapContainer = document.createElement("div");
      this.scrollMapContainer.id = "obsidian-scroll-map-container";
      this.scrollMapContainer.style.position = "absolute";
      this.scrollMapContainer.style.overflow = "hidden";
      this.scrollMapContainer.style.zIndex = "999";
      this.scrollMapContainer.style.backgroundColor = "transparent";

      editorEl.style.position = "relative";
      editorEl.appendChild(this.scrollMapContainer);
    }

    // Apply position styles based on settings
    const position = this.settings.position;
    if (position === "right" || position === "left") {
      this.scrollMapContainer.style.width = `${scrollbarWidth}px`;
      this.scrollMapContainer.style.height = "100%";
      this.scrollMapContainer.style.top = "0";
      this.scrollMapContainer.style.borderRadius = `${scrollbarWidth / 2}px`;
      if (position === "right") {
        this.scrollMapContainer.style.right = "0px";
        this.scrollMapContainer.style.left = "";
      } else {
        this.scrollMapContainer.style.left = "0px";
        this.scrollMapContainer.style.right = "";
      }
    } else {
      // top or bottom
      this.scrollMapContainer.style.height = `${scrollbarWidth}px`;
      this.scrollMapContainer.style.width = "100%";
      this.scrollMapContainer.style.left = "0";
      this.scrollMapContainer.style.borderRadius = `${scrollbarWidth / 2}px`;
      if (position === "top") {
        this.scrollMapContainer.style.top = "0px";
        this.scrollMapContainer.style.bottom = "";
      } else {
        this.scrollMapContainer.style.bottom = "0px";
        this.scrollMapContainer.style.top = "";
      }
    }

    if (!this.scrollIndicator) {
      this.scrollIndicator = document.createElement("div");
      this.scrollIndicator.id = "obsidian-scroll-map-indicator";
      this.scrollIndicator.style.position = "absolute";
      this.scrollIndicator.style.backgroundColor =
        "color-mix(in oklab,var(--color-accent) 50%, transparent)";
      this.scrollIndicator.style.backgroundColor = "var(--color-accent);";
      this.scrollIndicator.style.opacity = this.settings.opacity;
      this.scrollIndicator.style.borderRadius = `${scrollbarWidth / 2}px`;

      this.scrollMapContainer.appendChild(this.scrollIndicator);
    }

    // Calculate indicator height and top position
    if (this.settings.behavior === "map") {
      const indicatorHeight = (clientHeight / scrollHeight) * 100;
      const indicatorTop =
        (scrollTop / (scrollHeight - clientHeight)) * 100 - indicatorHeight;

      if (position === "right" || position === "left") {
        this.scrollIndicator.style.width = "100%";
        this.scrollIndicator.style.height = `${indicatorHeight}%`;
        this.scrollIndicator.style.top = `${indicatorTop}%`;
        this.scrollIndicator.style.left = "0";
      } else {
        // top or bottom
        this.scrollIndicator.style.height = "100%";
        this.scrollIndicator.style.width = `${indicatorHeight}%`;
        this.scrollIndicator.style.left = `${indicatorTop}%`;
        this.scrollIndicator.style.top = "0";
      }
    } else {
      // progress
      const progress = (scrollTop / (scrollHeight - clientHeight)) * 100;
      if (position === "right" || position === "left") {
        this.scrollIndicator.style.width = "100%";
        this.scrollIndicator.style.height = `${progress}%`;
        this.scrollIndicator.style.top = "0";
        this.scrollIndicator.style.left = "0";
      } else {
        // top or bottom
        this.scrollIndicator.style.height = "100%";
        this.scrollIndicator.style.width = `${progress}%`;
        this.scrollIndicator.style.left = "0";
        this.scrollIndicator.style.top = "0";
      }
    }
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

module.exports = ScrollMapPlugin;

class ScrollMapSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;

    containerEl.empty();

    new Setting(containerEl)
      .setName("Scroll map position")
      .setDesc("The position of the scroll map in the editor.")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("right", "Right")
          .addOption("left", "Left")
          .addOption("top", "Top")
          .addOption("bottom", "Bottom")
          .setValue(this.plugin.settings.position)
          .onChange(async (value) => {
            this.plugin.settings.position = value;
            await this.plugin.saveSettings();
            this.plugin.removeScrollMap();
            this.plugin.updateScrollMap();
          });
      });

    new Setting(containerEl)
      .setName("Scrollbar width")
      .setDesc("The width of the scrollbar in pixels.")
      .addSlider((slider) => {
        slider
          .setLimits(1, 10, 1)
          .setValue(this.plugin.settings.scrollbarWidth)
          .onChange(async (value) => {
            this.plugin.settings.scrollbarWidth = value;
            await this.plugin.saveSettings();
            this.plugin.removeScrollMap();
            this.plugin.updateScrollMap();
          });
      });

    new Setting(containerEl)
      .setName("Opacity")
      .setDesc("The opacity of the scroll map.")
      .addSlider((slider) => {
        slider
          .setLimits(0.1, 1, 0.1)
          .setValue(this.plugin.settings.opacity)
          .onChange(async (value) => {
            this.plugin.settings.opacity = value;
            await this.plugin.saveSettings();
            this.plugin.removeScrollMap();
            this.plugin.updateScrollMap();
          });
      });

    new Setting(containerEl)
      .setName("Scroll map behavior")
      .setDesc("How the scroll map should behave.")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("map", "Map")
          .addOption("progress", "Progress")
          .setValue(this.plugin.settings.behavior)
          .onChange(async (value) => {
            this.plugin.settings.behavior = value;
            await this.plugin.saveSettings();
            this.plugin.removeScrollMap();
            this.plugin.updateScrollMap();
          });
      });
  }
}
