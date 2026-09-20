"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// src/parser.js
var require_parser = __commonJS({
  "src/parser.js"(exports2, module2) {
    "use strict";
    var DEFAULT_SEPARATOR2 = "h6";
    function extractDate2(basename) {
      const clean = basename.split(" ")[0].trim();
      let m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (m) return `${m[1]}-${m[2]}-${m[3]}`;
      m = clean.match(/^(\d{4})(\d{2})(\d{2})$/);
      if (m) return `${m[1]}-${m[2]}-${m[3]}`;
      m = clean.match(/^(\d{2})(\d{2})(\d{2})$/);
      if (m) return `20${m[1]}-${m[2]}-${m[3]}`;
      return null;
    }
    function parseNote2(content, date, sourceFile, separator = DEFAULT_SEPARATOR2) {
      const entries = [];
      const lines = content.split("\n");
      const levelMap = { h1: 1, h2: 2, h3: 3, h4: 4, h5: 5, h6: 6 };
      const level = levelMap[separator];
      if (!level) return entries;
      const hashes = "#".repeat(level);
      const headingPrefix = new RegExp(`^${hashes}\\s+(.+)`);
      const timeRe = /\b(\d{1,2}:\d{2})\b/;
      const tagRe = /#([\w/-]+)/;
      let currentEntry = null;
      let contentLines = [];
      const flushEntry = () => {
        if (currentEntry) {
          currentEntry.content = contentLines.join("\n").trim();
          entries.push(currentEntry);
          currentEntry = null;
          contentLines = [];
        }
      };
      for (const line of lines) {
        const headMatch = line.match(headingPrefix);
        if (headMatch) {
          const rest = headMatch[1].trim();
          const tagMatch = rest.match(tagRe);
          if (!tagMatch) {
            flushEntry();
            continue;
          }
          flushEntry();
          const timeMatch = rest.match(timeRe);
          currentEntry = {
            date,
            time: timeMatch ? timeMatch[1] : "",
            tag: tagMatch[1],
            content: "",
            sourceFile,
            heading: line.trim()
          };
        } else if (currentEntry) {
          contentLines.push(line);
        }
      }
      flushEntry();
      return entries;
    }
    function formatTimestamp2(date, time) {
      const compact = date.replace(/-/g, "").slice(2);
      return time ? `${compact}-${time}` : compact;
    }
    function buildObsidianLink2(vaultName, sourceFile) {
      const file = encodeURIComponent(sourceFile.replace(/\.md$/, ""));
      return `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${file}`;
    }
    module2.exports = { parseNote: parseNote2, formatTimestamp: formatTimestamp2, buildObsidianLink: buildObsidianLink2, extractDate: extractDate2, DEFAULT_SEPARATOR: DEFAULT_SEPARATOR2 };
  }
});

