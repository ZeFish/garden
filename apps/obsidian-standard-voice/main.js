"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// src/features/clean/cleaner.js
var require_cleaner = __commonJS({
  "src/features/clean/cleaner.js"(exports2, module2) {
    "use strict";
    var CHAT_UI_NOISE_RE = /^(?:copy|copy code|copied!?|regenerate|retry|edit|share|good response|bad response|thumbs up|thumbs down|like|dislike|read aloud|more)$/i;
    var TIMESTAMP_LINE_RE = /^(?:\[?\d{1,2}:\d{2}(?::\d{2})?(?:\s?[ap]m)?\]?|\d{4}-\d{2}-\d{2}\s+\d{1,2}:\d{2}(?::\d{2})?)$/i;
    var SPEAKER_LINE_RE = /^(?:(you(?:\s+said)?|vous(?:\s+avez\s+dit)?|moi|me|user)|(gemini(?:\s+said)?|chatgpt|claude|assistant|ai|ia))\s*:?\s*(.*)$/i;
    var STRUCTURAL_LINE_RE = /^(?:#{1,6}\s|>\s?|[-*+]\s|\d+[.)]\s|\|\s?|---|___|\*\*\*|```)/;
    function splitFrontmatter(raw) {
      const match = raw.match(/^(---\r?\n[\s\S]*?\r?\n---\r?\n?)/);
      if (!match) return { frontmatter: "", body: raw };
      return {
        frontmatter: match[1],
        body: raw.slice(match[1].length)
      };
    }
    function formatSpeakerHeading(userLabel, assistantLabel) {
      if (userLabel) {
        return /^you/i.test(userLabel) ? "**You**" : "**Moi**";
      }
      const raw = (assistantLabel || "Assistant").replace(/\s+said$/i, "").trim();
      if (/^gemini/i.test(raw)) return "**Gemini**";
      if (/^chatgpt/i.test(raw)) return "**ChatGPT**";
      if (/^claude/i.test(raw)) return "**Claude**";
      return `**${raw.charAt(0).toUpperCase()}${raw.slice(1)}**`;
    }
    function removeFillerWords(text) {
      return text.replace(/\b(?:euh+|hum+|ben|genre|tsé)\s*,?\s+/gi, "").replace(/\s{2,}/g, " ");
    }
    function cleanTranscriptOrChat(input, options = {}) {
      const { unwrapLines = true, stripFillerWords = false } = options;
      if (!input || !input.trim()) return input;
      const { frontmatter, body } = splitFrontmatter(input);
      const lines = body.replace(/\r\n/g, "\n").replace(/\u00a0/g, " ").split("\n");
      const normalized = [];
      let inCodeFence = false;
      let speakerCount = 0;
      for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (trimmed.startsWith("```")) {
          inCodeFence = !inCodeFence;
          normalized.push(rawLine.replace(/[ \t]+$/, ""));
          continue;
        }
        if (inCodeFence) {
          normalized.push(rawLine);
          continue;
        }
        if (CHAT_UI_NOISE_RE.test(trimmed) || TIMESTAMP_LINE_RE.test(trimmed)) {
          continue;
        }
        const speakerMatch = trimmed.match(SPEAKER_LINE_RE);
        if (speakerMatch) {
          const [, userPart, assistantPart, inlineText] = speakerMatch;
          if (speakerCount > 0) {
            normalized.push("", "---", "");
          }
          speakerCount += 1;
          normalized.push(formatSpeakerHeading(userPart, assistantPart), "");
          if (inlineText && inlineText.trim()) {
            normalized.push(inlineText.trim());
          }
          continue;
        }
        let line = rawLine.replace(/[ \t]+$/, "").replace(/^\s*[•◦▪‣]\s+/, "- ").replace(/^\s*[-*+]\s{2,}/, "- ");
        if (stripFillerWords && !STRUCTURAL_LINE_RE.test(line.trim())) {
          line = removeFillerWords(line);
        }
        normalized.push(line);
      }
      const output = unwrapLines ? mergeWrappedParagraphLines(normalized) : normalized;
      const cleanedBody = output.join("\n").replace(/\n{3,}/g, "\n\n").trim();
      if (!frontmatter) return cleanedBody + "\n";
      const sep = frontmatter.endsWith("\n") ? "" : "\n";
      return `${frontmatter}${sep}
${cleanedBody}
`;
    }
    function mergeWrappedParagraphLines(lines) {
      const result = [];
      let inCodeFence = false;
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("```")) {
          inCodeFence = !inCodeFence;
          result.push(line);
          continue;
        }
        if (inCodeFence || trimmed === "") {
          result.push(line);
          continue;
        }
        const prev = result[result.length - 1];
        const canJoin = prev !== void 0 && prev.trim() !== "" && !STRUCTURAL_LINE_RE.test(trimmed) && !STRUCTURAL_LINE_RE.test(prev.trim()) && !/^\*\*(?:You|Moi|Gemini|ChatGPT|Claude|Assistant|Ai|Ia)\*\*$/.test(prev.trim()) && !/[.!?:;»)"']$/.test(prev.trim());
        if (canJoin) {
          result[result.length - 1] = `${prev.trimEnd()} ${trimmed}`;
        } else {
          result.push(trimmed);
        }
      }
      return result;
    }
    module2.exports = {
      cleanTranscriptOrChat,
      splitFrontmatter
    };
  }
});

// src/features/clean/index.js
var require_clean = __commonJS({
  "src/features/clean/index.js"(exports2, module2) {
    "use strict";
    var { Notice, MarkdownView } = require("obsidian");
    var { cleanTranscriptOrChat } = require_cleaner();
    var DEFAULT_CLEAN_SETTINGS = {
      unwrapLines: true,
      stripFillerWords: false
    };
    var CleanFeature2 = class {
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
          }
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
          }
        });
      }
    };
    module2.exports = {
      CleanFeature: CleanFeature2,
      DEFAULT_CLEAN_SETTINGS
    };
  }
});

