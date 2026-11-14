export interface ModuleRoute {
  path: string;
  entrypoint: string;
  methods?: string[];
  priority?: number;
}

export type ModuleHookEntry =
  | string
  | {
      entrypoint?: string;
      ui?: string;
      action?: string;
      server?: boolean;
      meta?: Record<string, unknown>;
      [key: string]: unknown;
    };

export type ModuleScriptEntry =
  | string
  | {
      src: string;
      init?: string;
      inline?: boolean;
      [key: string]: unknown;
    };

export type ModuleMiddlewareEntry =
  | string
  | {
      entrypoint: string;
      order?: number;
      [key: string]: unknown;
    };

export interface ModuleFilter {
  /** Canonical domain(s) where this module is active (routes & hooks disappear elsewhere). */
  domain?: string | string[];
  [key: string]: unknown;
}

export interface ModuleManifest {
  /** Unique module identifier (required). */
  id: string;
  /** Set to "foundation" for the single core/shell module. */
  role?: "foundation" | string;
  /** Human-readable display name. */
  name?: string;
  /** Short module summary. */
  description?: string;
  /** Optional icon identifier or path. */
  icon?: string;
  /** Required module IDs or packages (e.g. "@stnd/modules/themes"). */
  dependencies?: string[];
  /** Module/site configuration exposed via `virtual:stnd/config`. */
  config?: Record<string, unknown>;
  /** Astro pages or API routes mounted by this module. */
  routes?: ModuleRoute[];
  /** Domain/environment visibility filter. */
  filter?: ModuleFilter;
  /** Logic hooks, UI slot zones, and launcher/selection action extensions. */
  hooks?: Record<string, ModuleHookEntry | ModuleHookEntry[]>;
  /** Stylesheet entrypoints loaded by this module. */
  styles?: string[];
  /** Client script entrypoints loaded by this module. */
  scripts?: ModuleScriptEntry[];
  /** Request middleware entrypoints. */
  middleware?: ModuleMiddlewareEntry[];
  /** Astro integrations or integration factory function. */
  integrations?: unknown[] | ((...args: unknown[]) => unknown);
  /** Path aliases registered by this module. */
  aliases?: Record<string, string>;
  /** Astro/server actions entrypoint or map. */
  actions?: string | Record<string, string>;
  /** Store handlers (e.g. `{ search: "./search.js#searchFn" }`). */
  store?: Record<string, string>;
  /** Content collection directory or map. */
  content?: string | Record<string, string>;
  /** Extra `<head>` tags injected by this module. */
  head?: unknown[];
  /** Escape hatch for Vite config overrides. */
  vite?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Identity helper for `index.module.js` / `index.module.ts` giving full IDE autocomplete.
 */
export function defineModule<T extends ModuleManifest>(manifest: T): T;
