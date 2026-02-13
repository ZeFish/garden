import type { APIContext } from "astro";
// Static import: resolved natively by workerd, bypasses the Vite module runner.
// Dynamic import("cloudflare:workers") goes through the runner pipeline and can
// deadlock across request contexts in dev (the infamous SpanParent / hung-worker error).
// This file is server-only (middleware, .astro frontmatter, API routes) so static is safe.
import { env as cfEnv } from "cloudflare:workers";
import { StandardRoot } from "@stnd/core";
import Garden from "./Garden";
import Visitor from "./Visitor";
import Author from "./Author";
import Log from "@stnd/log";

const log = Log({ scope: "Root" }) as any;

/**
 * Root - The Domain Root Class
 *
 * Encapsulates all request context in one place.
 * StandardRoot provides env/db/ctx scaffolding.
 * Root owns the full lifecycle: Visitor → Garden.
 */
export default class Root extends StandardRoot {
  // Actors & Spaces (App Specific)
  declare public visitor: Visitor;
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
   * Root owns the full lifecycle: Visitor, then Garden.
   */
  static async enter(context: APIContext): Promise<Root> {
    const { locals, request } = context;

    // ── Environment resolution (static import first, no dynamic import) ──
    // Priority:
    //   1. Static cloudflare:workers import (works in both dev & prod)
    //   2. locals.env (adapter-injected)
    //   3. locals.cfContext env
    //   4. import.meta.env (bare fallback)
    let env: any = null;

    // 1. Static import — the canonical Astro v6 / Cloudflare approach
    if (cfEnv && (cfEnv as any).DB) {
      env = cfEnv;
    }

    // 2. Adapter injects env on locals
    if (!env && (locals as any).env) {
      env = (locals as any).env;
    }

    // 3. cfContext (some adapter versions)
    if (!env && (locals as any).cfContext?.env) {
      env = (locals as any).cfContext.env;
    }

    // 4. Final fallback
    if (!env) {
      env = import.meta.env || {};
    }

    const services = {
      db: env.DB,
      env,
      ctx: (locals as any).cfContext,
    };

    const root = new Root(services, new URL(request.url)) as Root;

    // Guard: If env or db failed to resolve, stop here with a clear message
    // instead of a cryptic TypeError deep inside Visitor.fromUrl().
    if (!root.env || !root.db) {
      throw new Error(
        "Runtime environment not available — env or DB binding missing",
      );
    }

    // Extended services
    root.bucket = root.env.GARDEN_BUCKET;
    root.ai = root.env.AI;
    root.vectorize = root.env.VECTORIZE;

    // 3. Visitor — Root is the single authority
    root.visitor = await Visitor.fromUrl(root, context);

    // 4. Garden resolves itself from Root
    root.garden = await Garden.resolve(root);

    return root;
  }
}
