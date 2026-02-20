import { env as cfEnv } from "cloudflare:workers";
export const prerender = false;

export async function GET({ params, locals }) {
  try {
    const env =
      locals?.cfContext?.env ??
      locals?.env ??
      cfEnv;
    const path = params.path;

    if (!path) {
      return new Response("Not Found", { status: 404 });
    }

    // Try to get from R2
    try {
      const object = await env.GARDEN_BUCKET.get(path);

      if (!object) {
        return new Response("Not Found", { status: 404 });
      }

      // Return the file with appropriate headers
      return new Response(object.body, {
        headers: {
          "Content-Type":
            object.httpMetadata?.contentType || "application/octet-stream",
          "Cache-Control": "public, max-age=31536000", // Cache for 1 year
        },
      });
    } catch (r2Error) {
      console.warn("R2 get failed:", r2Error);
      // In development, return a placeholder
      return new Response("Image not available in development", {
        status: 404,
        headers: { "Content-Type": "text/plain" },
      });
    }
  } catch (error) {
    console.error("CDN error:", error);
    return new Response("Internal Server Error", { status: 500 });
  }
}
