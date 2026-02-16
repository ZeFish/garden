/**
 * Standard Garden OS: Boot Kernel
 * Orchestrates the system initialization sequence
 *
 * This is the heart of the Standard Garden OS - it coordinates:
 * 1. Auth hydration (session management)
 * 2. Environment initialization (theme, color mode, continuity)
 * 3. Icon system configuration (Iconify API)
 * 4. Command registration (the Compass system)
 * 5. Input handlers (keyboard shortcuts)
 * 6. Deep linking (text fragment anchors)
 *
 * Note: URL parameters like ?compass=::login are handled by Compass.svelte automatically
 */

import { navigate } from "astro:transitions/client";
import {
  visitorStore,
  setVisitor,
  clearVisitor,
} from "@modules/core/models/Visitor.js";
import { launcherToggle } from "@stnd/ui/launcher/launcher";

import { initKeyboard, registerShortcut } from "@stnd/client/keyboard";
import { initGestures } from "@stnd/client/gestures";
import { initIconify } from "@stnd/client/iconify";
import { initTextFragments } from "@stnd/client/deep-link";
import { initEInk } from "@stnd/client/eink";

import Log from "@stnd/log";

const log = Log({ scope: "Boot" });
let isBooted = false;

/**
 * Boot the Standard Garden OS
 * This function should only be called once on initial page load
 */
export async function boot() {
  if (isBooted) {
    log.warn("OS already booted, skipping...");
    return;
  }

  log.info("🌱 Standard Garden OS: Booting...");

  try {
    // 1. Auth Hydration (Trust the Server)
    hydrateAuthFromServer();

    // 2. Environment Initialization (Parallel for speed)
    await Promise.all([
      initEInk({ storageKey: "standard-garden:eink-mode" }), // E-ink detection and mode application
      initIconify({
        preload: [
          // UI Controls
          "ph:x",
          "ph:list",
          "ph:magnifying-glass",
          "ph:plant",
          // Common actions
          "ph:pencil-simple",
          "ph:floppy-disk",
          "ph:share-network",
          // Content types
          "ph:file-text",
          "ph:folder",
          // Loading states
          "ph:spinner",
          "ph:spinner-gap",
        ],
      }),
    ]);

    // 3. Register Commands (The Launcher)
    // NOTE: Launcher initialization is now handled by the <Launcher /> component in Backpack.astro
    // This prevents double-initialization race conditions.
    // initLauncher({ userStore: visitorStore, searchNotes });
    log.info("🧭 Launcher system ready (waiting for UI mount)");

    // 4. Register Input Handlers
    initKeyboard({
      onTypeSearch: (key) => launcherToggle(key),
    });

    // Register Default Shortcuts
    // Cmd/Ctrl+K is intentionally not registered here because the Launcher UI
    // handles this shortcut itself (it installs its own global key listener).
    // Keeping a duplicate registration could cause the launcher to toggle
    // twice or compete with the Launcher component's built-in behavior.
    // If you need to override this globally, do so in a single central place.

    registerShortcut({
      key: "p",
      meta: true,
      action: () => launcherToggle(),
    });

    registerShortcut({
      key: ":",
      shift: true,
      action: () => launcherToggle("::"),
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

    registerShortcut({
      key: "e",
      meta: true,
      action: () => {
        const rawPath = window.location.pathname.replace(/^\/+|\/+$/g, "");
        const parts = rawPath ? rawPath.split("/") : [];
        if (parts[0] === "press") {
          const rest = parts.slice(1).join("/");
          const target = rest ? `/${rest}` : "/";
          navigate(target);
        } else {
          launcherToggle("::edit");
        }
      },
    });

    registerShortcut({
      key: "f",
      meta: true,
      action: () => {
        if (window.location.pathname !== "/") {
          launcherToggle();
        }
      },
    });

    registerShortcut({
      key: "m",
      meta: true,
      action: () => navigate("/mycelium"),
    });

    log.info("⌨️ Keyboard shortcuts initialized");

    initGestures({
      onSwipeBack: () => window.history.back(),
      onDoubleClick: () => launcherToggle(),
    });

    // 5. Initialize Deep Linking (Text Fragment Anchors)
    initTextFragments({
      onSuccess: (url) => window.toast?.success("Link to highlight copied"),
      onError: (msg) => window.toast?.error(msg ?? "Failed to copy link"),
    });
    log.info("🔗 Deep linking initialized");

    isBooted = true;
    log.success("Standard Garden OS Ready");
  } catch (error) {
    log.error("OS Boot failed:", error);
    // Don't mark as booted so retry is possible
  }
}

/**
 * Re-initialize necessary logic after navigation
 * Called by Astro's View Transitions
 *
 * The server renders fresh __INITIAL_VISITOR__ on every page.
 * On View Transitions navigation, the new page's inline script updates that global,
 * but nobody re-reads it unless we do it here.
 */
export function afterNavigation() {
  hydrateAuthFromServer();
}
/**
 * Hydrate visitor state from server-provided data
 * This is the primary auth mechanism - trust the server.
 * Called on initial boot AND after every View Transitions navigation
 * to keep the client store in sync with the server session.
 */
function hydrateAuthFromServer() {
  const initialVisitor = window.__INITIAL_VISITOR__;

  if (initialVisitor) {
    setVisitor(initialVisitor);
    log.info(
      "⚡️ Session hydrated from server for:",
      initialVisitor.email || initialVisitor.username || initialVisitor.id,
    );
    return true;
  }

  clearVisitor();
  return false;
}
