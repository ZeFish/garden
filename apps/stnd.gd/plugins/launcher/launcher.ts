/**
 * FEATURE: Launcher (Command Palette System)
 * The universal control interface for Standard Garden (renamed from Compass).
 *
 * This is a REMOVABLE feature. If deleted, the command palette won't work,
 * but users can still navigate via links and direct URLs.
 */

import { getIconName, ICONS } from "../landscape/stones/icons.js";
import { noteToUrl, isLikelyNotePage } from "../../src/client/urls.js";
import { visitorStore, ANONYMOUS_CONSTANTS } from "@garden/Visitor";
import { actions } from "astro:actions";

import { navigate } from "astro:transitions/client";

// @ts-ignore - virtual plugin system
import { plugins } from "virtual:standard/plugins";
// @ts-ignore
import { extensions as componentExtensions } from "virtual:standard/components";
// @ts-ignore
import { runHook } from "virtual:standard/hooks";

import { writable } from "svelte/store";
import type { SvelteComponent } from "svelte";
import Log from "@stnd/log";

// Views
import LoginView from "./views/LoginView.svelte";
import SoulView from "./views/SoulView.svelte";
import ApiView from "./views/ApiView.svelte";
import DynamicWelcomeView from "./views/DynamicWelcomeView.svelte";

const log = Log({ scope: "Launcher" }) as any;

// =============================================================================
// TYPES
// =============================================================================

type ViewTrigger = string;
type PromptText = string;

interface CommandMeta {
  title: string;
  desc?: string;
  type?: "action" | "view";
  icon?: string;
  context?: string | string[];
  requireRole?: string | string[];
  requireOwner?: boolean;
  size?: { width: string; height: string };
}

interface Command {
  trigger: string;
  title: string;
  desc?: string;
  type: "action" | "view";
  icon?: string;
  context?: string | string[];
  requireRole?: string | string[];
  requireOwner?: boolean;
  action?: () => void;
}

interface RegistryState {
  commands: Command[];
  views: Record<string, any>;
}

