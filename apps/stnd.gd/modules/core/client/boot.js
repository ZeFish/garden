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
import {
  visitorStore,
  setVisitor,
  clearVisitor,
} from "@modules/core/models/Visitor.js";
import { launcherToggle, setContexts } from "@stnd/launcher/launcher";

import { initKeyboard, registerShortcut } from "@stnd/client/keyboard";
import { initGestures } from "@stnd/client/gestures";
import { initIconify } from "@stnd/client/iconify";
import { initTextFragments } from "@stnd/client/deep-link";
import { initEInk } from "@stnd/client/eink";

import Log from "@stnd/log";

const log = Log({ scope: "Boot" });
let isBooted = false;

// ─── Boot ───────────────────────────────────────────────────────────────

async function boot() {
  if (isBooted) {
    log.warn("OS already booted, skipping...");
    return;
  }

  log.info("🌱 Standard Garden OS: Booting...");

  try {
    // 1. Auth Hydration (Trust the Server)
    hydrateAuthFromServer();
    updateContexts();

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
    initKeyboard({
      onTypeSearch: (key) => launcherToggle(key),
    });

    registerShortcut({
      key: "p",
      meta: true,
      action: () => launcherToggle(),
    });

    registerShortcut({
      key: "Escape",
      action: () => window.history.back(),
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

    // Random: Cmd+R
    registerShortcut({
      key: "r",
      meta: true,
      action: () => navigate("/random"),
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
  const initialVisitor = window.__INITIAL_VISITOR__;
  if (initialVisitor) {
    setVisitor(initialVisitor);
    log.info(
      "⚡️ Session hydrated:",
      initialVisitor.email || initialVisitor.username || initialVisitor.id,
    );
  } else {
    clearVisitor();
  }
}

function updateContexts() {
  const visitor = window.__INITIAL_VISITOR__;
  const note = window.__INITIAL_NOTE__;
  const path = window.location.pathname;

  const contexts = ["global"];

  if (path === "/") contexts.push("home");
  if (path.startsWith("/writer")) contexts.push("editor");

  if (note) {
    contexts.push("note");
    // Check if current visitor is the owner (or admin)
    if (
      visitor &&
      (visitor.id === note.owner_id || visitor.role === "admin") &&
      !visitor.isAnonymous
    ) {
      contexts.push("owner");
    }
  }

  log.info("🎯 Page Contexts:", contexts);
  setContexts(contexts);
}

// ─── Self-Execute ───────────────────────────────────────────────────────
// This module is injected by the core module manifest via `scripts:`.
// It runs once (ES modules are cached), boots the OS, and registers
// the View Transitions listener for auth re-hydration.

boot();

document.addEventListener("astro:after-swap", () => {
  hydrateAuthFromServer();
  updateContexts();
});
