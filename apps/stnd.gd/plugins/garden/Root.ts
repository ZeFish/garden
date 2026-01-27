
import type { APIContext } from "astro";
import type { ExecutionContext } from "@cloudflare/workers-types";
import { StandardRoot, Visitor as StandardVisitor } from "@stnd/core";
import Garden from "./Garden.js";
import Visitor from "./Visitor.js";
import Author from "./Author.js";
import Log from "@stnd/log";

const log = Log({ scope: "Root" }) as any;

/**
 * Root - The Domain Root Class
 *
 * Encapsulates all request context in one place.
 */
export default class Root extends StandardRoot {
  // Actors & Spaces (App Specific)
  public declare visitor: Visitor;
  public garden!: Garden;

  // Services (Extended)
  public bucket?: any;
  public ai?: any;
  public vectorize?: any;

  // Shortcuts (Proxied from Garden)
  public get author(): Author | null {
    return this.garden?.owner || null;
  }

  // NOTE: Constructor is inherited from StandardRoot

  /**
   * Initialize the Root context (Async Factory)
   */
  static async enter(context: APIContext): Promise<Root> {
    // 1. Run Standard Logic (extracts env, db, ctx, creates instance)
    const root = (await super.enter(context)) as Root;

    // 1b. Inject Extended Services
    if (root.env) {
      root.bucket = root.env.GARDEN_BUCKET;
      root.ai = root.env.AI;
      root.vectorize = root.env.VECTORIZE;
    }

    // 2. Initialize App-Specifics {

    // Visitor is already initialized by super.enter() but as StandardVisitor.
    // We might need to upgrade it to our local Visitor if it has more logic.
    // For now, let's assume super.enter calls the base Visitor.fromUrl.
    // If we want our Custom Visitor:
    root.visitor = await Visitor.fromUrl(root, context);

    // "Garden resolves itself from Root"
    root.garden = await Garden.resolve(root);

    return root;
  }
}

