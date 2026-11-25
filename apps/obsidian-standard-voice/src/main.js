"use strict";

const { Plugin } = require("obsidian");
const { CleanFeature } = require("./features/clean/index.js");
const { VoiceFeature } = require("./features/voice/index.js");
const { StandardVoiceSettingTab } = require("./features/settings/index.js");

class StandardVoicePlugin extends Plugin {
  async onload() {
    this.settings = (await this.loadData()) || {};

    this.voice = new VoiceFeature(this.app, this);
    this.features = [
      new CleanFeature(this.app, this),
      this.voice,
    ];

    this.addSettingTab(new StandardVoiceSettingTab(this.app, this));

    for (const feature of this.features) {
      if (feature.load) await feature.load();
    }
  }

  async onunload() {
    for (const feature of this.features) {
      if (feature.unload) await feature.unload();
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

module.exports = StandardVoicePlugin;
