"use strict";

const { SuggestModal, Notice } = require("obsidian");
const THEMES = require("../../../themes.generated.js");

class ThemeSuggestModal extends SuggestModal {
  constructor(app, plugin, activeFile) {
    super(app);
    this.plugin = plugin;
    this.activeFile = activeFile;
    this.setPlaceholder("Select a theme for this note...");

    const availableThemes = this.plugin.design?.getAvailableThemes
      ? this.plugin.design.getAvailableThemes()
      : Object.keys(THEMES)
          .sort((a, b) => a.localeCompare(b))
          .map((key) => ({
            id: key,
            name: key.charAt(0).toUpperCase() + key.slice(1),
            source: "standard",
          }));

    this.themes = [
      {
        id: "",
        name: "Default (Inherit / Clear)",
        desc: "Clear theme property to use vault default",
      },
      ...availableThemes.map((t) => ({
        id: t.id,
        name: t.name,
        desc:
          t.source === "vault"
            ? `Vault theme: ${t.id}`
            : `Standard theme: ${t.id}`,
      })),
    ];
  }

  getSuggestions(query) {
    const q = (query || "").toLowerCase().trim();
    if (!q) return this.themes;
    return this.themes.filter(
      (t) =>
        t.name.toLowerCase().includes(q) || t.id.toLowerCase().includes(q),
    );
  }

  renderSuggestion(item, el) {
    el.createEl("div", { text: item.name });
    el.createEl("small", {
      text: item.desc,
      cls: "stnd-panel-meta",
      attr: { style: "color: var(--text-faint); font-size: 0.85em;" },
    });
  }

  async onChooseSuggestion(item) {
    if (!this.activeFile) return;
    await this.app.fileManager.processFrontMatter(this.activeFile, (fm) => {
      if (item.id) {
        fm.theme = item.id;
      } else {
        delete fm.theme;
      }
    });
    new Notice(
      item.id
        ? `Standard: Theme set to "${item.name}".`
        : "Standard: Theme reset to the default.",
    );
  }
}

module.exports = { ThemeSuggestModal };
