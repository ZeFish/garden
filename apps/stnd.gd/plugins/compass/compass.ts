/**
 * FEATURE: Compass (Command Palette System)
 * The universal control interface for Standard Garden.
 *
 * This is a REMOVABLE feature. If deleted, the command palette won't work,
 * but users can still navigate via links and direct URLs.
 */
import { getIconName, ICONS } from "../landscape/stones/icons.js";
import { noteToUrl, isLikelyNotePage } from "./utils/urls.js";
import { visitorStore, ANONYMOUS_CONSTANTS } from "@garden/Visitor.ts";
import { actions } from "astro:actions";

import { navigate } from "astro:transitions/client";

// @ts-ignore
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

const log = Log({ scope: "Compass" }) as any;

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

export interface CompassResult {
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
 * Manages commands and views for the Command Palette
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
    log.debug(`Registering command: ${trigger}`);
    registry.update((state) => {
        log.debug(`🔧 Registering ${trigger}:`, {
            type: typeof actionOrView,
            name: actionOrView?.name,
            properties: Object.getOwnPropertyNames(actionOrView || {}),
            isFunction: typeof actionOrView === "function",
            metaType: meta.type,
        });

        // Use explicit type from meta if provided, otherwise try to detect
        const explicitType = meta.type;
        let isComponent = false;
        let isAction = false;

        if (explicitType === "view") {
            isComponent = true;
        } else if (explicitType === "action") {
            isAction = true;
        } else {
            // Auto-detect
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
            // It's a Svelte Component (View)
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
            // It's a Function (Action)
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
            `✅ Registered ${trigger}, total commands:`,
            state.commands.length,
        );
        return state;
    });
}

/**
 * Convenience function to register a command (action)
 * @param trigger - The command trigger
 * @param meta - Metadata { title, desc }
 * @param action - The action function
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
 * @param trigger - The view trigger
 * @param meta - Metadata { title, desc }
 * @param view - The Svelte component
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

/**
 * Get current page state including note ownership
 * @param user - Current user object
 * @returns Page state { context, noteSlug, isOwnNote }
 */
export function getPageState(user: any = null): PageState {
    if (typeof window === "undefined") {
        return { context: "global", noteSlug: null, isOwnNote: false };
    }

    const path = window.location.pathname;
    const state: PageState = { context: "global", noteSlug: null, isOwnNote: false };

    // Editor context (The Writer)
    if (path.startsWith("/writer")) {
        state.context = "editor";
        return state;
    }

    // Note viewing context - Check for username/slug or anonymous patterns
    const userNoteMatch = path.match(/^\/@([^\/]+)\/([^\/]+)$/);
    const anonNoteMatch = path.match(/^\/a\/([^\/]+)$/);

    if (userNoteMatch) {
        state.context = "note";
        state.noteSlug = userNoteMatch[2];
        // Check if viewing own note (must be non-anonymous)
        if (user && !user.isAnonymous && user.username === userNoteMatch[1]) {
            state.isOwnNote = true;
        }
        return state;
    }

    if (anonNoteMatch) {
        state.context = "note";
        state.noteSlug = anonNoteMatch[1];
        // Anonymous notes - never considered "own note" for UI privileges
        state.isOwnNote = false;
        return state;
    }

    // User profile context (/@username)
    if (path.match(/^\/@[^\/]+$/)) {
        state.context = "profile";
        return state;
    }

    // Mycelium context
    if (path.startsWith("/mycelium")) {
        state.context = "mycelium";
        return state;
    }

    // Home/root context
    if (path === "/" || path === "/index.html") {
        state.context = "home";
        return state;
    }

    // Default global context (available everywhere)
    return state;
}

/**
 * Filter commands based on current context and user role
 * @param commands - All registered commands
 * @param user - Current user object (with role property)
 * @returns Commands available in current context for this user's role
 */
export function getContextualCommands(
    commands: Command[],
    user: any = null,
): Command[] {
    const pageState = getPageState(user);
    const currentContext = pageState.context;

    return commands.filter((cmd) => {
        // Check ownership if required
        if (cmd.requireOwner && !pageState.isOwnNote) {
            return false;
        }
        // Check role-based access first
        if (cmd.requireRole) {
            const userRole = user && user.role ? user.role : null;
            if (!userRole) {
                // No user or no role, hide role-restricted commands
                return false;
            }

            // Normalize requireRole to an array so we have a single, consistent path
            const requiredRoles = Array.isArray(cmd.requireRole)
                ? cmd.requireRole
                : [cmd.requireRole];

            // Role inheritance:
            // - Admins can access moderator commands
            //   (applies to both string and array role configurations)
            let allowedRoles = requiredRoles;
            if (
                userRole === "admin" &&
                requiredRoles.includes("moderator") &&
                !requiredRoles.includes("admin")
            ) {
                allowedRoles = [...requiredRoles, "admin"];
            }

            if (!allowedRoles.includes(userRole)) {
                return false;
            }
        }

        // If no context specified, available everywhere
        if (!cmd.context) return true;

        // If context is array, check if current context is in it
        if (Array.isArray(cmd.context)) {
            return (
                cmd.context.includes(currentContext) || cmd.context.includes("global")
            );
        }

        // If context is string, check exact match or global
        return cmd.context === currentContext || cmd.context === "global";
    });
}

