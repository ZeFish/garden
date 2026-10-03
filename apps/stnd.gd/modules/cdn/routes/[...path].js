import { env as cfEnv } from "cloudflare:workers";
import { decideAssetAccess } from "@modules/core/models/protectedAssets";
export const prerender = false;

// Types que le navigateur peut afficher sans risque dans notre origine.
// Tout le reste part en téléchargement : un .html ou un .zip contenant du
// script ne doit jamais s'exécuter sur standard.garden, sinon il hérite de la
// session des lecteurs connectés.
const INLINE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
  "application/pdf",
]);

// Le SVG est une image, mais c'est aussi un document capable de porter du
// script quand on l'ouvre directement. On le sert en ligne (les `<img>` en ont
// besoin) sous bac à sable, ce qui neutralise l'exécution.
const SANDBOXED_TYPES = new Set(["image/svg+xml"]);

/** Réduit un nom de fichier fourni par l'URL à quelque chose d'inoffensif. */
function safeFilename(raw) {
  if (!raw) return null;
  const base = raw.split(/[/\\]/).pop().trim();
  if (!base || base === "." || base === "..") return null;
  // Guillemets et retours de ligne casseraient l'en-tête Content-Disposition.
  const cleaned = base.replace(/["\r\n]/g, "").slice(0, 120);
  return cleaned || null;
}

export async function GET({ params, locals, request }) {
  try {
    const env = locals?.cfContext?.env ?? locals?.env ?? cfEnv;

    // A file that belongs to a password-protected note is served only through a
    // signed path (`_s/<expiry>.<signature>/<key>`, minted when an authorised
    // reader's page is rendered). Anything else for such a file is "not found".
    const access = await decideAssetAccess(env.DB, env, params.path);
    if (!access.allow) return new Response("Not Found", { status: 404 });
    const path = access.key;

    // Security guard: prevent leaking internal backups, system logs, or traversing paths
    if (!path || path.startsWith("system/") || path.startsWith("_") || path.startsWith(".") || path.includes("/.") || path.includes("..")) {
      return new Response("Not Found", { status: 404 });
    }

    try {
      const object = await env.GARDEN_BUCKET.get(path);

      if (!object) {
        return new Response("Not Found", { status: 404 });
      }

      const contentType =
        object.httpMetadata?.contentType || "application/octet-stream";

      const headers = {
        "Content-Type": contentType,
        // A year for ordinary files; a signed (protected) path only lives a few hours.
        "Cache-Control": access.signed ? "public, max-age=3600" : "public, max-age=31536000",
        // Empêche le navigateur de deviner un type plus permissif que le nôtre.
        "X-Content-Type-Options": "nosniff",
      };

      if (SANDBOXED_TYPES.has(contentType)) {
        headers["Content-Security-Policy"] = "sandbox";
      } else if (!INLINE_TYPES.has(contentType)) {
        // Le nom d'affichage voyage en query string : la clé R2 est un hachage,
        // et une pièce jointe téléchargée sous le nom « a3f9… » est inutilisable.
        const url = new URL(request.url);
        const wanted = safeFilename(url.searchParams.get("download"));
        const fallback = safeFilename(path) || "fichier";
        headers["Content-Disposition"] =
          `attachment; filename="${wanted || fallback}"`;
      }

      return new Response(object.body, { headers });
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
