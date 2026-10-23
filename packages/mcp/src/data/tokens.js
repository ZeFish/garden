import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STYLES_DIR = path.resolve(__dirname, "../../../styles");

/**
 * Parse tokens and @property comments from packages/styles SCSS files.
 */
export function extractTokens() {
  const tokens = [];

  if (!fs.existsSync(STYLES_DIR)) {
    return getFallbackTokens();
  }

  const files = fs.readdirSync(STYLES_DIR)
    .filter(f => f.startsWith("_standard-") && f.endsWith(".scss") && !f.includes("-99-debug"));

  for (const file of files) {
    const filePath = path.join(STYLES_DIR, file);
    const content = fs.readFileSync(filePath, "utf-8");
    const category = file.replace(/^_?standard-\d+-/, "").replace(/\.scss$/, "");

    // 1. Extract from @property comments
    const commentBlocks = content.match(/\/\*\*[\s\S]*?\*\//g) || [];
    for (const block of commentBlocks) {
      const propMatches = block.matchAll(/@property\s+(?:\{[^}]*\}\s+)?(--[a-z0-9-]+)\s*([^@\n\r]*)/g);
      for (const m of propMatches) {
        tokens.push({
          name: m[1],
          description: m[2]?.trim() || "",
          category,
          sourceFile: file
        });
      }
    }

    // 2. Extract direct variable declarations: --var-name: value;
    const declRegex = /(?:^|[;{\s])(--[a-z0-9-]+)\s*:\s*([^;{}]+);/g;
    let match;
    while ((match = declRegex.exec(content)) !== null) {
      const name = match[1];
      const value = match[2].trim();
      const existing = tokens.find(t => t.name === name);
      if (existing) {
        if (!existing.defaultValue) existing.defaultValue = value;
      } else {
        tokens.push({
          name,
          defaultValue: value,
          description: "",
          category,
          sourceFile: file
        });
      }
    }
  }

  return tokens.length > 0 ? tokens : getFallbackTokens();
}

export function getFallbackTokens() {
  return [
    { name: "--ratio-golden", defaultValue: "1.618", category: "token", description: "Golden Ratio for layouts" },
    { name: "--ratio-silver", defaultValue: "1.414", category: "token", description: "Silver Ratio for scales" },
    { name: "--baseline", defaultValue: "1rlh", category: "token", description: "Base unit of vertical rhythm" },
    { name: "--space", defaultValue: "var(--baseline)", category: "token", description: "Base modular spacing unit" },
    { name: "--space-2", defaultValue: "calc(var(--space) * 2)", category: "token", description: "Double baseline spacing" },
    { name: "--space-3", defaultValue: "calc(var(--space) * 3)", category: "token", description: "Triple baseline spacing" },
    { name: "--space-4", defaultValue: "calc(var(--space) * 4)", category: "token", description: "4x baseline spacing" },
    { name: "--space-d2", defaultValue: "calc(var(--space) / 2)", category: "token", description: "Half baseline spacing" },
    { name: "--color-background", defaultValue: "oklch(...)", category: "color", description: "Page background canvas" },
    { name: "--color-foreground", defaultValue: "oklch(...)", category: "color", description: "Primary text color" },
    { name: "--color-muted", defaultValue: "oklch(...)", category: "color", description: "Muted secondary text" },
    { name: "--color-subtle", defaultValue: "oklch(...)", category: "color", description: "Subtle borders and tertiary text" },
    { name: "--color-surface", defaultValue: "oklch(...)", category: "color", description: "Card and panel background" },
    { name: "--color-surface-raised", defaultValue: "oklch(...)", category: "color", description: "Elevated dialogs and popovers" },
    { name: "--color-accent", defaultValue: "oklch(...)", category: "color", description: "Brand accent color" },
    { name: "--color-hover", defaultValue: "oklch(...)", category: "color", description: "Interactive hover tint" },
    { name: "--radius", defaultValue: "var(--leading)", category: "token", description: "Standard border radius" },
    { name: "--radius-sm", defaultValue: "calc(var(--radius) / 2)", category: "token", description: "Small border radius" },
    { name: "--radius-lg", defaultValue: "calc(var(--radius) * 1.5)", category: "token", description: "Large border radius" }
  ];
}
