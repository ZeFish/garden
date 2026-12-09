import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import path from "node:path";
import { LAWS, CONVENTIONS } from "@stnd/diagnostics/laws";
import { HOOKS_SPEC } from "./data/hooks.js";
import { extractTokens } from "./data/tokens.js";
import { UTILITIES, getUtilitiesByCategory } from "./data/utilities.js";
import { CRAFTS, getCraftGuide } from "./data/crafts.js";
import { COOKBOOK_RECIPES, getCookbookRecipe } from "./data/cookbook.js";
import { auditApplication } from "./auditors/app-auditor.js";
import { auditModule } from "./auditors/module-auditor.js";
import { lintMarkup } from "./auditors/style-auditor.js";
import { lintMarkdown } from "./auditors/markdown-auditor.js";

export function createServer() {
  const server = new McpServer({
    name: "@stnd/docs",
    version: "0.1.0"
  });

  // =========================================================================
  // RESOURCES
  // =========================================================================

  // 1. Laws & Conventions
  server.resource(
    "laws",
    "stnd://framework/laws",
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify({ laws: LAWS, conventions: CONVENTIONS }, null, 2),
          mimeType: "application/json"
        }
      ]
    })
  );

  // 2. Hooks Specification
  server.resource(
    "hooks",
    "stnd://framework/hooks",
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(HOOKS_SPEC, null, 2),
          mimeType: "application/json"
        }
      ]
    })
  );

  // 3. Design Tokens
  server.resource(
    "tokens",
    "stnd://framework/tokens",
    async (uri) => {
      const tokens = extractTokens();
      return {
        contents: [
          {
            uri: uri.href,
            text: JSON.stringify(tokens, null, 2),
            mimeType: "application/json"
          }
        ]
      };
    }
  );

  // 4. HTML Utilities & Component Semantics
  server.resource(
    "utilities",
    "stnd://framework/utilities",
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(UTILITIES, null, 2),
          mimeType: "application/json"
        }
      ]
    })
  );

  // 5. The Three Crafts (Master Blueprints)
  server.resource(
    "crafts",
    "stnd://crafts/all",
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(CRAFTS, null, 2),
          mimeType: "application/json"
        }
      ]
    })
  );

  server.resource(
    "craft-writer",
    "stnd://crafts/writer",
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(CRAFTS.writer, null, 2),
          mimeType: "application/json"
        }
      ]
    })
  );

  server.resource(
    "craft-builder",
    "stnd://crafts/builder",
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(CRAFTS.builder, null, 2),
          mimeType: "application/json"
        }
      ]
    })
  );

  server.resource(
    "craft-craftsman",
    "stnd://crafts/craftsman",
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(CRAFTS.craftsman, null, 2),
          mimeType: "application/json"
        }
      ]
    })
  );

  // 6. Progressive Cookbook Recipes
  server.resource(
    "cookbook",
    "stnd://cookbook/all",
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(COOKBOOK_RECIPES, null, 2),
          mimeType: "application/json"
        }
      ]
    })
  );

  // =========================================================================
  // TOOLS
  // =========================================================================

  // Tool 1: Query HTML Utilities and Components
  server.tool(
    "stnd_get_utilities",
    "Searches and returns Standard HTML utility classes, flex/grid helpers, and semantic component vocabulary (buttons, cards, badges) with HTML examples.",
    {
      category: z.string().optional().describe("Optional category: layout_display, layout_flexbox, layout_grid, spacing, typography, surfaces_borders, components"),
      query: z.string().optional().describe("Optional search keyword (e.g., 'button', 'card', 'padding', 'grid', 'flex')")
    },
    async ({ category, query }) => {
      let results = getUtilitiesByCategory(category);

      if (query) {
        const q = query.toLowerCase();
        results = results.map(cat => {
          const filteredClasses = cat.classes.filter(c =>
            c.name.toLowerCase().includes(q) ||
            c.description.toLowerCase().includes(q) ||
            (c.example && c.example.toLowerCase().includes(q))
          );
          return { ...cat, classes: filteredClasses };
        }).filter(cat => cat.classes.length > 0);
      }

      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }]
      };
    }
  );

  // Tool 2: Query CSS Design Tokens
  server.tool(
    "stnd_get_tokens",
    "Looks up official Standard CSS variables and role tokens (OKLCH colors, rhythm spacing, ratios, typography scales). Prevents inventing custom CSS variables.",
    {
      category: z.string().optional().describe("Category: color, token, typography, grid, rhythm, prose"),
      query: z.string().optional().describe("Keyword search (e.g. 'accent', 'space', 'radius', 'surface', 'foreground')")
    },
    async ({ category, query }) => {
      let tokens = extractTokens();

      if (category) {
        tokens = tokens.filter(t => t.category === category || t.category.includes(category));
      }

      if (query) {
        const q = query.toLowerCase();
        tokens = tokens.filter(t =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          (t.defaultValue && t.defaultValue.toLowerCase().includes(q))
        );
      }

      return {
        content: [{ type: "text", text: JSON.stringify(tokens, null, 2) }]
      };
    }
  );

  // Tool 3: Get Hooks Documentation & Requirements
  server.tool(
    "stnd_get_hooks_info",
    "Returns documentation, calling conventions, and rules for the Standard Unified Hooks system (runHook, runPipeline, UI slots, Action extensions, server: true rule).",
    {
      hookType: z.string().optional().describe("Optional hook type: logic_fanout (runHook), logic_pipeline (runPipeline), ui_slot (<Hook />), action_extension (launcher:, selection:)")
    },
    async ({ hookType }) => {
      if (hookType) {
        const filtered = HOOKS_SPEC.types.filter(t => t.type === hookType || t.name.toLowerCase().includes(hookType.toLowerCase()));
        return {
          content: [{ type: "text", text: JSON.stringify({ types: filtered, rules: HOOKS_SPEC.rules }, null, 2) }]
        };
      }

      return {
        content: [{ type: "text", text: JSON.stringify(HOOKS_SPEC, null, 2) }]
      };
    }
  );

  // Tool 4: Audit Whole Application
  server.tool(
    "stnd_audit_app",
    "Runs a full compliance audit of a Standard application (such as apps/stnd.gd). Validates Law #3 (no logic in .astro), Law #4 (one-way dependency flow between modules), Law #5 (minimal src/), manifest validity, styling, and hooks integrity.",
    {
      appPath: z.string().describe("Path to the application root directory (e.g., 'apps/stnd.gd' or absolute path)")
    },
    async ({ appPath }) => {
      const resolvedPath = path.isAbsolute(appPath)
        ? appPath
        : path.resolve(process.cwd(), appPath);

      try {
        const report = auditApplication(resolvedPath);
        return {
          content: [{ type: "text", text: JSON.stringify(report, null, 2) }]
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: "text", text: `Audit failed: ${err.message}` }]
        };
      }
    }
  );

  // Tool 5: Audit Specific Module
  server.tool(
    "stnd_audit_module",
    "Audits a single vertical-slice module folder against Standard architectural invariants (manifest presence, hook definitions, and illegal sibling module imports).",
    {
      modulePath: z.string().describe("Path to the module directory (e.g. 'apps/stnd.gd/modules/gallery')")
    },
    async ({ modulePath }) => {
      const resolvedPath = path.isAbsolute(modulePath)
        ? modulePath
        : path.resolve(process.cwd(), modulePath);

      const report = auditModule(resolvedPath);
      return {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }]
      };
    }
  );

  // Tool 6: Lint Markup & Styles (Vanilla First)
  server.tool(
    "stnd_lint_markup",
    "Lints HTML, Astro, or Svelte code against Standard Vanilla-First design rules: flags .primary/.secondary classes, emojis in UI, hardcoded hex/rgb colors, hardcoded typography, framework redundancy on native elements, external CDNs, and token fallback smells.",
    {
      code: z.string().describe("HTML, Astro or Svelte code string"),
      filename: z.string().optional().describe("Optional filename for error reporting")
    },
    async ({ code, filename }) => {
      const issues = lintMarkup(code, filename || "inline.html");
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            status: issues.some(i => i.severity === "error") ? "failed" : (issues.length > 0 ? "warning" : "passed"),
            issuesCount: issues.length,
            issues
          }, null, 2)
        }]
      };
    }
  );

  // Tool 7: Lint Markdown
  server.tool(
    "stnd_lint_markdown",
    "Lints Markdown text against Standard convention: 'Never hard-wrap lines in any .md file' to preserve Obsidian formatting compatibility.",
    {
      markdown: z.string().describe("Markdown content string"),
      filename: z.string().optional().describe("Optional filename for error reporting")
    },
    async ({ markdown, filename }) => {
      const issues = lintMarkdown(markdown, filename || "inline.md");
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            status: issues.length > 0 ? "warning" : "passed",
            issuesCount: issues.length,
            issues
          }, null, 2)
        }]
      };
    }
  );

  // Tool 8: Query Craft Master Blueprint
  server.tool(
    "stnd_get_craft_guide",
    "Returns the architectural blueprint, mental model, and specific laws for a craft persona (writer, builder, craftsman).",
    {
      craft: z.enum(["writer", "builder", "craftsman"]).optional().describe("The craft persona: 'writer' (Markdown & vault), 'builder' (modules & Cloudflare edge), or 'craftsman' (design tokens & 1rlh rhythm)")
    },
    async ({ craft }) => {
      const result = getCraftGuide(craft);
      return {
        content: [{
          type: "text",
          text: JSON.stringify(result || { error: `Craft '${craft}' not found` }, null, 2)
        }]
      };
    }
  );

  // Tool 9: Query Progressive Cookbook Recipe
  server.tool(
    "stnd_get_cookbook_recipe",
    "Looks up a progressive Standard cookbook recipe (patterns, landing, blog, add-anything, garden, intention, photo) with CLI commands and architectural patterns.",
    {
      recipe: z.string().describe("Recipe key or keyword: 'patterns', 'landing', 'blog', 'add-anything', 'garden', 'intention', 'photo'")
    },
    async ({ recipe }) => {
      const result = getCookbookRecipe(recipe);
      return {
        content: [{
          type: "text",
          text: JSON.stringify(result || { error: `Recipe '${recipe}' not found. Available: patterns, landing, blog, add-anything, garden, intention, photo` }, null, 2)
        }]
      };
    }
  );

  return server;
}
