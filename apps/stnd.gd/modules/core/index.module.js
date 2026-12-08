/**
 * `::feed` / `::list` — Press only emits the placeholder; Note.ts swaps it for
 * the real query result (see `dynamic-feed-placeholder` there). The syntax
 * lives here because only stnd.gd knows how to resolve it.
 */
const feedPattern = (kind) => ({
  type: "inline",
  priority: 40,
  handler: (match) => {
    const query = String(match.value || "").trim();
    const html = `<div class="dynamic-feed-placeholder" data-feed-type="${kind}" data-feed-query="${query}"></div>\n`;
    return match.context?.preserve ? match.context.preserve(html, true) : html;
  },
});

/**
 * 🦴 The Spine — Foundation Module
 *
 * The spine is the binding of the book. It holds together:
 *   - Domain models (Root, User, Author, Note, Garden)
 *   - Core layouts (Base, Forest, Header, Footer)
 *   - Shared components (Logo, stones)
 *   - Client-side boot and URL utilities
 *
 * Every other folio depends on the spine. The spine depends on nothing
 * except @stnd/* packages. This is the architectural backbone —
 * remove it and the whole publication falls apart.
 *
 * Merges the former "core" and "models" foundation folios into one
 * cohesive unit, because the binding and the pages it holds are
 * inseparable.
 */
export default {
  id: "core",
  role: "foundation",
  name: "Core",
  description:
    "Foundation folio — domain models, core layouts, client boot. The binding that holds all folios together.",
  dependencies: [
    "@stnd/modules/confetti",
    "@stnd/modules/fonts",
    "@stnd/modules/themes",
    "@stnd/modules/prism",
    "@private/fonts",
    "@private/themes",
  ],
  scripts: ["./client/boot.js"],

  aliases: {
    "@core": ".",
  },
  styles: ["./styles.scss"],

  middleware: [{ entrypoint: "./models/middleware.ts", order: -100 }],
  actions: "./models/actions.ts",
  hooks: {
    "stnd:client": ["@stnd/ui/DialogManager.svelte"],
  },
  routes: [
    { path: "/", entrypoint: "routes/index.astro" },
    { path: "/preview-home", entrypoint: "routes/preview-home.astro" },
    { path: "/404", entrypoint: "routes/404.astro" },
    {
      path: "/dynamic-theme.css",
      entrypoint: "routes/dynamic-theme.css.ts",
    },
    { path: "/favicon.ico", entrypoint: "routes/favicon.ico.js" },
  ],
  press: {
    patterns: {
      feed: feedPattern("feed"),
      list: feedPattern("list"),
    },
  },
  config: {
    press: {
      images: {
        // Passthrough: published images are already final URLs (/cdn/… from R2).
        // No from/to → no local-assets resolution. cfImage adds CF resizing.
        cfImage: {
          // Les pièces jointes publiées sont des URL absolues vers
          // standard.garden. Sans cette liste, cfImage les considère comme
          // externes, les laisse intactes, et sert les originaux pleine
          // résolution (2 Mo pièce au lieu de 70 Ko).
          origins: ["standard.garden"],
          // La colonne de contenu plafonne à 900 px : au-delà, une image ne
          // grandit plus. Sans ça le navigateur croyait chaque photo pleine
          // fenêtre et allait chercher le candidat 1920w — 200 à 875 Ko pièce
          // pour un affichage qui n'en demandait pas la moitié.
          sizes: "(max-width: 900px) 100vw, 900px",
          widths: [640, 960, 1280, 1920],
          quality: 85,
          format: "auto",
          sharpen: 0.5,
        },
      },
    },

    nav: {
      footer: [
        {
          title: "Claim Your's",
          url: "/",
          view: "::login",
          authGated: true,
        },

        { title: "Write", url: "/writer/" },
        { title: "Mycelium", url: "/mycelium/" },
        { title: "Daily", url: "/daily/" },
        { title: "Random", url: "/random/" },

        { title: "Guide", url: "/guide/" },
        { title: "Terms", url: "/terms" },
        { title: "Privacy", url: "/privacy" },
      ],
    },
    title: "Garden",
    description: "Prose for thoughts.",
    url: "https://standard.garden/",
    account: {
      rpName: "Standard Garden",
      emailFrom: "auth@standard.garden",
      supportEmail: "support@standard.garden",
      emailFooter:
        "Vous recevez ce courriel suite à une demande de connexion sur Standard Garden. Pour gérer vos préférences, vous désinscrire ou exercer votre droit à l'oubli, accédez à vos",
      emailManageLabel: "paramètres de compte.",
      baseURL: {
        dev: "http://localhost:8089",
        preview: "https://preview.standard.garden",
        production: "https://standard.garden",
      },
      trustedOrigins: {
        dev: ["http://localhost:8089"],
        preview: ["https://preview.standard.garden"],
        production: ["https://standard.garden", "https://www.standard.garden"],
      },
    },
  },
};
