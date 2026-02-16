/**
 * @stnd/ui/launcher - The Universal Command Palette Engine
 *
 * Aggregates actions and views from the @stnd module system.
 * Uses virtual:stnd/components to discover extensions.
 */

import { writable, derived, get } from "svelte/store";
import Log from "@stnd/log";

// @ts-ignore - virtual module system
import { modules } from "virtual:stnd/modules-metadata";
// @ts-ignore
import { extensions as componentExtensions } from "virtual:stnd/components";
// @ts-ignore
import { runHook } from "virtual:stnd/hooks";
// @ts-ignore
import NavigatorView from "./views/NavigatorView.svelte";
// @ts-ignore
import SettingsView from "./views/SettingsView.svelte";

const log = Log({ scope: "Launcher" }) as any;

// =============================================================================
// TYPES
// =============================================================================

export type ViewTrigger = string;
export type PromptText = string;

export interface CommandMeta {
  title: string;
  desc?: string;
  type?: "action" | "view";
  icon?: string;
  context?: string | string[];
  requireRole?: string | string[];
  requireOwner?: boolean;
  size?: { width: string; height: string };
}

export interface Command {
  trigger: string;
  title: string;
  desc?: string;
  type: "action" | "view";
  icon?: string;
  context?: string | string[];
  requireRole?: string | string[];
  requireOwner?: boolean;
  action?: () => void;
  size?: { width: string; height: string };
}

export interface RegistryState {
  commands: Command[];
  views: Record<string, any>;
}

export interface LauncherResult {
  title: string;
  desc?: string;
  icon?: string;
  type: "action" | "view" | "search-result" | "command";
  action?: () => void;
  url?: string;
  trigger?: string;
  id?: string;
  username?: string;
  owner_id?: number | null;
}

export interface PaletteState {
  open: boolean;
  view: string;
  returnTo: string | null;
  query: string;
  context: string;
  props?: any;
  dynamicSize?: { width: string; height: string } | null;
}

// =============================================================================
// STORES
// =============================================================================

export const registry = writable<RegistryState>({
  commands: [],
  views: {},
});

export const palette = writable<PaletteState>({
  open: false,
  view: "search",
  returnTo: null,
  query: "",
  context: "global",
});

// App-specific hooks (to be set during init)
let appSearchNotes: (
  query: string,
) => Promise<LauncherResult[]> = async () => [];
let appUserStore: any = null;
let appFilter: ((trigger: string, meta: CommandMeta) => boolean) | null = null;

/**
 * Initialize the Launcher with app-specific logic
 */
export function initLauncher(
  options: {
    searchNotes?: (query: string) => Promise<LauncherResult[]>;
    userStore?: any;
    filter?: (trigger: string, meta: CommandMeta) => boolean;
  } = {},
) {
  // Prevent duplicate initialization across hot-reloads or multiple mounts.
  // Use a global flag so the guard survives module reloads where appropriate.
  try {
    if ((globalThis as any).__stnd_launcher_inited) {
      log.warn(
        "initLauncher called but launcher is already initialized — skipping boot.",
      );
      // Allow updating runtime hooks even if already initialized
      if (options.searchNotes) appSearchNotes = options.searchNotes;
      if (options.userStore) appUserStore = options.userStore;
      if (options.filter) appFilter = options.filter;
      return;
    }
    (globalThis as any).__stnd_launcher_inited = true;
  } catch (e) {
    // If accessing globalThis fails for some reason, continue without the guard.
    log.debug("Unable to set global init guard for launcher:", e);
  }

  if (options.searchNotes) appSearchNotes = options.searchNotes;
  if (options.userStore) appUserStore = options.userStore;
  if (options.filter) appFilter = options.filter;

  log.info("Booting launcher engine (initLauncher)");
  // Initial registry boot
  bootLauncher();
}

// =============================================================================
// CORE ENGINE
// =============================================================================

/**
 * Register a command or view in the launcher
 */
