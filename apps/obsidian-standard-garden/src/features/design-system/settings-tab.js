"use strict";

const { PluginSettingTab, Setting, Notice } = require("obsidian");
const { descWithLinks, DOCS_URLS } = require("../../constants.js");

class DesignSystemSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  displayGeneral(containerEl) {
    // ─── Design System Section ───────────────────────────────────────────
    containerEl.createEl("h2", { text: "Appearance" });
    const desc = containerEl.createEl("p", {
      text: "The Standard Design System guarantees 1:1 typographic fidelity between your local editor and your online garden. Frontmatter tokens and curated typography are rendered directly in the workspace. ",
      cls: "setting-item-description",
    });
    desc.createEl("a", {
      text: "View Design System Manual →",
      href: DOCS_URLS.tokens,
    });

    new Setting(containerEl)
      .setName("Standard Design System")
      .setDesc(
        descWithLinks(
          "Restyle your notes in Obsidian with classical typography, fluid vertical rhythm, callouts and harmonious color palettes, so they match your garden. It is off by default because it changes how every note looks. §",
          [{ text: "Learn more →", href: DOCS_URLS.typography }]
        )
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableDesignSystem)
          .onChange(async (value) => {
            this.plugin.settings.enableDesignSystem = value;
            await this.plugin.saveSettings();
            // Off at startup means the feature was never built: build it now.
            if (value) await this.plugin.ensureDesign();
            await this.plugin.design?.updateBodyClasses(true);
          })
      );

    const THEMES = require("../../themes.generated.js");
    const availableThemes = this.plugin.design?.getAvailableThemes
      ? this.plugin.design.getAvailableThemes()
      : (() => {
          const map = new Map();
          for (const key of Object.keys(THEMES)) {
            const id = key.trim().toLowerCase();
            map.set(id, { id, source: "standard" });
          }
          for (const file of this.app.vault.getMarkdownFiles()) {
            const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
            if (!fm || String(fm.type || "").trim().toLowerCase() !== "theme")
              continue;
            const rawId =
              fm.theme != null && String(fm.theme).trim()
                ? String(fm.theme).trim()
                : file.basename.trim();
            const id = rawId.toLowerCase();
            if (id && !map.has(id)) {
              map.set(id, { id, source: "vault" });
            }
          }
          return Array.from(map.values()).sort((a, b) =>
            a.id.localeCompare(b.id),
          );
        })();

    new Setting(containerEl)
      .setName("Default Theme")
      .setDesc(
        descWithLinks(
          "Select the default theme for notes that do not specify a theme in their frontmatter. §",
          [{ text: "Browse themes →", href: DOCS_URLS.tokens }]
        )
      )
      .addDropdown((dropdown) => {
        dropdown.addOption("", "None (Default)");
        availableThemes.forEach((t) => {
          const label = t.source === "vault" ? `${t.id} (vault)` : t.id;
          dropdown.addOption(t.id, label);
        });
        dropdown
          .setValue(this.plugin.settings.defaultTheme || "")
          .onChange(async (value) => {
            this.plugin.settings.defaultTheme = value;
            await this.plugin.saveSettings();
            await this.plugin.design?.updateBodyClasses(true);
          });
      });

    new Setting(containerEl)
      .setName("Editor suggestions")
      .setDesc("Type :: in a note to get suggestions for Garden syntax: cards, columns, callouts, galleries and more. Off by default. Turning it off takes effect after you restart Obsidian.")
      .addToggle((toggle) =>
        toggle
          .setValue(!!this.plugin.settings.enableSyntaxPreview)
          .onChange(async (value) => {
            this.plugin.settings.enableSyntaxPreview = value;
            await this.plugin.saveSettings();
            if (value) await this.plugin.ensureSyntaxPreview();
            else if (this.plugin.syntaxPreview) new Notice("Restart Obsidian to turn off editor suggestions.");
          })
      );

    new Setting(containerEl)
      .setName("Presentations & Slides")
      .setDesc(
        descWithLinks(
          "Notes with type: slide or type: presentation automatically format as responsive presentations with smart iA Presenter layouts in Obsidian and on the web. §",
          [{ text: "Read the presentation guide →", href: DOCS_URLS.slides }]
        )
      )
      .addButton((btn) =>
        btn.setButtonText("View Guide").onClick(() => {
          const { openDoc } = require("../../utils/docs.js");
          openDoc(this.app, DOCS_URLS.slides);
        })
      );
  }

  displayAdvanced(containerEl) {
    // ─── Advanced settings ────────────────────────────────────────────────
    containerEl.createEl("h2", { text: "Theme Cache & Diagnostics" });

    new Setting(containerEl)
      .setName("Clear theme & font cache")
      .setDesc("Forces the plugin to re-scan and reload all theme and font notes defined in your vault.")
      .addButton((btn) =>
        btn.setButtonText("Clear Cache").onClick(async () => {
          this.plugin.settings.themeCache = {};
          await this.plugin.saveSettings();
          if (this.plugin.design?.clearCachesAndRebuild) {
            await this.plugin.design.clearCachesAndRebuild();
          } else {
            await this.plugin.design?.updateBodyClasses();
          }
          new Notice("Theme and font caches cleared");
        })
      );

    new Setting(containerEl)
      .setName("CSS Hooks Reference")
      .setDesc(
        descWithLinks(
          "The plugin continuously reflects active workspace states (such as .stnd-adapter, .stnd-published) onto the workspace. §",
          [{ text: "Read CSS hooks documentation →", href: DOCS_URLS.cssHooks }]
        )
      )
      .addButton((btn) =>
        btn.setButtonText("View CSS Hooks").onClick(() => {
          window.open(DOCS_URLS.cssHooks, "_blank");
        })
      );
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    this.displayGeneral(containerEl);
    this.displayAdvanced(containerEl);
  }
}

module.exports = { DesignSystemSettingTab };
