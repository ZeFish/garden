
import { StandardRoot } from "./StandardRoot.js";

export abstract class StandardModel<TData, TRoot extends StandardRoot = StandardRoot> {
    public raw: TData;
    protected root: TRoot;

    constructor(root: TRoot, data: TData) {
        this.root = root;
        this.raw = data;
    }

    /**
     * SERIALIZATION
     * Strips the circular 'root' dependency for Svelte/React
     */
    toJSON(): TData {
        return this.raw;
    }

    /**
     * AUTOMATIC CACHING (The "Standard" Way)
     * Replaces manual KV logic
     */
    protected static async withCache<T>(
        root: StandardRoot,
        key: string,
        fetcher: () => Promise<T | null>,
        ttl: number = 60 // Default 60s
    ): Promise<T | null> {
        const { env } = root;

        // 1. Try KV (Fast Path)
        if (env.GARDEN_KV) {
            try {
                const hit = await env.GARDEN_KV.get(key, { type: "json" });
                if (hit) return hit as T;
            } catch (e) {
                console.warn("KV Get Error", e);
            }
        }

        // 2. Fetch Source (Slow Path)
        const data = await fetcher();

        // 3. Update KV (Background Path)
        if (data && env.GARDEN_KV) {
            root.waitUntil(
                env.GARDEN_KV.put(key, JSON.stringify(data), { expirationTtl: ttl })
            );
        }

        return data;
    }
}
