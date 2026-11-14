import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = import.meta.url ? path.dirname(fileURLToPath(import.meta.url)) : "";
const STYLES_DIR = __dirname ? path.resolve(__dirname, "../../../styles") : "";

import GENERATED_TOKENS from "./tokens.generated.json" with { type: "json" };

/**
 * Parse tokens and @property comments from packages/styles SCSS files,
 * or use pre-bundled tokens when running in Edge/Workers environments without fs.
 */
export function extractTokens() {
  try {
    if (typeof fs === "undefined" || !fs.existsSync || !fs.existsSync(STYLES_DIR)) {
      return GENERATED_TOKENS;
    }
  } catch {
    return GENERATED_TOKENS;
  }

  const tokens = [];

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

  return tokens.length > 0 ? tokens : GENERATED_TOKENS;
}

export function getFallbackTokens() {
  return GENERATED_TOKENS;
}
