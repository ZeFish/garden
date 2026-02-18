import Log from "@stnd/log";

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
    let ctx: any;

    if ("cfContext" in locals) {
      ctx = (locals as any).cfContext;
    }
    if ("env" in locals) {
      env = (locals as any).env;
    }

    // Fallback: dynamic import of cloudflare:workers.
    // In the Vite module runner (dev), this import goes through the runner
    // pipeline and can deadlock across request contexts (SpanParent / hung-worker).
    // We race it against a timeout so it never blocks the request forever.
    if (!env) {
      try {
        const cf = (await Promise.race([
          import("cloudflare:workers"),
          new Promise((_, reject) =>
            setTimeout(
              () => reject(new Error("cloudflare:workers import timed out")),
              3000,
            ),
          ),
        ])) as { env?: any };
        if (cf?.env) {
          env = cf.env;
        }
      } catch (e) {
        // Timeout, or not running in a Cloudflare context — both expected
      }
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
