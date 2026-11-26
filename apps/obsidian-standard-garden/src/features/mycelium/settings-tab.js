"use strict";

const { PluginSettingTab, Setting } = require("obsidian");

// ─── Settings Tab ────────────────────────────────────────────────────────────

class MyceliumSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.settings = plugin.settings.mycelium;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Mycelium (Link Assist)" });

    containerEl.createEl("p", {
      text: "The Mycelium engine connects your thoughts by finding unlinked mentions of other notes in your current text. When you link a mention, it connects the LAST occurrence of the word, encouraging the reader to read the whole text before clicking away.",
      cls: "setting-item-description",
    });

    new Setting(containerEl)
      .setName("Enable Ghost Links (Option A)")
      .setDesc("Subtly underlines potential links in the editor. Alt+Click or tap to link them.")
      .addToggle((toggle) =>
        toggle
          .setValue(this.settings.enableGhostLinks)
          .onChange(async (value) => {
            this.settings.enableGhostLinks = value;
            window.stndMyceliumSettings = this.settings;
            await this.plugin.saveSettings();
            this.plugin.mycelium?.updateAllReadingGhostLinks();
            if (typeof window.stndRefreshMycelium === "function") {
              window.stndRefreshMycelium(null, true);
            }
          }),
      );

    new Setting(containerEl)
      .setName("Enable Linking Command")
      .setDesc("Adds a command 'Tend the Mycelium (Link mentions)' to the palette. Opens a modal to link mentions.")
      .addToggle((toggle) =>
        toggle
          .setValue(this.settings.enableLinkingCommand ?? this.settings.enableGraftingCommand ?? true)
          .onChange(async (value) => {
            this.settings.enableLinkingCommand = value;
            this.settings.enableGraftingCommand = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Enable Compost Footer")
      .setDesc("Silently appends a list of potential links at the bottom of the Reading View for passive discovery.")
      .addToggle((toggle) =>
        toggle
          .setValue(this.settings.enableCompostFooter)
          .onChange(async (value) => {
            this.settings.enableCompostFooter = value;
            window.stndMyceliumSettings = this.settings;
            await this.plugin.saveSettings();
            this.plugin.mycelium?.updateAllCompostFooters();
            if (typeof window.stndRefreshMycelium === "function") {
              window.stndRefreshMycelium(null, true);
            }
          }),
      );
  }
}

module.exports = { MyceliumSettingTab };
