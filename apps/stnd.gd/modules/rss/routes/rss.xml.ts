/**
 * Articles RSS Feed — HTTP adapter
 *
 * Statically prerendered: `prerender = true` runs this once at `astro
 * build` and ships the result as a static asset — the deployed Cloudflare
 * Worker never touches the vault directly.
 *
 * Reads via `getCollection("vault")` rather than the `@stnd/loader-vault`
 * `vault` singleton: the Cloudflare adapter executes prerendered routes in
 * an isolated Workerd sandbox (a separate process from the Node build that
 * runs the loader), so `globalThis.__vaultInstance` doesn't survive into
 * it. Astro's content store, which `getCollection` reads, does — that's
 * the whole point of Content Layer. (The package's documented
 * `getCollection` limitation for injected routes is scoped to dev mode
 * only; this route only ever runs at build time.)
 */

import { getCollection } from "astro:content";
import { buildArticlesFeed } from "../lib/build-feed.js";

export const prerender = true;

export async function GET() {
  const docs = await getCollection("articles");
  const entries = docs.map((doc) => ({
    title: doc.data.title || doc.id,
    url: doc.data._url,
    body: doc.body,
    data: doc.data,
  }));

  const rss = buildArticlesFeed(entries);

  return new Response(rss, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
    },
  });
}
