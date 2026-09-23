/**
 * ARTICLES RSS FEED MODULE
 *
 * Publishes an RSS 2.0 feed of Francis's vault-authored articles
 * (vault/Atelier/Carriere/Articles/*.md, tagged `article`) at /rss.xml.
 *
 * Independent of modules/user-feed (which serves each Garden user's D1
 * notes at /feed/@username) — this feed is sourced straight from the
 * local vault via @stnd/loader-vault, not the D1 database.
 */

export default {
  id: "rss",
  name: "Articles RSS Feed",
  description:
    "Publishes an RSS 2.0 feed of published vault articles at /rss.xml.",

  routes: [{ path: "/rss.xml", entrypoint: "./routes/rss.xml.ts" }],
};
