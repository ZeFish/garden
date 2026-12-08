/**
 * The Standard framework's knowledge, as an MCP provider.
 *
 * Plain data + handlers, no transport and no filesystem: safe on Cloudflare
 * Workers. It follows the agent contract (`@stnd/modules/agents/contract`): a
 * site declares it on the `stnd:agents:register` hook, then `/api/mcp` serves
 * it and `/llms.txt` names it (stnd.build does both). The filesystem auditors
 * (`stnd_audit_app`, `stnd_audit_module`) stay in the local stdio server.
 */
import { LAWS, CONVENTIONS } from "@stnd/diagnostics/laws";
import { HOOKS_SPEC } from "./data/hooks.js";
import { extractTokens } from "./data/tokens.js";
import { UTILITIES, getUtilitiesByCategory } from "./data/utilities.js";
import { CRAFTS, getCraftGuide } from "./data/crafts.js";
import { COOKBOOK_RECIPES, getCookbookRecipe } from "./data/cookbook.js";
import { lintMarkup } from "./auditors/style-auditor.js";
import { lintMarkdown } from "./auditors/markdown-auditor.js";

const includes = (value, q) => String(value || "").toLowerCase().includes(q);

export const frameworkProvider = {
  section: "Standard framework (MCP)",
  text: "The framework's laws, tokens, utilities, hooks, crafts and cookbook as MCP resources (stnd://…), and its linters as MCP tools, on the endpoint above.",
  order: -5,
  resources: [
    {
      uri: "stnd://framework/laws",
      name: "Standard Framework Laws & Conventions",
      description: "The non-negotiable laws, Vanilla First philosophy, and core styling rules.",
      read: () => ({ laws: LAWS, conventions: CONVENTIONS }),
    },
    {
      uri: "stnd://framework/hooks",
      name: "Unified Hooks Architecture",
      description: "Hook zones, pipelines, action extensions, and server: true isolation rules.",
      read: () => HOOKS_SPEC,
    },
    {
      uri: "stnd://framework/tokens",
      name: "Design Tokens Catalog",
      description: "Active OKLCH color, spacing, typography, and elevation tokens.",
      read: () => extractTokens(),
    },
    {
      uri: "stnd://framework/utilities",
      name: "HTML Utilities & Component Vocabulary",
      description: "Swiss grid, hybrid spacing, layout flex/grid helpers, and semantic button/card structures.",
      read: () => UTILITIES,
    },
    {
      uri: "stnd://crafts/all",
      name: "The Three Crafts Overview",
      description: "Master Blueprints for Writers, Builders, and Craftsmen.",
      read: () => CRAFTS,
    },
    {
      uri: "stnd://crafts/writer",
      name: "The Writer Master Blueprint",
      description: "Markdown conventions, frontmatter lifecycle, and digital garden publishing rules.",
      read: () => CRAFTS.writer,
    },
    {
      uri: "stnd://crafts/builder",
      name: "The Builder Master Blueprint",
      description: "Vertical-slice modules, Cloudflare Workers, and the Inviolable Laws.",
      read: () => CRAFTS.builder,
    },
    {
      uri: "stnd://crafts/craftsman",
      name: "The Craftsman Master Blueprint",
      description: "OKLCH design tokens, 1rlh rhythmic harmonics, and live Workshop testbed.",
      read: () => CRAFTS.craftsman,
    },
    {
      uri: "stnd://cookbook/all",
      name: "Progressive Cookbook Recipes",
      description: "Complete architectural blueprints from Vanilla-first patterns to full systems.",
      read: () => COOKBOOK_RECIPES,
    },
  ],

  tools: [
    {
      name: "stnd_get_utilities",
      description: "Searches and returns Standard HTML utility classes, flex/grid helpers, and semantic component vocabulary with usage examples.",
      inputSchema: {
        type: "object",
        properties: {
          category: { type: "string", description: "Optional category: layout_display, layout_flexbox, layout_grid, spacing, typography, surfaces_borders, components" },
          query: { type: "string", description: "Search keyword (e.g. 'button', 'card', 'flex', 'gap')" },
        },
      },
      call: ({ category, query }) => {
        let list = getUtilitiesByCategory(category);
        if (query) {
          const q = query.toLowerCase();
          list = list.filter((u) => includes(u.name, q) || includes(u.description, q) || u.classes.some((c) => includes(c, q)));
        }
        return list;
      },
    },
    {
      name: "stnd_get_tokens",
      description: "Searches active Standard design tokens by category or query.",
      inputSchema: {
        type: "object",
        properties: {
          category: { type: "string", description: "Optional category: color, space, radius, font, transition, z-index" },
          query: { type: "string", description: "Search keyword (e.g. 'surface', 'accent', 'mono')" },
        },
      },
      call: ({ category, query }) => {
        let tokens = extractTokens();
        if (category) tokens = tokens.filter((t) => includes(t.category, category.toLowerCase()));
        if (query) {
          const q = query.toLowerCase();
          tokens = tokens.filter((t) => includes(t.name, q) || includes(t.description, q));
        }
        return tokens;
      },
    },
    {
      name: "stnd_get_hooks_info",
      description: "Returns the specification, registration rules, and details of the Unified Hooks System.",
      inputSchema: {
        type: "object",
        properties: {
          hookName: { type: "string", description: "Optional hook name (e.g. 'note:render', 'launcher:action', 'stnd:base')" },
        },
      },
      call: ({ hookName }) => {
        if (!hookName) return HOOKS_SPEC;
        return HOOKS_SPEC.registeredHooks.find((h) => h.name === hookName) || { error: `Hook ${hookName} not found` };
      },
    },
    {
      name: "stnd_lint_markup",
      description: "Lints HTML, Astro, or Svelte code snippets against Vanilla-First rules: flags .primary/.secondary classes, emojis in UI, hardcoded hex/rgb/typography, framework redundancy on native elements, external CDNs, and token fallback smells.",
      inputSchema: {
        type: "object",
        properties: {
          code: { type: "string", description: "HTML, Astro or Svelte markup string" },
          filename: { type: "string", description: "Optional filename for reporting" },
        },
        required: ["code"],
      },
      call: ({ code, filename }) => {
        const issues = lintMarkup(code || "", filename || "snippet.html");
        const status = issues.some((i) => i.severity === "error") ? "failed" : issues.length > 0 ? "warning" : "passed";
        return { status, issuesCount: issues.length, issues };
      },
    },
    {
      name: "stnd_lint_markdown",
      description: "Lints Markdown strings against the Standard convention: 'Never hard-wrap lines in any .md file' for Obsidian formatting compatibility.",
      inputSchema: {
        type: "object",
        properties: {
          markdown: { type: "string", description: "Markdown content string" },
          filename: { type: "string", description: "Optional filename for reporting" },
        },
        required: ["markdown"],
      },
      call: ({ markdown, filename }) => {
        const issues = lintMarkdown(markdown || "", filename || "snippet.md");
        return { status: issues.length > 0 ? "warning" : "passed", issuesCount: issues.length, issues };
      },
    },
    {
      name: "stnd_get_craft_guide",
      description: "Returns the architectural blueprint, mental model, and specific laws for a craft persona (writer, builder, craftsman).",
      inputSchema: {
        type: "object",
        properties: {
          craft: {
            type: "string",
            enum: ["writer", "builder", "craftsman"],
            description: "The craft persona: 'writer' (Markdown & vault), 'builder' (modules & Cloudflare edge), or 'craftsman' (design tokens & 1rlh rhythm)",
          },
        },
      },
      call: ({ craft }) => getCraftGuide(craft) || { error: `Craft '${craft}' not found` },
    },
    {
      name: "stnd_get_cookbook_recipe",
      description: "Looks up a progressive Standard cookbook recipe (patterns, landing, blog, add-anything, garden, intention, photo) with CLI commands and architectural patterns.",
      inputSchema: {
        type: "object",
        properties: {
          recipe: { type: "string", description: "Recipe key or keyword: 'patterns', 'landing', 'blog', 'add-anything', 'garden', 'intention', 'photo'" },
        },
        required: ["recipe"],
      },
      call: ({ recipe }) => getCookbookRecipe(recipe) || { error: `Recipe '${recipe}' not found` },
    },
  ],
};

export default frameworkProvider;
