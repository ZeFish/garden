"use strict";

const { parseFolderList, isInFolderList } = require("../../utils/folders.js");

const obsidian_1 = require("obsidian");
const {
  KNOWN_TOKENS,
  isPublishIntent,
  isPublishable,
  isImageFile,
  isPdfFile,
  isAttachmentFile,
  getMimeType,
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
  SYNC_MANAGED_KEYS,
  PASSWORD_SENTINEL,
  restorePassword,
  canonicalForSync,
  slugify,
  frontmatterSlug,
  resolveNoteSlug,
  vaultDate,
  stampOnlineMeta,
  slugPath,
  LocalNoteIndex,
  IdentityIndex,
  countOnlineNotes,
  isTwoWay,
} = require("./sync-utils");
const {
  getNoteFrontmatter,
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

async function sleep(ms, modal = null) {
  if (ms <= 0) return;
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (modal && modal.cancelled) break;
    const remaining = ms - (Date.now() - start);
    await new Promise((resolve) => setTimeout(resolve, Math.min(50, remaining)));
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
    this.lastPublishTime = 0;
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
  // chose a permalink of their own. When a note is renamed, release any
  // auto-generated permalink and remember the old online address in
  // `pendingSlugMoves` so it is removed online once the new address is published.
  async onNoteRenamed(file, oldPath) {
    if (!file?.path?.endsWith(".md")) return;
    const moves = (this.plugin.settings.pendingSlugMoves ||= {});
    const carried = moves[oldPath];
    if (carried) {
      delete moves[oldPath];
    }

    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter || {};
    const oldBase = oldPath.split("/").pop().replace(/\.md$/, "");
    const oldBaseSlug = slugify(oldBase);
    const newBaseSlug = slugify(file.basename);
    if (newBaseSlug === oldBaseSlug) {
      if (carried) {
        moves[file.path] = carried;
        await this.plugin.saveSettings();
      }
      return;
    }

    const currentSlug = frontmatterSlug(fm) ?? "";
    const urlMatch = String(fm["garden-url"] || "").match(/\/@[^/]+\/(.+?)\/?$/);
    const urlSlug = urlMatch ? decodeURIComponent(urlMatch[1]) : "";
    const onlineSlug = carried || urlSlug || currentSlug || oldBaseSlug;

    const isAutoSlug =
      !currentSlug ||
      currentSlug === oldBaseSlug ||
      currentSlug === "readme";

    if (!isAutoSlug) {
      if (carried) {
        moves[file.path] = carried;
        await this.plugin.saveSettings();
      }
      return; // deliberate custom permalink: keep it
    }

    if (fm["garden-url"] || carried) {
      moves[file.path] = onlineSlug;
      await this.plugin.saveSettings();
    }

    await this.app.fileManager.processFrontMatter(file, (f) => {
      delete f.permalink;
      delete f.slug;
      delete f["garden-url"];
      if (f.title && slugify(f.title) === oldBaseSlug) {
        f.title = file.basename;
      }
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

  // Canonical source of truth for Vault vs Garden state: matches local notes
  // against online notes and runs buildSyncPreview() so the header counter,
  // status bar, and SyncPreviewModal always agree 1-to-1.
  async computeVaultState(remoteNotes) {
    const files = this.getPublishableFiles();
    const remoteBySlug = new Map(remoteNotes.map((n) => [n.slug, n]));
    const remoteByNanoId = new Map(
      remoteNotes.filter((n) => n.nano_id).map((n) => [n.nano_id, n]),
    );
    const remoteByTitleSlug = new Map();
    for (const n of remoteNotes) {
      if (n.title) {
        const s = slugify(n.title);
        if (s && !remoteByTitleSlug.has(s)) remoteByTitleSlug.set(s, n);
      }
    }

    const localIndex = new LocalNoteIndex(
      this.app,
      files,
      this.plugin.settings.pendingSlugMoves,
    );

    const findRemoteForLocal = (file, fm) => {
      if (fm["garden-short"]) {
        const match = String(fm["garden-short"]).match(/stnd\.gd\/([a-zA-Z0-9_-]+)/);
        if (match && remoteByNanoId.has(match[1])) return remoteByNanoId.get(match[1]);
      }
      const fmSlug = frontmatterSlug(fm);
      if (fmSlug !== undefined) {
        const s = fmSlug === "" ? "~root" : fmSlug;
        if (remoteBySlug.has(s)) return remoteBySlug.get(s);
        if (remoteByTitleSlug.has(s)) return remoteByTitleSlug.get(s);
      }
      const baseSlug = slugify(file.basename);
      if (remoteBySlug.has(baseSlug)) return remoteBySlug.get(baseSlug);
      if (remoteByTitleSlug.has(baseSlug)) return remoteByTitleSlug.get(baseSlug);
      if (fm.title) {
        const titleSlug = slugify(fm.title);
        if (remoteBySlug.has(titleSlug)) return remoteBySlug.get(titleSlug);
        if (remoteByTitleSlug.has(titleSlug)) return remoteByTitleSlug.get(titleSlug);
      }
      return null;
    };

    const matchedRemoteNotes = new Set();
    const publishedRemoteNotes = new Set();
    const syncTasks = [];
    const nonPublishedFiles = [];

    // Pass 1: published notes claim their online counterpart first so an
    // unrelated draft with the same basename never gets flagged as
    // "draft here — remove online".
    for (const file of files) {
      const fm = this.app.metadataCache.getFileCache(file)?.frontmatter || {};
      const slug = resolveNoteSlug(fm, file.basename, { wire: true });

      // Only a note the garden can take (publish: and visibility:) counts as published here.
      const isPublishedLocal = isPublishable(fm);
      const remoteNote = findRemoteForLocal(file, fm);

      if (isPublishedLocal) {
        if (remoteNote) {
          matchedRemoteNotes.add(remoteNote);
          publishedRemoteNotes.add(remoteNote);
        }
        syncTasks.push({
          type: "local_published",
          file,
          remoteNote,
          slug,
          name: file.basename,
        });
      } else {
        nonPublishedFiles.push({ file, fm, slug, remoteNote });
      }
    }

    // Pass 2: drafts/unpublished notes only match unclaimed online notes.
    for (const { file, fm, slug, remoteNote } of nonPublishedFiles) {
      const hasGardenUrl = fm["garden-url"] != null;
      const unclaimedRemote =
        remoteNote && !publishedRemoteNotes.has(remoteNote) ? remoteNote : null;
      if (unclaimedRemote) matchedRemoteNotes.add(unclaimedRemote);

      if (unclaimedRemote) {
        syncTasks.push({
          type: "local_draft_remote_exists",
          file,
          remoteNote: unclaimedRemote,
          slug,
          name: file.basename,
        });
      } else if (hasGardenUrl && isTwoWay(this.plugin.settings)) {
        syncTasks.push({
          type: "local_published",
          file,
          remoteNote: null,
          slug,
          name: file.basename,
        });
      }
    }

    const remoteOnly = remoteNotes.filter(
      (n) => !matchedRemoteNotes.has(n) && !localIndex.findMatchForRemote(n),
    );

    if (isTwoWay(this.plugin.settings)) {
      for (const remoteNote of remoteOnly) {
        syncTasks.push({
          type: "remote_only",
          file: null,
          remoteNote,
          slug: remoteNote.slug,
          name: remoteNote.title || remoteNote.slug,
        });
      }
    }

    const preview = await this.buildSyncPreview(syncTasks);
    const pendingSyncCount = preview.rows.filter(
      (r) => r.group === "publish" || r.group === "update",
    ).length;

    return { syncTasks, preview, remoteOnly, pendingSyncCount };
  }

  // Canonical background & on-demand watcher for Vault vs Garden state.
  // Throttled unless force=true; shares an in-flight request across callers.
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
        const res = await fetchWithRetry(
          `${this.plugin.settings.apiUrl}/publish?includeContent=true`,
          {
            method: "GET",
            headers: { "x-api-key": this.plugin.settings.apiKey },
          },
        );
        if (!res.ok) return;
        const data = await res.json();
        const notes = data.notes || [];
        const state = await this.computeVaultState(notes);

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

  // True when the note is identical to its online copy AND nothing it embeds
  // (image, attachment, transcluded note) changed since we last synced it. Pure
  // local work — no image checks, no network.
  // Which side holds the newer edit, by the same rule as the `garden` command:
  // the note's own `modified` date decides; the file date against the server's
  // is only a fallback for a note without one. "unknown" is a tie.
  async newerSide(file, remoteNote) {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter || {};
    const remoteFm =
      typeof remoteNote?.content === "string" ? core.parseFrontmatter(remoteNote.content) : {};
    return core.newerSide(
      { mtimeMs: file.stat?.mtime || 0, modifiedMs: core.parseNoteDate(fm.modified) },
      {
        updated_at: remoteNote?.updated_at,
        modifiedMs: core.parseNoteDate(remoteFm.modified),
      },
    );
  }

  // True when the garden's copy is the newer one. A tie is NOT newer: the
  // server's own stale check (base_hash) still protects an online edit.
  async remoteIsNewer(file, remoteNote) {
    return (await this.newerSide(file, remoteNote)) === "online";
  }

  // The keys the garden owns (address, identity), as it gives them. Written as
  // they are; the plugin builds none of them when the garden provides them.
  applyOwnedFrontmatter(fm, source) {
    const owned = source?.frontmatter;
    if (!owned || typeof owned !== "object") return false;
    Object.assign(fm, owned);
    return true;
  }

  // SHA-256 of every file a note embeds, found the way Obsidian finds it, so the
  // text can be compared with the garden's copy by content, not by name.
  async fileKeysFor(file, raw) {
    const keys = new Map();
    for (const ref of core.findAttachments(raw)) {
      if (!core.isLocalTarget(ref.target)) continue;
      const dest = this.app.metadataCache.getFirstLinkpathDest(ref.target.split("#")[0], file.path);
      if (!dest) continue;
      const cached = this.attachmentCache?.get(dest.path);
      const st = dest.stat || {};
      if (cached && cached.mtime === st.mtime && cached.size === st.size && cached.contentHash) {
        keys.set(ref.raw, cached.contentHash);
        continue;
      }
      const bytes = await this.app.vault.readBinary(dest);
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
      this.attachmentCache?.set(dest.path, { ...(cached || {}), mtime: st.mtime, size: st.size, contentHash: sha });
      keys.set(ref.raw, sha);
    }
    return keys;
  }

  async isUnchangedSinceSync(file, raw, remoteNote) {
    if (typeof remoteNote?.content !== "string") return false;
    const resolved = raw.includes("![[")
      ? await this.resolveNoteTransclusions(raw, file)
      : raw;
    // The shared rule first: the same words and the same files, by content.
    // Dates, the garden's own lines and the way a file is written do not count.
    try {
      const keys = await this.fileKeysFor(file, resolved);
      if (
        core.comparableText(resolved, { localKey: (ref) => keys.get(ref.raw) ?? null }) ===
        core.comparableText(remoteNote.content)
      ) {
        return true;
      }
    } catch (err) {
      console.warn("Standard: shared comparison failed, using the plugin's own", err);
    }
    if (
      canonicalForSync(resolved, remoteNote.slug) !==
      canonicalForSync(remoteNote.content, remoteNote.slug)
    ) {
      return false;
    }
    // Replaced image / edited transcluded note with unchanged wikilinks.
    const remoteTime = remoteNote.updated_at ? new Date(remoteNote.updated_at).getTime() : 0;
    const since = this.plugin.settings.syncedAt?.[file.path] ?? remoteTime;
    if (!since) return false;
    const cache = this.app.metadataCache.getFileCache(file);
    for (const ref of cache?.embeds || []) {
      const link = String(ref.link || "").split("#")[0];
      if (!link) continue;
      const dest = this.app.metadataCache.getFirstLinkpathDest(link, file.path);
      if (dest?.stat && dest.path !== file.path && dest.stat.mtime > since) return false;
    }
    return true;
  }

  // Read-only forecast of what runSyncAllPublished() will do with each task.
  // Mirrors the decisions in the loop below, but never writes and never calls
  // the network: a note counts as "up to date" only when it is identical to its
  // online copy AND nothing it embeds changed (isUnchangedSinceSync).
  async buildSyncPreview(syncTasks) {
    const twoWay = isTwoWay(this.plugin.settings);
    const rows = [];
    let upToDate = 0;
    const add = (task, group, detail = "", checked = true) =>
      rows.push({ task, group, detail, checked });
    for (const task of syncTasks) {
      const { file, remoteNote } = task;
      if (task.type === "remote_only") {
        add(task, "create", task.slug);
      } else if (task.type === "local_draft_remote_exists") {
        if (twoWay && (await this.remoteIsNewer(file, remoteNote))) {
          add(task, "pull", "online edit is newer; note is set to publish");
        } else {
          add(task, "remove", `/${remoteNote?.slug || task.slug} — this note is a draft here`, false);
        }
      } else if (task.type === "local_published") {
        const fm = this.app.metadataCache.getFileCache(file)?.frontmatter || {};
        if (!remoteNote) {
          if (fm["garden-url"] == null) add(task, "publish", `/${task.slug}`);
          else if (!twoWay) add(task, "publish", `/${task.slug} — deleted online, sent again`);
          else add(task, "local", "its online page was deleted");
        } else {
          const raw = await this.app.vault.read(file);
          if (await this.isUnchangedSinceSync(file, raw, remoteNote)) {
            upToDate++;
          } else if (twoWay && (await this.remoteIsNewer(file, remoteNote))) {
            add(task, "pull", "online copy is newer");
          } else {
            add(task, "update", `/${remoteNote.slug}`);
          }
        }
      }
    }
    return { rows, upToDate };
  }

  // Fill in what an online note must carry before its content is read for
  // comparison or upload, so what we send is what the file will keep.
  async readStamped(file) {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter || {};
    const missing =
      !isPublishIntent(fm) || fm.created == null || fm.modified == null || fm.visibility == null;
    if (missing) {
      await this.app.fileManager.processFrontMatter(file, (f) =>
        stampOnlineMeta(f, { created: file.stat?.ctime, modified: file.stat?.mtime }),
      );
    }
    return await this.app.vault.read(file);
  }

  // Who owns which online identity (see IdentityIndex). Built once per sync run
  // (`this._identity`), fresh for a single publish. Notes in excluded folders
  // never publish, so they claim nothing: a stray copy in the compost must not
  // block the real note.
  identityIndex() {
    if (this._identity) return this._identity;
    const files = this.app.vault.getMarkdownFiles().filter((f) => !this.isPathExcluded(f.path));
    return new IdentityIndex(files, (f) => getNoteFrontmatter(this.app, f));
  }

  showJournal() {
    new SyncJournalModal(this.app, this.journal).open();
  }

  // What the garden did and refused, one line each (see journal.js).
  get journal() {
    if (!this._journal) this._journal = new SyncJournal(this.app, this.plugin.manifest.dir);
    return this._journal;
  }

  // The version of a note the garden last confirmed (its content hash). Sent
  // back as `base_hash`: if the note changed online since, the server refuses
  // the push (409 stale) instead of erasing that edit.
  rememberHash(nanoId, hash) {
    if (!nanoId || !hash) return;
    const settings = this.plugin.settings;
    if (!settings.serverHash) settings.serverHash = {};
    if (settings.serverHash[nanoId] === hash) return;
    settings.serverHash[nanoId] = hash;
    clearTimeout(this._syncedAtTimer);
    this._syncedAtTimer = setTimeout(() => this.plugin.saveSettings(), 1000);
  }

  markSynced(file) {
    const settings = this.plugin.settings;
    if (!settings.syncedAt) settings.syncedAt = {};
    settings.syncedAt[file.path] = Date.now();
    clearTimeout(this._syncedAtTimer);
    this._syncedAtTimer = setTimeout(() => this.plugin.saveSettings(), 1000);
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

  async runSyncAllPublished() {
    if (!this.checkApiKeyAndShowModal()) {
      return;
    }
    if (!(await this.ensureUsername())) return;
    const files = this.getPublishableFiles();
    const publishKey =
      (this.plugin.settings.keyPrefix || "") + this.plugin.settings.publishKey;

    try {
      // 1. Fetch remote list of published notes with content
      const res = await fetchWithRetry(`${this.plugin.settings.apiUrl}/publish?includeContent=true`, {
        method: "GET",
        headers: { "x-api-key": this.plugin.settings.apiKey },
      });

      let remoteNotes = [];
      if (res.ok) {
        const data = await res.json();
        remoteNotes = data.notes || [];
      } else {
        console.warn("Standard : Impossible de récupérer la liste distante pour la réconciliation.");
      }

      const state = await this.computeVaultState(remoteNotes);
      let syncTasks = state.syncTasks;
      const preview = state.preview;
      this.remoteOnly = state.remoteOnly;
      this.pendingSyncCount = state.pendingSyncCount;
      this.plugin.panel?.render?.();
      this.plugin.publishStatus?.refreshStatusBar?.();

      if (syncTasks.length === 0) {
        new obsidian_1.Notice("Standard: No notes to sync.");
        return;
      }

      // Show what is about to happen, and let the user trim it. Anything the
      // preview did not list (identical notes) stays: it changes nothing.
      if (preview.rows.length) {
        const approved = await new Promise((resolve) =>
          new SyncPreviewModal(this.app, preview.rows, preview.upToDate, resolve).open(),
        );
        if (!approved) {
          new obsidian_1.Notice("Standard: sync cancelled, nothing was changed.");
          return;
        }
        syncTasks = syncTasks.filter((t) => approved.has(t));
      }
      if (syncTasks.length === 0) {
        new obsidian_1.Notice("Standard: nothing selected, nothing was changed.");
        return;
      }

      const breakdown = {
        toPublish:   syncTasks.filter(t => t.type === "local_published").length,
        toUnpublish: syncTasks.filter(t => t.type === "local_draft_remote_exists").length,
        toCreate:    syncTasks.filter(t => t.type === "remote_only").length,
      };
      const modal = new SyncProgressModal(this.app, syncTasks.length, breakdown);
      modal.open();

      // Every outcome the modal shows is also written to the journal. "skipped"
      // (identical to the garden) is left out: only the run summary counts them.
      const showResult = modal.recordResult.bind(modal);
      modal.recordResult = (type, name, detail = "") => {
        if (type !== "skipped") this.journal.log(JOURNAL_EVENTS[type] || type, name, detail);
        showResult(type, name, detail);
      };
      this.journal.log("run-start", "", `${isTwoWay(this.plugin.settings) ? "two-way" : "push"}, ${syncTasks.length} action(s)`);

      let synced = 0;
      let pulled = 0;
      let created = 0;
      let unpublished = 0;
      let skipped = 0;
      let failed = 0;
      let i = 0;
      const syncStats = {
        imagesChecked: 0,
        imagesReused: 0,
        imagesUploaded: 0,
        imagesFailed: 0,
        failedImages: [],
      };
      const sessionVerifiedAttachments = new Set();
      this._identity = null;
      const identity = (this._identity = this.identityIndex());

      for (const task of syncTasks) {
        if (modal.cancelled) break;
        modal.update({ index: i, current: task.name, synced, pulled, created, unpublished, skipped, failed });

        if (modal.cancelled) break;

        try {
          // A file sharing its online identity with another is not pushed, not
          // pulled into, and not used to unpublish: any of those would hit the
          // other file's note.
          const claimed = task.file ? identity.conflictFor(task.file) : null;
          if (claimed) {
            failed++;
            modal.recordResult("failed", task.file.basename, IdentityIndex.describe(claimed));
          } else if (task.type === "local_published") {
            const { file, remoteNote } = task;
            const fm = this.app.metadataCache.getFileCache(file)?.frontmatter || {};
            const hasGardenUrl = fm["garden-url"] != null;

            if (!remoteNote) {
              // Deleted remotely!
              if (hasGardenUrl) {
                if (!isTwoWay(this.plugin.settings)) {
                  // In 1-way mode, local wins: republish to remote
                  const raw = await this.readStamped(file);
                  const finalContent = await this.uploadContentImages(raw, file, true, syncStats, modal, sessionVerifiedAttachments);
                  // Throttle : espacement minimum de 1100ms entre requêtes d'écriture (60/min)
                  const elapsed = Date.now() - this.lastPublishTime;
                  if (elapsed < 1100) await sleep(1100 - elapsed, modal);
                  if (modal.cancelled) break;
                  const result = await this.publishNote(file, true, finalContent);
                  this.lastPublishTime = Date.now();
                  if (result) {
                    synced++;
                    modal.recordResult("synced", file.basename);
                  } else {
                    failed++;
                    modal.recordResult("failed", file.basename, this.lastError || "Publish error");
                  }
                } else {
                  // In 2-way mode, delete locally (mark publish: false)
                  await this.app.fileManager.processFrontMatter(file, (fm) => {
                    fm[publishKey] = false;
                    delete fm["garden-url"];
                    // `garden-short` est écrit en même temps que `garden-url`
                    // et doit partir avec lui : un lien court laissé derrière
                    // pointe vers une page qui répond 404.
                    delete fm["garden-short"];
                  });
                  unpublished++;
                  modal.recordResult("unpublished", file.basename);
                }
              } else {
                // New local note, push it!
                const raw = await this.readStamped(file);
                const finalContent = await this.uploadContentImages(raw, file, true, syncStats, modal, sessionVerifiedAttachments);
                const elapsed = Date.now() - this.lastPublishTime;
                if (elapsed < 1100) await sleep(1100 - elapsed, modal);
                if (modal.cancelled) break;
                const result = await this.publishNote(file, true, finalContent);
                this.lastPublishTime = Date.now();
                if (result) {
                  synced++;
                  modal.recordResult("synced", file.basename);
                } else {
                  failed++;
                  modal.recordResult("failed", file.basename, this.lastError || "Publish error");
                }
              }
            } else {
              // Exists on both sides, compare content
              const raw = await this.readStamped(file);

              // Cheap check first: identical to the online copy (ignoring what
              // the plugin itself writes) → nothing to upload, nothing to verify.
              const unchanged = await this.isUnchangedSinceSync(file, raw, remoteNote);
              const finalContent = unchanged
                ? null
                : await this.uploadContentImages(raw, file, true, syncStats, modal, sessionVerifiedAttachments);

              let localHash = null;
              if (!unchanged) {
                const hashBuffer = await crypto.subtle.digest(
                  "SHA-256",
                  new TextEncoder().encode(finalContent)
                );
                const hashArray = Array.from(new Uint8Array(hashBuffer));
                localHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
              }

              if (unchanged || remoteNote.hash === localHash) {
                if (!unchanged || (file.stat?.mtime || 0) > (this.plugin.settings.syncedAt?.[file.path] || 0)) {
                  this.markSynced(file);
                }
                // Identical to the garden: its hash is the version we have seen.
                this.rememberHash(remoteNote.nano_id, remoteNote.hash);
                skipped++;
                modal.recordResult("skipped", file.basename);
              } else {
                // Different content
                if (!isTwoWay(this.plugin.settings)) {
                  // In 1-way mode, local always wins: push local content to remote
                  const elapsed = Date.now() - this.lastPublishTime;
                  if (elapsed < 1100) await sleep(1100 - elapsed, modal);
                  if (modal.cancelled) break;
                  const result = await this.publishNote(file, true, finalContent);
                  this.lastPublishTime = Date.now();
                  if (result) {
                    synced++;
                    modal.recordResult("synced", file.basename);
                  } else {
                    failed++;
                    modal.recordResult("failed", file.basename, this.lastError || "Publish error");
                  }
                } else {
                  // In 2-way mode the note's own `modified` date decides (shared rule)
                  if (await this.remoteIsNewer(file, remoteNote)) {
                    // Pull! Update local content
                    await this.app.vault.modify(file, restorePassword(await this.app.vault.read(file), remoteNote.content));
                    this.rememberHash(remoteNote.nano_id, remoteNote.hash);
                    pulled++;
                    modal.recordResult("pulled", file.basename);
                  } else {
                    // Push! Update remote
                    const elapsed = Date.now() - this.lastPublishTime;
                    if (elapsed < 1100) await sleep(1100 - elapsed, modal);
                    if (modal.cancelled) break;
                    const result = await this.publishNote(file, true, finalContent);
                    this.lastPublishTime = Date.now();
                    if (result) {
                      synced++;
                      modal.recordResult("synced", file.basename);
                    } else {
                      failed++;
                      modal.recordResult("failed", file.basename, this.lastError || "Publish error");
                    }
                  }
                }
              }
            }
          } 
          
          else if (task.type === "local_draft_remote_exists") {
            const { file, remoteNote } = task;
            // En 1way le local fait autorité : un brouillon local dépublie, point.
            // Seul le 2way permet à une édition distante plus récente de l'emporter.
            const remoteMayWin =
              isTwoWay(this.plugin.settings) && (await this.remoteIsNewer(file, remoteNote));

            if (remoteMayWin) {
              // Remote edit wins: Pull remote change and mark publish: true
              await this.app.vault.modify(file, restorePassword(await this.app.vault.read(file), remoteNote.content));
              await this.app.fileManager.processFrontMatter(file, (fm) => {
                // Do not overwrite a date: `publish: 2026-08-07` is valid intent
                // and the garden sort key.
                if (!isPublishIntent(fm)) fm.publish = true;
                if ("status" in fm) delete fm.status;
                if (!this.applyOwnedFrontmatter(fm, remoteNote)) {
                  fm["garden-url"] = this.getLiveUrl(file);
                  if (remoteNote.nano_id) fm["garden-short"] = `https://stnd.gd/${remoteNote.nano_id}`;
                }
                if (fm.created != null && remoteNote.created_at) {
                  fm.created = remoteNote.created_at;
                }
                if (fm.modified != null && remoteNote.updated_at) {
                  fm.modified = remoteNote.updated_at;
                }
              });
              this.rememberHash(remoteNote.nano_id, remoteNote.hash);
              pulled++;
              modal.recordResult("pulled", file.basename);
            } else {
              // Local draft wins: Keep draft locally, unpublish remotely
              const targetSlug = task.remoteNote?.slug || task.slug;
              const elapsed = Date.now() - this.lastPublishTime;
              if (elapsed < 1100) await sleep(1100 - elapsed, modal);
              if (modal.cancelled) break;
              const ok = await this.unpublishNote(file, targetSlug);
              this.lastPublishTime = Date.now();
              if (ok) {
                unpublished++;
                modal.recordResult("unpublished", file.basename);
              } else {
                failed++;
                modal.recordResult("failed", file.basename, this.lastError || "Unpublish error");
              }
            }
          } 
          
          else if (task.type === "remote_only") {
            const { remoteNote, slug } = task;
            // Created online, pull and create local file
            let safeTitle = (remoteNote.title || slug)
              .replace(/[\\\/:\*\?"<>\|]/g, "-")
              .trim();
            if (!safeTitle) safeTitle = "Sans titre";

            const finalPath = `${safeTitle}.md`;
            // A local note already has this name but is not linked to the online
            // one. Creating "Title (1).md" is how duplicates were made (the copy
            // carries the online note's identity). Say what to do instead.
            const linkedElsewhere = remoteNote.nano_id && identity.byNanoId.has(remoteNote.nano_id);
            if (this.app.vault.getAbstractFileByPath(finalPath) || linkedElsewhere) {
              failed++;
              modal.recordResult(
                "failed",
                safeTitle,
                linkedElsewhere
                  ? `Already linked to ${identity.byNanoId.get(remoteNote.nano_id)[0].path}`
                  : `"${finalPath}" exists locally but is not linked to this online note. ` +
                      `Not creating a copy: add \`garden-short: https://stnd.gd/${remoteNote.nano_id}\` ` +
                      `and \`permalink: ${remoteNote.slug}\` to it, or rename one of them.`,
              );
              i++;
              modal.update({ index: i, current: task.name, synced, pulled, created, unpublished, skipped, failed });
              continue;
            }

            const file = await this.app.vault.create(finalPath, remoteNote.content);
            await this.app.fileManager.processFrontMatter(file, (fm) => {
              // Do not overwrite a date: `publish: 2026-08-07` is valid intent
              // and the garden sort key.
              if (!isPublishIntent(fm)) fm.publish = true;
              if ("status" in fm) delete fm.status;
              if (!this.applyOwnedFrontmatter(fm, remoteNote)) {
                fm["garden-url"] = this.getLiveUrl(file);
                if (remoteNote.nano_id) fm["garden-short"] = `https://stnd.gd/${remoteNote.nano_id}`;
              }
              fm.permalink = remoteNote.slug;
              if (fm.created != null && remoteNote.created_at) {
                fm.created = remoteNote.created_at;
              }
              if (fm.modified != null && remoteNote.updated_at) {
                fm.modified = remoteNote.updated_at;
              }
            });

            this.rememberHash(remoteNote.nano_id, remoteNote.hash);
            created++;
            modal.recordResult("created", file.basename);
          }
        } catch (err) {
          console.error(`Standard: Error syncing ${task.name}:`, err);
          failed++;
          modal.recordResult("failed", task.name);
        }

        i++;
        modal.update({ index: i, current: task.name, synced, pulled, created, unpublished, skipped, failed });
      }

      this._identity = null;

      // Notes réellement en ligne : on le demande au serveur. Une formule
      // « liste d'avant + notes envoyées » compte les mises à jour comme des
      // créations (47 envois dont 16 neufs : 149 affiché, 119 en ligne).
      // null = on ne sait pas, et le rapport le dit.
      let notesOnline = null;
      try {
        const live = await fetchWithRetry(`${this.plugin.settings.apiUrl}/publish`, {
          method: "GET",
          headers: { "x-api-key": this.plugin.settings.apiKey },
        });
        if (live.ok) notesOnline = countOnlineNotes(await live.json());
      } catch (err) {
        console.warn("Standard: could not count online notes after sync:", err);
      }

      this.journal.log(
        "run-end",
        "",
        `sent ${synced}, pulled ${pulled}, downloaded ${created}, unpublished ${unpublished}, unchanged ${skipped}, failed ${failed}, online ${notesOnline ?? "unknown"}`,
      );

      modal.done({
        synced,
        pulled,
        created,
        unpublished,
        skipped,
        failed,
        notesOnline,
        stats: syncStats,
      });

      await this.refreshRemoteOnly(true);
      new obsidian_1.Notice(
        `Garden: sync ${modal.cancelled ? "cancelled" : "finished"}. ${synced + pulled + created + unpublished} action(s), ${skipped} unchanged, ${failed} failed.`,
      );
    } catch (err) {
      this._identity = null;
      console.error("Standard: Batch sync error:", err);
      this.journal.log("run-error", "", err?.message || String(err));
      new obsidian_1.Notice("Standard: Sync failed.");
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

  async runDownloadNewOnlineNotes() {
    const files = this.getPublishableFiles();
    const publishKey =
      (this.plugin.settings.keyPrefix || "") + this.plugin.settings.publishKey;

    try {
      const res = await fetchWithRetry(`${this.plugin.settings.apiUrl}/publish?includeContent=true`, {
        method: "GET",
        headers: { "x-api-key": this.plugin.settings.apiKey },
      });

      let remoteNotes = [];
      if (res.ok) {
        const data = await res.json();
        remoteNotes = data.notes || [];
      } else {
        new obsidian_1.Notice("Garden: Failed to fetch online notes list.");
        return;
      }

      const localIndex = new LocalNoteIndex(this.app, files, this.plugin.settings.pendingSlugMoves);

      const remoteOnly = [];
      const remoteMatchedLocal = [];
      for (const remoteNote of remoteNotes) {
        const localMatch = localIndex.findMatchForRemote(remoteNote);
        if (localMatch) {
          remoteMatchedLocal.push({ remoteNote, file: localMatch });
        } else {
          remoteOnly.push(remoteNote);
        }
      }

      // Pour les notes distantes qui correspondent déjà à une note du coffre (dans un sous-dossier ou renommée),
      // on synchronise simplement les métadonnées (garden-url, garden-short, permalink) sans créer de doublon.
      for (const { remoteNote, file } of remoteMatchedLocal) {
        await this.app.fileManager.processFrontMatter(file, (fm) => {
          if ("status" in fm) delete fm.status;
          if (!this.applyOwnedFrontmatter(fm, remoteNote)) {
            if (!fm["garden-url"]) fm["garden-url"] = this.getLiveUrl(file);
            if (remoteNote.nano_id && !fm["garden-short"]) {
              fm["garden-short"] = `https://stnd.gd/${remoteNote.nano_id}`;
            }
          }
          if (!fm.permalink && remoteNote.slug && remoteNote.slug !== slugify(file.basename)) {
            fm.permalink = remoteNote.slug;
          }
          if (fm.created != null && remoteNote.created_at) {
            fm.created = remoteNote.created_at;
          }
          if (fm.modified != null && remoteNote.updated_at) {
            fm.modified = remoteNote.updated_at;
          }
        });
      }

      const decision = await new Promise((resolve) => {
        new RemoteOnlyNotesModal(
          this.app,
          this,
          remoteOnly,
          remoteMatchedLocal.length,
          resolve,
        ).open();
      });
      if (!decision) {
        await this.refreshRemoteOnly(true);
        return;
      }

      const { toDownload, toDelete } = decision;
      const createdPaths = [];
      let deletedCount = 0;
      let deleteFailed = 0;

      if (toDownload.length > 0) {
        const progress = new obsidian_1.Notice(`Garden: downloading ${toDownload.length} note(s)…`, 0);
        for (const remoteNote of toDownload) {
          progress.setMessage(`Garden: downloading ${createdPaths.length + 1} of ${toDownload.length}…`);
          let safeTitle = (remoteNote.title || remoteNote.slug)
            .replace(/[\\\/:\*\?"<>\|]/g, "-")
            .trim();
          if (!safeTitle) safeTitle = "Untitled";

          let finalPath = `${safeTitle}.md`;
          let count = 1;
          while (this.app.vault.getAbstractFileByPath(finalPath)) {
            finalPath = `${safeTitle} (${count}).md`;
            count++;
          }

          const file = await this.app.vault.create(finalPath, remoteNote.content);
          await this.app.fileManager.processFrontMatter(file, (fm) => {
            if (!isPublishIntent(fm)) fm.publish = true;
            if ("status" in fm) delete fm.status;
            if (!this.applyOwnedFrontmatter(fm, remoteNote)) {
              fm["garden-url"] = this.getLiveUrl(file);
              if (remoteNote.nano_id) fm["garden-short"] = `https://stnd.gd/${remoteNote.nano_id}`;
            }
            fm.permalink = remoteNote.slug;
            stampOnlineMeta(fm, {
              created: remoteNote.created_at,
              modified: remoteNote.updated_at,
              visibility: remoteNote.visibility,
            });
          });
          this.markSynced(file);
          createdPaths.push(finalPath);
        }
        progress.hide();
      }

      for (const remoteNote of toDelete) {
        const ok = await this.unpublishNote(null, remoteNote.slug);
        if (ok) deletedCount++;
        else deleteFailed++;
      }

      const summary = [];
      if (createdPaths.length > 0) {
        const previewNames = createdPaths.slice(0, 3).join(", ");
        const extra = createdPaths.length > 3 ? ` (+${createdPaths.length - 3} more)` : "";
        summary.push(`Downloaded ${createdPaths.length}: ${previewNames}${extra}`);
      }
      if (deletedCount > 0) {
        summary.push(`Removed ${deletedCount} online`);
      }
      if (deleteFailed > 0) {
        summary.push(`${deleteFailed} failed to remove`);
      }
      if (summary.length > 0) {
        new obsidian_1.Notice(`Garden: ${summary.join(" · ")}.`, 7000);
      }
      await this.refreshRemoteOnly(true);
    } catch (err) {
      console.error("Garden: Error during downloading online notes:", err);
      new obsidian_1.Notice("Garden: Failed to download online notes.");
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
      const localIndex = new LocalNoteIndex(this.app, files, this.plugin.settings.pendingSlugMoves);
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

  /**
   * Extract a section or block from markdown content.
   */
  extractMarkdownSubpath(content, subpath) {
    if (!content || !subpath) return content;
    const cleanSubpath = subpath.trim();
    if (!cleanSubpath) return content;

    // 1. Block reference: ^blockid
    if (cleanSubpath.startsWith("^")) {
      const blockId = cleanSubpath.slice(1);
      const lines = content.split("\n");
      const blockLines = [];
      let found = false;

      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes(`^${blockId}`)) {
          found = true;
          let start = i;
          while (start > 0 && lines[start - 1].trim() !== "" && !lines[start - 1].startsWith("#")) {
            start--;
          }
          let end = i;
          while (end < lines.length - 1 && lines[end + 1].trim() !== "" && !lines[end + 1].startsWith("#")) {
            end++;
          }
          for (let k = start; k <= end; k++) {
            blockLines.push(lines[k].replace(new RegExp(`\\s*\\^${blockId}\\s*$`), ""));
          }
          break;
        }
      }
      return found ? blockLines.join("\n").trim() : content;
    }

    // 2. Heading reference: #Heading
    const headingTarget = cleanSubpath.replace(/^#+/, "").trim().toLowerCase();
    const lines = content.split("\n");
    let capturing = false;
    let targetLevel = 0;
    const capturedLines = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);

      if (headingMatch) {
        const level = headingMatch[1].length;
        const headingText = headingMatch[2].replace(/[#*`_\[\]]/g, "").trim().toLowerCase();

        if (capturing) {
          if (level <= targetLevel) {
            break;
          }
          capturedLines.push(line);
        } else if (headingText === headingTarget || headingText.startsWith(headingTarget)) {
          capturing = true;
          targetLevel = level;
          capturedLines.push(line);
        }
      } else if (capturing) {
        capturedLines.push(line);
      }
    }

    if (capturing && capturedLines.length > 0) {
      return capturedLines.join("\n").trim();
    }

    return content;
  }

  /**
   * Recursively resolve Obsidian note transclusions / embeds (![[Note]] / ![[Note#Heading]])
   */
  async resolveNoteTransclusions(content, sourceFile, depth = 0, visited = new Set()) {
    if (!content || depth > 5) return content;

    const sourcePath = sourceFile ? sourceFile.path : "";
    const currentVisited = new Set(visited);
    if (sourcePath) currentVisited.add(sourcePath);

    const embedRegex = /!\[\[([^\]]+)\]\]/g;
    const matches = [...content.matchAll(embedRegex)];
    if (matches.length === 0) return content;

    let result = content;

    for (const match of matches) {
      const fullMatch = match[0];
      const rawInner = match[1];

      const [targetWithSubpath] = rawInner.split("|");
      const trimmedTarget = targetWithSubpath.trim();

      if (isAttachmentFile(trimmedTarget) || isImageFile(trimmedTarget) || isPdfFile(trimmedTarget)) {
        continue;
      }

      const hashIndex = trimmedTarget.indexOf("#");
      let noteName = hashIndex !== -1 ? trimmedTarget.slice(0, hashIndex).trim() : trimmedTarget;
      const subpath = hashIndex !== -1 ? trimmedTarget.slice(hashIndex + 1).trim() : null;

      let targetFile = null;
      if (noteName) {
        targetFile = this.app.metadataCache.getFirstLinkpathDest(noteName, sourcePath);
      } else if (sourceFile) {
        targetFile = sourceFile;
      }

      if (!targetFile || targetFile.extension !== "md") {
        continue;
      }

      if (currentVisited.has(targetFile.path) && depth > 0 && !subpath) {
        console.warn(`Standard: Circular transclusion detected for ${targetFile.path}`);
        result = result.replace(fullMatch, "");
        continue;
      }

      try {
        const fileContent = await this.app.vault.read(targetFile);
        let noteBody = this.stripFrontmatter(fileContent);

        if (subpath) {
          noteBody = this.extractMarkdownSubpath(noteBody, subpath);
        }

        const nextVisited = new Set(currentVisited);
        nextVisited.add(targetFile.path);
        const resolvedBody = await this.resolveNoteTransclusions(
          noteBody,
          targetFile,
          depth + 1,
          nextVisited
        );

        result = result.replace(fullMatch, resolvedBody.trim());
      } catch (err) {
        console.warn(`Standard: Error resolving transclusion ${fullMatch}:`, err);
      }
    }

    return result;
  }

  async uploadContentImages(content, sourceFile, isBulk = false, stats = null, modal = null, sessionVerified = null) {
    if (!this.plugin.settings.apiKey) return content;

    // Résoudre d'abord les transclusions de notes (![[Note]] / ![[Note#Section]])
    // pour que le contenu embarqué soit inclus et que ses images soient aussi téléversées.
    const expandedContent = await this.resolveNoteTransclusions(content, sourceFile);

    const uploaded = new Map();

    const uploadVaultFile = async (vaultFile) => {
      if (modal && modal.cancelled) return null;
      if (uploaded.has(vaultFile.path)) return uploaded.get(vaultFile.path);

      try {
        const mtime = vaultFile.stat?.mtime || 0;
        const size = vaultFile.stat?.size || 0;
        const ext = vaultFile.name.split(".").pop()?.toLowerCase() || "bin";

        let contentHash = "";
        let cdnUrl = "";
        const cached = this.attachmentCache?.get(vaultFile.path);

        if (cached && cached.mtime === mtime && cached.size === size && cached.contentHash) {
          contentHash = cached.contentHash;
          cdnUrl = cached.cdnUrl;
        } else {
          const binary = await this.app.vault.readBinary(vaultFile);
          const hashBuffer = await crypto.subtle.digest("SHA-256", binary);
          const hashArray = Array.from(new Uint8Array(hashBuffer));
          contentHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
        }

        // Fast path : si ce hash a déjà été vérifié ou téléversé dans cette session
        if (sessionVerified && sessionVerified.has(contentHash) && cdnUrl) {
          uploaded.set(vaultFile.path, cdnUrl);
          if (stats) {
            stats.imagesChecked = (stats.imagesChecked || 0) + 1;
            stats.imagesReused = (stats.imagesReused || 0) + 1;
          }
          return cdnUrl;
        }

        // Vérification d'existence distante (le GET R2 est rapide et ne consomme aucun quota d'upload)
        const checkUrl = `${this.plugin.settings.apiUrl}/publish/attachment?hash=${contentHash}&ext=${ext}`;
        const checkRes = await fetchWithRetry(checkUrl, {
          method: "GET",
          headers: { "x-api-key": this.plugin.settings.apiKey },
        });

        if (checkRes.status >= 200 && checkRes.status < 300) {
          const checkData = await checkRes.json();
          if (checkData?.exists && checkData.url) {
            cdnUrl = new URL(checkData.url, this.plugin.settings.apiUrl).href;
            if (this.attachmentCache) {
              this.attachmentCache.set(vaultFile.path, { mtime, size, contentHash, cdnUrl });
            }
            if (sessionVerified) {
              sessionVerified.add(contentHash);
            }
            uploaded.set(vaultFile.path, cdnUrl);
            if (stats) {
              stats.imagesChecked = (stats.imagesChecked || 0) + 1;
              stats.imagesReused = (stats.imagesReused || 0) + 1;
            }
            return cdnUrl;
          }
        }

        // Fichier non présent sur le CDN : téléversement POST requis.
        // Respect du quota d'upload de pièces jointes (30/min = 2000ms entre POST).
        if (isBulk) {
          const elapsed = Date.now() - this.lastAttachmentUploadTime;
          if (elapsed < 2000) {
            await sleep(2000 - elapsed, modal);
          }
          if (modal && modal.cancelled) return null;
        }

        const binary = await this.app.vault.readBinary(vaultFile);
        const boundary = "----ObsidianBoundary" + Math.random().toString(36).substring(2);
        const pre = [
          `--${boundary}`,
          `Content-Disposition: form-data; name="file"; filename="${vaultFile.name}"`,
          `Content-Type: ${getMimeType(vaultFile.name)}`,
          "",
          ""
        ].join("\r\n");
        const post = `\r\n--${boundary}--`;

        const fileBytes = new Uint8Array(binary);
        const preBytes = new TextEncoder().encode(pre);
        const postBytes = new TextEncoder().encode(post);

        const bodyBytes = new Uint8Array(preBytes.length + fileBytes.byteLength + postBytes.length);
        bodyBytes.set(preBytes, 0);
        bodyBytes.set(fileBytes, preBytes.length);
        bodyBytes.set(postBytes, preBytes.length + fileBytes.byteLength);

        const res = await fetchWithRetry(
          `${this.plugin.settings.apiUrl}/publish/attachment`,
          {
            method: "POST",
            headers: {
              "x-api-key": this.plugin.settings.apiKey,
              "Content-Type": `multipart/form-data; boundary=${boundary}`,
            },
            body: bodyBytes.buffer,
          },
        );
        this.lastAttachmentUploadTime = Date.now();

        if (res.status < 200 || res.status >= 300) {
          let errDetail = `HTTP ${res.status}`;
          try {
            const errJson = await res.json();
            if (errJson?.error) errDetail = errJson.error;
          } catch {}
          console.warn(
            `Standard: Failed to upload ${vaultFile.name}: ${errDetail}`,
            res.status,
          );
          if (stats) {
            stats.imagesChecked = (stats.imagesChecked || 0) + 1;
            stats.imagesFailed = (stats.imagesFailed || 0) + 1;
            if (stats.failedImages) {
              stats.failedImages.push({ name: vaultFile.name, detail: errDetail });
            }
          }
          return null;
        }

        const data = await res.json();
        if (!data?.url) {
          console.warn(
            `Standard: ${vaultFile.name} accepted by the server without a URL in return`,
            data,
          );
          if (stats) {
            stats.imagesChecked = (stats.imagesChecked || 0) + 1;
            stats.imagesFailed = (stats.imagesFailed || 0) + 1;
            if (stats.failedImages) {
              stats.failedImages.push({ name: vaultFile.name, detail: "Server response without a URL" });
            }
          }
          return null;
        }
        cdnUrl = new URL(data.url, this.plugin.settings.apiUrl).href;
        if (this.attachmentCache) {
          this.attachmentCache.set(vaultFile.path, { mtime, size, contentHash, cdnUrl });
        }
        if (sessionVerified) {
          sessionVerified.add(contentHash);
        }
        uploaded.set(vaultFile.path, cdnUrl);
        if (stats) {
          stats.imagesChecked = (stats.imagesChecked || 0) + 1;
          stats.imagesUploaded = (stats.imagesUploaded || 0) + 1;
        }
        return cdnUrl;
      } catch (err) {
        console.warn(`Standard: Error uploading ${vaultFile.name}`, err);
        if (stats) {
          stats.imagesChecked = (stats.imagesChecked || 0) + 1;
          stats.imagesFailed = (stats.imagesFailed || 0) + 1;
          if (stats.failedImages) {
            stats.failedImages.push({ name: vaultFile.name, detail: err.message || String(err) });
          }
        }
        return null;
      }
    };

    let result = expandedContent;

    // Embeds `![[…]]` — images, PDF, et toute autre pièce jointe.
    const wikilinkRe = /!\[\[([^\]]+)\]\]/g;
    for (const match of [...result.matchAll(wikilinkRe)]) {
      const inner = match[1];
      const linktext = inner.split("|")[0].trim();
      if (!isAttachmentFile(linktext)) continue;

      const vaultFile = this.app.metadataCache.getFirstLinkpathDest(
        linktext,
        sourceFile.path,
      );
      if (!vaultFile) continue;

      const cdnUrl = await uploadVaultFile(vaultFile);
      if (!cdnUrl) continue;

      const label = inner.includes("|")
        ? inner.split("|")[1]
        : vaultFile.basename;

      if (isImageFile(linktext)) {
        result = result.replaceAll(match[0], `![${label}](${cdnUrl})`);
      } else if (isPdfFile(linktext)) {
        // Le rendu transforme ce lien en visionneuse ; on garde une syntaxe
        // markdown valide pour que la note reste lisible telle quelle.
        result = result.replaceAll(
          match[0],
          `[${label}](${cdnUrl} "pdf-embed")`,
        );
      } else {
        // `?download=` porte le nom d'origine : la clé R2 étant un hachage,
        // sans lui le lecteur récupère un fichier nommé « a3f9… ».
        const dl = `${cdnUrl}?download=${encodeURIComponent(vaultFile.name)}`;
        result = result.replaceAll(match[0], `[${label}](${dl})`);
      }
    }

    // Liens `[[…]]` non-embed vers une pièce jointe → lien de téléchargement.
    const linkRe = /(^|[^!])\[\[([^\]]+)\]\]/g;
    for (const match of [...result.matchAll(linkRe)]) {
      const inner = match[2];
      const linktext = inner.split("|")[0].trim();
      if (!isAttachmentFile(linktext) || isImageFile(linktext)) continue;

      const vaultFile = this.app.metadataCache.getFirstLinkpathDest(
        linktext,
        sourceFile.path,
      );
      if (!vaultFile) continue;

      const cdnUrl = await uploadVaultFile(vaultFile);
      if (!cdnUrl) continue;

      const label = inner.includes("|") ? inner.split("|")[1] : vaultFile.name;
      const dl = `${cdnUrl}?download=${encodeURIComponent(vaultFile.name)}`;
      result = result.replaceAll(match[0], `${match[1]}[${label}](${dl})`);
    }

    const mdImageRe = /!\[([^\]]*)\]\(([^)]+)\)/g;
    for (const match of [...result.matchAll(mdImageRe)]) {
      const src = match[2];
      if (/^https?:\/\//.test(src)) continue;
      if (!isImageFile(src)) continue;

      const decoded = decodeURIComponent(src);
      const vaultFile =
        this.app.vault.getFileByPath(decoded) ||
        this.app.metadataCache.getFirstLinkpathDest(decoded, sourceFile.path);
      if (!vaultFile) continue;

      const cdnUrl = await uploadVaultFile(vaultFile);
      if (!cdnUrl) continue;

      result = result.replaceAll(match[0], `![${match[1]}](${cdnUrl})`);
    }

    // Files named in the front matter (garden-favicon, garden-brand, a cover…):
    // hosted like an embed, and the note carries the garden's own /cdn/ address.
    // Same rule as the `garden` command; no key is named here.
    const fmLocal = [];
    core.mapFrontmatterFiles(result, (f) => {
      if (core.isLocalTarget(f.target)) fmLocal.push(f);
      return null;
    });
    const fmAddress = new Map();
    for (const f of fmLocal) {
      if (fmAddress.has(f.value)) continue;
      const name = f.target.split(/[?#]/)[0];
      const vaultFile =
        this.app.metadataCache.getFirstLinkpathDest(name, sourceFile.path) ||
        this.app.metadataCache.getFirstLinkpathDest(name.split("/").pop(), sourceFile.path);
      const cdnUrl = vaultFile ? await uploadVaultFile(vaultFile) : null;
      if (cdnUrl) {
        fmAddress.set(f.value, new URL(cdnUrl).pathname);
      } else if (stats?.failedImages) {
        stats.failedImages.push({ name: f.target, detail: `front matter ${f.key}: file not found or not uploaded` });
      }
    }
    if (fmAddress.size) {
      result = core.mapFrontmatterFiles(result, (f) => fmAddress.get(f.value) ?? null);
    }

    return result;
  }

  // Every publish path ends here. Outside a bulk run (which journals itself),
  // the outcome and the reason for a refusal are written to the journal.
  async publishNote(file, isBulk = false, preCalculatedContent = null, options = {}) {
    const ok = await this._publishNote(file, isBulk, preCalculatedContent, options);
    if (!this._bulkRunning) {
      if (ok) this.journal.log(options.force ? "forced" : "published", file.basename);
      else this.journal.log(this.lastStale ? "stale" : "failed", file.basename, this.lastError || "");
    }
    return ok;
  }

  async _publishNote(file, isBulk = false, preCalculatedContent = null, options = {}) {
    // Every publish path (panel buttons, titlebar, sync) ends up here.
    this.lastError = null; // a message about THIS attempt, never a leftover
    this.lastStale = false;
    if (this.isPathExcluded(file.path)) {
      this.lastError = "Folder is excluded from publication";
      return false;
    }
    try {
      const content = preCalculatedContent !== null ? preCalculatedContent : await this.uploadContentImages(await this.readStamped(file), file, isBulk);
      // Résoudre le slug de la même façon que unpublishNote()/checkNoteStatus() :
      // permalink > slug > basename.
      // Exception : si `permalink: readme` provient d'un ancien fichier README.md
      // qui a été renommé (ex. `Camping/Camping.md`), on utilise le nouveau nom
      // de fichier et on met en file d'attente la suppression de l'adresse `/readme`.
      // Same reader as unpublishNote(): a note edited a moment ago may not be in
      // Obsidian's metadata cache yet, and a stale read publishes to the wrong address.
      const fmBefore = await getNoteFrontmatterAsync(this.app, file);

      // Two files claiming one online note (a copy keeps `garden-short` and
      // `permalink`) would overwrite each other with a 200. Refuse, say why.
      if (!isPublishable(fmBefore)) {
        this.lastError = "Add publish: and visibility: (public, unlisted or private) to this note before publishing it";
        return false;
      }

      const conflict = this.identityIndex().conflictFor(file);
      if (conflict) {
        this.lastError = IdentityIndex.describe(conflict);
        return false;
      }

      let fmSlugBefore = frontmatterSlug(fmBefore);
      const basenameSlug = slugify(file.basename);
      if (
        fmSlugBefore != null &&
        String(fmSlugBefore).trim().toLowerCase() === "readme" &&
        basenameSlug !== "readme"
      ) {
        const moves = (this.plugin.settings.pendingSlugMoves ||= {});
        if (!moves[file.path]) {
          moves[file.path] = "readme";
        }
        fmSlugBefore = null;
      }
      const resolvedSlug = fmSlugBefore !== undefined && fmSlugBefore !== null ? fmSlugBefore : basenameSlug;
      const slug = resolvedSlug === "" ? "~root" : resolvedSlug;

      // T29: Détecter created_at et updated_at depuis le frontmatter ou file.stat sans forcer l'écriture
      const createdAt =
        fmBefore.created ||
        (file.stat?.ctime ? new Date(file.stat.ctime).toISOString() : new Date().toISOString());
      const modifiedAt =
        fmBefore.modified ||
        (file.stat?.mtime ? new Date(file.stat.mtime).toISOString() : new Date().toISOString());
      const shortMatch = String(fmBefore["garden-short"] || "").match(
        /stnd\.gd\/([A-Za-z0-9_-]+)/,
      );
      const existingNanoId = shortMatch ? shortMatch[1] : undefined;

      const response = await fetchWithRetry(
        `${this.plugin.settings.apiUrl}/publish/${slugPath(slug)}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": this.plugin.settings.apiKey,
          },
          body: JSON.stringify({
            title: file.basename,
            content,
            slug,
            nano_id: existingNanoId,
            created_at: createdAt,
            updated_at: modifiedAt,
            // The version we last saw online. `force` is a deliberate overwrite.
            base_hash: options.force ? undefined : this.plugin.settings.serverHash?.[existingNanoId],
            force: options.force ? true : undefined,
          }),
        },
      );
      if (response.status < 200 || response.status >= 300) {
        let errDetail = `HTTP ${response.status}`;
        try {
          const errBody = JSON.parse(response.text || "{}");
          if (errBody.error) errDetail += `: ${errBody.error}`;
          if (response.status === 409 && errBody.code === "stale") this.lastStale = true;
        } catch {
          if (response.text) errDetail += `: ${response.text.slice(0, 80)}`;
        }
        this.lastError = errDetail;
        console.error(
          `Standard: Publish failed for ${file.basename}:`,
          response.status,
          response.text,
        );
        return false;
      }

      const data = await response.json().catch(() => null);
      if (data?.nano_id && data.hash) this.rememberHash(data.nano_id, data.hash);

      // The garden has the last word on the address. It answers with the slug it
      // actually stored; writing the slug we ASKED for into the front matter is
      // how a note ended up claiming a `garden-url` that returns 404.
      const storedSlug =
        data && typeof data.slug === "string" ? data.slug.replace(/^\/+|\/+$/g, "") : resolvedSlug;

      await this.app.fileManager.processFrontMatter(file, (fm) => {
        delete fm.published; // Nettoyer les anciennes clés obsolètes
        delete fm.url_public;
        // Verrouiller le slug utilisé pour ce publish
        if (storedSlug !== "") fm.permalink = storedSlug;
        if (!this.applyOwnedFrontmatter(fm, data)) {
          fm["garden-url"] = this.buildLiveUrlForSlug(storedSlug);
          if (data && data.nano_id) fm["garden-short"] = `https://stnd.gd/${data.nano_id}`;
        }
        // T29: Ne plus injecter de clés temporelles de force si l'utilisateur ne les utilise pas
        stampOnlineMeta(fm); // no-op once readStamped() has run; covers the precalculated-content path
        fm.modified = vaultDate(Date.now());
      });

      // The note was renamed since it went online: remove the old address.
      const oldSlug = this.plugin.settings.pendingSlugMoves?.[file.path];
      if (oldSlug) {
        if (oldSlug !== slug) {
          try {
            await fetchWithRetry(`${this.plugin.settings.apiUrl}/publish/${slugPath(oldSlug)}`, {
              method: "DELETE",
              headers: { "x-api-key": this.plugin.settings.apiKey },
            });
          } catch (e) {
            console.error(`Standard: could not remove old address ${oldSlug}:`, e);
          }
        }
        delete this.plugin.settings.pendingSlugMoves[file.path];
        await this.plugin.saveSettings();
      }

      this.markSynced(file);
      return true;
    } catch (error) {
      this.lastError = error.message || String(error);
      console.error(`Standard: Publish error for ${file.basename}:`, error);
      return false;
    }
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
        if (overwrite) ok = await this.publishNote(file, false, null, { force: true });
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

  async checkNoteStatus(file) {
    if (!this.plugin.settings.apiKey || this.isPathExcluded(file.path)) {
      return { status: "unpublished" };
    }

    try {
      // 1. Résoudre le slug de la note locale
      const fm = await getNoteFrontmatterAsync(this.app, file);
      const slug = resolveNoteSlug(fm, file.basename, { wire: true });

      // 2. Récupérer le statut de la note distante.
      // Via fetchWithRetry : GET, PUT et DELETE partagent le même quota côté
      // serveur (60/min). Une synchro complète en consomme deux par note, donc
      // les 429 sont attendus — il faut patienter, pas déclarer un échec.
      const response = await fetchWithRetry(
        `${this.plugin.settings.apiUrl}/publish/${slugPath(slug)}`,
        {
          method: "GET",
          headers: { "x-api-key": this.plugin.settings.apiKey },
        },
      );

      if (response.status === 404) {
        return { status: "unpublished" };
      }

      if (response.status < 200 || response.status >= 300) {
        throw new Error(`HTTP error ${response.status}`);
      }

      const remoteData = await response.json();
      const remoteContent = remoteData.content || "";
      const remoteHash = remoteData.hash;
      this.noteStatsCache.set(file.path, {
        views: remoteData.views || 0,
        citations: Array.isArray(remoteData.citations) ? remoteData.citations : [],
        related: Array.isArray(remoteData.related) ? remoteData.related : [],
        created_at: remoteData.created_at,
        updated_at: remoteData.updated_at,
        online: true,
      });

      // 3. Lire et normaliser le contenu local
      const localRawContent = await this.app.vault.read(file);
      
      const normalizeForHash = (content) => {
        if (!content) return "";
        let normalized = content.replace(/\r\n/g, "\n");
        
        // Normaliser les wikilinks ![[image.png|alt]] -> [IMAGE:alt_or_name]
        normalized = normalized.replace(/!\[\[([^\]]+)\]\]/g, (match, p1) => {
          const parts = p1.split("|");
          const name = parts[0].trim();
          const alt = parts[1] ? parts[1].trim() : "";
          if (alt) {
            return `[IMAGE:${alt.toLowerCase()}]`;
          }
          const baseName = name.substring(0, name.lastIndexOf('.')) || name;
          return `[IMAGE:${baseName.toLowerCase()}]`;
        });

        // Normaliser les images markdown ![alt](url) -> [IMAGE:alt_or_name]
        normalized = normalized.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, url) => {
          const display = alt.trim();
          if (display) {
            return `[IMAGE:${display.toLowerCase()}]`;
          }
          const filename = url.split("/").pop() || "";
          const baseName = filename.substring(0, filename.lastIndexOf('.')) || filename;
          return `[IMAGE:${baseName.toLowerCase()}]`;
        });

        return normalized.trim();
      };

      const localNormalized = normalizeForHash(localRawContent);
      const remoteNormalized = normalizeForHash(remoteContent);

      // Calculer le hash du contenu normalisé local
      const msgUint8 = new TextEncoder().encode(localNormalized);
      const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const localHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

      if (
        remoteHash === localHash ||
        canonicalForSync(localRawContent, slug) === canonicalForSync(remoteContent, slug)
      ) {
        return { status: "synced" };
      }

      // Comparer les timestamps
      if (await this.remoteIsNewer(file, remoteData)) {
        return { status: "outdated", remoteContent };
      } else {
        return { status: "changed" };
      }
    } catch (err) {
      console.error("Standard: Error checking note status:", err);
      return { status: "error" };
    }
  }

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

module.exports = {
  GardenFeature,
  fetchWithRetry,
  SYNC_MANAGED_KEYS,
  PASSWORD_SENTINEL,
  restorePassword,
  canonicalForSync,
  slugify,
  vaultDate,
  stampOnlineMeta,
  slugPath,
  LocalNoteIndex,
  SyncProgressModal,
  SyncPreviewModal,
  PruneUnpublishedModal,
};
