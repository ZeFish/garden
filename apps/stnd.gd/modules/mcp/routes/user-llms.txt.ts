import type { APIRoute } from "astro";
import { handleLlmsTxtRequest } from "../lib/server";

export const prerender = false;

export const GET: APIRoute = async ({ request, params, locals }) => {
  return handleLlmsTxtRequest(request, (locals as any).root, params.username);
};
