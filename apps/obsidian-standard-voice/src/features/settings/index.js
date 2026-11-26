"use strict";

const { Notice, PluginSettingTab, Setting } = require("obsidian");
const { GEMINI_VOICES } = require("../voice/index.js");

class StandardVoiceSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    const voice = this.plugin.settings.voice;
    const clean = this.plugin.settings.clean;
    const provider = voice.provider || "gemini";

    new Setting(containerEl).setName("Voice").setHeading();

    new Setting(containerEl)
      .setName("Provider")
      .setDesc("Choose the text-to-speech engine.")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("gemini", "Gemini (2.5 Flash TTS)")
          .addOption("elevenlabs", "ElevenLabs")
          .setValue(provider)
          .onChange(async (value) => {
            voice.provider = value;
            await this.plugin.saveSettings();
            this.display();
          }),
      );

    if (provider === "gemini") {
      new Setting(containerEl)
        .setName("Gemini API key")
        .setDesc("Stored locally in Obsidian plugin data.")
        .addText((text) => {
          text.inputEl.type = "password";
          text
            .setPlaceholder("AIza...")
            .setValue(voice.geminiApiKey || "")
            .onChange(async (value) => {
              voice.geminiApiKey = value.trim();
              await this.plugin.saveSettings();
            });
        });

      new Setting(containerEl)
        .setName("Gemini voice")
        .setDesc("30 prebuilt Gemini voices. Click Preview to test at 1.0x speed.")
        .addDropdown((dropdown) => {
          for (const v of GEMINI_VOICES) {
            dropdown.addOption(v.id, v.label);
          }
          dropdown
            .setValue(voice.geminiVoice || "Aoede")
            .onChange(async (value) => {
              voice.geminiVoice = value;
              await this.plugin.saveSettings();
            });
        })
        .addButton((btn) =>
          btn.setButtonText("Preview").onClick(async () => {
            btn.setDisabled(true);
            btn.setButtonText("Playing…");
            const res = await this.plugin.voice.previewVoice();
            if (!res.ok) new Notice(`Standard Voice: ${res.message}`);
            btn.setButtonText("Preview");
            btn.setDisabled(false);
          }),
        );
    } else {
      new Setting(containerEl)
        .setName("ElevenLabs API key")
        .setDesc("Stored locally in Obsidian plugin data.")
        .addText((text) => {
          text.inputEl.type = "password";
          text
            .setPlaceholder("sk_...")
            .setValue(voice.apiKey || "")
            .onChange(async (value) => {
              voice.apiKey = value.trim();
              await this.plugin.saveSettings();
            });
        });

      new Setting(containerEl)
        .setName("Voice ID")
        .setDesc("ElevenLabs voice identifier (default: Matilda).")
        .addText((text) =>
          text
            .setPlaceholder("XrExE9yKIg1WjnnlVkGX")
            .setValue(voice.voiceId || "XrExE9yKIg1WjnnlVkGX")
            .onChange(async (value) => {
              voice.voiceId = value.trim() || "XrExE9yKIg1WjnnlVkGX";
              await this.plugin.saveSettings();
            }),
        );

      new Setting(containerEl)
        .setName("Model")
        .setDesc("eleven_multilingual_v2 gives the most natural French on premade voices.")
        .addDropdown((dropdown) =>
          dropdown
            .addOption("eleven_multilingual_v2", "eleven_multilingual_v2 (Rich)")
            .addOption("eleven_turbo_v2_5", "eleven_turbo_v2_5 (Fast)")
            .addOption("eleven_flash_v2_5", "eleven_flash_v2_5 (Ultra-fast)")
            .setValue(voice.modelId || "eleven_multilingual_v2")
            .onChange(async (value) => {
              voice.modelId = value;
              await this.plugin.saveSettings();
            }),
        );
    }

    const statusSetting = new Setting(containerEl)
      .setName("API connection")
      .setDesc("Verify the active provider and API key.")
      .addButton((btn) =>
        btn.setButtonText("Test API").onClick(async () => {
          btn.setDisabled(true);
          btn.setButtonText("Testing…");
          statusSetting.setDesc("Sending test request…");
          const result = await this.plugin.voice.testConnection();
          statusSetting.setDesc(
            result.ok ? `✓ ${result.message}` : `✕ ${result.message}`,
          );
          btn.setButtonText("Test API");
          btn.setDisabled(false);
        }),
      );

    new Setting(containerEl).setName("Cache & Playback").setHeading();

    new Setting(containerEl)
      .setName("Cache paragraph audio locally")
      .setDesc("Reuses generated audio per paragraph hash so re-reading is instant and free.")
      .addToggle((toggle) =>
        toggle.setValue(voice.useCache).onChange(async (value) => {
          voice.useCache = value;
          await this.plugin.saveSettings();
          this.display();
        }),
      );

    if (voice.useCache) {
      new Setting(containerEl)
        .setName("Cache folder")
        .setDesc("Vault-relative folder (e.g. Kernel/voice-cache to sync with Obsidian Sync). Leave empty for plugin folder.")
        .addText((text) =>
          text
            .setPlaceholder("Kernel/voice-cache")
            .setValue(voice.cacheDir ?? "Kernel/voice-cache")
            .onChange(async (value) => {
              voice.cacheDir = value.trim().replace(/^\/+|\/+$/g, "");
              await this.plugin.saveSettings();
            }),
        );

      new Setting(containerEl)
        .setName("Prune orphaned cache")
        .setDesc("Delete cached audio files that no longer match any paragraph in your vault.")
        .addButton((btn) =>
          btn.setButtonText("Prune now").onClick(async () => {
            btn.setDisabled(true);
            btn.setButtonText("Scanning…");
            await this.plugin.voice.pruneOrphanedCache();
            btn.setButtonText("Prune now");
            btn.setDisabled(false);
          }),
        );
    }

    new Setting(containerEl)
      .setName("Fallback to browser voice when API key is empty")
      .setDesc("Lets you test reading and controls without an API key.")
      .addToggle((toggle) =>
        toggle.setValue(voice.fallbackToBrowserVoice).onChange(async (value) => {
          voice.fallbackToBrowserVoice = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl).setName("Clean (Chat & Transcripts)").setHeading();

    new Setting(containerEl)
      .setName("Unwrap hard-wrapped lines")
      .setDesc("Merges broken mid-sentence line wraps from transcripts or chat exports.")
      .addToggle((toggle) =>
        toggle.setValue(clean.unwrapLines).onChange(async (value) => {
          clean.unwrapLines = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Strip spoken filler words")
      .setDesc("Removes common verbal fillers (euh, hum, ben, genre) during cleanup.")
      .addToggle((toggle) =>
        toggle.setValue(clean.stripFillerWords).onChange(async (value) => {
          clean.stripFillerWords = value;
          await this.plugin.saveSettings();
        }),
      );
  }
}

module.exports = { StandardVoiceSettingTab };
