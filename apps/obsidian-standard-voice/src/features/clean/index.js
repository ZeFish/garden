"use strict";

const { Notice, MarkdownView } = require("obsidian");
const { cleanTranscriptOrChat } = require("./cleaner.js");

const DEFAULT_CLEAN_SETTINGS = {
  unwrapLines: true,
  stripFillerWords: false,
};

class CleanFeature {
  constructor(app, plugin) {
    this.app = app;
    this.plugin = plugin;
    if (!plugin.settings.clean) {
      plugin.settings.clean = { ...DEFAULT_CLEAN_SETTINGS };
    }
    this.settings = plugin.settings.clean;
  }

  async load() {
    this.plugin.addCommand({
      id: "clean-selection",
      name: "Clean selection to Standard Markdown",
      editorCallback: (editor) => {
        const selected = editor.getSelection();
        if (!selected) {
          new Notice("Select text first, or run 'Clean current note'.");
          return;
        }
        const cleaned = cleanTranscriptOrChat(selected, this.settings).trimEnd();
        editor.replaceSelection(cleaned);
        new Notice("Selection cleaned.");
      },
    });

    this.plugin.addCommand({
      id: "clean-note",
      name: "Clean current note to Standard Markdown",
      callback: async () => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) {
          new Notice("Open a Markdown note first.");
          return;
        }
        const raw = await this.app.vault.read(view.file);
        const cleaned = cleanTranscriptOrChat(raw, this.settings);
        if (cleaned === raw) {
          new Notice("Note is already clean.");
          return;
        }
        await this.app.vault.modify(view.file, cleaned);
        new Notice("Note cleaned to Standard Markdown.");
      },
    });
  }
}

module.exports = {
  CleanFeature,
  DEFAULT_CLEAN_SETTINGS,
};
