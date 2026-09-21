import type { APIContext } from "astro";
import { StandardRoot } from "@stnd/server";
import Garden from "./Garden";
import User from "./User";
import Author from "./Author";
import Log from "@stnd/log";

const log = Log({ scope: "Root" }) as any;

/**
 * Root - The Domain Root Class
 *
 * Encapsulates all request context in one place.
 * StandardRoot provides env/db/ctx scaffolding.
 * Root owns the full lifecycle: User → Garden.
 */
export default class Root extends StandardRoot {
  // Actors & Spaces (App Specific)
  declare public user: User;
  public garden!: Garden;

  // Services (Extended)
  public bucket?: any;
  public ai?: any;
  public vectorize?: any;

  // Shortcuts (Proxied from Garden)
  public get author(): Author | null {
    return this.garden?.owner || null;
  }

  /**
   * Initialize the Root context (Async Factory)
   *
   * StandardRoot.enter() resolves env, db, ctx and creates the instance.
   * Root owns the full lifecycle: User, then Garden.
   */
  static async enter(context: APIContext): Promise<Root> {
    const { locals, request } = context;

    // ── Environment resolution (request-scoped first, with safe CF fallback) ──
    // Priority:
    //   1. locals.env (adapter-injected per request)
    //   2. locals.cfContext.env (adapter/runtime per request)
    //   3. context.platform.env (adapter/runtime per request)
    //   4. cloudflare:workers env (lazy import inside request)
    //   5. import.meta.env (non-worker fallback only)
    let env: any = null;

    // `locals.runtime` itself is a plain object, but its `.env`/`.cf`/
    // `.caches`/`.ctx` members were removed in Astro v6 and are now throwing
    // getters — reading them (even via `?.`) throws instead of returning
    // undefined, so each read needs its own try/catch.
    const runtime: any = (locals as any).runtime;
    let runtimeEnv: any;
    try {
      runtimeEnv = runtime?.env;
    } catch {
      runtimeEnv = undefined;
    }

    // 1. Adapter injects env on locals (request-scoped, e.g. Astro Cloudflare runtime)
    if (runtimeEnv) {
      env = runtimeEnv;
    }

    if (!env && (locals as any).env) {
      env = (locals as any).env;
    }

    // 2. cfContext env (request-scoped)
    if (!env && (locals as any).cfContext?.env) {
      env = (locals as any).cfContext.env;
    }

    // 3. platform env (request-scoped)
    if (!env && (context as any).platform?.env) {
      env = (context as any).platform.env;
    }

    // 4. Astro Cloudflare runtime env (standard for @astrojs/cloudflare)
    if (!env) {
      try {
        const cf = (await import("cloudflare:workers")) as any;
        if (cf?.env) env = cf.env;
      } catch {
        // ignore: not running in a cloudflare:workers-capable runtime
      }
    }

    // 5. Final fallback for non-worker contexts
    if (!env) {
      env = import.meta.env || {};
    }

    let runtimeCtx: any;
    try {
      runtimeCtx = runtime?.ctx;
    } catch {
      runtimeCtx = undefined;
    }

    const ctx =
      runtimeCtx ??
      (locals as any).cfContext ??
      (context as any).platform?.context ??
      null;

    const services = {
      db: env.DB,
      env,
      ctx,
    };

    const root = new Root(services, new URL(request.url)) as Root;
    (root as any).request = request;

    // Guard: If env or db failed to resolve, stop here with a clear message
    // instead of a cryptic TypeError deep inside User.fromUrl().
    if (!root.env || !root.db) {
      throw new Error(
        "Runtime environment not available — env or DB binding missing",
      );
    }

    // Extended services
    root.bucket = root.env.GARDEN_BUCKET;
    root.ai = root.env.AI;
    root.vectorize = root.env.VECTORIZE;

    // 3. User — Root is the single authority
    root.user = await User.fromUrl(root, context);

    // 4. Garden resolves itself from Root
    root.garden = await Garden.resolve(root);

    return root;
  }
}
