"use strict";

const { parseFolderList, isInFolderList } = require("../../utils/folders.js");

const obsidian_1 = require("obsidian");
const {
  KNOWN_TOKENS,
  isPublishIntent,
  isPublishable,
  } = require("../../constants");
const core = require("../../core.js");
const { StndConfirmModal } = require("./modals/confirm-modal");
const { SyncJournal } = require("./journal");
const { SyncJournalModal } = require("./modals/journal-modal");

// The progress modal's result kinds, in the journal's words.
const JOURNAL_EVENTS = { synced: "pushed", created: "downloaded" };
const { StndPublishModal } = require("./modals/publish-modal");
const { StndAskModal } = require("./modals/ask-modal");
const { StndShareModal } = require("./modals/share-modal");
const {
  SyncProgressModal,
  SyncPreviewModal,
  PruneUnpublishedModal,
  RemoteOnlyNotesModal,
} = require("./modals/sync-modals");
const {
  slugify,
  frontmatterSlug,
  resolveNoteSlug,
  slugPath,
  LocalNoteIndex,
  isTwoWay,
} = require("./sync-utils");
const {
  getNoteFrontmatterAsync,
} = require("../../utils/frontmatter");

// How long a started connection stays valid (sign-in by e-mail code can take a moment).
const CONNECT_WINDOW_MS = 15 * 60 * 1000;
const CONNECT_STORAGE_KEY = "standard-garden-connect";

// Called when the server says the key is no longer valid (401). Set by the
// Garden feature, which owns the reconnect prompt.
let authFailureHandler = null;

// A permalink can hold slashes ("5-reference/overview"). Encoded as one piece the
// slash becomes %2F and the server does not find the note: encode each part.

