"use strict";

const { MarkdownView, Notice, requestUrl, setIcon } = require("obsidian");
const { markdownToSpeechParagraphs } = require("./parser.js");

const DEFAULT_VOICE_SETTINGS = {
  provider: "gemini",
  geminiApiKey: "",
  geminiVoice: "Aoede",
  geminiModel: "gemini-2.5-flash-preview-tts",
  apiKey: "",
  voiceId: "XrExE9yKIg1WjnnlVkGX", // Matilda (calm, natural, warm)
  modelId: "eleven_multilingual_v2",
  speed: 1.1,
  useCache: true,
  cacheDir: "Kernel/voice-cache",
  fallbackToBrowserVoice: true,
};

const SPEED_PRESETS = [0.9, 1.0, 1.1, 1.25];

const GEMINI_VOICES = [
  { id: "Aoede", label: "Aoede — Breezy" },
  { id: "Achernar", label: "Achernar — Soft" },
  { id: "Achird", label: "Achird" },
  { id: "Algenib", label: "Algenib — Gravelly" },
  { id: "Algieba", label: "Algieba — Smooth" },
  { id: "Alnilam", label: "Alnilam — Firm" },
  { id: "Autonoe", label: "Autonoe — Bright" },
  { id: "Callirrhoe", label: "Callirrhoe — Easy-going" },
  { id: "Charon", label: "Charon — Informative" },
  { id: "Despina", label: "Despina — Smooth" },
  { id: "Enceladus", label: "Enceladus — Breathy" },
  { id: "Erinome", label: "Erinome — Clear" },
  { id: "Fenrir", label: "Fenrir — Excitable" },
  { id: "Gacrux", label: "Gacrux" },
  { id: "Iapetus", label: "Iapetus — Clear" },
  { id: "Kore", label: "Kore — Firm" },
  { id: "Laomedeia", label: "Laomedeia — Upbeat" },
  { id: "Leda", label: "Leda — Youthful" },
  { id: "Orus", label: "Orus — Firm" },
  { id: "Puck", label: "Puck — Upbeat" },
  { id: "Pulcherrima", label: "Pulcherrima" },
  { id: "Rasalgethi", label: "Rasalgethi — Informative" },
  { id: "Sadachbia", label: "Sadachbia" },
  { id: "Sadaltager", label: "Sadaltager" },
  { id: "Schedar", label: "Schedar — Even" },
  { id: "Sulafat", label: "Sulafat" },
  { id: "Umbriel", label: "Umbriel — Easy-going" },
  { id: "Vindemiatrix", label: "Vindemiatrix" },
  { id: "Zephyr", label: "Zephyr — Bright" },
  { id: "Zubenelgenubi", label: "Zubenelgenubi" },
];

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeForMatch(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function pcm16ToWav(pcmBytes, sampleRate = 24000) {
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

const RETRY_DELAYS_MS = [2000, 4000, 8000];

/**
 * Execute an Obsidian requestUrl call with exponential backoff on 429 and 5xx responses.
 * @param {import("obsidian").RequestUrlParam} options
 */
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

class VoiceFeature {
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
    this.pendingFetches = new Map();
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
      callback: () => this.readCurrentNote(),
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
      },
    });

    this.plugin.addCommand({
      id: "toggle-play-pause",
      name: "Play / Pause reading",
      callback: () => this.togglePause(),
    });

    this.plugin.addCommand({
      id: "stop-reading",
      name: "Stop reading",
      callback: () => this.stop(),
    });

    this.plugin.addCommand({
      id: "clear-note-cache",
      name: "Clear voice cache for current note",
      callback: () => this.clearCurrentNoteCache(),
    });

    this.plugin.addCommand({
      id: "prune-cache",
      name: "Prune orphaned voice cache",
      callback: () => this.pruneOrphanedCache(),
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
      }),
    );

    this.plugin.registerEvent(
      this.app.workspace.on("layout-change", () => {
        if (this.playing && this.paragraphs[this.index]) {
          this.showCachedIndicators();
          this.highlightActiveParagraph(this.paragraphs[this.index]);
        }
      }),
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
      else this.audio.play().catch(() => {});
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
    return this.settings.provider === "gemini"
      ? Boolean(this.settings.geminiApiKey)
      : Boolean(this.settings.apiKey);
  }

  getCacheDir() {
    return (
      this.settings.cacheDir || `${this.plugin.manifest.dir}/cache`
    ).replace(/^\/+|\/+$/g, "");
  }

  async getParagraphCachePath(text, provider = this.settings.provider) {
    const cacheDir = this.getCacheDir();
    const isGemini = provider === "gemini";
    const key = isGemini
      ? `gemini-v2:${this.settings.geminiModel}:${this.settings.geminiVoice}:${text}`
      : `${this.settings.voiceId}:${this.settings.modelId}:fr:${text}`;
    const ext = isGemini ? "wav" : "mp3";
    const hash = await sha256Hex(key);
    return {
      cacheDir,
      cachePath: `${cacheDir}/${hash}.${ext}`,
      mimeType: isGemini ? "audio/wav" : "audio/mpeg",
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
      const buffer = isGemini
        ? await this.fetchGeminiAudio(text)
        : await this.fetchElevenLabsAudio(text);

      if (cachePath) {
        if (!(await adapter.exists(cacheDir))) {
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
    const sample = "Bonjour Francis, voici un aperçu de ma voix à vitesse normale.";
    const isGemini = this.settings.provider === "gemini";
    try {
      const buffer = isGemini
        ? await this.fetchGeminiAudio(sample)
        : await this.fetchElevenLabsAudio(sample);
      const blob = new Blob([buffer], { type: isGemini ? "audio/wav" : "audio/mpeg" });
      this.previewUrl = URL.createObjectURL(blob);
      const audio = new Audio(this.previewUrl);
      audio.playbackRate = 1.0;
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
          message: `Connected · Gemini (${this.settings.geminiVoice || "Aoede"}) · ${Date.now() - start}ms`,
        };
      }
      await this.fetchElevenLabsAudio("Bonjour.");
      return {
        ok: true,
        message: `Connected · ElevenLabs (${this.settings.modelId}) · ${Date.now() - start}ms`,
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
              text: `Lis uniquement le texte suivant à voix haute en français, à un rythme naturel, fluide et chaleureux :\n\n${text}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const res = await requestWithRetry({
      url,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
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
    return pcm16ToWav(pcm, 24000);
  }

  async fetchElevenLabsAudio(text) {
    const payload = {
      text,
      model_id: this.settings.modelId,
      voice_settings: {
        stability: 0.65,
        similarity_boost: 0.75,
        style: 0.0,
      },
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
        Accept: "audio/mpeg",
      },
      body: JSON.stringify(payload),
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

    this.progressEl.textContent = this.loading
      ? "…"
      : `${this.index + 1}/${this.paragraphs.length}`;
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
    this.wakeLock.release().catch(() => {});
    this.wakeLock = null;
  }

  renderStatus() {
    if (!this.statusEl) return;
    if (this.playing) this.statusEl.setAttribute("data-active", "true");
    else this.statusEl.removeAttribute("data-active");
    this.statusEl.setText(this.playing ? "Voice · Playing" : "Voice");
  }

  clearHighlight() {
    document
      .querySelectorAll("[data-stnd-voice-reading]")
      .forEach((el) => el.removeAttribute("data-stnd-voice-reading"));
  }

  clearCachedIndicators() {
    document
      .querySelectorAll("[data-stnd-voice-show-cache]")
      .forEach((el) => el.removeAttribute("data-stnd-voice-show-cache"));
  }

  resetCachedElements() {
    this.clearCachedIndicators();
    document
      .querySelectorAll("[data-stnd-voice-cached]")
      .forEach((el) => el.removeAttribute("data-stnd-voice-cached"));
  }

  findParagraphElement(view, text) {
    if (!view?.containerEl) return null;
    const target = normalizeForMatch(text);
    if (!target) return null;
    const snippet = target.slice(0, 48);

    const isPreview = view.getMode?.() === "preview";
    const selectors = isPreview
      ? ".markdown-preview-view p, .markdown-preview-view h1, .markdown-preview-view h2, .markdown-preview-view h3, .markdown-preview-view h4, .markdown-preview-view h5, .markdown-preview-view h6, .markdown-preview-view li"
      : ".cm-editor .cm-line";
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
      ".markdown-preview-view p, .markdown-preview-view h1, .markdown-preview-view h2, .markdown-preview-view h3, .markdown-preview-view h4, .markdown-preview-view h5, .markdown-preview-view h6, .markdown-preview-view li, .cm-editor .cm-line",
    );
    if (!block || !view.containerEl.contains(block)) return;

    const clicked = normalizeForMatch(block.textContent);
    if (!clicked) return;

    const idx = this.paragraphs.findIndex((p) => {
      const norm = normalizeForMatch(p);
      return (
        norm === clicked ||
        clicked.includes(norm.slice(0, 48)) ||
        norm.startsWith(clicked)
      );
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

    document
      .querySelectorAll("[data-stnd-voice-cached]")
      .forEach((el) => el.removeAttribute("data-stnd-voice-cached"));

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
      removed > 0
        ? `Cleared voice cache for this note (${removed} paragraph${removed > 1 ? "s" : ""}).`
        : "No cached audio for this note.",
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
    if (!(await adapter.exists(cacheDir))) {
      new Notice("Voice cache folder is empty.");
      return { removed: 0 };
    }

    const listing = await adapter.list(cacheDir);
    const audioFiles = (listing.files || []).filter((p) => /\.(?:wav|mp3)$/i.test(p));
    if (audioFiles.length === 0) {
      new Notice("No cached audio files found.");
      return { removed: 0 };
    }

    const activePaths = new Set();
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
      removed > 0
        ? `Pruned ${removed} orphaned audio file${removed > 1 ? "s" : ""} from cache.`
        : "Voice cache is already clean (0 orphaned files).",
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
    const existing = Array.isArray(cachedFm?.tags)
      ? cachedFm.tags
      : typeof cachedFm?.tags === "string"
        ? cachedFm.tags.split(/[,\s]+/).filter(Boolean)
        : [];
    const hasTag = existing.includes(tag);
    if (present === hasTag) return;

    await this.app.fileManager.processFrontMatter(file, (fm) => {
      const list = Array.isArray(fm.tags)
        ? fm.tags.filter(Boolean)
        : typeof fm.tags === "string"
          ? fm.tags.split(/[,\s]+/).filter(Boolean)
          : [];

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
}

module.exports = {
  VoiceFeature,
  DEFAULT_VOICE_SETTINGS,
  GEMINI_VOICES,
};
