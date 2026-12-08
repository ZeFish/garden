import type { APIRoute } from "astro";
import { handleMcpRequest } from "../lib/server";

export const prerender = false;

export const ALL: APIRoute = async ({ request, params, locals }) => {
  return handleMcpRequest(request, (locals as any).root, params.username);
};
