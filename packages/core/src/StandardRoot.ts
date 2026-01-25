import Visitor from "./Visitor.js";
import Log from "@stnd/log";

const log = Log({ scope: "Root" });

export interface RootServices {
    db: any;
    bucket?: any;
    ai?: any;
    vectorize?: any;
    env?: any;
    ctx?: any;
}

// Rename to StandardRoot to indicate it's the base
export class StandardRoot {
    public db: any;
    public env: any;
    public ctx?: any;
    public url: URL;

    // Visitor is universal (everyone needs auth)
    public visitor!: Visitor;

    constructor(services: RootServices, url: URL) {
        this.db = services.db;
        this.env = services.env;
        this.ctx = services.ctx;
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

        // Fallback logic
        if (!env) {
            try {
                // @ts-ignore
                const cf = await import("cloudflare:workers");
                env = cf.env;
            } catch (e) {
                // Env might be missing in some contexts
            }
        }

        const services = { db: env?.DB, env, ctx };
        const root = new this(services, new URL(request.url));

        // Initialize Visitor (Universal)
        root.visitor = await Visitor.fromUrl(root, context);

        return root;
    }

    // Helper for background tasks
    public waitUntil(promise: Promise<any>): void {
        if (this.ctx && typeof this.ctx.waitUntil === "function") {
            this.ctx.waitUntil(promise);
        } else {
            promise.catch(err => console.error(err));
        }
    }
}
