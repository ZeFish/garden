/**
 * Standard Garden OS: Boot Kernel
 *
 * Self-executing module script — registered via `scripts:` in the
 * core module manifest. The module system injects it on every page
 * automatically. No manual <script> import in the layout needed.
 *
 * Orchestrates:
 *   1. Auth hydration (trust the server session)
 *   2. Environment init (e-ink, Iconify)
 *   3. Input handlers (keyboard shortcuts, gestures)
 *   4. Deep linking (text fragment anchors)
 */

import { navigate } from "astro:transitions/client";
import { userStore, setUser, clearUser, saveUserPreferences } from "@modules/core/models/User.ts";
import { launcherToggle, setContexts, configureLauncher } from "@stnd/launcher/launcher";
import { installRemoteManagement } from "./remote-manage.js";
import { rememberHandoff, continueHandoff } from "./handoff-return.js";
import { provide } from "@stnd/store";

import { initKeyboard, registerShortcut } from "@stnd/client/keyboard";
import { initGestures } from "@stnd/client/gestures";
import { initIconify } from "@stnd/icon/client";
import { initTextFragments } from "@stnd/client/deep-link";
import { initEInk } from "@stnd/client/eink";

import Log from "@stnd/log";

const log = Log({ scope: "Boot" });
let isBooted = false;

// The hostname a tab is on cannot change across a client-side navigation
// (Astro's View Transitions only ever swap within the same origin), so unlike
// __INITIAL_USER__/__INITIAL_NOTE__ this is read once and treated as constant
// for the page's whole lifetime rather than re-read on every swap.
// isOwner = this browser carries the owner hint (signed, set by the commons
// handoff) — it only widens the UI; see models/ownerHandoff.ts.
const initialGarden = (typeof window !== "undefined" && window.__INITIAL_GARDEN__) || { isPersonal: false };

// ─── Boot ───────────────────────────────────────────────────────────────