/**
 * Perform a search for notes via Astro actions
 * @param query - Search term
 * @returns Array of search results
 */
export async function searchNotes(query: string): Promise<CompassResult[]> {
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

/**
 * Compute the list of matches for the Compass based on query and status
 */
export function computeMatches(
    query: string,
    registryCommands: Command[],
    searchResults: CompassResult[],
    currentUser: any
): CompassResult[] {
    const isCommand = query.startsWith("::");
    const contextualCommands = getContextualCommands(registryCommands, currentUser);

    // STRICT COMMAND MODE (starts with ::)
    if (isCommand) {
        const normalizedQuery = query.trimStart().replace(/^::\s*/, "::").toLowerCase();
        const searchTerm = normalizedQuery.replace(/^::/, "");

        const pluginMatches = (plugins as any[])
            .filter((p) => p.compass && typeof p.compass.trigger === "function" && p.compass.trigger(normalizedQuery))
            .map((p) => ({
                title: p.compass.label,
                desc: "System Plugin",
                icon: p.compass.icon || "ph:plant",
                type: "action" as const,
                action: p.compass.action,
                id: p.id,
                trigger: normalizedQuery
            }));

        // If no search term (just "::" or ":: "), return plugins + all contextual commands
        if (!searchTerm) {
            return [...pluginMatches, ...contextualCommands.map(c => ({
                ...c,
                type: c.type || "command"
            } as CompassResult))];
        }

        const titleMatches: CompassResult[] = [];
        const descMatches: CompassResult[] = [];

        contextualCommands.forEach((c) => {
            const titleMatch = c.title.toLowerCase().includes(searchTerm);
            const descMatch = c.desc && c.desc.toLowerCase().includes(searchTerm);

            const result: CompassResult = {
                ...c,
                type: c.type || "command"
            } as CompassResult;

            if (titleMatch) {
                titleMatches.push(result);
            } else if (descMatch) {
                descMatches.push(result);
            }
        });

        return [...pluginMatches, ...titleMatches, ...descMatches];
    }

    // UNIFIED MODE (Search notes + commands)
    if (!query.trim()) return [];

    const q = query.toLowerCase();

    // 1. Find matching commands (filtered by context)
    const commandMatches = contextualCommands
        .filter((c) => c.title.toLowerCase().includes(q) || (c.desc && c.desc.toLowerCase().includes(q)))
        .map(c => ({ ...c, type: c.type || "command" } as CompassResult));

    // 2. Find matching Plugins
    const pluginMatches = (plugins as any[])
        .filter((p) => p.compass && typeof p.compass.trigger === "function" && p.compass.trigger(query))
        .map((p) => ({
            title: p.compass.label,
            desc: "System Plugin",
            icon: p.compass.icon || "ph:plant",
            type: "action" as const,
            action: p.compass.action,
            id: p.id,
            trigger: query
        }));

    // 3. Combine
    return [...pluginMatches, ...commandMatches, ...searchResults];
}

/**
 * Execute a compass item (navigation or action)
 */
export function execute(
    item: CompassResult,
    callbacks: {
        close: () => void;
        setView: (view: any) => void;
        views: Record<string, any>;
    }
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
            log.error("Compass: View component missing for", item.trigger);
        }
    } else if (item.type === "action") {
        if (item.action) item.action();
        callbacks.close();
    } else if (item.type === "command") {
        // Handle generic commands if any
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
 * Execute a Compass command by trigger (e.g., "::new", "::edit").
 * @param command - The command trigger
 */
export function compassPrompt(command: string): void {
    if (!command) return;
    dispatch("execute-command", { command });
}

/**
 * Open a specific Compass view by trigger.
 * @param view - The view trigger (e.g., "::login", "::help")
 */
export function compassView(view: ViewTrigger): void {
    if (!view) return;
    dispatch("open-view", { viewTrigger: view });
}

/**
 * Open the Compass with a pre-filled prompt search.
 * @param text - Initial search query
 */
export function compassOpenWithPrompt(text: PromptText): void {
    dispatch("toggle-compass", { initialQuery: text || "" });
}

/**
 * Toggle the Compass open/closed.
 * @param initialQuery - Optional initial query
 */
export function compassToggle(initialQuery: PromptText = ""): void {
    dispatch("toggle-compass", { initialQuery });
}

// =============================================================================
// SVELTE ACTIONS
// =============================================================================

/**
 * Svelte action to open a Compass view or prompt.
 *
 * Usage:
 *   <button use:openCompass="::login">Sign Up</button>
 *   <button use:openCompass={{ view: "::soul" }}>Profile</button>
 *   <button use:openCompass={{ prompt: "search term" }}>Search</button>
 */
export function openCompass(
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
            compassView(currentParam);
            return;
        }

        if (currentParam?.view) {
            compassView(currentParam.view);
            return;
        }

        if (currentParam?.prompt) {
            compassOpenWithPrompt(currentParam.prompt);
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
 * Svelte action to toggle the Compass.
 *
 * Usage:
 *   <button use:toggleCompass>Toggle</button>
 *   <button use:toggleCompass="search query">Search</button>
 */
export function toggleCompass(
    node: HTMLElement,
    initialQuery: PromptText = "",
) {
    if (typeof window === "undefined") {
        return { update() { }, destroy() { } };
    }

    let currentQuery = initialQuery;

    function handleClick(event: Event) {
        event.preventDefault();
        compassToggle(currentQuery);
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
 * Register all plugin-provided Compass actions
 * @internal Called by bootCompass()
 */
function initActions() {
    try {
        const actions = componentExtensions?.["compass:action"] || [];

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
                log.warn("Skipped compass action: invalid handler", {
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

        log.info(`Registered ${actions.length} compass actions from plugins`);
    } catch (err) {
        log.error("Failed to register compass action extensions:", err);
    }
}

/**
 * Register all plugin-provided Compass views
 * @internal Called by bootCompass()
 */
function initViews() {
    try {
        const compassViews = componentExtensions?.["compass:view"] || [];
        compassViews.forEach((entry: any) => {
            if (entry.trigger && entry.component) {
                register(
                    entry.trigger,
                    { ...entry.meta, type: "view" },
                    entry.component,
                );
            }
        });
        log.info(`Registered ${compassViews.length} compass views from plugins`);
    } catch (err) {
        log.error("Failed to load views:", err);
    }
}

/**
 * Collect and register themes from plugins
 * @internal Called by bootCompass()
 */
async function initThemes() {
    try {
        log.info("Collecting themes from plugins via 'app:theme:register'...");
        // Collect themes from all plugins that hook into 'app:theme:register'
        const themeResults = await runHook("app:theme:register");

        // themeResults is an array of whatever the hooks returned.
        // Flatten it in case hooks return arrays
        const themes = themeResults.flat().filter(Boolean);

        if (themes.length > 0) {
            themes.forEach((theme: any) => {
                if (!theme.id) return;

                // Register a compass command to switch to this theme
                const trigger = `::theme ${theme.id}`;
                const title = `Theme: ${theme.name || theme.id}`;

                register(trigger, {
                    title,
                    desc: theme.description || "Switch theme",
                    type: "action",
                    icon: "ph:palette"
                }, () => {
                    document.documentElement.setAttribute('data-theme', theme.id);
                    localStorage.setItem('theme', theme.id);
                    // You might want to persist this more robustly or dispatch an event
                    log.info(`Switched to theme: ${theme.id}`);
                });
            });
            log.info(`Registered ${themes.length} themes as compass commands.`);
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
 * Boot the Compass system - loads all command modules
 * This is the entry point called by the OS boot sequence
 */
export async function bootCompass() {
    if (initialized) {
        log.warn("Compass already initialized, skipping...");
        return;
    }

    log.info("🧭 Compass: Initializing modules...");

    try {
        // Register plugin-provided actions and views
        initActions();
        initViews();
        // Register themes
        await initThemes();

        initialized = true;
        log.success("Compass: All modules loaded");
    } catch (error) {
        log.error("Compass initialization failed:", error);
    }
}

// =============================================================================
// DEBUG EXPORTS
// =============================================================================

// Debug: Make functions available globally
if (typeof window !== "undefined") {
    (window as any).registerCommand = register;
    (window as any).getContextualCommands = getContextualCommands;
}

// Re-export main UI component for convenience
export { default as Compass } from "./Compass.svelte";