// src/features/voice/parser.js
var require_parser = __commonJS({
  "src/features/voice/parser.js"(exports2, module2) {
    "use strict";
    var { splitFrontmatter } = require_cleaner();
    function markdownToSpeechParagraphs(markdown) {
      if (!markdown || !markdown.trim()) return [];
      const { body } = splitFrontmatter(markdown);
      let text = body.replace(/\r\n/g, "\n").replace(/%%[\s\S]*?%%/g, "\n").replace(/<!--[\s\S]*?-->/g, "\n").replace(/```[\s\S]*?```/g, "\n").replace(/!\[\[[^\]]+\]\]/g, "\n").replace(/!\[[^\]]*\]\([^)]+\)/g, "\n");
      text = text.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1").replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, "$1").replace(/https?:\/\/\S+/g, "");
      text = text.replace(
        /^>\s*\[![^\]]+\][+-]?\s*(.*)$/gm,
        (_, title) => title && title.trim() ? `${title.trim()}.` : ""
      ).replace(/^>\s?/gm, "");
      text = text.replace(/^[ \t]*(?:---+|___+|\*\*\*+)[ \t]*$/gm, "").replace(/^#{1,6}[ \t]+(.+)$/gm, "$1.").replace(/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+/gm, "").replace(/^[ \t]*[-*+][ \t]+/gm, "").replace(/^[ \t]*\d+[.)][ \t]+/gm, "").replace(/==([^=]+)==/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/_([^_]+)_/g, "$1").replace(/~~([^~]+)~~/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\|/g, ", ");
      return text.split(/\n{2,}/).map((block) => block.replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim()).filter((block) => /[a-zA-ZÀ-ÿ0-9]/.test(block));
    }
    module2.exports = {
      markdownToSpeechParagraphs
    };
  }
});

