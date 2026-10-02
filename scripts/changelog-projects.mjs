// Which commits belong to which project, for the projects that keep their own
// CHANGELOG.md. The reading of commit messages lives in lib/changelog.mjs;
// this file only says where each project lives and which conventional scopes
// are its own.

export const pluginOptions = {
  dir: "apps/obsidian-standard-garden",
  // A scoped commit counts only if one of its scopes is the plugin's own.
  ownScopes: /^(plugin|obsidian|obsidian-garden|obsidian-standard-garden|garden|mycelium|images|T\d+)$/,
  // Unscoped commits that swept through the whole monorepo.
  excludeText: /\b(reveal|launcher|design-system|typography|themes? tokens)\b/i,
};

export const siteOptions = {
  dir: "apps/stnd.gd",
  foreignScopes: /^(reveal|chisel|ade|stnd\.build|obsidian|obsidian-garden|obsidian-standard-garden|plugin|styles|themes|ui|core|press|packages|skills|turbo|framework)$/,
  excludeText: /^(reveal|ade|chisel)\b/i,
};

/** Projects the `changelog-section` and `release-app` scripts can be pointed at. */
export const projects = {
  plugin: {
    options: pluginOptions,
    changelog: "apps/obsidian-standard-garden/CHANGELOG.md",
  },
  site: {
    options: siteOptions,
    changelog: "apps/stnd.gd/CHANGELOG.md",
    versionFile: "apps/stnd.gd/package.json",
    tagPrefix: "garden-v",
  },
};
