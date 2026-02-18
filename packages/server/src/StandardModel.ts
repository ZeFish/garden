import { StandardRoot } from "./StandardRoot";

export abstract class StandardModel<
  TData,
  TRoot extends StandardRoot = StandardRoot,
> {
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
   * AUTOMATIC CACHING
   *
   * Uses the KV store exposed by root.kv (injected via RootServices).
   * Each app wires its own KV binding (e.g. GARDEN_KV, ADE_KV)
   * into the root's services — no hardcoded binding names here.
   */
  protected static async withCache<T>(
    root: StandardRoot,
    key: string,
    fetcher: () => Promise<T | null>,
    ttl: number = 60, // Default 60s
  ): Promise<T | null> {
    const kv = root.kv;

    // 1. Try KV (Fast Path)
    if (kv) {
      try {
        const hit = await kv.get(key, { type: "json" });
        if (hit) return hit as T;
      } catch (e) {
        console.warn("KV Get Error", e);
      }
    }

    // 2. Fetch Source (Slow Path)
    const data = await fetcher();

    // 3. Update KV (Background Path)
    if (data && kv) {
      root.waitUntil(kv.put(key, JSON.stringify(data), { expirationTtl: ttl }));
    }

    return data;
  }
}
