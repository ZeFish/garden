"use strict";

const { PluginSettingTab, Setting } = require("obsidian");
const {
  MAX_SWEEP_INTERVAL_HOURS,
  normalizeFolderPath,
  normalizeRule,
  normalizeTag,
} = require("../../settings-schema.js");
const { PreviewSweepModal } = require("../ui/modals.js");

function parseLines(text, normalizeFn) {
  const seen = new Set();
  const out = [];
  for (const line of String(text || "").split(/\r?\n/)) {
    const val = normalizeFn(line);
    if (!val || seen.has(val)) continue;
    seen.add(val);
    out.push(val);
  }
  return out;
}

class StandardArchiveSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.saveTimer = null;
    this.dirty = false;
  }

  scheduleSave() {
    this.dirty = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      if (!this.dirty) return;
      this.dirty = false;
      this.plugin.savePluginData().catch(() => {});
    }, 300);
  }

  hide() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.dirty) {
      this.dirty = false;
      this.plugin.savePluginData().catch(() => {});
    }
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    const settings = this.plugin.data.settings;

    new Setting(containerEl).setName("General").setHeading();

    new Setting(containerEl)
      .setName("Enable automatic archiving")
      .setDesc("Off by default. Run Preview archive sweep first to verify your rules before enabling.")
      .addToggle((toggle) =>
        toggle.setValue(settings.autoArchive).onChange(async (value) => {
          settings.autoArchive = value;
          await this.plugin.savePluginData();
          this.plugin.archiveService.rescheduleAutoSweep();
        }),
      );

    new Setting(containerEl)
      .setName("Sweep interval (hours)")
      .setDesc("How often automatic sweeps run while Obsidian is open.")
      .addText((text) =>
        text
          .setPlaceholder("6")
          .setValue(String(settings.sweepIntervalHours))
          .onChange(async (value) => {
            const parsed = Number(value);
            if (!Number.isFinite(parsed) || parsed < 1) return;
            settings.sweepIntervalHours = Math.min(parsed, MAX_SWEEP_INTERVAL_HOURS);
            await this.plugin.savePluginData();
            this.plugin.archiveService.rescheduleAutoSweep();
          }),
      );

    new Setting(containerEl)
      .setName("Archive root folder")
      .setDesc("Base folder for archived notes. Always excluded from re-archiving.")
      .addText((text) =>
        text
          .setPlaceholder("Archive")
          .setValue(settings.archiveRoot)
          .onChange(async (value) => {
            settings.archiveRoot = normalizeFolderPath(value) || "Archive";
            await this.plugin.savePluginData();
            this.plugin.bannerManager.refreshAll();
          }),
      );

    new Setting(containerEl)
      .setName("Default destination template")
      .setDesc("Placeholders: {root}, {YYYY}, {YY}, {MM}, {folder}.")
      .addText((text) =>
        text
          .setPlaceholder("{root}/{YYYY}/{folder}")
          .setValue(settings.defaultTemplate)
          .onChange(async (value) => {
            settings.defaultTemplate = value.trim() || "{root}/{YYYY}/{folder}";
            await this.plugin.savePluginData();
          }),
      );

    new Setting(containerEl)
      .setName("Auto-wake on edit")
      .setDesc("Off by default. When enabled, editing a note inside Archive restores it automatically after a short pause.")
      .addToggle((toggle) =>
        toggle.setValue(settings.autoWakeOnEdit).onChange(async (value) => {
          settings.autoWakeOnEdit = value;
          await this.plugin.savePluginData();
        }),
      );

    new Setting(containerEl)
      .setName("Dry-run preview")
      .setDesc("Inspect all notes currently eligible for archiving without moving anything.")
      .addButton((btn) =>
        btn.setButtonText("Preview archive sweep").onClick(() => {
          const candidates = this.plugin.archiveService.collectCandidates();
          new PreviewSweepModal(this.app, this.plugin.archiveService, candidates).open();
        }),
      );

    new Setting(containerEl).setName("Rules (first match wins)").setHeading();

    if (settings.rules.length === 0) {
      containerEl.createEl("p", {
        cls: "stnd-archive-preview-summary",
        text: "No rules configured yet. Rules are opt-in: notes are untouched until matched by an enabled rule (or per-note archive: <days>).",
      });
    }

    settings.rules.forEach((rule, index) => {
      const card = containerEl.createDiv({ cls: "stnd-archive-rule-card" });
      const header = card.createDiv({ cls: "stnd-archive-rule-header" });

      const nameInput = header.createEl("input", { type: "text", value: rule.name });
      nameInput.placeholder = `Rule ${index + 1}`;
      nameInput.addEventListener("input", () => {
        rule.name = nameInput.value.trim() || `Rule ${index + 1}`;
        this.scheduleSave();
      });

      const actions = header.createDiv({ cls: "stnd-archive-rule-actions" });

      const enabledCheckbox = actions.createEl("input", { type: "checkbox" });
      enabledCheckbox.checked = rule.enabled;
      enabledCheckbox.setAttr("aria-label", "Enable rule");
      enabledCheckbox.addEventListener("change", async () => {
        rule.enabled = enabledCheckbox.checked;
        await this.plugin.savePluginData();
      });

      const upBtn = actions.createEl("button", { text: "↑" });
      upBtn.disabled = index === 0;
      upBtn.setAttr("aria-label", "Move rule up");
      upBtn.addEventListener("click", async () => {
        if (index === 0) return;
        const tmp = settings.rules[index - 1];
        settings.rules[index - 1] = settings.rules[index];
        settings.rules[index] = tmp;
        await this.plugin.savePluginData();
        this.display();
      });

      const downBtn = actions.createEl("button", { text: "↓" });
      downBtn.disabled = index === settings.rules.length - 1;
      downBtn.setAttr("aria-label", "Move rule down");
      downBtn.addEventListener("click", async () => {
        if (index >= settings.rules.length - 1) return;
        const tmp = settings.rules[index + 1];
        settings.rules[index + 1] = settings.rules[index];
        settings.rules[index] = tmp;
        await this.plugin.savePluginData();
        this.display();
      });

      const delBtn = actions.createEl("button", { text: "Delete" });
      delBtn.addEventListener("click", async () => {
        settings.rules.splice(index, 1);
        await this.plugin.savePluginData();
        this.display();
      });

      const grid = card.createDiv({ cls: "stnd-archive-rule-grid" });

      const addField = (labelText, value, placeholder, onInput, wide = false, type = "text") => {
        const field = grid.createDiv({
          cls: wide ? "stnd-archive-rule-field stnd-archive-rule-field-wide" : "stnd-archive-rule-field",
        });
        field.createEl("label", { text: labelText });
        const input = field.createEl("input", { type, value: String(value ?? "") });
        input.placeholder = placeholder;
        input.addEventListener("input", () => onInput(input.value));
      };

      addField("Folder prefix (optional)", rule.folder, "e.g. Logs or Projets", (val) => {
        rule.folder = normalizeFolderPath(val);
        this.scheduleSave();
      });

      addField("Tag filter (optional)", rule.tag, "e.g. projet", (val) => {
        rule.tag = normalizeTag(val);
        this.scheduleSave();
      });

      addField(
        "Inactive days",
        rule.inactiveDays,
        "30",
        (val) => {
          const days = Number(val);
          if (!Number.isFinite(days) || days < 1) return;
          rule.inactiveDays = Math.floor(days);
          this.scheduleSave();
        },
        false,
        "number",
      );

      addField(
        "Destination override (optional)",
        rule.destination,
        settings.defaultTemplate,
        (val) => {
          rule.destination = val.trim();
          this.scheduleSave();
        },
      );
    });

    new Setting(containerEl).addButton((btn) =>
      btn
        .setButtonText("Add rule")
        .setCta()
        .onClick(async () => {
          settings.rules.push(
            normalizeRule(
              { name: `Rule ${settings.rules.length + 1}`, inactiveDays: 30 },
              settings.rules.length,
            ),
          );
          await this.plugin.savePluginData();
          this.display();
        }),
    );

    new Setting(containerEl).setName("Immunities").setHeading();

    new Setting(containerEl)
      .setName("Protect published notes (publish: true)")
      .setDesc("Never automatically archive notes marked with publish: true in frontmatter.")
      .addToggle((toggle) =>
        toggle.setValue(settings.protectPublished).onChange(async (value) => {
          settings.protectPublished = value;
          await this.plugin.savePluginData();
        }),
      );

    new Setting(containerEl)
      .setName("Protect vault-root files")
      .setDesc("Skip Markdown files directly in the vault root unless explicitly targeted by per-note archive: <days>.")
      .addToggle((toggle) =>
        toggle.setValue(settings.protectRootFiles).onChange(async (value) => {
          settings.protectRootFiles = value;
          await this.plugin.savePluginData();
        }),
      );

    const foldersSetting = new Setting(containerEl)
      .setName("Excluded folders")
      .setDesc("One folder path per line. Notes inside these folders are never archived automatically.");
    const foldersArea = foldersSetting.controlEl.createEl("textarea", {
      cls: "stnd-archive-textarea",
    });
    foldersArea.placeholder = "Journal\nKernel";
    foldersArea.value = settings.excludedFolders.join("\n");
    foldersArea.addEventListener("input", () => {
      settings.excludedFolders = parseLines(foldersArea.value, normalizeFolderPath);
      this.scheduleSave();
    });

    const tagsSetting = new Setting(containerEl)
      .setName("Excluded tags")
      .setDesc("One tag per line (without #). Matches nested subtags too.");
    const tagsArea = tagsSetting.controlEl.createEl("textarea", {
      cls: "stnd-archive-textarea",
    });
    tagsArea.placeholder = "sos\nevergreen";
    tagsArea.value = settings.excludedTags.join("\n");
    tagsArea.addEventListener("input", () => {
      settings.excludedTags = parseLines(tagsArea.value, normalizeTag);
      this.scheduleSave();
    });
  }
}

module.exports = { StandardArchiveSettingTab };
