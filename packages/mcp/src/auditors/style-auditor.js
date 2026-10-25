/**
 * Standard Framework - Style & Markup Auditor
 * Enforces zero-literal-colors, component vocabulary, HTML utilities, and no-emoji rule.
 */

const EMOJI_REGEX = /\p{Extended_Pictographic}/u;
const ALLOWED_TYPOGRAPHY = new Set(["©", "®", "™", "ℹ", "⚠", "▶", "◀", "▲", "▼", "↗", "↘", "↖", "↙", "→", "←", "↑", "↓", "↔", "↕", "✓", "✗", "✔", "✕", "·", "•", "—", "–"]);

export function lintMarkup(content, filename = "inline") {
  const issues = [];
  const lines = content.split("\n");

  lines.forEach((line, index) => {
    const lineNum = index + 1;
    const trimmed = line.trim();

    // Skip comment lines
    if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      return;
    }

    // 1. Forbidden button and component classes
    const classMatch = line.match(/class=["']([^"']+)["']/i);
    const classes = classMatch ? classMatch[1].split(/\s+/) : [];
    const isButtonElement = /<button\b|<a\s+[^>]*class=["'][^"']*\bbtn\b/i.test(line);

    if (isButtonElement && (classes.includes("primary") || classes.includes("btn-primary"))) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "component_vocabulary",
        severity: "error",
        message: "Found `.primary` or `.btn-primary` class on an action element. In Standard, a `button` is the primary action by default: NO class is needed."
      });
    }

    if (classes.includes("secondary") || classes.includes("btn-secondary")) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "component_vocabulary",
        severity: "error",
        message: "Found `.secondary` class. `.secondary` was renamed `.accent` across the Standard framework."
      });
    }

    // 2. No Emojis in Interface Templates (README convention)
    // Only flag in template markup or JSX/Svelte/Astro tags (not inside script strings that might be data)
    if (EMOJI_REGEX.test(line) && (line.includes("<") || line.includes(">") || line.includes("title=") || line.includes("placeholder="))) {
      // Exclude data-uris or comments
      if (!line.includes("data:") && !line.includes("<!--")) {
        const emojiMatch = line.match(/\p{Extended_Pictographic}/u);
        const char = emojiMatch?.[0];
        if (char && !ALLOWED_TYPOGRAPHY.has(char)) {
          issues.push({
            file: filename,
            line: lineNum,
            rule: "no_emoji_in_ui",
            severity: "error",
            message: `Found emoji (${char}) in UI template. Standard Convention: "No emoji in the interface: use the brand mark or an icon (@stnd/icon)."`
          });
        }
      }
    }

    // 3. Hardcoded hex colors (skip SVG data uris, comments)
    if (!line.includes("data:image/svg")) {
      const hexMatch = line.match(/#[0-9a-fA-F]{3,8}\b/g);
      if (hexMatch) {
        const validHex = hexMatch.filter(h => /^#[0-9a-fA-F]{3}$|^#[0-9a-fA-F]{6}$|^#[0-9a-fA-F]{8}$/.test(h));
        if (validHex.length > 0 && (line.includes("color") || line.includes("background") || line.includes("border") || line.includes("fill") || line.includes("style="))) {
          issues.push({
            file: filename,
            line: lineNum,
            rule: "no_literal_colors",
            severity: "warning",
            message: `Found literal hex color (${validHex.join(", ")}). Use semantic role tokens (e.g. var(--color-foreground), var(--color-surface), var(--color-accent)) or color-mix.`
          });
        }
      }

      // 4. rgb() or hsl()
      if (/(rgba?|hsla?)\s*\(/i.test(line) && (line.includes("style=") || line.includes("color:") || line.includes("background:"))) {
        issues.push({
          file: filename,
          line: lineNum,
          rule: "no_literal_colors",
          severity: "warning",
          message: "Found literal rgb()/hsl() color. Use semantic role tokens (e.g. var(--color-foreground), var(--color-accent)) or color-mix(in oklch, ...)."
        });
      }
    }

    // 5. Fallback on framework tokens smell: var(--color-x, #fff)
    const fallbackMatch = line.match(/var\(\s*(--color-[a-z0-9-]+|--space-[a-z0-9-]+)\s*,\s*[^)]+\)/g);
    if (fallbackMatch) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "no_framework_fallbacks",
        severity: "warning",
        message: `Found fallback on framework token: ${fallbackMatch.join(", ")}. If the token exists the fallback is dead code; if not, add it to @stnd/styles.`
      });
    }

    // 6. External CDNs (Zero 3rd-party CDN dependencies)
    const cdnMatch = line.match(/<(?:script|link)\b[^>]*(?:src|href)=["'](https?:\/\/(?:cdn\.|unpkg\.|cdnjs\.|jsdelivr\.|fonts\.googleapis)[^"']+)["']/i);
    if (cdnMatch) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "no_external_cdns",
        severity: "error",
        message: `Found external CDN reference (${cdnMatch[1]}). Standard Architecture forbids third-party CDNs. Self-host or use @stnd/fonts / @stnd/icon.`
      });
    }

    // 7. Hardcoded Typography (Swiss typography scale enforcement)
    if (line.includes("font-size:") || line.includes("font-family:")) {
      const rawFontSize = line.match(/font-size:\s*(\d+px|\d+pt)/i);
      const rawFontFamily = line.match(/font-family:\s*['"]?(Helvetica|Arial|Roboto|Inter|system-ui|sans-serif|monospace)['"]?/i);
      if (rawFontSize && !line.includes("var(")) {
        issues.push({
          file: filename,
          line: lineNum,
          rule: "no_hardcoded_typography",
          severity: "warning",
          message: `Found hardcoded font size (${rawFontSize[1]}). Vanilla First: Use Swiss scale tokens (--text-title, --text-body, --text-meta) or utilities (.text-meta).`
        });
      }
      if (rawFontFamily && !line.includes("var(")) {
        issues.push({
          file: filename,
          line: lineNum,
          rule: "no_hardcoded_typography",
          severity: "warning",
          message: `Found hardcoded font family (${rawFontFamily[1]}). Vanilla First: Use framework tokens (--font-sans, --font-mono) or utilities (.font-mono).`
        });
      }
    }

    // 8. Framework Redundancy (Vanilla First: Don't re-declare what @stnd/styles or utilities provide)
    // Check for inline style="display: flex..." when utility .flex should be used
    if (/style=["'][^"']*display:\s*flex\b[^"']*["']/.test(line)) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "no_framework_redundancy",
        severity: "warning",
        message: `Found inline \`display: flex\` in style attribute. Vanilla First: Use framework utility class \`class="flex"\` and spacing utilities instead of custom inline styles.`
      });
    }

    // Check for re-declaring border-radius or padding on generic button or card selectors
    if (/(?:^|\s)(?:button|\.card|article\.card)\s*\{[^}]*(?:border-radius|font-family):/i.test(line)) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "no_framework_redundancy",
        severity: "warning",
        message: `Redundant primitive styling on native elements. Native buttons and cards are already styled by @stnd/styles. Avoid custom overrides.`
      });
    }

    // 9. Semantic HTML: Clean <main> without tag-duplicating redundant classes
    if (/<main\b[^>]*class=["'][^"']*\b([a-zA-Z0-9_-]+-main|main-[a-zA-Z0-9_-]+|main)\b/i.test(line)) {
      const match = line.match(/<main\b[^>]*class=["'][^"']*\b([a-zA-Z0-9_-]+-main|main-[a-zA-Z0-9_-]+|main)\b/i);
      const redundantClass = match?.[1];
      issues.push({
        code: "ERR_SEMANTIC_TAG_REDUNDANT",
        file: filename,
        line: lineNum,
        rule: "semantic_main_clean",
        severity: "error",
        message: `Found redundant class \`.${redundantClass}\` on \`<main>\`. Standard Convention: \`<main>\` is unique per page and semantic HTML5. Do not add BEM-style redundant classes that duplicate the tag name. Use framework intention classes (\`.prose\`, \`.rhythm\`, \`.canvas\`) or style \`main\` directly in scoped CSS.`,
        doc: "https://stnd.build/manual/diagnostic/semantic-tag-redundant",
        repair: {
          problem: `Class ".${redundantClass}" duplicates semantic HTML tag <main>.`,
          solution: `Remove the redundant class. Style <main> directly in scoped CSS or use intention classes (.prose, .canvas).`,
          bad: `<main class="${redundantClass}">`,
          good: `<main>`
        }
      });
    }

    // 10. Semantic HTML: Clean tags without tag-duplicating classes (header, footer, nav, aside, dialog)
    const semanticTagMatch = line.match(/<(header|footer|nav|aside|dialog)\b[^>]*class=["'][^"']*\b([a-zA-Z0-9_-]*(?:header|footer|nav|aside|dialog)[a-zA-Z0-9_-]*)\b/i);
    if (semanticTagMatch) {
      const tag = semanticTagMatch[1].toLowerCase();
      const redundantClass = semanticTagMatch[2];
      if (redundantClass.toLowerCase().includes(tag)) {
        issues.push({
          code: "ERR_SEMANTIC_TAG_REDUNDANT",
          file: filename,
          line: lineNum,
          rule: "semantic_tag_clean",
          severity: "warning",
          message: `Found tag-duplicating class \`.${redundantClass}\` on \`<${tag}>\`. Standard Architecture: Rely on native semantic HTML and component-scoped CSS. Do not duplicate the tag name in class attributes (e.g. use \`<nav>\` directly instead of \`<nav class="sidebar-nav">\`).`,
          doc: "https://stnd.build/manual/diagnostic/semantic-tag-redundant",
          repair: {
            problem: `Class ".${redundantClass}" duplicates semantic HTML tag <${tag}>.`,
            solution: `Remove the redundant class and style <${tag}> directly in component scoped <style>.`,
            bad: `<${tag} class="${redundantClass}">`,
            good: `<${tag}>`
          }
        });
      }
    }

    // 11. Single Source of Truth per Element: Do not mix utility layout classes and inline layout styles
    if (/class=["'][^"']*\b(flex|grid|grid-\d+|items-|justify-|gap-)[^"']*["'][^>]*style=["'][^"']*(?:display|gap|align-items|justify-content):/i.test(line)) {
      issues.push({
        code: "ERR_HYBRID_ELEMENT_STYLING",
        file: filename,
        line: lineNum,
        rule: "single_source_of_truth",
        severity: "warning",
        message: `Found element mixing utility layout classes with inline layout styles. Standard Convention: Single Source of Truth per Element (either 100% utility classes in HTML, or 100% scoped CSS in <style> without utility classes).`,
        doc: "https://stnd.build/manual/diagnostic/hybrid-element-styling",
        repair: {
          problem: "Element layout is split across HTML classes and inline styles.",
          solution: "Pick ONE styling source: Mode A (100% utility classes) or Mode B (100% scoped CSS).",
          options: [
            { mode: "Mode A", action: "Remove inline layout styles and use framework utility classes exclusively." },
            { mode: "Mode B", action: "Remove utility classes from the element and declare full layout in scoped <style>." }
          ]
        }
      });
    }
  });

  return issues;
}