// src/features/voice/index.js
var require_voice = __commonJS({
  "src/features/voice/index.js"(exports2, module2) {
    "use strict";
    var { MarkdownView, Notice, requestUrl, setIcon } = require("obsidian");
    var { markdownToSpeechParagraphs } = require_parser();
    var DEFAULT_VOICE_SETTINGS = {
      provider: "gemini",
      geminiApiKey: "",
      geminiVoice: "Aoede",
      geminiModel: "gemini-2.5-flash-preview-tts",
      apiKey: "",
      voiceId: "XrExE9yKIg1WjnnlVkGX",
      // Matilda (calm, natural, warm)
      modelId: "eleven_multilingual_v2",
      speed: 1.1,
      useCache: true,
      cacheDir: "Kernel/voice-cache",
      fallbackToBrowserVoice: true
    };
    var SPEED_PRESETS = [0.9, 1, 1.1, 1.25];
    var GEMINI_VOICES = [
      { id: "Aoede", label: "Aoede \u2014 Breezy" },
      { id: "Achernar", label: "Achernar \u2014 Soft" },
      { id: "Achird", label: "Achird" },
      { id: "Algenib", label: "Algenib \u2014 Gravelly" },
      { id: "Algieba", label: "Algieba \u2014 Smooth" },
      { id: "Alnilam", label: "Alnilam \u2014 Firm" },
      { id: "Autonoe", label: "Autonoe \u2014 Bright" },
      { id: "Callirrhoe", label: "Callirrhoe \u2014 Easy-going" },
      { id: "Charon", label: "Charon \u2014 Informative" },
      { id: "Despina", label: "Despina \u2014 Smooth" },
      { id: "Enceladus", label: "Enceladus \u2014 Breathy" },
      { id: "Erinome", label: "Erinome \u2014 Clear" },
      { id: "Fenrir", label: "Fenrir \u2014 Excitable" },
      { id: "Gacrux", label: "Gacrux" },
      { id: "Iapetus", label: "Iapetus \u2014 Clear" },
      { id: "Kore", label: "Kore \u2014 Firm" },
      { id: "Laomedeia", label: "Laomedeia \u2014 Upbeat" },
      { id: "Leda", label: "Leda \u2014 Youthful" },
      { id: "Orus", label: "Orus \u2014 Firm" },
      { id: "Puck", label: "Puck \u2014 Upbeat" },
      { id: "Pulcherrima", label: "Pulcherrima" },
      { id: "Rasalgethi", label: "Rasalgethi \u2014 Informative" },
      { id: "Sadachbia", label: "Sadachbia" },
      { id: "Sadaltager", label: "Sadaltager" },
      { id: "Schedar", label: "Schedar \u2014 Even" },
      { id: "Sulafat", label: "Sulafat" },
      { id: "Umbriel", label: "Umbriel \u2014 Easy-going" },
      { id: "Vindemiatrix", label: "Vindemiatrix" },
      { id: "Zephyr", label: "Zephyr \u2014 Bright" },
      { id: "Zubenelgenubi", label: "Zubenelgenubi" }
    ];
    async function sha256Hex(text) {
      const data = new TextEncoder().encode(text);
      const digest = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    function normalizeForMatch(text) {
      return (text || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    }
    function pcm16ToWav(pcmBytes, sampleRate = 24e3) {
      const dataSize = pcmBytes.byteLength;
      const buffer = new ArrayBuffer(44 + dataSize);
      const view = new DataView(buffer);
      const writeStr = (offset, str) => {
        for (let i = 0; i < str.length; i += 1) {
          view.setUint8(offset + i, str.charCodeAt(i));
        }
      };
      writeStr(0, "RIFF");
      view.setUint32(4, 36 + dataSize, true);
      writeStr(8, "WAVE");
      writeStr(12, "fmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, "data");
      view.setUint32(40, dataSize, true);
      new Uint8Array(buffer, 44).set(pcmBytes);
      return buffer;
    }
    function base64ToUint8Array(base64) {
      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) {
        bytes[i] = bin.charCodeAt(i);
      }
      return bytes;
    }
    var RETRY_DELAYS_MS = [2e3, 4e3, 8e3];
    async function requestWithRetry(options) {
      for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
        const res = await requestUrl({ ...options, throw: false });
        if ((res.status === 429 || res.status >= 500) && attempt < RETRY_DELAYS_MS.length) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
          continue;
        }
        return res;
      }
    }
    var VoiceFeature2 = class {
      constructor(app, plugin) {
        this.app = app;
        this.plugin = plugin;
        if (!plugin.settings.voice) {
          plugin.settings.voice = { ...DEFAULT_VOICE_SETTINGS };
        }
        this.settings = plugin.settings.voice;
        this.paragraphs = [];
        this.index = 0;
        this.playing = false;
        this.paused = false;
        this.loading = false;
        this.runToken = 0;
        this.activeFile = null;
        this.audio = null;
        this.objectUrl = null;
        this.previewAudio = null;
        this.previewUrl = null;
        this.wakeLock = null;
        this.pendingFetches = /* @__PURE__ */ new Map();
        this.statusEl = null;
        this.pillEl = null;
        this.progressEl = null;
        this.playBtnEl = null;
        this.speedBtnEl = null;
      }
      async load() {
        this.plugin.addCommand({
          id: "read-note",
          name: "Read current note aloud",
          callback: () => this.readCurrentNote()
        });
        this.plugin.addCommand({
          id: "read-selection",
          name: "Read selection aloud",
          editorCallback: (editor, ctx) => {
            const selected = editor.getSelection();
            if (!selected) {
              new Notice("Select text first, or run 'Read current note aloud'.");
              return;
            }
            this.startReading(selected, ctx?.file || null);
          }
        });
        this.plugin.addCommand({
          id: "toggle-play-pause",
          name: "Play / Pause reading",
          callback: () => this.togglePause()
        });
        this.plugin.addCommand({
          id: "stop-reading",
          name: "Stop reading",
          callback: () => this.stop()
        });
        this.plugin.addCommand({
          id: "clear-note-cache",
          name: "Clear voice cache for current note",
          callback: () => this.clearCurrentNoteCache()
        });
        this.plugin.addCommand({
          id: "prune-cache",
          name: "Prune orphaned voice cache",
          callback: () => this.pruneOrphanedCache()
        });
        this.statusEl = this.plugin.addStatusBarItem();
        this.statusEl.addClass("stnd-voice-status");
        this.statusEl.setAttribute("aria-label", "Standard Voice: Read note");
        this.statusEl.addEventListener("click", () => {
          if (this.playing) this.stop();
          else this.readCurrentNote();
        });
        this.ensurePill();
        this.renderPill();
        this.renderStatus();
        this.updateCachedState();
        this.plugin.registerEvent(
          this.app.workspace.on("active-leaf-change", () => {
            this.updateCachedState();
          })
        );
        this.plugin.registerEvent(
          this.app.workspace.on("layout-change", () => {
            if (this.playing && this.paragraphs[this.index]) {
              this.showCachedIndicators();
              this.highlightActiveParagraph(this.paragraphs[this.index]);
            }
          })
        );
        this.plugin.registerDomEvent(document, "click", (evt) => {
          this.onDocumentClick(evt);
        });
        this.plugin.registerDomEvent(document, "visibilitychange", () => {
          if (document.visibilityState === "visible" && this.playing && !this.paused) {
            this.acquireWakeLock();
          }
        });
      }
      async unload() {
        this.stop();
        this.stopPreview();
        this.removePill();
        this.statusEl?.remove();
        this.statusEl = null;
      }
      async readCurrentNote() {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) {
          new Notice("Open a Markdown note first.");
          return;
        }
        const raw = await this.app.vault.read(view.file);
        await this.startReading(raw, view.file);
      }
      async startReading(markdown, file = null) {
        const paragraphs = markdownToSpeechParagraphs(markdown);
        if (paragraphs.length === 0) {
          new Notice("Nothing readable found in this note.");
          return;
        }
        const hasKey = this.hasActiveProviderKey();
        if (!hasKey && !this.settings.fallbackToBrowserVoice) {
          new Notice("Add your API key in Standard Voice settings.");
          return;
        }
        this.stop();
        this.activeFile = file;
        this.paragraphs = paragraphs;
        this.index = 0;
        this.playing = true;
        this.paused = false;
        this.ensurePill();
        this.renderStatus();
        this.renderPill();
        this.acquireWakeLock();
        this.showCachedIndicators();
        await this.playCurrentParagraph();
      }
      stop() {
        this.runToken += 1;
        this.playing = false;
        this.paused = false;
        this.loading = false;
        this.activeFile = null;
        this.paragraphs = [];
        this.index = 0;
        if (this.audio) {
          this.audio.pause();
          this.audio.src = "";
          this.audio = null;
        }
        if (this.objectUrl) {
          URL.revokeObjectURL(this.objectUrl);
          this.objectUrl = null;
        }
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        this.releaseWakeLock();
        this.clearHighlight();
        this.clearCachedIndicators();
        this.updateCachedState();
        this.renderPill();
        this.renderStatus();
      }
      togglePause() {
        if (!this.playing) {
          this.readCurrentNote();
          return;
        }
        this.paused = !this.paused;
        if (this.paused) this.releaseWakeLock();
        else this.acquireWakeLock();
        if (this.audio) {
          if (this.paused) this.audio.pause();
          else this.audio.play().catch(() => {
          });
        } else if ("speechSynthesis" in window) {
          if (this.paused) window.speechSynthesis.pause();
          else window.speechSynthesis.resume();
        }
        this.renderStatus();
        this.renderPill();
      }
      async step(delta) {
        if (!this.playing) return;
        const next = this.index + delta;
        if (next < 0 || next >= this.paragraphs.length) return;
        this.index = next;
        this.paused = false;
        await this.playCurrentParagraph();
      }
      cycleSpeed() {
        const idx = SPEED_PRESETS.indexOf(this.settings.speed);
        const next = SPEED_PRESETS[(idx + 1) % SPEED_PRESETS.length];
        this.settings.speed = next;
        if (this.audio) this.audio.playbackRate = next;
        this.plugin.saveSettings();
        this.renderPill();
      }
      async playCurrentParagraph() {
        const token = ++this.runToken;
        const text = this.paragraphs[this.index];
        if (!text) {
          this.stop();
          return;
        }
        if (this.audio) {
          this.audio.pause();
          this.audio.src = "";
          this.audio = null;
        }
        if (this.objectUrl) {
          URL.revokeObjectURL(this.objectUrl);
          this.objectUrl = null;
        }
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        if (!this.hasActiveProviderKey()) {
          this.playWithBrowserSpeech(text, token);
          return;
        }
        this.loading = true;
        this.highlightActiveParagraph(text);
        this.renderPill();
        try {
          const { buffer, mimeType } = await this.fetchOrLoadParagraphAudio(text);
          if (token !== this.runToken || !this.playing) return;
          this.loading = false;
          const blob = new Blob([buffer], { type: mimeType });
          this.objectUrl = URL.createObjectURL(blob);
          const audio = new Audio(this.objectUrl);
          audio.playbackRate = this.settings.speed;
          audio.onended = () => {
            if (token !== this.runToken || !this.playing) return;
            if (this.index + 1 < this.paragraphs.length) {
              this.index += 1;
              this.playCurrentParagraph();
            } else {
              this.stop();
            }
          };
          this.audio = audio;
          this.renderPill();
          if (!this.paused) {
            await audio.play();
            this.prefetchAhead(this.index + 1, 2);
          }
        } catch (err) {
          if (token !== this.runToken) return;
          console.error("Standard Voice error:", err);
          const providerLabel = this.settings.provider === "gemini" ? "Gemini" : "ElevenLabs";
          new Notice(`Standard Voice: ${err?.message || `${providerLabel} request failed`}`);
          this.stop();
        }
      }
      playWithBrowserSpeech(text, token) {
        if (!("speechSynthesis" in window)) {
          new Notice("Browser speech unavailable. Add a TTS API key in settings.");
          this.stop();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = this.settings.speed;
        utterance.lang = "fr-CA";
        utterance.onend = () => {
          if (token !== this.runToken || !this.playing) return;
          if (this.index + 1 < this.paragraphs.length) {
            this.index += 1;
            this.playCurrentParagraph();
          } else {
            this.stop();
          }
        };
        this.renderPill();
        window.speechSynthesis.speak(utterance);
      }
      hasActiveProviderKey() {
        return this.settings.provider === "gemini" ? Boolean(this.settings.geminiApiKey) : Boolean(this.settings.apiKey);
      }
      getCacheDir() {
        return (this.settings.cacheDir || `${this.plugin.manifest.dir}/cache`).replace(/^\/+|\/+$/g, "");
      }
      async getParagraphCachePath(text, provider = this.settings.provider) {
        const cacheDir = this.getCacheDir();
        const isGemini = provider === "gemini";
        const key = isGemini ? `gemini-v2:${this.settings.geminiModel}:${this.settings.geminiVoice}:${text}` : `${this.settings.voiceId}:${this.settings.modelId}:fr:${text}`;
        const ext = isGemini ? "wav" : "mp3";
        const hash = await sha256Hex(key);
        return {
          cacheDir,
          cachePath: `${cacheDir}/${hash}.${ext}`,
          mimeType: isGemini ? "audio/wav" : "audio/mpeg"
        };
      }
      async fetchOrLoadParagraphAudio(text) {
        const adapter = this.app.vault.adapter;
        const isGemini = this.settings.provider === "gemini";
        let cacheDir = null;
        let cachePath = null;
        let mimeType = isGemini ? "audio/wav" : "audio/mpeg";
        if (this.settings.useCache) {
          ({ cacheDir, cachePath, mimeType } = await this.getParagraphCachePath(text));
          if (await adapter.exists(cachePath)) {
            if (this.activeFile) {
              this.syncCachedTag(this.activeFile, true);
            }
            return { buffer: await adapter.readBinary(cachePath), mimeType };
          }
        }
        const dedupeKey = cachePath || `${this.settings.provider}:${text}`;
        if (this.pendingFetches.has(dedupeKey)) {
          return this.pendingFetches.get(dedupeKey);
        }
        const targetFile = this.activeFile;
        const promise = (async () => {
          const buffer = isGemini ? await this.fetchGeminiAudio(text) : await this.fetchElevenLabsAudio(text);
          if (cachePath) {
            if (!await adapter.exists(cacheDir)) {
              await adapter.mkdir(cacheDir);
            }
            await adapter.writeBinary(cachePath, buffer);
            const view = this.app.workspace.getActiveViewOfType(MarkdownView);
            const el = this.findParagraphElement(view, text);
            if (el) el.setAttribute("data-stnd-voice-cached", "true");
            this.pillEl?.setAttribute("data-has-cache", "true");
            if (targetFile) {
              this.syncCachedTag(targetFile, true);
            }
          }
          return { buffer, mimeType };
        })();
        this.pendingFetches.set(dedupeKey, promise);
        try {
          return await promise;
        } finally {
          this.pendingFetches.delete(dedupeKey);
        }
      }
      async prefetchAhead(startIdx, count) {
        if (!this.playing || !this.settings.useCache) return;
        const token = this.runToken;
        for (let offset = 0; offset < count; offset += 1) {
          if (token !== this.runToken || !this.playing) return;
          const nextText = this.paragraphs[startIdx + offset];
          if (!nextText) return;
          try {
            await this.fetchOrLoadParagraphAudio(nextText);
          } catch {
            return;
          }
        }
      }
      stopPreview() {
        if (this.previewAudio) {
          this.previewAudio.pause();
          this.previewAudio.src = "";
          this.previewAudio = null;
        }
        if (this.previewUrl) {
          URL.revokeObjectURL(this.previewUrl);
          this.previewUrl = null;
        }
      }
      async previewVoice() {
        if (!this.hasActiveProviderKey()) {
          return { ok: false, message: "No API key configured for the selected provider." };
        }
        this.stopPreview();
        const sample = "Bonjour Francis, voici un aper\xE7u de ma voix \xE0 vitesse normale.";
        const isGemini = this.settings.provider === "gemini";
        try {
          const buffer = isGemini ? await this.fetchGeminiAudio(sample) : await this.fetchElevenLabsAudio(sample);
          const blob = new Blob([buffer], { type: isGemini ? "audio/wav" : "audio/mpeg" });
          this.previewUrl = URL.createObjectURL(blob);
          const audio = new Audio(this.previewUrl);
          audio.playbackRate = 1;
          audio.onended = () => this.stopPreview();
          this.previewAudio = audio;
          await audio.play();
          return { ok: true };
        } catch (err) {
          return { ok: false, message: err?.message || "Preview failed" };
        }
      }
      async testConnection() {
        if (!this.hasActiveProviderKey()) {
          return { ok: false, message: "No API key configured for the selected provider." };
        }
        const start = Date.now();
        try {
          if (this.settings.provider === "gemini") {
            await this.fetchGeminiAudio("Bonjour.");
            return {
              ok: true,
              message: `Connected \xB7 Gemini (${this.settings.geminiVoice || "Aoede"}) \xB7 ${Date.now() - start}ms`
            };
          }
          await this.fetchElevenLabsAudio("Bonjour.");
          return {
            ok: true,
            message: `Connected \xB7 ElevenLabs (${this.settings.modelId}) \xB7 ${Date.now() - start}ms`
          };
        } catch (err) {
          return { ok: false, message: err?.message || "Connection failed" };
        }
      }
      async fetchGeminiAudio(text) {
        const model = this.settings.geminiModel || "gemini-2.5-flash-preview-tts";
        const voiceName = this.settings.geminiVoice || "Aoede";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(this.settings.geminiApiKey)}`;
        const body = JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Lis uniquement le texte suivant \xE0 voix haute en fran\xE7ais, \xE0 un rythme naturel, fluide et chaleureux :

${text}`
                }
              ]
            }
          ],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName }
              }
            }
          }
        });
        const res = await requestWithRetry({
          url,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body
        });
        if (res.status >= 400) {
          const msg = res.json?.error?.message || `Gemini HTTP ${res.status}`;
          throw new Error(msg);
        }
        const inline = res.json?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (!inline?.data) {
          const reason = res.json?.candidates?.[0]?.finishReason || "no audio";
          throw new Error(`Gemini returned no audio (${reason})`);
        }
        const pcm = base64ToUint8Array(inline.data);
        return pcm16ToWav(pcm, 24e3);
      }
      async fetchElevenLabsAudio(text) {
        const payload = {
          text,
          model_id: this.settings.modelId,
          voice_settings: {
            stability: 0.65,
            similarity_boost: 0.75,
            style: 0
          }
        };
        if (this.settings.modelId !== "eleven_multilingual_v2") {
          payload.language_code = "fr";
        }
        const res = await requestWithRetry({
          url: `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(this.settings.voiceId)}?output_format=mp3_44100_128`,
          method: "POST",
          headers: {
            "xi-api-key": this.settings.apiKey,
            "Content-Type": "application/json",
            Accept: "audio/mpeg"
          },
          body: JSON.stringify(payload)
        });
        if (res.status >= 400) {
          const msg = res.json?.detail?.message || `ElevenLabs HTTP ${res.status}`;
          throw new Error(msg);
        }
        return res.arrayBuffer;
      }
      ensurePill() {
        if (this.pillEl) return;
        const pill = document.createElement("div");
        pill.className = "stnd-voice-pill";
        const prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "clickable-icon";
        prevBtn.dataset.role = "transport";
        prevBtn.setAttribute("aria-label", "Previous paragraph");
        setIcon(prevBtn, "skip-back");
        prevBtn.addEventListener("click", () => this.step(-1));
        const playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.className = "clickable-icon";
        playBtn.addEventListener("click", () => {
          if (this.playing) this.togglePause();
          else this.readCurrentNote();
        });
        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "clickable-icon";
        nextBtn.dataset.role = "transport";
        nextBtn.setAttribute("aria-label", "Next paragraph");
        setIcon(nextBtn, "skip-forward");
        nextBtn.addEventListener("click", () => this.step(1));
        const progress = document.createElement("span");
        progress.className = "stnd-voice-progress";
        progress.dataset.role = "transport";
        const speedBtn = document.createElement("button");
        speedBtn.type = "button";
        speedBtn.className = "clickable-icon stnd-voice-speed";
        speedBtn.dataset.role = "transport";
        speedBtn.setAttribute("aria-label", "Playback speed");
        speedBtn.addEventListener("click", () => this.cycleSpeed());
        const clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.className = "clickable-icon";
        clearBtn.dataset.role = "transport";
        clearBtn.setAttribute("aria-label", "Clear voice cache for current note");
        setIcon(clearBtn, "trash-2");
        clearBtn.addEventListener("click", () => this.clearCurrentNoteCache());
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "clickable-icon";
        closeBtn.dataset.role = "transport";
        closeBtn.setAttribute("aria-label", "Stop reading");
        setIcon(closeBtn, "x");
        closeBtn.addEventListener("click", () => this.stop());
        pill.append(prevBtn, playBtn, nextBtn, progress, speedBtn, clearBtn, closeBtn);
        pill.addEventListener("mouseenter", () => this.showCachedIndicators());
        pill.addEventListener("mouseleave", () => {
          if (!this.playing) this.clearCachedIndicators();
        });
        document.body.appendChild(pill);
        this.pillEl = pill;
        this.progressEl = progress;
        this.playBtnEl = playBtn;
        this.speedBtnEl = speedBtn;
      }
      removePill() {
        this.clearCachedIndicators();
        this.pillEl?.remove();
        this.pillEl = null;
        this.progressEl = null;
        this.playBtnEl = null;
        this.speedBtnEl = null;
      }
      renderPill() {
        if (!this.pillEl) return;
        this.pillEl.setAttribute("data-state", this.playing ? "playing" : "idle");
        if (!this.playing) {
          setIcon(this.playBtnEl, "play");
          this.playBtnEl.setAttribute("aria-label", "Read current note");
          this.speedBtnEl.textContent = `${this.settings.speed}x`;
          return;
        }
        this.progressEl.textContent = this.loading ? "\u2026" : `${this.index + 1}/${this.paragraphs.length}`;
        setIcon(this.playBtnEl, this.paused ? "play" : "pause");
        this.playBtnEl.setAttribute("aria-label", this.paused ? "Resume" : "Pause");
        this.speedBtnEl.textContent = `${this.settings.speed}x`;
      }
      async acquireWakeLock() {
        if (this.wakeLock || !("wakeLock" in navigator)) return;
        try {
          this.wakeLock = await navigator.wakeLock.request("screen");
          this.wakeLock.addEventListener("release", () => {
            this.wakeLock = null;
          });
        } catch {
          this.wakeLock = null;
        }
      }
      releaseWakeLock() {
        if (!this.wakeLock) return;
        this.wakeLock.release().catch(() => {
        });
        this.wakeLock = null;
      }
      renderStatus() {
        if (!this.statusEl) return;
        if (this.playing) this.statusEl.setAttribute("data-active", "true");
        else this.statusEl.removeAttribute("data-active");
        this.statusEl.setText(this.playing ? "Voice \xB7 Playing" : "Voice");
      }
      clearHighlight() {
        document.querySelectorAll("[data-stnd-voice-reading]").forEach((el) => el.removeAttribute("data-stnd-voice-reading"));
      }
      clearCachedIndicators() {
        document.querySelectorAll("[data-stnd-voice-show-cache]").forEach((el) => el.removeAttribute("data-stnd-voice-show-cache"));
      }
      resetCachedElements() {
        this.clearCachedIndicators();
        document.querySelectorAll("[data-stnd-voice-cached]").forEach((el) => el.removeAttribute("data-stnd-voice-cached"));
      }
      findParagraphElement(view, text) {
        if (!view?.containerEl) return null;
        const target = normalizeForMatch(text);
        if (!target) return null;
        const snippet = target.slice(0, 48);
        const isPreview = view.getMode?.() === "preview";
        const selectors = isPreview ? ".markdown-preview-view p, .markdown-preview-view h1, .markdown-preview-view h2, .markdown-preview-view h3, .markdown-preview-view h4, .markdown-preview-view h5, .markdown-preview-view h6, .markdown-preview-view li" : ".cm-editor .cm-line";
        const candidates = view.containerEl.querySelectorAll(selectors);
        for (const el of candidates) {
          const candidate = normalizeForMatch(el.textContent);
          if (!candidate) continue;
          if (candidate === target || candidate.includes(snippet) || target.startsWith(candidate)) {
            return el;
          }
        }
        return null;
      }
      highlightActiveParagraph(text) {
        this.clearHighlight();
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        const el = this.findParagraphElement(view, text);
        if (!el) return;
        el.setAttribute("data-stnd-voice-reading", "true");
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      onDocumentClick(evt) {
        if (!this.playing) return;
        const target = evt.target;
        if (!(target instanceof Element)) return;
        if (target.closest(".stnd-voice-pill") || target.closest("a")) return;
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.containerEl) return;
        const block = target.closest(
          ".markdown-preview-view p, .markdown-preview-view h1, .markdown-preview-view h2, .markdown-preview-view h3, .markdown-preview-view h4, .markdown-preview-view h5, .markdown-preview-view h6, .markdown-preview-view li, .cm-editor .cm-line"
        );
        if (!block || !view.containerEl.contains(block)) return;
        const clicked = normalizeForMatch(block.textContent);
        if (!clicked) return;
        const idx = this.paragraphs.findIndex((p) => {
          const norm = normalizeForMatch(p);
          return norm === clicked || clicked.includes(norm.slice(0, 48)) || norm.startsWith(clicked);
        });
        if (idx === -1) return;
        this.index = idx;
        this.paused = false;
        this.playCurrentParagraph();
      }
      async getActiveNoteParagraphs() {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) return { view: null, paragraphs: [] };
        const raw = await this.app.vault.read(view.file);
        return { view, paragraphs: markdownToSpeechParagraphs(raw) };
      }
      async updateCachedState() {
        if (!this.pillEl) return;
        if (!this.settings.useCache) {
          this.pillEl.setAttribute("data-has-cache", "false");
          return;
        }
        const { view, paragraphs } = await this.getActiveNoteParagraphs();
        if (!view) {
          this.pillEl.setAttribute("data-has-cache", "false");
          return;
        }
        const adapter = this.app.vault.adapter;
        for (const text of paragraphs) {
          const { cachePath } = await this.getParagraphCachePath(text);
          if (await adapter.exists(cachePath)) {
            this.pillEl?.setAttribute("data-has-cache", "true");
            return;
          }
        }
        this.pillEl?.setAttribute("data-has-cache", "false");
      }
      async showCachedIndicators() {
        const { view, paragraphs } = await this.getActiveNoteParagraphs();
        if (!view) return;
        document.querySelectorAll("[data-stnd-voice-cached]").forEach((el) => el.removeAttribute("data-stnd-voice-cached"));
        const adapter = this.app.vault.adapter;
        for (const text of paragraphs) {
          const { cachePath } = await this.getParagraphCachePath(text);
          if (await adapter.exists(cachePath)) {
            const el = this.findParagraphElement(view, text);
            if (el) el.setAttribute("data-stnd-voice-cached", "true");
          }
        }
        view.containerEl.setAttribute("data-stnd-voice-show-cache", "true");
      }
      async clearCurrentNoteCache() {
        const { view, paragraphs } = await this.getActiveNoteParagraphs();
        if (!view) {
          new Notice("Open a Markdown note first.");
          return;
        }
        const wasPlaying = this.playing;
        if (wasPlaying) this.stop();
        const adapter = this.app.vault.adapter;
        let removed = 0;
        for (const text of paragraphs) {
          const { cachePath } = await this.getParagraphCachePath(text);
          if (await adapter.exists(cachePath)) {
            await adapter.remove(cachePath);
            removed += 1;
          }
        }
        this.resetCachedElements();
        this.updateCachedState();
        await this.syncCachedTag(view.file, false);
        new Notice(
          removed > 0 ? `Cleared voice cache for this note (${removed} paragraph${removed > 1 ? "s" : ""}).` : "No cached audio for this note."
        );
        if (wasPlaying) {
          await this.readCurrentNote();
        }
      }
      /**
       * Remove cached audio files that no longer match any paragraph in the vault
       * for the configured Gemini and ElevenLabs voices.
       */
      async pruneOrphanedCache() {
        const adapter = this.app.vault.adapter;
        const cacheDir = this.getCacheDir();
        if (!await adapter.exists(cacheDir)) {
          new Notice("Voice cache folder is empty.");
          return { removed: 0 };
        }
        const listing = await adapter.list(cacheDir);
        const audioFiles = (listing.files || []).filter((p) => /\.(?:wav|mp3)$/i.test(p));
        if (audioFiles.length === 0) {
          new Notice("No cached audio files found.");
          return { removed: 0 };
        }
        const activePaths = /* @__PURE__ */ new Set();
        const files = this.app.vault.getMarkdownFiles();
        for (const file of files) {
          const raw = await this.app.vault.cachedRead(file);
          const paragraphs = markdownToSpeechParagraphs(raw);
          for (const text of paragraphs) {
            const gemini = await this.getParagraphCachePath(text, "gemini");
            const eleven = await this.getParagraphCachePath(text, "elevenlabs");
            activePaths.add(gemini.cachePath);
            activePaths.add(eleven.cachePath);
          }
        }
        let removed = 0;
        for (const filePath of audioFiles) {
          if (!activePaths.has(filePath)) {
            await adapter.remove(filePath);
            removed += 1;
          }
        }
        this.resetCachedElements();
        this.updateCachedState();
        new Notice(
          removed > 0 ? `Pruned ${removed} orphaned audio file${removed > 1 ? "s" : ""} from cache.` : "Voice cache is already clean (0 orphaned files)."
        );
        return { removed };
      }
      /**
       * Add or remove the `voice-cached` frontmatter tag so notes with cached audio can be queried in Obsidian Bases.
       * @param {import("obsidian").TFile} file
       * @param {boolean} present
       */
      async syncCachedTag(file, present) {
        if (!file) return;
        const tag = "voice-cached";
        const cachedFm = this.app.metadataCache.getFileCache(file)?.frontmatter;
        const existing = Array.isArray(cachedFm?.tags) ? cachedFm.tags : typeof cachedFm?.tags === "string" ? cachedFm.tags.split(/[,\s]+/).filter(Boolean) : [];
        const hasTag = existing.includes(tag);
        if (present === hasTag) return;
        await this.app.fileManager.processFrontMatter(file, (fm) => {
          const list = Array.isArray(fm.tags) ? fm.tags.filter(Boolean) : typeof fm.tags === "string" ? fm.tags.split(/[,\s]+/).filter(Boolean) : [];
          if (present) {
            if (!list.includes(tag)) list.push(tag);
            fm.tags = list;
          } else {
            const filtered = list.filter((t) => t !== tag);
            if (filtered.length > 0) fm.tags = filtered;
            else if ("tags" in fm) fm.tags = [];
          }
        });
      }
    };
    module2.exports = {
      VoiceFeature: VoiceFeature2,
      DEFAULT_VOICE_SETTINGS,
      GEMINI_VOICES
    };
  }
});