async function fetchWithRetry(url, options = {}, maxAttempts = 5) {
  let attempt = 0;
  let delay = 2000;
  while (true) {
    attempt++;
    try {
      const res = await obsidian_1.requestUrl({
        url,
        method: options.method || "GET",
        headers: options.headers || {},
        body: options.body,
        throw: false,
      });
      const safeParseJson = () => {
        try {
          return JSON.parse(res.text || "{}");
        } catch {
          return null;
        }
      };
      if (res.status === 429) {
        if (attempt >= maxAttempts) {
          return {
            ...res,
            ok: false,
            json: async () => safeParseJson(),
          };
        }
        const retryHeader = res.headers && (res.headers["retry-after"] || res.headers["Retry-After"]);
        let waitMs = 0;
        if (retryHeader) {
          const seconds = parseInt(retryHeader, 10);
          waitMs = isNaN(seconds) ? delay : seconds * 1000;
        } else {
          waitMs = delay + Math.random() * 1000;
          delay *= 2;
        }
        console.warn(
          `Standard: Rate limited (429). Retrying in ${waitMs}ms (attempt ${attempt}/${maxAttempts})...`
        );
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }
      if (res.status === 401 && authFailureHandler) authFailureHandler();
      return {
        ...res,
        ok: res.status >= 200 && res.status < 300,
        json: async () => safeParseJson(),
      };
    } catch (err) {
      if (attempt >= maxAttempts) {
        throw err;
      }
      const waitMs = delay + Math.random() * 1000;
      delay *= 2;
      console.warn(
        `Standard: Network error. Retrying in ${waitMs}ms (attempt ${attempt}/${maxAttempts})...`,
        err
      );
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}


// ─── Garden ───────────────────────────────────────────────────────────────────
// Standard Garden publish + AI-token client. Talks to the standard.garden API:
// verifies the API key, publishes/unpublishes notes (uploading embedded images
// to the CDN), and requests AI-generated design tokens.

class GardenFeature {
  constructor(app, plugin) {
    this.app = app;
    this.plugin = plugin;
    this.syncIntervalTimer = null;
    this.attachmentCache = new Map(); // path -> { mtime, size, contentHash, cdnUrl }
    this.noteStatsCache = new Map(); // path -> { views, citations, related, created_at, updated_at, online }
    this.lastAttachmentUploadTime = 0;
    this.remoteOnly = null; // online notes with no local file (null = not checked yet)
    this.lastRemoteOnlyCheck = 0;
  }

  getExcludedFolders() {
    const raw = this.plugin.settings?.excludedFolders;
    if (this._lastExcludedRaw !== raw || !this._cachedExcludedList) {
      this._lastExcludedRaw = raw;
      this._cachedExcludedList = parseFolderList(raw);
    }
    return this._cachedExcludedList;
  }

  isPathExcluded(filePath, parsedExcluded = null) {
    const list = parsedExcluded || this.getExcludedFolders();
    return isInFolderList(filePath, list);
  }

  getPublishableFiles() {
    const all = this.app.vault.getMarkdownFiles();
    const excluded = this.getExcludedFolders();
    return all.filter((file) => !isInFolderList(file.path, excluded));
  }

  // One sentence a person can act on, built from whatever the last request said,
  // instead of a bare "failed" that hides whether it is the network, the quota or
  // the note.
  failureMessage(verb, file) {
    const raw = String(this.lastError || "");
    let why = "";
    if (/offline|network|ERR_INTERNET|ERR_NETWORK|ERR_CONNECTION|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|Failed to fetch|timed? ?out/i.test(raw)) {
      why = "You seem to be offline. Check your connection and try again.";
    } else if (/HTTP 401/.test(raw)) {
      why = "Your Garden connection is no longer valid. Reconnect from the Garden panel.";
    } else if (/HTTP 429/.test(raw)) {
      why = "Too many requests. Wait a minute and try again.";
    } else if (/HTTP 413/.test(raw)) {
      why = "This note is too large to publish.";
    } else if (/HTTP 5\d\d/.test(raw)) {
      why = "Standard Garden is having trouble right now. Try again in a few minutes.";
    } else {
      const server = raw.match(/^HTTP \d+: (.+)$/);
      why = server ? server[1] : raw; // the server's own words: a quota, a moderation message
    }
    return `Standard: Could not ${verb} "${file.basename}".${why ? " " + why : ""}`;
  }

  // The server answered 401: the key was removed from the account, or the
  // account itself is gone. Say so once in a while, with the way out, instead
  // of letting every publish fail with a generic error.
  handleAuthFailure() {
    if (!this.plugin.settings.apiKey) return;
    const now = Date.now();
    if (this._authPromptAt && now - this._authPromptAt < 10 * 60 * 1000) return;
    this._authPromptAt = now;
    new StndConfirmModal(
      this.app,
      "Standard Garden no longer recognizes this connection.\n\nIt may have been removed from your account. Reconnect to keep publishing.",
      "Reconnect",
      () => this.startConnect(),
    ).open();
  }

  async load() {
    authFailureHandler = () => this.handleAuthFailure();
    if (this.plugin.settings.apiKey) {
      setTimeout(() => this.refreshRemoteOnly(true), 8000);
    }
    if (this.plugin.settings.autoSync && this.plugin.settings.apiKey) {
      setTimeout(() => {
        this.pollRemoteChanges();
      }, 5000);
    }
    this.setupAutoSyncInterval();
    this.plugin.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => this.onNoteRenamed(file, oldPath)),
    );

    // Cross-garden wikilinks (`[[@user/slug]]` or `[[@user/slug|alias]]`):
    // render as resolved links in Reading View and open on standard.garden
    // on click instead of creating an empty local `@user/slug.md` file.
    const CROSS_GARDEN_LINK_RE = /^@([a-zA-Z0-9_-]+)\/([^\s#|\]]+)/;
    this.plugin.registerMarkdownPostProcessor((el) => {
      for (const a of el.querySelectorAll("a.internal-link")) {
        const href = a.getAttribute("data-href") || a.getAttribute("href") || "";
        const m = href.match(CROSS_GARDEN_LINK_RE);
        if (!m) continue;
        const activeFile = this.app.workspace.getActiveFile();
        const dest = this.app.metadataCache.getFirstLinkpathDest(href, activeFile?.path || "");
        if (dest) continue;
        a.classList.remove("is-unresolved");
        a.classList.add("external-link");
        a.setAttribute("title", `Open https://standard.garden/@${m[1]}/${m[2]}`);
      }
    });

    this.plugin.registerDomEvent(
      document,
      "click",
      (evt) => {
        const target = evt.target;
        if (!(target instanceof Element)) return;
        const linkEl = target.closest("a.internal-link");
        if (!linkEl) return;
        const href = linkEl.getAttribute("data-href") || linkEl.getAttribute("href") || "";
        const m = href.match(CROSS_GARDEN_LINK_RE);
        if (!m) return;
        const activeFile = this.app.workspace.getActiveFile();
        const dest = this.app.metadataCache.getFirstLinkpathDest(href, activeFile?.path || "");
        if (dest) return;
        evt.preventDefault();
        evt.stopPropagation();
        this._openExternal(`https://standard.garden/@${m[1]}/${m[2]}`);
      },
      true,
    );
  }

  // The address of a published note follows its filename, unless the user
  // chose a permalink of their own. When a note is renamed, release an
  // auto-generated permalink; the next push moves the online note to its new
  // address in place, since the garden finds it by its short link.
  async onNoteRenamed(file, oldPath) {
    if (!file?.path?.endsWith(".md")) return;
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter || {};
    const oldBaseSlug = slugify(oldPath.split("/").pop().replace(/\.md$/, ""));
    if (slugify(file.basename) === oldBaseSlug) return;
    const currentSlug = frontmatterSlug(fm) ?? "";
    const isAutoSlug = !currentSlug || currentSlug === oldBaseSlug || currentSlug === "readme";
    if (!isAutoSlug) return; // deliberate custom permalink: keep it
    await this.app.fileManager.processFrontMatter(file, (f) => {
      delete f.permalink;
      delete f.slug;
      delete f["garden-url"];
      if (f.title && slugify(f.title) === oldBaseSlug) f.title = file.basename;
    });
  }

  unload() {
    authFailureHandler = null;
    if (this.syncIntervalTimer) {
      clearInterval(this.syncIntervalTimer);
      this.syncIntervalTimer = null;
    }
  }

  setupAutoSyncInterval() {
    if (this.syncIntervalTimer) {
      clearInterval(this.syncIntervalTimer);
      this.syncIntervalTimer = null;
    }

    const enabled = !!this.plugin.settings.autoSync;
    if (enabled && this.plugin.settings.apiKey) {
      // Polling passif toutes les 5 minutes (300 000 ms)
      const timer = window.setInterval(() => {
        this.pollRemoteChanges();
      }, 5 * 60 * 1000);
      
      this.syncIntervalTimer = timer;
      this.plugin.registerInterval(timer);
    }
  }

  async pollRemoteChanges() {
    if (!this.plugin.settings.apiKey) return;
    this.refreshRemoteOnly();
    try {
      const activeFile = this.app.workspace.getActiveFile();
      const { PublishStatusFeature } = require("../publish-status/index.js");
      const statusFeature = this.plugin.features.find((f) => f instanceof PublishStatusFeature);
      if (statusFeature && activeFile) {
        await statusFeature.triggerStatusCheck(activeFile);
      }
    } catch (e) {
      // Ignorer silencieusement les erreurs réseau en tâche de fond
    }
  }



  checkApiKeyAndShowModal() {
    if (!this.plugin.settings.apiKey) {
      new StndConfirmModal(
        this.app,
        "You're not connected to Standard Garden yet.\nConnect your account to publish notes.",
        "Connect",
        () => this.startConnect()
      ).open();
      return false;
    }
    return true;
  }

  async verifyApiKey(statusEl, onComplete) {
    if (!this.plugin.settings.apiKey) {
      this.plugin.settings.apiUsername = "";
      await this.plugin.saveSettings();
      this.plugin.updateRibbonIconsVisibility();
      if (onComplete) onComplete();
      return;
    }
    try {
      const response = await obsidian_1.requestUrl({
        url: `${this.plugin.settings.apiUrl}/me`,
        headers: { "x-api-key": this.plugin.settings.apiKey },
        throw: false,
      });
      if (response.status >= 200 && response.status < 300) {
        const data = response.json;
        this.plugin.settings.apiUsername = data.username || "";
        await this.plugin.saveSettings();
        this.plugin.updateRibbonIconsVisibility();
        if (statusEl) statusEl.setText(`✓ @${data.username}`);
      } else {
        this.plugin.settings.apiUsername = "";
        await this.plugin.saveSettings();
        this.plugin.updateRibbonIconsVisibility();
        if (statusEl) statusEl.setText("✗ Invalid key");
      }
    } catch {
      if (statusEl) statusEl.setText("✗ Could not connect");
    }
    if (onComplete) onComplete();
  }

  // ── Account linking (no copy-paste key) ──────────────────────────────────────
  // Opens the garden's /connect/obsidian page — the same generic connect
  // pipeline every app (Reveal included) authorizes through — with a
  // one-time `state` nonce. After the user authorizes, that page deep-links
  // back via obsidian://standard-connect (handled in main.js →
  // handleConnectCallback).
  startConnect() {
    const base = (this.plugin.settings.apiUrl || "https://standard.garden/api")
      .replace(/\/api\/?$/, "");
    const state =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    this._connectState = state;
    // A connection may only be completed by the browser page we opened, soon
    // after opening it. Without this window any link could hand us a key.
    this._connectExpires = Date.now() + CONNECT_WINDOW_MS;
    // Also kept on this device: on a phone Obsidian is often restarted while the
    // browser is open, and the nonce in memory would be gone when the key comes back.
    try {
      this.plugin.app.saveLocalStorage(
        CONNECT_STORAGE_KEY,
        JSON.stringify({ state, expires: this._connectExpires }),
      );
    } catch (_) {}
    // `device` makes the key this device's own: the phone and the computer can
    // both be connected, and connecting one never signs the other out.
    const url = `${base}/connect/obsidian?state=${encodeURIComponent(state)}&device=${encodeURIComponent(this.getDeviceId())}`;
    this._openExternal(url);
    new obsidian_1.Notice("Garden: finish connecting in your browser, then come back here.");
  }

  // An id for THIS device, kept with Obsidian's per-device storage rather than in
  // the plugin's data.json — that file is shared by Obsidian Sync or iCloud, which
  // would give the phone and the computer the same id.
  getDeviceId() {
    const KEY = "standard-garden-device-id";
    const valid = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{6,32}$/.test(v);
    const app = this.plugin.app;
    let id = null;
    try {
      id = app.loadLocalStorage(KEY);
    } catch (_) {}
    if (!valid(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
      try {
        app.saveLocalStorage(KEY, id);
      } catch (_) {}
    }
    return id;
  }

  // The connect page hands the key back via an `obsidian://standard-connect`
  // deep link, which only routes to Obsidian from the SYSTEM browser. A plain
  // `window.open` gets captured by the Web viewer core plugin and rendered in an
  // in-app <webview>, where `obsidian://` goes nowhere (the "Retour à Obsidian"
  // button looks dead). So on desktop we hand off through Electron's shell,
  // which always opens the OS default browser; mobile uses window.open.
  _openExternal(url) {
    if (obsidian_1.Platform.isDesktop) {
      try {
        require("electron").shell.openExternal(url);
        return;
      } catch (e) {
        // Fall through to window.open if Electron isn't reachable.
      }
    }
    window.open(url, "_blank");
  }

  async handleConnectCallback(params) {
    const key = params && params.key;
    const username = (params && params.username) || "";
    const state = (params && params.state) || "";
    if (!key) {
      new obsidian_1.Notice("Garden: connection cancelled (missing key).");
      return;
    }
    // `obsidian://standard-connect?key=…` can be opened by ANY web page or
    // document, so a callback is accepted only if we started a connection
    // ourselves, it is still fresh, and it echoes our one-time nonce. Without
    // all three, anyone could swap in their own key and have this vault publish
    // into THEIR garden.
    // The nonce in memory, or — after a restart — the one kept on this device.
    if (!this._connectState) {
      try {
        const saved = JSON.parse(this.plugin.app.loadLocalStorage(CONNECT_STORAGE_KEY) || "null");
        if (saved && saved.state && saved.expires) {
          this._connectState = saved.state;
          this._connectExpires = saved.expires;
        }
      } catch (_) {}
    }
    const pending = this._connectState;
    const fresh = this._connectExpires && Date.now() < this._connectExpires;
    if (!pending || !fresh) {
      this._connectState = null;
      new obsidian_1.Notice("Garden: that connection link was not started from Obsidian, or it expired. Use “Connect to Garden” and try again.");
      return;
    }
    if (state !== pending) {
      new obsidian_1.Notice("Garden: connection skipped (invalid token).");
      return;
    }
    this._connectState = null;
    this._connectExpires = 0;
    try {
      this.plugin.app.saveLocalStorage(CONNECT_STORAGE_KEY, "");
    } catch (_) {}
    this.plugin.settings.apiKey = key;
    this.plugin.settings.apiUsername = username;
    await this.plugin.saveSettings();
    // Confirm the key works (also sets the verified username + ribbon icons).
    await this.verifyApiKey(null, () => {
      if (this.plugin.settingTab) {
        this.plugin.settingTab.display();
      }
    });
    // Everything that was showing "not connected" updates right away.
    this.plugin.panel?.render?.();
    this.plugin.publishStatus?.refreshAll?.();
    const who = this.plugin.settings.apiUsername || username;
    const next = this.plugin.settings.firstPublishDone ? "" : " Open a note and press Publish to plant your first one.";
    new obsidian_1.Notice(
      (who ? `Garden: connected as @${who} ✓` : "Garden: connected ✓") + next,
      8000,
    );
  }

  // The connection code the page offers when the deep link did not get through:
  // base64url of the same parameters the link carries.
  promptConnectCode() {
    const { ConnectCodeModal } = require("./modals/connect-code-modal.js");
    new ConnectCodeModal(this.plugin.app, (code) => {
      let params;
      try {
        const json = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
        params = JSON.parse(decodeURIComponent(escape(json)));
      } catch (_) {
        new obsidian_1.Notice("Garden: that code is not valid. Copy it again from the connection page.");
        return;
      }
      this.handleConnectCallback(params);
    }).open();
  }

  showJournal() {
    new SyncJournalModal(this.app, this.journal).open();
  }

  // What the garden did and refused, one line each (see journal.js).
  get journal() {
    if (!this._journal) this._journal = new SyncJournal(this.app, this.plugin.manifest.dir);
    return this._journal;
  }

  isSyncing = false;

  async syncAllPublished() {
    if (this.isSyncing) {
      new obsidian_1.Notice("Garden: a sync is already running. Please wait.");
      return;
    }
    this.isSyncing = true;
    this._bulkRunning = true; // a bulk run journals every outcome itself (publishNote / unpublishNote then stay quiet)
    try {
      await this.runSyncAllPublished();
    } finally {
      this._bulkRunning = false;
      this.isSyncing = false;
    }
  }

  // ── The sync engine ────────────────────────────────────────────────────────
  // Every sync decision is made by the shared engine (the same code as the
  // `garden` command). The plugin gives it the vault and draws the result.

  // The garden's own client, over Obsidian's request function (it has no CORS).
  gardenClient() {
    const { createGardenClient } = require("../../engine.js");
    const fetchImpl = async (url, init = {}) => {
      const res = await obsidian_1.requestUrl({
        url,
        method: init.method || "GET",
        headers: init.headers || {},
        body: init.body,
        throw: false,
      });
      if (res.status === 401 && authFailureHandler) authFailureHandler();
      return {
        ok: res.status >= 200 && res.status < 300,
        status: res.status,
        statusText: "",
        headers: { get: (k) => res.headers?.[String(k).toLowerCase()] ?? null },
        json: async () => res.json,
        text: async () => res.text,
        arrayBuffer: res.arrayBuffer,
      };
    };
    return createGardenClient({ apiUrl: this.plugin.settings.apiUrl, apiKey: this.plugin.settings.apiKey, fetchImpl });
  }

  // The sync direction setting is the engine's policy: two-way is "merge" (the
  // newer copy wins), one-way is "local" (this vault wins, nothing comes down).
  // One engine per policy and key, so the hashes of attached files are kept
  // between runs instead of read again every time.
  makeEngine(policy = isTwoWay(this.plugin.settings) ? "merge" : "local") {
    const key = `${policy}|${this.plugin.settings.apiUrl}|${this.plugin.settings.apiKey}`;
    this._engines ||= new Map();
    if (!this._engines.has(key)) {
      const { createEngine } = require("../../engine.js");
      const { createObsidianFolder, mirrorSettings } = require("./obsidian-folder.js");
      mirrorSettings(this.app).catch(() => {});
      this._engines.set(
        key,
        createEngine({
          folder: createObsidianFolder(this.app, { listNotes: () => this.getPublishableFiles() }),
          garden: this.gardenClient(),
          policy,
        }),
      );
    }
    return this._engines.get(key);
  }

  // What the header counters show, from one plan: online notes that are not in
  // the vault, and notes a sync would send or bring down under the chosen policy.
  summarize(plan) {
    const online = new Map(plan.online.map((n) => [n.slug || "~root", n]));
    const policy = isTwoWay(this.plugin.settings) ? "merge" : "local";
    return {
      remoteOnly: plan.actions
        .filter((a) => a.action === "download")
        .map((a) => ({ ...online.get(a.slug), slug: a.slug === "~root" ? "" : a.slug, action: a })),
      pendingSyncCount: core
        .withPolicy(plan.actions, policy)
        .filter((a) => a.action === "create" || a.action === "update" || a.action === "pull" || a.action === "unpublish").length,
    };
  }

  // Background check for the counters. Throttled unless force=true; shares an
  // in-flight request across callers.
  async refreshRemoteOnly(force = false) {
    if (!this.plugin.settings.apiKey) {
      this.remoteOnly = null;
      this.pendingSyncCount = 0;
      return;
    }
    const now = Date.now();
    if (!force && now - this.lastRemoteOnlyCheck < 120000) return;
    if (this._refreshPromise) return this._refreshPromise;
    this.lastRemoteOnlyCheck = now;

    this._refreshPromise = (async () => {
      try {
        const state = this.summarize(await this.makeEngine("merge").plan());
        const changed =
          (this.remoteOnly?.length ?? -1) !== state.remoteOnly.length ||
          this.pendingSyncCount !== state.pendingSyncCount;
        this.remoteOnly = state.remoteOnly;
        this.pendingSyncCount = state.pendingSyncCount;
        if (changed || force) {
          this.plugin.panel?.render?.();
          this.plugin.publishStatus?.refreshStatusBar?.();
        }
      } catch (e) {
        // Background check: stay silent on network errors.
      } finally {
        this._refreshPromise = null;
      }
    })();

    return this._refreshPromise;
  }

  // Send one note, by the engine's rule. True when it is online; false with
  // `lastError` (and `lastStale` when the garden holds a newer copy) otherwise.
  async publishNote(file, { force = false } = {}) {
    this.lastError = null;
    this.lastStale = false;
    try {
      const r = await this.makeEngine().push(file.path, { force });
      if (r.status !== "published") {
        this.lastError = r.reason;
        this.journal.log("failed", file.basename, r.reason || "");
        return false;
      }
      this.journal.log(force ? "forced" : "published", file.basename);
      return true;
    } catch (err) {
      this.lastError = err.message || String(err);
      this.lastStale = /changed online/.test(this.lastError);
      this.journal.log(this.lastStale ? "stale" : "failed", file.basename, this.lastError);
      return false;
    }
  }

  // Replace a note with its online copy; the version it replaces is kept.
  async pullFile(file) {
    const engine = this.makeEngine("merge");
    const s = await engine.status(file.path);
    if (!s.online) return false;
    const r = await engine.pull(file.path, s.online.slug || "~root", s.online);
    this.journal.log("pulled", file.basename, r.failed?.length ? `${r.failed.length} file(s) linked online` : "");
    if (r.failed?.length) {
      new obsidian_1.Notice(`Garden: ${file.basename} was pulled, but ${r.failed.length} file(s) could not be downloaded and stay linked online.`, 8000);
    }
    return true;
  }

  // Where one note stands, for the status bar and the panel.
  async checkNoteStatus(file) {
    if (!this.plugin.settings.apiKey || this.isPathExcluded(file.path)) {
      return { status: "unpublished" };
    }
    try {
      const s = await this.makeEngine().status(file.path);
      if (!s.online) return { status: "unpublished" };
      const o = s.online;
      this.noteStatsCache.set(file.path, {
        views: o.views || 0,
        citations: Array.isArray(o.citations) ? o.citations : [],
        related: Array.isArray(o.related) ? o.related : [],
        created_at: o.created_at,
        updated_at: o.updated_at,
        online: true,
      });
      const STATUS = { current: "synced", pull: "outdated", none: "desynced" };
      return { status: STATUS[s.action] || "changed", reason: s.reason };
    } catch (err) {
      console.error("Standard: Error checking note status:", err);
      return { status: "error" };
    }
  }

  async runDownloadNewOnlineNotes() {
    try {
      // Downloading is asked for explicitly, so it runs under either direction.
      const engine = this.makeEngine("merge");
      const plan = await engine.plan();
      // Notes already here take the keys the garden owns (address, short link).
      if (plan.fixes.length) await engine.apply({ ...plan, actions: [] });
      const { remoteOnly } = this.summarize(plan);

      const decision = await new Promise((resolve) => {
        new RemoteOnlyNotesModal(this.app, this, remoteOnly, plan.onlineCount - remoteOnly.length, resolve).open();
      });
      if (!decision) {
        await this.refreshRemoteOnly(true);
        return;
      }

      const results = await engine.apply({ ...plan, fixes: [], actions: decision.toDownload.map((n) => n.action) });
      const done = results.filter((r) => r.status === "done").map((r) => r.path);
      const failed = results.filter((r) => r.status === "failed");
      for (const r of failed) this.journal.log("failed", r.slug, r.error);
      for (const path of done) this.journal.log("downloaded", path);

      let deletedCount = 0;
      let deleteFailed = 0;
      for (const remoteNote of decision.toDelete) {
        if (await this.unpublishNote(null, remoteNote.slug)) deletedCount++;
        else deleteFailed++;
      }

      const summary = [];
      if (done.length) {
        const extra = done.length > 3 ? ` (+${done.length - 3} more)` : "";
        summary.push(`Downloaded ${done.length}: ${done.slice(0, 3).join(", ")}${extra}`);
      }
      if (failed.length) summary.push(`${failed.length} failed to download`);
      if (deletedCount) summary.push(`Removed ${deletedCount} online`);
      if (deleteFailed) summary.push(`${deleteFailed} failed to remove`);
      if (summary.length) new obsidian_1.Notice(`Garden: ${summary.join(" · ")}.`, 7000);
      await this.refreshRemoteOnly(true);
    } catch (err) {
      console.error("Garden: Error during downloading online notes:", err);
      new obsidian_1.Notice(`Garden: Failed to download online notes. ${err?.message || ""}`.trim());
    }
  }

  async runSyncAllPublished() {
    if (!this.checkApiKeyAndShowModal()) return;
    if (!(await this.ensureUsername())) return;

    try {
      const engine = this.makeEngine();
      const plan = await engine.plan();
      const nameOf = (a) => (a.path ? a.path.split("/").pop().replace(/\.md$/, "") : a.slug);
      const GROUP = { create: "publish", update: "update", pull: "pull", download: "create" };
      const actions = plan.actions.filter((a) => GROUP[a.action]);
      const problems = plan.actions.filter((a) => a.action === "conflict" || a.action === "blocked");
      const upToDate = plan.actions.filter((a) => a.action === "current").length;

      if (actions.length === 0 && plan.fixes.length === 0) {
        new obsidian_1.Notice(
          problems.length
            ? `Garden: nothing to sync. ${problems.length} note(s) need you: ${problems.map((p) => `${nameOf(p)} (${p.reason})`).slice(0, 3).join("; ")}`
            : "Garden: everything is up to date.",
        );
        return;
      }

      let chosen = actions;
      if (actions.length) {
        const rows = actions.map((a) => ({
          task: { name: nameOf(a), slug: a.slug, action: a },
          group: GROUP[a.action],
          detail: a.reason || "",
          danger: false,
          checked: true,
        }));
        const approved = await new Promise((resolve) => new SyncPreviewModal(this.app, rows, upToDate, resolve, problems.map((p) => ({ name: nameOf(p), reason: p.reason || p.action }))).open());
        if (!approved) {
          new obsidian_1.Notice("Garden: sync cancelled, nothing was changed.");
          return;
        }
        // The modal hands back the tasks it was given.
        chosen = rows.filter((r) => approved.has(r.task)).map((r) => r.task.action);
        if (chosen.length === 0) {
          new obsidian_1.Notice("Garden: nothing selected, nothing was changed.");
          return;
        }
      }

      const breakdown = {
        toPublish: chosen.filter((a) => a.action === "create" || a.action === "update").length,
        toUnpublish: chosen.filter((a) => a.action === "unpublish").length,
        toCreate: chosen.filter((a) => a.action === "download" || a.action === "pull").length,
      };
      const modal = new SyncProgressModal(this.app, chosen.length, breakdown);
      modal.open();
      const record = (type, name, detail = "") => {
        if (type !== "skipped") this.journal.log(JOURNAL_EVENTS[type] || type, name, detail);
        modal.recordResult(type, name, detail);
      };
      this.journal.log("run-start", "", `${isTwoWay(this.plugin.settings) ? "merge" : "local"}, ${chosen.length} action(s)`);

      const counts = { synced: 0, pulled: 0, created: 0, unpublished: 0, skipped: 0, failed: 0 };
      let i = 0;
      await engine.apply(
        { ...plan, actions: chosen },
        {
          shouldStop: () => modal.cancelled,
          onResult: (r) => {
            const name = nameOf(r);
            if (r.status === "failed") {
              counts.failed++;
              record("failed", name, r.error);
            } else if (r.status === "skipped") {
              counts.skipped++;
              record("skipped", name, r.reason);
            } else if (r.action === "unpublish") {
              counts.unpublished++;
              record("unpublished", name);
            } else if (r.action === "download") {
              counts.created++;
              record("created", name, r.warning || "");
            } else if (r.action === "pull") {
              counts.pulled++;
              record("pulled", name, r.warning || "");
            } else {
              counts.synced++;
              record("synced", name);
            }
            i++;
            modal.update({ index: i, current: name, ...counts });
          },
        },
      );

      this.journal.log(
        "run-end",
        "",
        `sent ${counts.synced}, pulled ${counts.pulled}, downloaded ${counts.created}, unchanged ${upToDate}, failed ${counts.failed}`,
      );
      modal.done({
        ...counts,
        skipped: upToDate + counts.skipped,
        notesOnline: plan.onlineCount,
        stats: { imagesChecked: 0, imagesReused: 0, imagesUploaded: 0, imagesFailed: 0, failedImages: [] },
      });
      await this.refreshRemoteOnly(true);
      new obsidian_1.Notice(
        `Garden: sync ${modal.cancelled ? "cancelled" : "finished"}. ${counts.synced + counts.pulled + counts.created} action(s), ${upToDate} unchanged, ${counts.failed} failed.`,
      );
    } catch (err) {
      console.error("Standard: sync error:", err);
      this.journal.log("run-error", "", err?.message || String(err));
      new obsidian_1.Notice(`Garden: sync failed. ${err?.message || ""}`.trim());
    }
  }

  // True while a download runs. The vault is only looked at once, at the start:
  // a second click before the first run has written its files sees "nothing
  // here yet" and writes every note again ("Name (1)", "Name (2)"…).
  isDownloading = false;

  async downloadNewOnlineNotes() {
    if (!this.checkApiKeyAndShowModal()) {
      return;
    }
    if (this.isDownloading) {
      new obsidian_1.Notice("Garden: a download is already running. Please wait.");
      return;
    }
    this.isDownloading = true;
    try {
      await this.runDownloadNewOnlineNotes();
    } finally {
      this.isDownloading = false;
    }
  }

  async publishCurrentNote() {
    if (!this.checkApiKeyAndShowModal()) {
      return;
    }
    const activeFile = this.app.workspace.getActiveFile();
    if (!activeFile) {
      new obsidian_1.Notice("Standard: No active note to publish.");
      return;
    }
    if (this.isPathExcluded(activeFile.path)) {
      new obsidian_1.Notice(`Standard: this note is in a folder excluded from publishing (${activeFile.path}).`);
      return;
    }
    const result = await this.publishWithCheck(activeFile);
    if (result === true) {
      if (this.plugin.settings.openAfterPublish) {
        this.viewLiveVersion(activeFile);
      }
    } else if (result === false) {
      new obsidian_1.Notice(this.failureMessage("publish", activeFile), 8000);
    }
    // null = user cancelled the confirmation modal — do nothing
  }

  // Unpublish the active note: removes the online version (with confirmation)
  // and clears the publish keys from frontmatter. The local file is untouched.
  async unpublishCurrentNote() {
    if (!this.checkApiKeyAndShowModal()) {
      return;
    }
    const activeFile = this.app.workspace.getActiveFile();
    if (!activeFile) {
      new obsidian_1.Notice("Standard: No active note to unpublish.");
      return;
    }
    const result = await this.deleteOnlineVersion(activeFile);
    if (result === true) {
      new obsidian_1.Notice(
        `Standard: "${activeFile.basename}" removed from the garden.`,
      );
    } else if (result === false) {
      new obsidian_1.Notice(this.failureMessage("unpublish", activeFile), 8000);
    }
    // null = cancelled
  }

  // Nettoie et dépublie du jardin toutes les notes qui ne sont plus publiques localement
  async cleanUnpublishedNotes() {
    // Removing notes from the garden is not switched on yet: for now the plugin
    // only synchronizes. Kept here so the rule can be revisited on purpose.
    new obsidian_1.Notice("Standard: removing notes is not enabled yet. Sync only publishes and downloads.");
    return;
    if (!this.checkApiKeyAndShowModal()) {
      return;
    }

    new obsidian_1.Notice("Standard: Looking for notes to unpublish...");

    try {
      const res = await fetchWithRetry(`${this.plugin.settings.apiUrl}/publish`, {
        method: "GET",
        headers: { "x-api-key": this.plugin.settings.apiKey },
      });

      let remoteNotes = [];
      if (res.ok) {
        const data = await res.json();
        remoteNotes = data.notes || [];
      } else {
        new obsidian_1.Notice("Standard: Could not fetch the online notes.");
        return;
      }

      const files = this.getPublishableFiles();
      const localIndex = new LocalNoteIndex(this.app, files, {});
      const publishKey =
        (this.plugin.settings.keyPrefix || "") + this.plugin.settings.publishKey;

      const itemsToPrune = [];
      const handledFiles = new Set();

      // 1. Examiner les notes en ligne. Une note en ligne sans fichier local n'est
      // jamais proposée au retrait : `sync` la télécharge. Seule une note locale
      // qui n'a pas publish: ET visibility: est proposée.
      for (const remoteNote of remoteNotes) {
        const localFile = localIndex.findMatchForRemote(remoteNote);
        const slug = remoteNote.slug || "~root";

        if (localFile) {
          handledFiles.add(localFile);
          const fm = this.app.metadataCache.getFileCache(localFile)?.frontmatter || {};
          if (!isPublishable(fm)) {
            itemsToPrune.push({
              slug,
              title: localFile.basename,
              file: localFile,
              reason: "draft",
            });
          }
        }
      }

      // 2. Examiner les notes locales possédant des métadonnées de publication obsolètes
      for (const file of files) {
        if (handledFiles.has(file)) continue;
        const fm = this.app.metadataCache.getFileCache(file)?.frontmatter || {};
        if (!isPublishable(fm) && (fm["garden-url"] || fm["garden-short"])) {
          const slug = resolveNoteSlug(fm, file.basename, { wire: true });

          itemsToPrune.push({
            slug,
            title: file.basename,
            file,
            reason: "stale_local",
          });
        }
      }

      if (itemsToPrune.length === 0) {
        new obsidian_1.Notice(
          "Standard: No unpublished notes to clean up. Your garden is perfectly in sync!"
        );
        return;
      }

      new PruneUnpublishedModal(this.app, this, itemsToPrune).open();
    } catch (error) {
      console.error("Standard: Cleanup error:", error);
      new obsidian_1.Notice("Standard: Could not search the notes.");
    }
  }

  getGardenDomain() {
    try {
      const files = this.app.vault.getMarkdownFiles();
      for (const file of files) {
        const cache = this.app.metadataCache.getFileCache(file);
        const fm = cache?.frontmatter || {};
        const isRoot = fm.permalink === "/" || fm.permalink === "index" || file.basename.toLowerCase() === "index";
        if (isRoot && rawDomain) {
          return String(rawDomain)
            .trim()
            .replace(/^https?:\/\//, "")
            .replace(/\/$/, "");
        }
      }
    } catch (e) {
      console.error("Standard: Error scanning for garden-domain:", e);
    }
    return null;
  }

  buildLiveUrlForSlug(resolvedSlug) {
    const clean = String(resolvedSlug || "").replace(/^\/+|\/+$/g, "");
    const slugPart = clean === "~root" ? "" : clean;
    const domain = this.getGardenDomain();
    if (domain) {
      return slugPart === ""
        ? `https://${domain}`
        : `https://${domain}/${slugPart}`;
    }
    const base = "https://standard.garden";
    return slugPart === ""
      ? `${base}/@${this.plugin.settings.apiUsername}`
      : `${base}/@${this.plugin.settings.apiUsername}/${slugPart}`;
  }

  getLiveUrl(file) {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter || {};
    const fmSlug = frontmatterSlug(fm);
    const basenameSlug = slugify(file.basename);
    if (fmSlug !== undefined) {
      const resolved = fmSlug;
      if (!(resolved.toLowerCase() === "readme" && basenameSlug !== "readme")) {
        return this.buildLiveUrlForSlug(resolved);
      }
    }
    if (fm["garden-url"]) {
      const url = String(fm["garden-url"]).trim();
      if (!(/\/readme\/?$/i.test(url) && basenameSlug !== "readme")) {
        return url;
      }
    }
    return this.buildLiveUrlForSlug(basenameSlug);
  }

  viewLiveVersion(file) {
    const activeFile = file || this.app.workspace.getActiveFile();
    if (!activeFile) {
      new obsidian_1.Notice("Standard: No active note.");
      return;
    }
    const url = this.getLiveUrl(activeFile);

    if (this.plugin.settings.openInObsidianWeb) {
      // Tenter d'ouvrir dans un volet séparé en utilisant le visionneur web natif d'Obsidian
      const leaf = this.app.workspace.getLeaf("split", "vertical");
      leaf.setViewState({
        type: "webviewer",
        state: { url: url },
      });
    } else {
      this._openExternal(url);
    }
  }

  copyLiveUrl(file) {
    const activeFile = file || this.app.workspace.getActiveFile();
    if (!activeFile) {
      new obsidian_1.Notice("Standard: No active note.");
      return;
    }
    const url = this.getLiveUrl(activeFile);
    navigator.clipboard.writeText(url);
  }

  copyShortUrl(file) {
    const activeFile = file || this.app.workspace.getActiveFile();
    if (!activeFile) {
      new obsidian_1.Notice("Standard: No active note.");
      return;
    }
    const fm = this.app.metadataCache.getFileCache(activeFile)?.frontmatter || {};
    const short = fm["garden-short"] ?? fm.garden_short ?? fm.short_url;
    if (short) {
      navigator.clipboard.writeText(String(short).trim());
    } else {
      this.copyLiveUrl(activeFile);
    }
  }

  shareCurrentNote(file) {
    const activeFile = file || this.app.workspace.getActiveFile();
    if (!activeFile) {
      new obsidian_1.Notice("Standard: No active note.");
      return;
    }
    const liveUrl = this.getLiveUrl(activeFile);
    new StndShareModal(this.app, activeFile.basename, liveUrl).open();
  }

  async setNoteVisibility(visibility, file) {
    const activeFile = file || this.app.workspace.getActiveFile();
    if (!activeFile || activeFile.extension !== "md") {
      new obsidian_1.Notice("Standard: Open a Markdown note.");
      return;
    }
    await this.app.fileManager.processFrontMatter(activeFile, (fm) => {
      fm.visibility = visibility;
    });
  }

  async cycleNoteVisibility(file) {
    const activeFile = file || this.app.workspace.getActiveFile();
    if (!activeFile || activeFile.extension !== "md") {
      new obsidian_1.Notice("Standard: Open a Markdown note.");
      return;
    }
    const cache = this.app.metadataCache.getFileCache(activeFile);
    const current = String(cache?.frontmatter?.visibility || "public").toLowerCase().trim();
    const order = ["public", "unlisted", "private"];
    const currentIndex = order.indexOf(current);
    const next = order[(currentIndex + 1) % order.length];
    await this.setNoteVisibility(next, activeFile);
  }

  /**
   * Strip YAML frontmatter from markdown content.
   */
  stripFrontmatter(content) {
    if (!content) return "";
    return content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
  }

  async unpublishNote(file, targetSlug = null) {
    const ok = await this._unpublishNote(file, targetSlug);
    if (!this._bulkRunning) {
      const name = file?.basename || targetSlug || "";
      this.journal.log(ok ? "unpublished" : "failed", name, ok ? "" : this.lastError || "unpublish");
    }
    return ok;
  }

  async _unpublishNote(file, targetSlug = null) {
    this.lastError = null; // a message about THIS attempt, never a leftover
    try {
      // Résoudre le slug : targetSlug > permalink > slug > basename
      let slug = targetSlug;
      if (!slug && file) {
        const fm = await getNoteFrontmatterAsync(this.app, file);
        // La note racine résout en "" — non envoyable en segment d'URL, mappé à "~root"
        slug = resolveNoteSlug(fm, file.basename, { wire: true });
      }
      if (!slug) return false;

      const response = await fetchWithRetry(
        `${this.plugin.settings.apiUrl}/publish/${slugPath(slug)}`,
        {
          method: "DELETE",
          headers: {
            "x-api-key": this.plugin.settings.apiKey,
          },
        },
      );
      // 200..299 = supprimé, 404 = déjà inexistant en ligne (nettoyage local valide)
      if (response.status !== 404 && (response.status < 200 || response.status >= 300)) {
        let errDetail = `HTTP ${response.status}`;
        try {
          const errBody = JSON.parse(response.text || "{}");
          if (errBody.error) errDetail += `: ${errBody.error}`;
        } catch {
          if (response.text) errDetail += `: ${response.text.slice(0, 80)}`;
        }
        this.lastError = errDetail;
        console.error(
          `Standard: Unpublish failed for ${file ? file.basename : slug}:`,
          response.status,
        );
        return false;
      }

      // Mettre à jour le frontmatter si le fichier local existe
      if (file) {
        this.noteStatsCache.delete(file.path);
        await this.app.fileManager.processFrontMatter(file, (fm) => {
          fm.publish = false;
          if ("status" in fm) delete fm.status;
          delete fm.published;
          delete fm.url_public;
          delete fm["garden-url"];
          // Remove garden-short as well to avoid 404 links
          delete fm["garden-short"];
        });
      }

      return true;
    } catch (error) {
      this.lastError = error.message || String(error);
      console.error(`Standard: Unpublish error for ${file ? file.basename : targetSlug}:`, error);
      return false;
    }
  }

  // ── AI Token Generation ─────────────────────────────────────────────────────

  async generateTokens(instruction, noteContent, currentFm) {
    const apiKey = this.plugin.settings.apiKey;
    if (!apiKey) {
      throw new Error("Connect your Standard Garden account in settings first.");
    }

    const currentTokens = Object.fromEntries(
      Object.entries(currentFm).filter(([k]) => KNOWN_TOKENS.has(k)),
    );

    const response = await obsidian_1.requestUrl({
      url: `${this.plugin.settings.apiUrl}/ai/theme`,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({ instruction, noteContent, currentTokens }),
      throw: false,
    });

    if (response.status < 200 || response.status >= 300) {
      const text = response.text;
      throw new Error(`Standard API ${response.status}: ${text}`);
    }

    const data = response.json;
    if (!data.tokens) throw new Error("No tokens returned from AI service");
    return data.tokens;
  }

  // ── Publish with frontmatter check ────────────────────────────────────────
  // Returns true (success), false (API error), or null (user cancelled modal).

  // Every address the plugin writes contains the username. A brand-new account
  // can be connected before it has chosen one, and a note published then would be
  // stamped with a broken link (standard.garden/@/…) for good. Ask the server once
  // more, and if there is still none, say what to do instead of publishing.
  async ensureUsername() {
    if (!this.plugin.settings.apiUsername) {
      await this.verifyApiKey(null);
    }
    if (this.plugin.settings.apiUsername) return true;
    new obsidian_1.Notice(
      "Standard: your account has no username yet. Open standard.garden, sign in and choose one (it becomes your address), then publish again.",
      10000,
    );
    return false;
  }

  async publishWithCheck(file) {
    if (!this.checkApiKeyAndShowModal()) {
      return null;
    }
    if (!(await this.ensureUsername())) return null;
    const meta = this.app.metadataCache.getFileCache(file);
    const fm = meta?.frontmatter || {};

    const doPublish = async (visibility = "public") => {
      await this.app.fileManager.processFrontMatter(file, (fm) => {
        // Do not overwrite a date: `publish: 2026-08-07` is valid intent
        if (!isPublishIntent(fm)) fm.publish = true;
        if (visibility) fm.visibility = visibility;
        if ("status" in fm) delete fm.status;
      });
      let ok = await this.publishNote(file);
      if (!ok && this.lastStale) {
        // Changed online since the last sync. A bulk sync only reports it; a
        // publish you asked for on this very note may overwrite it, once you say so.
        const overwrite = await new Promise((resolve) => {
          new StndConfirmModal(
            this.app,
            "This note was changed online since your last sync.\nOverwrite the online version with the one in your vault? The online edit will be lost.",
            "Overwrite",
            () => resolve(true),
            () => resolve(false),
          ).open();
        });
        if (overwrite) ok = await this.publishNote(file, { force: true });
      }
      return ok;
    };

    // The very first publish asks once, plainly, and then shows the result.
    const settings = this.plugin.settings;
    const isFirst = !settings.firstPublishDone;
    const run = async (visibility = "public") => {
      const ok = await doPublish(visibility);
      if (ok && isFirst) {
        settings.firstPublishDone = true;
        await this.plugin.saveSettings();
        // Let the frontmatter stamp land, then open what was just planted.
        setTimeout(() => this.viewLiveVersion(file), 800);
      }
      return ok;
    };

    // Guardrails — gather any reason this note might surprise you, then ask
    // with the full suggestions modal before planting it anyway.
    const warnings = [];
    if (fm.publish === false || fm.publish === "false" || fm.status === "draft") {
      warnings.push(`• publish: false — it was marked not to publish`);
    }
    if (String(fm.visibility || "").toLowerCase() === "private") {
      warnings.push(`• visibility: private — visitors won't see it`);
    }

    const needsPublishModal = warnings.length > 0 || isFirst || !isPublishable(fm);

    if (needsPublishModal) {
      const slug = resolveNoteSlug(fm, file.basename);

      return new Promise((resolve) => {
        new StndPublishModal(this.app, {
          file,
          username: settings.apiUsername,
          slug,
          initialVisibility: (fm.visibility && fm.visibility !== "private") ? fm.visibility : "public",
          warnings,
          onConfirm: async (visibility) => resolve(await run(visibility)),
          onCancel: () => resolve(null),
        }).open();
      });
    }

    // Already planted before, or already true → publish (and stamp key if missing)
    return await run(fm.visibility || "public");
  }

  // ── Delete online version ─────────────────────────────────────────────────
  // Asks for confirmation, calls DELETE API, then updates frontmatter.
  // Returns true (deleted), false (API error), or null (user cancelled).

  async deleteOnlineVersion(file) {
    if (!this.checkApiKeyAndShowModal()) {
      return null;
    }
    return new Promise((resolve) => {
      new StndConfirmModal(
        this.app,
        `Remove "${file.basename}" from Standard Garden?\n\nThe online version will be permanently deleted.`,
        "Delete online version",
        async () => {
          const ok = await this.unpublishNote(file);
          resolve(ok);
        },
        () => resolve(null),
      ).open();
    });
  }

  async getNoteStats(file) {
    if (!this.plugin.settings.apiKey || this.isPathExcluded(file.path)) {
      return null;
    }
    try {
      const fm = await getNoteFrontmatterAsync(this.app, file);
      const slug = resolveNoteSlug(fm, file.basename, { wire: true });

      const response = await fetchWithRetry(
        `${this.plugin.settings.apiUrl}/publish/${slugPath(slug)}`,
        {
          method: "GET",
          headers: { "x-api-key": this.plugin.settings.apiKey },
        },
      );

      if (response.status === 200) {
        const data = await response.json();
        const stats = {
          views: data.views || 0,
          citations: Array.isArray(data.citations) ? data.citations : [],
          related: Array.isArray(data.related) ? data.related : [],
          created_at: data.created_at,
          updated_at: data.updated_at,
          online: true,
        };
        this.noteStatsCache.set(file.path, stats);
        return stats;
      }
      return null;
    } catch (err) {
      console.error("[Standard] Error fetching note stats:", err);
      return null;
    }
  }

  async askHypheInquiry(file, content) {
    if (!this.checkApiKeyAndShowModal()) {
      return null;
    }
    try {
      const title = file ? file.basename : "Untitled";
      const response = await obsidian_1.requestUrl({
        url: `${this.plugin.settings.apiUrl}/ai/inquire`,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.plugin.settings.apiKey,
        },
        body: JSON.stringify({ title, content }),
        throw: false,
      });

      if (response.status === 200) {
        const data = response.json;
        return Array.isArray(data.questions) ? data.questions : [];
      } else {
        let errText = response.text || "";
        if (errText.trim().startsWith("<") || errText.includes("<html")) {
          errText = `Endpoint returned HTTP ${response.status} (service updating)`;
        } else {
          try {
            const parsed = JSON.parse(errText);
            if (parsed.error) errText = parsed.error;
          } catch {}
        }
        throw new Error(errText || `Server error (${response.status})`);
      }
    } catch (err) {
      console.error("[Standard] Error calling askHypheInquiry:", err);
      throw err;
    }
  }

  async askGardenAI() {
    if (!this.checkApiKeyAndShowModal()) {
      return;
    }
    new StndAskModal(this.app, this.plugin).open();
  }
}

module.exports = { GardenFeature, fetchWithRetry };