export function register(
  trigger: string,
  meta: CommandMeta,
  handler: (() => void) | any,
) {
  // Apply global filter if set
  if (appFilter && !appFilter(trigger, meta)) {
    return;
  }

  registry.update((r) => {
    if (meta.type === "view") {
      return {
        ...r,
        views: { ...r.views, [trigger]: handler },
      };
    } else {
      const cmd: Command = {
        trigger,
        title: meta.title,
        desc: meta.desc,
        type: "action",
        icon: meta.icon,
        context: meta.context,
        requireRole: meta.requireRole,
        requireOwner: meta.requireOwner,
        action: handler,
      };

      // Prevent duplicates
      const filtered = r.commands.filter((c) => c.trigger !== trigger);
      return {
        ...r,
        commands: [...filtered, cmd],
      };
    }
  });
}

/**
 * Boot the Launcher system by collecting extensions from the module system
 */
export async function bootLauncher() {
  log.info("Booting Launcher Engine...");

  // 1. Clear registry
  registry.set({ commands: [], views: {} });

  // 1.5 Register Core Views
  register(
    "::navigator",
    {
      title: "Navigator",
      desc: "Browse the web",
      icon: "globe",
      size: { width: "standard", height: "standard" },
    },
    NavigatorView,
  );

  register(
    "::settings",
    {
      title: "Settings",
      desc: "Manage system preferences",
      icon: "gear",
      size: { width: "wide", height: "tall" },
    },
    SettingsView,
  );

  // 2. Load Actions from extensions
  const actions = componentExtensions?.["launcher:action"] || [];
  actions.forEach((entry: any) => {
    if (!entry) return;

    // Support both single action and bundled actions
    const bundledActions =
      entry.actions ||
      entry.action?.actions ||
      (Array.isArray(entry.action) ? entry.action : null);

    if (Array.isArray(bundledActions)) {
      bundledActions.forEach((item: any) => {
        if (!item?.trigger || typeof item.action !== "function") return;
        register(
          item.trigger,
          { ...(entry.meta || {}), ...(item.meta || {}), type: "action" },
          item.action,
        );
      });
    } else if (entry.trigger && typeof entry.action === "function") {
      register(
        entry.trigger,
        { ...(entry.meta || {}), type: "action" },
        entry.action,
      );
    }
  });

  // 3. Load Views from extensions
  const views = componentExtensions?.["launcher:view"] || [];
  views.forEach((entry: any) => {
    if (entry.trigger && entry.component) {
      register(entry.trigger, { ...entry.meta, type: "view" }, entry.component);
    }
  });

  // 4. Load Themes (via hook)
  try {
    const themeResults = await runHook("app:theme:register");
    const themes = themeResults?.flat().filter(Boolean) || [];
    themes.forEach((theme: any) => {
      if (!theme.id) return;
      register(
        `::theme ${theme.id}`,
        {
          title: `Theme: ${theme.name || theme.id}`,
          type: "action",
          icon: "ph:palette",
        },
        () => {
          document.documentElement.setAttribute("data-theme", theme.id);
          if (typeof localStorage !== "undefined")
            localStorage.setItem("std_theme", theme.id);
        },
      );
    });
  } catch (e) {
    log.debug("No themes discovered via hook");
  }

  log.success("Engine Bootstrapped");
}

// =============================================================================
// SEARCH & MATCHING
// =============================================================================

export async function search(query: string): Promise<LauncherResult[]> {
  return appSearchNotes(query);
}

