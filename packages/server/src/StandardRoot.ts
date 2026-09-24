import Log from "@stnd/log";
import { env as cfEnv } from "cloudflare:workers";

const log = Log({ scope: "Root" });

export interface RootServices {
  db: any;
  bucket?: any;
  ai?: any;
  vectorize?: any;
  kv?: any;
  env?: any;
  ctx?: any;
}

// Rename to StandardRoot to indicate it's the base
export class StandardRoot {
  public db: any;
  public env: any;
  public ctx?: any;
  public url: URL;
  public kv?: any;

  // Visitor is universal (everyone needs auth)
  // Initialized by the app-specific Root subclass — not here.
  public visitor!: any;

  constructor(services: RootServices, url: URL) {
    this.db = services.db;
    this.env = services.env;
    this.ctx = services.ctx;
    this.kv = services.kv;
    this.url = url;
  }

  // The Factory
  static async enter(context: any): Promise<StandardRoot> {
    const { locals, request } = context;
    let env: any;
    const ctx =
      (locals as any)?.runtime?.ctx ??
      (locals as any)?.cfContext ??
      (context as any)?.platform?.context ??
      null;

    env =
      (locals as any)?.runtime?.env ??
      (locals as any)?.env ??
      (context as any)?.platform?.env ??
      null;

    if (!env && cfEnv) {
      env = cfEnv;
    }

    const services: RootServices = { db: env?.DB, env, ctx };
    const root = new this(services, new URL(request.url));

    // Visitor initialization is the responsibility of the app-specific Root subclass.
    // This avoids a wasted base Visitor.fromUrl() that gets immediately overwritten.

    return root;
  }

  // Helper for background tasks
  public waitUntil(promise: Promise<any>): void {
    if (this.ctx && typeof this.ctx.waitUntil === "function") {
      this.ctx.waitUntil(promise);
    } else {
      promise.catch((err) => console.error(err));
    }
  }
}