interface PageState {
  context: string;
  noteSlug: string | null;
  isOwnNote: boolean;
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

// =============================================================================
// REGISTRY STORE
// =============================================================================

/**
 * The global registry store
 * Manages commands and views for the Launcher
 */
export const registry = writable<RegistryState>({
  commands: [],
  views: {},
});

// Debug: Make registry available globally
if (typeof window !== "undefined") {
  (window as any).registry = registry;
}

// =============================================================================
// REGISTRATION FUNCTIONS
// =============================================================================

/**
 * Register a command or view in the palette
 * @param trigger - The command trigger (e.g., '::login', '::pin')
 * @param meta - Metadata { title, desc, type, context, icon, size }
 * @param actionOrView - Either a function (action) or Svelte component (view)
 */
export function register(
  trigger: string,
  meta: CommandMeta,
  actionOrView: any,
): void {
  log.debug(`Registering launcher command: ${trigger}`);
  registry.update((state) => {
    log.debug(`🔧 Registering ${trigger}:`, {
      type: typeof actionOrView,
      name: actionOrView?.name,
      properties: Object.getOwnPropertyNames(actionOrView || {}),
      isFunction: typeof actionOrView === "function",
      metaType: meta.type,
    });

    const explicitType = meta.type;
    let isComponent = false;
    let isAction = false;

    if (explicitType === "view") {
      isComponent = true;
    } else if (explicitType === "action") {
      isAction = true;
    } else {
      // Auto-detect Svelte component vs function
      isComponent =
        typeof actionOrView === "function" &&
        (actionOrView.$$render ||
          actionOrView.render ||
          actionOrView.toString().includes("create_fragment") ||
          actionOrView.toString().includes("SvelteComponent"));
      isAction = typeof actionOrView === "function" && !isComponent;
    }

    if (
      isComponent ||
      (typeof actionOrView === "object" && actionOrView !== null)
    ) {
      state.views[trigger] = actionOrView;
      state.commands.push({
        trigger,
        title: meta.title,
        desc: meta.desc,
        type: "view",
        icon: meta.icon,
        context: meta.context,
        requireRole: meta.requireRole,
        requireOwner: meta.requireOwner,
      });
    } else if (isAction) {
      state.commands.push({
        trigger,
        title: meta.title,
        desc: meta.desc,
        type: "action",
        action: actionOrView,
        icon: meta.icon,
        context: meta.context,
        requireRole: meta.requireRole,
        requireOwner: meta.requireOwner,
      });
    }

    log.debug(
      `✅ Registered ${trigger}, total launcher commands:`,
      state.commands.length,
    );
    return state;
  });
}

/**
 * Convenience function to register a command (action)
 */
export function registerCommand(
  trigger: string,
  meta: CommandMeta,
  action: () => void,
): void {
  return register(trigger, { ...meta, type: "action" }, action);
}

/**
 * Convenience function to register a view
 */
export function registerView(
  trigger: string,
  meta: CommandMeta,
  view: any,
): void {
  return register(trigger, { ...meta, type: "view" }, view);
}

// =============================================================================
// CONTEXT FILTERING
// =============================================================================

export function getPageState(user: any = null): PageState {
  if (typeof window === "undefined") {
    return { context: "global", noteSlug: null, isOwnNote: false };
  }

  const path = window.location.pathname;
  const state: PageState = {
    context: "global",
    noteSlug: null,
    isOwnNote: false,
  };

  if (path.startsWith("/writer")) {
    state.context = "editor";
    return state;
  }

  const userNoteMatch = path.match(/^\/@([^\/]+)\/([^\/]+)$/);
  const anonNoteMatch = path.match(/^\/a\/([^\/]+)$/);

  if (userNoteMatch) {
    state.context = "note";
    state.noteSlug = userNoteMatch[2];
    if (user && !user.isAnonymous && user.username === userNoteMatch[1]) {
      state.isOwnNote = true;
    }
    return state;
  }

  if (anonNoteMatch) {
    state.context = "note";
    state.noteSlug = anonNoteMatch[1];
    state.isOwnNote = false;
    return state;
  }

  if (path.match(/^\/@[^\/]+$/)) {
    state.context = "profile";
    return state;
  }

  if (path.startsWith("/mycelium")) {
    state.context = "mycelium";
    return state;
  }

  if (path === "/" || path === "/index.html") {
    state.context = "home";
    return state;
  }

  return state;
}

export function getContextualCommands(
  commands: Command[],
  user: any = null,
): Command[] {
  const pageState = getPageState(user);
  const currentContext = pageState.context;

  return commands.filter((cmd) => {
    if (cmd.requireOwner && !pageState.isOwnNote) {
      return false;
    }

    if (cmd.requireRole) {
      const userRole = user && user.role ? user.role : null;
      if (!userRole) return false;

      const requiredRoles = Array.isArray(cmd.requireRole)
        ? cmd.requireRole
        : [cmd.requireRole];

      let allowedRoles = requiredRoles;
      if (
        userRole === "admin" &&
        requiredRoles.includes("moderator") &&
        !requiredRoles.includes("admin")
      ) {
        allowedRoles = [...requiredRoles, "admin"];
      }

      if (!allowedRoles.includes(userRole)) return false;
    }

    if (!cmd.context) return true;
    if (Array.isArray(cmd.context)) {
      return (
        cmd.context.includes(currentContext) || cmd.context.includes("global")
      );
    }
    return cmd.context === currentContext || cmd.context === "global";
  });
}

// =============================================================================
// SEARCH
// =============================================================================

export async function searchNotes(query: string): Promise<LauncherResult[]> {
  if (!query || query.length < 2) return [];

  try {
    const { actions } = await import("astro:actions");
    const result = await actions.searchNotes({ q: query });

    if (result.error) {
      log.error("Search failed", result.error);
      return [];
    }

    const data = result.data;
    if (data && data.success) {
      return (data.data as any[]).map((note) => ({
        title: note.title || note.slug,
        username: note.username,
        owner_id: note.owner_id,
        icon: ICONS.type.note,
        type: "search-result",
        url: noteToUrl(note),
      }));
    }
    return [];
  } catch (e) {
    log.error("Search failed", e);
    return [];
  }
}

// =============================================================================
// MATCHES
// =============================================================================

export function computeMatches(
  query: string,
  registryCommands: Command[],
  searchResults: LauncherResult[],
  currentUser: any,
): LauncherResult[] {
  const isCommand = query.startsWith("::");
  const contextualCommands = getContextualCommands(
    registryCommands,
    currentUser,
  );

  if (isCommand) {
    const normalizedQuery = query
      .trimStart()
      .replace(/^::\s*/, "::")
      .toLowerCase();
    const searchTerm = normalizedQuery.replace(/^::/, "");

    const pluginMatches = (plugins as any[])
      .filter(
        (p) =>
          p.launcher &&
          typeof p.launcher.trigger === "function" &&
          p.launcher.trigger(normalizedQuery),
      )
      .map((p) => ({
        title: p.launcher.label,
        desc: "System Plugin",
        icon: p.launcher.icon || "ph:plant",
        type: "action" as const,
        action: p.launcher.action,
        id: p.id,
        trigger: normalizedQuery,
      }));

    if (!searchTerm) {
      return [
        ...pluginMatches,
        ...contextualCommands.map(
          (c) => ({ ...c, type: c.type || "command" }) as LauncherResult,
        ),
      ];
    }

    const titleMatches: LauncherResult[] = [];
    const descMatches: LauncherResult[] = [];

    contextualCommands.forEach((c) => {
      const titleMatch = c.title.toLowerCase().includes(searchTerm);
      const descMatch = c.desc && c.desc.toLowerCase().includes(searchTerm);

      const result: LauncherResult = {
        ...c,
        type: c.type || "command",
      } as LauncherResult;

      if (titleMatch) titleMatches.push(result);
      else if (descMatch) descMatches.push(result);
    });

    return [...pluginMatches, ...titleMatches, ...descMatches];
  }

  if (!query.trim()) return [];

  const q = query.toLowerCase();

  const commandMatches = contextualCommands
    .filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.desc && c.desc.toLowerCase().includes(q)),
    )
    .map((c) => ({ ...c, type: c.type || "command" }) as LauncherResult);

  const pluginMatches = (plugins as any[])
    .filter(
      (p) =>
        p.launcher &&
        typeof p.launcher.trigger === "function" &&
        p.launcher.trigger(query),
    )
    .map((p) => ({
      title: p.launcher.label,
      desc: "System Plugin",
      icon: p.launcher.icon || "ph:plant",
      type: "action" as const,
      action: p.launcher.action,
      id: p.id,
      trigger: query,
    }));

  return [...pluginMatches, ...commandMatches, ...searchResults];
}