// src/features/settings/index.js
var require_settings = __commonJS({
  "src/features/settings/index.js"(exports2, module2) {
    "use strict";
    var { Notice, PluginSettingTab, Setting } = require("obsidian");
    var { GEMINI_VOICES } = require_voice();
    var StandardVoiceSettingTab2 = class extends PluginSettingTab {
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
        new Setting(containerEl).setName("Provider").setDesc("Choose the text-to-speech engine.").addDropdown(
          (dropdown) => dropdown.addOption("gemini", "Gemini (2.5 Flash TTS)").addOption("elevenlabs", "ElevenLabs").setValue(provider).onChange(async (value) => {
            voice.provider = value;
            await this.plugin.saveSettings();
            this.display();
          })
        );
        if (provider === "gemini") {
          new Setting(containerEl).setName("Gemini API key").setDesc("Stored locally in Obsidian plugin data.").addText((text) => {
            text.inputEl.type = "password";
            text.setPlaceholder("AIza...").setValue(voice.geminiApiKey || "").onChange(async (value) => {
              voice.geminiApiKey = value.trim();
              await this.plugin.saveSettings();
            });
          });
          new Setting(containerEl).setName("Gemini voice").setDesc("30 prebuilt Gemini voices. Click Preview to test at 1.0x speed.").addDropdown((dropdown) => {
            for (const v of GEMINI_VOICES) {
              dropdown.addOption(v.id, v.label);
            }
            dropdown.setValue(voice.geminiVoice || "Aoede").onChange(async (value) => {
              voice.geminiVoice = value;
              await this.plugin.saveSettings();
            });
          }).addButton(
            (btn) => btn.setButtonText("Preview").onClick(async () => {
              btn.setDisabled(true);
              btn.setButtonText("Playing\u2026");
              const res = await this.plugin.voice.previewVoice();
              if (!res.ok) new Notice(`Standard Voice: ${res.message}`);
              btn.setButtonText("Preview");
              btn.setDisabled(false);
            })
          );
        } else {
          new Setting(containerEl).setName("ElevenLabs API key").setDesc("Stored locally in Obsidian plugin data.").addText((text) => {
            text.inputEl.type = "password";
            text.setPlaceholder("sk_...").setValue(voice.apiKey || "").onChange(async (value) => {
              voice.apiKey = value.trim();
              await this.plugin.saveSettings();
            });
          });
          new Setting(containerEl).setName("Voice ID").setDesc("ElevenLabs voice identifier (default: Matilda).").addText(
            (text) => text.setPlaceholder("XrExE9yKIg1WjnnlVkGX").setValue(voice.voiceId || "XrExE9yKIg1WjnnlVkGX").onChange(async (value) => {
              voice.voiceId = value.trim() || "XrExE9yKIg1WjnnlVkGX";
              await this.plugin.saveSettings();
            })
          );
          new Setting(containerEl).setName("Model").setDesc("eleven_multilingual_v2 gives the most natural French on premade voices.").addDropdown(
            (dropdown) => dropdown.addOption("eleven_multilingual_v2", "eleven_multilingual_v2 (Rich)").addOption("eleven_turbo_v2_5", "eleven_turbo_v2_5 (Fast)").addOption("eleven_flash_v2_5", "eleven_flash_v2_5 (Ultra-fast)").setValue(voice.modelId || "eleven_multilingual_v2").onChange(async (value) => {
              voice.modelId = value;
              await this.plugin.saveSettings();
            })
          );
        }
        const statusSetting = new Setting(containerEl).setName("API connection").setDesc("Verify the active provider and API key.").addButton(
          (btn) => btn.setButtonText("Test API").onClick(async () => {
            btn.setDisabled(true);
            btn.setButtonText("Testing\u2026");
            statusSetting.setDesc("Sending test request\u2026");
            const result = await this.plugin.voice.testConnection();
            statusSetting.setDesc(
              result.ok ? `\u2713 ${result.message}` : `\u2715 ${result.message}`
            );
            btn.setButtonText("Test API");
            btn.setDisabled(false);
          })
        );
        new Setting(containerEl).setName("Cache & Playback").setHeading();
        new Setting(containerEl).setName("Cache paragraph audio locally").setDesc("Reuses generated audio per paragraph hash so re-reading is instant and free.").addToggle(
          (toggle) => toggle.setValue(voice.useCache).onChange(async (value) => {
            voice.useCache = value;
            await this.plugin.saveSettings();
            this.display();
          })
        );
        if (voice.useCache) {
          new Setting(containerEl).setName("Cache folder").setDesc("Vault-relative folder (e.g. Kernel/voice-cache to sync with Obsidian Sync). Leave empty for plugin folder.").addText(
            (text) => text.setPlaceholder("Kernel/voice-cache").setValue(voice.cacheDir ?? "Kernel/voice-cache").onChange(async (value) => {
              voice.cacheDir = value.trim().replace(/^\/+|\/+$/g, "");
              await this.plugin.saveSettings();
            })
          );
          new Setting(containerEl).setName("Prune orphaned cache").setDesc("Delete cached audio files that no longer match any paragraph in your vault.").addButton(
            (btn) => btn.setButtonText("Prune now").onClick(async () => {
              btn.setDisabled(true);
              btn.setButtonText("Scanning\u2026");
              await this.plugin.voice.pruneOrphanedCache();
              btn.setButtonText("Prune now");
              btn.setDisabled(false);
            })
          );
        }
        new Setting(containerEl).setName("Fallback to browser voice when API key is empty").setDesc("Lets you test reading and controls without an API key.").addToggle(
          (toggle) => toggle.setValue(voice.fallbackToBrowserVoice).onChange(async (value) => {
            voice.fallbackToBrowserVoice = value;
            await this.plugin.saveSettings();
          })
        );
        new Setting(containerEl).setName("Clean (Chat & Transcripts)").setHeading();
        new Setting(containerEl).setName("Unwrap hard-wrapped lines").setDesc("Merges broken mid-sentence line wraps from transcripts or chat exports.").addToggle(
          (toggle) => toggle.setValue(clean.unwrapLines).onChange(async (value) => {
            clean.unwrapLines = value;
            await this.plugin.saveSettings();
          })
        );
        new Setting(containerEl).setName("Strip spoken filler words").setDesc("Removes common verbal fillers (euh, hum, ben, genre) during cleanup.").addToggle(
          (toggle) => toggle.setValue(clean.stripFillerWords).onChange(async (value) => {
            clean.stripFillerWords = value;
            await this.plugin.saveSettings();
          })
        );
      }
    };
    module2.exports = { StandardVoiceSettingTab: StandardVoiceSettingTab2 };
  }
});

// src/main.js
var { Plugin } = require("obsidian");
var { CleanFeature } = require_clean();
var { VoiceFeature } = require_voice();
var { StandardVoiceSettingTab } = require_settings();
var StandardVoicePlugin = class extends Plugin {
  async onload() {
    this.settings = await this.loadData() || {};
    this.voice = new VoiceFeature(this.app, this);
    this.features = [
      new CleanFeature(this.app, this),
      this.voice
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
};
module.exports = StandardVoicePlugin;