async function boot() {
  if (isBooted) {
    log.warn("OS already booted, skipping...");
    return;
  }

  log.info("🌱 Standard Garden OS: Booting...");

  // Register services for the launcher and other components
  provide("user", userStore);
  provide("savePreference", saveUserPreferences);
  provide("garden", initialGarden);

  try {
    // 1. Auth Hydration (Trust the Server)
    hydrateAuthFromServer();
    updateContexts();

    // 1b. Personal domain: management commands become signposts to the
    // commons for a recognised owner.
    // Commons: honour ?cmd=::something links coming back from a personal domain.
    if (initialGarden.isPersonal) {
      installRemoteManagement({
        commons: initialGarden.commons,
        note: window.__INITIAL_NOTE__ ||
          (document.body.dataset.noteId
            ? { id: document.body.dataset.noteId, owner_id: document.body.dataset.ownerId }
            : undefined),
      });
    } else {
      openCommandFromUrl();
      // Signed in (e.g. back from a Google redirect) with a handoff waiting:
      // resume it. Needs a username so a brand-new account isn't whisked away
      // mid-onboarding.
      const me = window.__INITIAL_USER__;
      if (me?.isAuthenticated && me.username) continueHandoff();
      // Signed in without a username (a first Google sign-in never passes the
      // email flow's username step): ask for it now, wherever they landed.
      if (me?.isAuthenticated && !me.username) {
        setTimeout(() => launcherToggle("::login"), 600);
      }
    }

    // 2. Environment Initialization (Parallel for speed)
    await Promise.all([
      initEInk({ storageKey: "standard-garden:eink-mode" }),
      initIconify({
        preload: [
          "ph:x",
          "ph:list",
          "ph:magnifying-glass",
          "ph:plant",
          "ph:pencil-simple",
          "ph:floppy-disk",
          "ph:share-network",
          "ph:file-text",
          "ph:folder",
          "ph:spinner",
          "ph:spinner-gap",
        ],
      }),
    ]);

    // 3. Input Handlers
    let resizeTimer;
    window.addEventListener(
      "resize",
      () => {
        document.documentElement.classList.add("is-resizing");
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          document.documentElement.classList.remove("is-resizing");
        }, 120);
      },
      { passive: true },
    );

    initKeyboard({
      onTypeSearch: (key) => launcherToggle(key),
    });

    registerShortcut({
      key: "p",
      meta: true,
      action: () => launcherToggle(),
    });


    registerShortcut({
      key: "n",
      meta: true,
      shift: true,
      action: () => launcherToggle("::new"),
    });

    // --- Navigation & Actions ---

    // Edit: Cmd+E / Shift+Cmd+E
    const editAction = async () => {
      const rawPath = window.location.pathname.replace(/^\/+|\/+$/g, "");
      const parts = rawPath ? rawPath.split("/") : [];
      if (parts[0] === "press") {
        const rest = parts.slice(1).join("/");
        navigate(rest ? `/${rest}` : "/");
      } else {
        // Direct Action
        const { editCurrentNote } =
          await import("@modules/core/client/note-actions");
        editCurrentNote();
      }
    };

    registerShortcut({ key: "e", meta: true, action: editAction });
    registerShortcut({ key: "e", meta: true, shift: true, action: editAction });

    // Delete: Cmd+D / Shift+Cmd+D
    const deleteAction = async () => {
      // Direct Action
      const { deleteCurrentNote } =
        await import("@modules/core/client/note-actions");
      deleteCurrentNote();
    };
    registerShortcut({ key: "d", meta: true, action: deleteAction });
    registerShortcut({
      key: "d",
      meta: true,
      shift: true,
      action: deleteAction,
    });

    // Mycelium: Cmd+M
    registerShortcut({
      key: "m",
      meta: true,
      action: () => navigate("/mycelium"),
    });

    // Search/Find: Cmd+F
    registerShortcut({
      key: "f",
      meta: true,
      action: () => {
        if (window.location.pathname !== "/") launcherToggle();
      },
    });

    log.info("⌨️ Keyboard shortcuts initialized");

    initGestures({
      onSwipeBack: () => window.history.back(),
      onDoubleClick: () => launcherToggle(),
    });

    // 4. Deep Linking (Text Fragment Anchors)
    initTextFragments({
      onSuccess: () => window.toast?.success("Link to highlight copied"),
      onError: (msg) => window.toast?.error(msg ?? "Failed to copy link"),
    });
    log.info("🔗 Deep linking initialized");

    isBooted = true;
    log.success("Standard Garden OS Ready");
  } catch (error) {
    log.error("OS Boot failed:", error);
  }
}

// ─── Auth Hydration ─────────────────────────────────────────────────────

function hydrateAuthFromServer() {
  const initialVisitor = window.__INITIAL_USER__;
  if (initialVisitor) {
    setUser(initialVisitor);
    log.info(
      "⚡️ Session hydrated:",
      initialVisitor.email || initialVisitor.username || initialVisitor.id,
    );
  } else {
    clearUser();
  }
}

// A personal domain sends its owner here with ?cmd=::notes (etc.) to reach
// views that only exist on the commons. The command is pre-filled in the
// palette, never executed — same rule as the inline ::commands in rendered
// notes — and the param is dropped so a reload doesn't reopen it.
function openCommandFromUrl() {
  const url = new URL(window.location.href);
  const cmd = url.searchParams.get("cmd");
  if (!cmd || !/^::[a-z][a-z0-9-]*$/.test(cmd)) return;
  // `then` = an owner handoff to resume once they have signed in (see
  // handoff-return.js); stored for this tab, never acted on from the URL.
  rememberHandoff(url.searchParams.get("then"));
  url.searchParams.delete("then");
  url.searchParams.delete("cmd");
  window.history.replaceState(window.history.state, "", url);
  // The Launcher mounts after boot; give it a beat before opening.
  setTimeout(() => launcherToggle(cmd), 400);
}