// src/main.js
var { Plugin, PluginSettingTab, Setting, Notice } = require("obsidian");
var { parseNote, formatTimestamp, buildObsidianLink, extractDate, DEFAULT_SEPARATOR } = require_parser();
var DEFAULT_SETTINGS = {
  // List of vault-relative folder paths to scan for daily notes
  // e.g. ["Logs", "Journal/Daily", ""]  — empty string means vault root
  logPaths: [""]
};
var DEFAULT_BLOCK_OPTIONS = {
  tag: null,
  separator: DEFAULT_SEPARATOR,
  show_tag: false,
  show_time: true,
  date_format: "compact",
  sort: "desc",
  limit: 0
};
function parseBlockOptions(source) {
  const opts = { ...DEFAULT_BLOCK_OPTIONS };
  for (const line of source.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    let value = trimmed.slice(colonIdx + 1).trim();
    if (key in opts) {
      if (key === "tag") value = value.replace(/^#+/, "");
      if (value === "true") opts[key] = true;
      else if (value === "false") opts[key] = false;
      else if (!isNaN(Number(value)) && value !== "") opts[key] = Number(value);
      else opts[key] = value;
    }
  }
  return opts;
}
function normalizePath(raw) {
  return raw.trim().replace(/^\/+|\/+$/g, "");
}
function isInLogPath(file, logPaths) {
  for (const p of logPaths) {
    if (p === "") return true;
    if (file.path.startsWith(p + "/") || // root-level: Logs/260323.md
    file.path.includes("/" + p + "/")) return true;
  }
  return false;
}
var EchoPlugin = class extends Plugin {
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new EchoSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor("echo", async (source, el, ctx) => {
      try {
        await this.renderEchoBlock(source, el, ctx);
      } catch (err) {
        el.createEl("p", {
          text: `Echo error: ${err.message}`,
          cls: "echo-error"
        });
        console.error("[Echo]", err);
      }
    });
  }
  onunload() {
  }
  async loadSettings() {
    const data = await this.loadData();
    this.settings = Object.assign({}, DEFAULT_SETTINGS, data);
    if (!Array.isArray(this.settings.logPaths)) {
      this.settings.logPaths = [""];
    }
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  // ─── Render ─────────────────────────────────────────────────────────────────
  async renderEchoBlock(source, el, ctx) {
    const opts = parseBlockOptions(source);
    if (!opts.tag) {
      el.createEl("p", {
        text: "Echo: please specify a tag. e.g.  tag: work",
        cls: "echo-empty"
      });
      return;
    }
    const requestedTag = opts.tag.replace(/^#+/, "");
    const logPaths = this.settings.logPaths.map(normalizePath);
    const allFiles = this.app.vault.getMarkdownFiles();
    const candidates = allFiles.filter((f) => isInLogPath(f, logPaths));
    let entries = [];
    for (const file of candidates) {
      const date = extractDate(file.basename);
      if (!date) continue;
      const content = await this.app.vault.read(file);
      const parsed = parseNote(content, date, file.path, opts.separator);
      const matching = parsed.filter(
        (e) => e.tag === opts.tag || // exact match
        e.tag.startsWith(opts.tag + "/")
        // child tag: migraine/attaque
      );
      entries.push(...matching);
    }
    entries.sort((a, b) => {
      const aKey = `${a.date}${a.time}`;
      const bKey = `${b.date}${b.time}`;
      return opts.sort === "asc" ? aKey.localeCompare(bKey) : bKey.localeCompare(aKey);
    });
    if (opts.limit > 0) {
      entries = entries.slice(0, opts.limit);
    }
    const container = el.createEl("div", { cls: "echo-feed" });
    if (entries.length === 0) {
      container.createEl("p", {
        text: `No entries found for #${opts.tag}.`,
        cls: "echo-empty"
      });
      return;
    }
    const vaultName = this.app.vault.getName();
    for (const entry of entries) {
      this.renderEntry(container, entry, opts, vaultName);
    }
  }
  // ─── Entry Renderer ──────────────────────────────────────────────────────────
  renderEntry(container, entry, opts, vaultName) {
    const entryEl = container.createEl("div", { cls: "echo-entry" });
    if (opts.show_time) {
      const timestamp = opts.date_format === "compact" ? formatTimestamp(entry.date, entry.time) : entry.time ? `${entry.date} \xB7 ${entry.time}` : entry.date;
      const link = buildObsidianLink(vaultName, entry.sourceFile);
      const tsEl = entryEl.createEl("a", {
        text: timestamp,
        cls: "echo-timestamp",
        href: link
      });
      const isChild = entry.tag !== opts.tag;
      if (opts.show_tag || isChild) {
        tsEl.createEl("span", {
          text: ` #${entry.tag}`,
          cls: "echo-tag"
        });
      }
    }
    const contentEl = entryEl.createEl("div", { cls: "echo-content" });
    if (entry.content) {
      try {
        const { MarkdownRenderer } = require("obsidian");
        MarkdownRenderer.render(
          this.app,
          entry.content,
          contentEl,
          entry.sourceFile,
          this
        );
      } catch (e) {
        contentEl.createEl("p", { text: entry.content });
      }
    }
  }
};
var EchoSettingTab = class extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Echo" });
    containerEl.createEl("p", {
      text: "Configure where Echo looks for your daily log files.",
      cls: "setting-item-description"
    });
    containerEl.createEl("h3", { text: "Log folders" });
    containerEl.createEl("p", {
      text: "Add one folder per line. Echo will scan these folders for daily note files (YYMMDD, YYYYMMDD, YYYY-MM-DD). Leave a path empty to scan the vault root.",
      cls: "setting-item-description"
    });
    const pathsContainer = containerEl.createEl("div", { cls: "echo-paths-list" });
    this.renderPathsList(pathsContainer);
    new Setting(containerEl).setName("Add folder").setDesc("Add another folder path to scan.").addButton(
      (btn) => btn.setButtonText("+ Add folder").setCta().onClick(async () => {
        this.plugin.settings.logPaths.push("");
        await this.plugin.saveSettings();
        this.display();
      })
    );
    containerEl.createEl("h3", { text: "Supported filename formats" });
    const table = containerEl.createEl("table", { cls: "echo-format-table" });
    const thead = table.createEl("thead");
    const hrow = thead.createEl("tr");
    hrow.createEl("th", { text: "Format" });
    hrow.createEl("th", { text: "Example" });
    hrow.createEl("th", { text: "Parsed as" });
    const tbody = table.createEl("tbody");
    const rows = [
      ["YYMMDD", "260323.md", "2026-03-23"],
      ["YYYYMMDD", "20260323.md", "2026-03-23"],
      ["YYYY-MM-DD", "2026-03-23.md", "2026-03-23"],
      ["YYMMDD - Note", "260320 - Gastro.md", "2026-03-20"]
    ];
    for (const [fmt, ex, parsed] of rows) {
      const row = tbody.createEl("tr");
      row.createEl("td", { text: fmt });
      row.createEl("td", { text: ex });
      row.createEl("td", { text: parsed });
    }
    containerEl.createEl("h3", { text: "Block syntax" });
    const pre = containerEl.createEl("pre", { cls: "echo-syntax-block" });
    pre.createEl("code", {
      text: "```echo\ntag: film-a-oublier\nseparator: h6\nshow_tag: false\nshow_time: true\ndate_format: compact\nsort: desc\nlimit: 0\n```"
    });
  }
  renderPathsList(container) {
    container.empty();
    const paths = this.plugin.settings.logPaths;
    if (paths.length === 0) {
      container.createEl("p", {
        text: "No folders configured. Echo will not find any notes.",
        cls: "echo-empty"
      });
      return;
    }
    paths.forEach((p, i) => {
      const row = new Setting(container).setName(`Folder ${i + 1}`).setDesc(p === "" ? "Vault root" : p).addText((text) => {
        text.setPlaceholder("e.g. Logs  or  Journal/Daily").setValue(p).onChange(async (value) => {
          this.plugin.settings.logPaths[i] = value;
          await this.plugin.saveSettings();
          row.setDesc(value === "" ? "Vault root" : value);
        });
      }).addButton(
        (btn) => btn.setIcon("trash").setTooltip("Remove this folder").onClick(async () => {
          this.plugin.settings.logPaths.splice(i, 1);
          await this.plugin.saveSettings();
          this.display();
        })
      );
    });
  }
};
module.exports = EchoPlugin;
