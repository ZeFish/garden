import config from "virtual:stnd/config";
// @ts-ignore
import { runHook } from "virtual:stnd/hooks";
import { buildLlmsTxt, sectionsFromProviders } from "./format.js";
import { AGENTS_HOOK, collectProviders } from "../agents/contract.js";

/**
 * `/llms.txt` — the site's front door for AI agents (https://llmstxt.org).
 *
 * The title and summary come from `config.llms` or the site's own title and
 * description. The sections come from what the modules declare on the
 * `stnd:agents:register` hook (the agent contract, ../agents/contract.js) —
 * the same declaration `@stnd/modules/mcp` serves. See ./README.md.
 */

// Built once at build time: it works on static sites too, and costs nothing
// per request. Providers are called with a build-time request.
export const prerender = true;

export async function GET({ request, url, site }) {
  const llms = config.llms || {};
  if (llms.enabled === false) return new Response(null, { status: 404 });

  // The declared `site` gives absolute links; without it they are relative to the build host.
  const origin = (site && site.origin) || url.origin;
  const providers = collectProviders(await runHook(AGENTS_HOOK, { request, origin }), origin);

  const body = buildLlmsTxt({
    title: llms.title || config.title || new URL(origin).hostname,
    summary: llms.summary || config.description,
    details: llms.details,
    sections: sectionsFromProviders(providers),
  });

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