function updateContexts() {
  const user = window.__INITIAL_USER__;
  // On a personal domain the visitor has no session, so __INITIAL_NOTE__ isn't
  // injected; the page still tags <body> with the note it renders (a garden's
  // home is its root note). Only read that fallback for a recognised owner, so
  // nothing changes for anonymous readers.
  const note =
    window.__INITIAL_NOTE__ ||
    (initialGarden.isPersonal && initialGarden.isOwner && document.body.dataset.noteId
      ? { id: document.body.dataset.noteId, owner_id: document.body.dataset.ownerId }
      : undefined);
  const path = window.location.pathname;

  const contexts = ["global"];

  // Commands tagged `context: "garden"` are the app's own chrome — only
  // meaningful when running as the app on its shared origin, never on a
  // reader's personal domain. See Base.astro for where isPersonal comes from.
  if (!initialGarden.isPersonal) contexts.push("garden");

  // `manage` = management commands are available here. On the commons that is
  // always (as before); on a personal domain only for a recognised owner, where
  // they signpost to the commons.
  if (!initialGarden.isPersonal || initialGarden.isOwner) contexts.push("manage");

  if (path === "/") contexts.push("home");
  if (path.startsWith("/writer")) contexts.push("editor");

  if (note) {
    contexts.push("note");
    // Check if current user is the owner (or admin)
    if (
      user &&
      (user.id === note.owner_id || user.role === "admin") &&
      user.isAuthenticated
    ) {
      contexts.push("owner");
    } else if (initialGarden.isPersonal && initialGarden.isOwner) {
      // Recognised owner of this garden, hence of every note it serves.
      contexts.push("owner");
    }
  }

  log.info("🎯 Page Contexts:", contexts);
  setContexts(contexts);
}

// ─── Living Commands ────────────────────────────────────────────────────
// Any inline `::command` in rendered content (docs, notes) becomes a trigger
// that opens the Gate pre-filled with that command. The Launcher's global
// click delegation handles [data-launcher-prompt] — we only decorate.
// Pre-filling (not executing) keeps destructive commands like ::delete safe
// and teaches the palette at the same time.

function decorateLauncherTriggers() {
  const COMMAND_RE = /^::[a-z][a-z0-9-]*$/;
  document.querySelectorAll("main code, article code").forEach((code) => {
    if (code.closest("pre")) return; // fenced blocks stay plain text
    if (code.hasAttribute("data-launcher-prompt")) return; // already decorated
    if (code.closest("[data-launcher-prompt],[data-launcher-view]")) return;
    const text = code.textContent.trim();
    if (!COMMAND_RE.test(text)) return;
    code.setAttribute("data-launcher-prompt", text);
    code.classList.add("launcher-trigger");
    code.setAttribute("role", "button");
    code.setAttribute("tabindex", "0");
    code.setAttribute("title", `Open the Gate with ${text}`);
  });
}

// ─── Pending Custom Domain Notification ─────────────────────────────────

function checkPendingDomain() {
  const user = window.__INITIAL_USER__;
  if (!user) return;

  const domain = user.custom_domain;
  const isVerified = Boolean(user.custom_domain_verified);

  if (!domain || isVerified) return;

  const sessionKey = `stnd:domain-pending-toast:${domain}`;
  if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(sessionKey)) return;

  // Let the initial page settle before presenting the toast
  setTimeout(() => {
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(sessionKey)) return;
    try {
      sessionStorage.setItem(sessionKey, "1");
    } catch {}

    window.toast?.(
      `Le domaine ${domain} est en attente de vérification DNS.`,
      "warning",
      15000,
      {
        label: "Configurer",
        view: "::domain",
      },
    );
  }, 1200);
}

// ─── Self-Execute ───────────────────────────────────────────────────────
// This module is injected by the core module manifest via `scripts:`.
// It runs once (ES modules are cached), boots the OS, and registers
// the View Transitions listener for auth re-hydration.

boot();
decorateLauncherTriggers();
checkPendingDomain();

document.addEventListener("astro:after-swap", () => {
  hydrateAuthFromServer();
  updateContexts();
  decorateLauncherTriggers();
  checkPendingDomain();
});