// =============================================================================
// EXECUTION
// =============================================================================

export function execute(
  item: LauncherResult,
  callbacks: {
    close: () => void;
    setView: (view: any) => void;
    views: Record<string, any>;
  },
): void {
  if (!item) return;

  if (item.type === "search-result") {
    if (item.url) window.location.href = item.url;
    callbacks.close();
  } else if (item.type === "view") {
    const viewComponent = callbacks.views[item.trigger!];
    if (viewComponent) {
      callbacks.setView(viewComponent);
    } else {
      log.error("Launcher: View component missing for", item.trigger);
    }
  } else if (item.type === "action") {
    if (item.action) item.action();
    callbacks.close();
  } else if (item.type === "command") {
    if (item.action) item.action();
    else if (item.trigger && callbacks.views[item.trigger]) {
      callbacks.setView(callbacks.views[item.trigger]);
    }
  }
}

// =============================================================================
// EVENT HELPERS
// =============================================================================

function dispatch(eventName: string, detail: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(eventName, { detail }));
}

/**
 * Execute a Launcher command by trigger (e.g., "::new", "::edit").
 */
export function launcherPrompt(command: string): void {
  if (!command) return;
  dispatch("launcher-execute-command", { command });
}

/**
 * Open a specific Launcher view by trigger.
 */
export function launcherView(view: ViewTrigger): void {
  if (!view) return;
  dispatch("open-launcher", { viewTrigger: view });
}

/**
 * Open the Launcher with a pre-filled prompt search.
 */
export function launcherOpenWithPrompt(text: PromptText): void {
  dispatch("toggle-launcher", { initialQuery: text || "" });
}

/**
 * Toggle the Launcher open/closed.
 */
export function launcherToggle(initialQuery: PromptText = ""): void {
  dispatch("toggle-launcher", { initialQuery });
}

// =============================================================================
// SVELTE ACTIONS
// =============================================================================

/**
 * Svelte action to open a Launcher view or prompt.
 *
 * Usage:
 *   <button use:openLauncher="::login">Sign Up</button>
 */
export function openLauncher(
  node: HTMLElement,
  param: ViewTrigger | { view?: ViewTrigger; prompt?: PromptText },
) {
  if (typeof window === "undefined") {
    return { update() { }, destroy() { } };
  }

  let currentParam = param;

  function handleClick(event: Event) {
    event.preventDefault();

    if (typeof currentParam === "string") {
      launcherView(currentParam);
      return;
    }

    if (currentParam?.view) {
      launcherView(currentParam.view);
      return;
    }

    if (currentParam?.prompt) {
      launcherOpenWithPrompt(currentParam.prompt);
    }
  }

  node.addEventListener("click", handleClick);

  return {
    update(newParam: typeof param) {
      currentParam = newParam;
    },
    destroy() {
      node.removeEventListener("click", handleClick);
    },
  };
}

/**
 * Svelte action to toggle the Launcher.
 *
 * Usage:
 *   <button use:toggleLauncher>Toggle</button>
 *   <button use:toggleLauncher="search query">Search</button>
 */