export function computeMatches(
  query: string,
  registryCommands: Command[],
  searchResults: LauncherResult[],
  currentUser: any,
): LauncherResult[] {
  const isCommand = query.startsWith("::");
  const contextualCommands = registryCommands.filter((cmd) => {
    // Basic role filtering if store is available
    if (cmd.requireRole && currentUser) {
      const roles = Array.isArray(cmd.requireRole)
        ? cmd.requireRole
        : [cmd.requireRole];
      if (!roles.includes(currentUser.role)) return false;
    }
    return true; // Simplified for now
  });

  if (isCommand) {
    const searchTerm = query.replace(/^::/, "").toLowerCase();
    return contextualCommands
      .filter((c) =>
        c.trigger.replace(/^::/, "").toLowerCase().includes(searchTerm),
      )
      .map((c) => ({ ...c, type: "command" as const }));
  }

  // Regular search
  const matches = contextualCommands
    .filter((c) => c.title.toLowerCase().includes(query.toLowerCase()))
    .map((c) => ({ ...c, type: "command" as const }));

  return [...matches, ...searchResults];
}

export const activeView = derived(
  [registry, palette],
  ([$registry, $palette]) => {
    return $registry.views[$palette.view] || null;
  },
);

export const windowSize = derived(
  [registry, palette, activeView],
  ([$registry, $palette, $activeView]) => {
    // 1. Dynamic Override
    if ($palette.dynamicSize) return $palette.dynamicSize;

    // 2. Registry Size
    if ($activeView) {
      const cmd = $registry.commands.find(
        (c) => c.action === $activeView || c.trigger === $palette.view,
      );
      // Note: The registry commands might store the view component in a different property depending on how it was registered
      // In register(): if type=view, it goes to r.views. We don't necessarily keep a ref in r.commands to the component function easily?
      // Let's check register()...
      // It creates a command with 'action: handler'. handler IS the component for view types.
      // So checking c.action === $activeView should work.
      if (cmd) {
        return (
          cmd.size ||
          (cmd as any).meta?.size || { width: "standard", height: "standard" }
        );
      }
    }

    // 3. Default
    return { width: "standard", height: "standard" };
  },
);

// =============================================================================
// API
// =============================================================================

export function launcherToggle(query: string = "") {
  palette.update((p) => ({
    ...p,
    open: !p.open,
    query,
    view: query ? "search" : p.view,
  }));
}

export function launcherView(view: string, props: any = {}) {
  palette.update((p) => ({
    ...p,
    open: true,
    view,
    query: "",
    props,
    dynamicSize: null,
  }));
}

export function setSize(size: { width: string; height: string } | null) {
  palette.update((p) => ({ ...p, dynamicSize: size }));
}

export function launcherClose() {
  palette.update((p) => ({ ...p, open: false }));
}

export function execute(item: LauncherResult) {
  if (item.action) {
    item.action();
    launcherClose();
  } else if (item.url) {
    import("astro:transitions/client").then((m) =>
      m.navigate(item.url as string),
    );
    launcherClose();
  } else if (item.trigger) {
    if (item.trigger.startsWith("::")) {
      launcherView(item.trigger);
    }
  }
}
export function getPageState(user: any = null): any {
  if (typeof window === "undefined") {
    return { context: "global", noteSlug: null, isOwnNote: false };
  }

  const path = window.location.pathname;
  const state: any = {
    context: "global",
    noteSlug: null,
    isOwnNote: false,
  };

  if (path.startsWith("/writer") || path.startsWith("/editor")) {
    state.context = "editor";
    return state;
  }

  // Common pattern for notes
  const noteMatch = path.match(/^\/([^/]+)$/);
  if (noteMatch) {
    state.context = "note";
    state.noteSlug = noteMatch[1];
    // isOwnNote logic would require user ID comparison, can be refined in apps
  }

  if (path === "/") {
    state.context = "home";
  }
  return state;
}

/**
 * Svelte Action: openLauncher
 * usage: <button use:openLauncher={"::trigger"}>Open</button>
 */
export function openLauncher(node: HTMLElement, trigger: string = "") {
  function handleClick(e: MouseEvent) {
    e.preventDefault();
    if (trigger.startsWith("::")) {
      launcherView(trigger);
    } else {
      launcherToggle(trigger);
    }
  }

  node.addEventListener("click", handleClick);
  return {
    destroy() {
      node.removeEventListener("click", handleClick);
    },
  };
}
