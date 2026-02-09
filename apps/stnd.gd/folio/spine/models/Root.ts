import type { APIContext } from "astro";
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
    // 1. Standard scaffolding (env, db, ctx)
    const root = (await super.enter(context)) as Root;

    // Guard: If env or db failed to resolve, stop here with a clear message
    // instead of a cryptic TypeError deep inside Visitor.fromUrl().
    if (!root.env || !root.db) {
      throw new Error(
        "Runtime environment not available — env or DB binding missing",
      );
    }

    // 2. Extended services
    if (root.env) {
      root.bucket = root.env.GARDEN_BUCKET;
      root.ai = root.env.AI;
      root.vectorize = root.env.VECTORIZE;
    }

    // 3. Visitor — Root is the single authority
    root.visitor = await Visitor.fromUrl(root, context);

    // 4. Garden resolves itself from Root
    root.garden = await Garden.resolve(root);

    return root;
  }
}