export function toggleLauncher(
  node: HTMLElement,
  initialQuery: PromptText = "",
) {
  if (typeof window === "undefined") {
    return { update() { }, destroy() { } };
  }

  let currentQuery = initialQuery;

  function handleClick(event: Event) {
    event.preventDefault();
    launcherToggle(currentQuery);
  }

  node.addEventListener("click", handleClick);

  return {
    update(newQuery: PromptText = "") {
      currentQuery = newQuery;
    },
    destroy() {
      node.removeEventListener("click", handleClick);
    },
  };
}

// =============================================================================
// PLUGIN REGISTRATION
// =============================================================================

/**
 * Register all plugin-provided Launcher actions
 * @internal Called by bootLauncher()
 */
function initActions() {
  try {
    const actions = componentExtensions?.["launcher:action"] || [];

    actions.forEach((entry: any) => {
      if (!entry) return;

      const bundledActions = Array.isArray(entry.actions)
        ? entry.actions
        : Array.isArray(entry.action)
          ? entry.action
          : Array.isArray(entry.action?.actions)
            ? entry.action.actions
            : null;

      if (bundledActions) {
        bundledActions.forEach((item: any) => {
          if (!item?.trigger || typeof item.action !== "function") return;
          register(
            item.trigger,
            {
              ...(entry.meta || {}),
              ...(item.meta || {}),
              type: "action",
            },
            item.action,
          );
        });
        return;
      }

      if (!entry.trigger || typeof entry.action !== "function") {
        log.warn("Skipped launcher action: invalid handler", {
          trigger: entry.trigger,
          pluginId: entry.pluginId,
        });
        return;
      }

      register(
        entry.trigger,
        {
          ...(entry.meta || {}),
          type: "action",
        },
        entry.action,
      );
    });

    log.info(`Registered ${actions.length} launcher actions from plugins`);
  } catch (err) {
    log.error("Failed to register launcher action extensions:", err);
  }
}

/**
 * Register all plugin-provided Launcher views
 * @internal Called by bootLauncher()
 */
function initViews() {
  try {
    const launcherViews = componentExtensions?.["launcher:view"] || [];
    launcherViews.forEach((entry: any) => {
      if (entry.trigger && entry.component) {
        register(
          entry.trigger,
          { ...entry.meta, type: "view" },
          entry.component,
        );
      }
    });
    log.info(`Registered ${launcherViews.length} launcher views from plugins`);
  } catch (err) {
    log.error("Failed to load launcher views:", err);
  }
}

/**
 * Collect and register themes from plugins
 * @internal Called by bootLauncher()
 */
async function initThemes() {
  try {
    log.info("Collecting themes from plugins via 'app:theme:register'...");

    const themeResults = await runHook("app:theme:register");
    const themes = themeResults.flat().filter(Boolean);

    if (themes.length > 0) {
      themes.forEach((theme: any) => {
        if (!theme.id) return;

        const trigger = `::theme ${theme.id}`;
        const title = `Theme: ${theme.name || theme.id}`;

        register(
          trigger,
          {
            title,
            desc: theme.description || "Switch theme",
            type: "action",
            icon: "ph:palette",
          },
          () => {
            document.documentElement.setAttribute("data-theme", theme.id);
            localStorage.setItem("theme", theme.id);
            log.info(`Switched to theme: ${theme.id}`);
          },
        );
      });
      log.info(`Registered ${themes.length} themes as launcher commands.`);
    }
  } catch (err) {
    log.error("Failed to register themes:", err);
  }
}

// =============================================================================
// BOOT FUNCTION
// =============================================================================

let initialized = false;

/**
 * Boot the Launcher system - loads all command modules
 * This is the entry point called by the OS boot sequence
 */
export async function bootLauncher() {
  if (initialized) {
    log.warn("Launcher already initialized, skipping...");
    return;
  }

  log.info("🧭 Launcher: Initializing modules...");

  try {
    // Register plugin-provided actions and views
    initActions();
    initViews();
    // Register themes
    await initThemes();

    initialized = true;
    log.success("Launcher: All modules loaded");
  } catch (error) {
    log.error("Launcher initialization failed:", error);
  }
}

// =============================================================================
// DEBUG EXPORTS
// =============================================================================

if (typeof window !== "undefined") {
  (window as any).registerCommand = register;
  (window as any).getContextualCommands = getContextualCommands;
  // Also expose launcher-specific helpers for debugging
  (window as any).bootLauncher = bootLauncher;
  (window as any).launcherToggle = launcherToggle;
}

// Re-export main UI component for convenience
export { default as Launcher } from "./Launcher.svelte";
