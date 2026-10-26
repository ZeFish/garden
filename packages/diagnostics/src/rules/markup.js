import { issue } from "../issue.js";

/**
 * 1. Check markup and style rules (.astro, .svelte, .html)
 */
export function lintMarkupContent(content, relativePath = "inline") {
  const lines = content.split("\n");
  const issues = [];

  lines.forEach((line, index) => {
    const lineNum = index + 1;
    const trimmed = line.trim();

    // Skip comments
    if (trimmed.startsWith("<!--") || trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      return;
    }

    // 1. Semantic Tag Redundant (ERR_SEMANTIC_TAG_REDUNDANT)
    const tagMatch = line.match(/<(header|footer|nav|aside|dialog|main)\b[^>]*class=["']([^"']+)["']/i);
    if (tagMatch) {
      const tag = tagMatch[1].toLowerCase();
      const classes = tagMatch[2].split(/\s+/);
      const redundant = classes.find(c => c.toLowerCase().includes(tag));
      if (redundant) {
        issues.push(issue("ERR_SEMANTIC_TAG_REDUNDANT", {
          file: relativePath,
          line: lineNum,
          tag,
          class: redundant,
          snippet: trimmed,
          message: `Found tag-duplicating class ".${redundant}" on <${tag}>.`,
          repair: {
            problem: `Class ".${redundant}" duplicates native semantic HTML tag <${tag}>.`,
            solution: `Remove class ".${redundant}". Target <${tag}> directly in scoped <style> or use intention classes.`,
            bad: `<${tag} class="${redundant}">`,
            good: `<${tag}>`
          }
        }));
      }
    }

    // 2. Hybrid Element Styling (ERR_HYBRID_ELEMENT_STYLING)
    if (/class=["'][^"']*\b(flex|grid|grid-\d+|items-|justify-|gap-)[^"']*["'][^>]*style=["'][^"']*(?:display|gap|align-items|justify-content):/i.test(line)) {
      issues.push(issue("ERR_HYBRID_ELEMENT_STYLING", {
        file: relativePath,
        line: lineNum,
        snippet: trimmed,
        message: `Element mixes framework utility layout classes with inline layout styles.`,
        repair: {
          problem: "Element layout is split across HTML utility classes and inline layout styles.",
          solution: "Choose Mode A (100% utility classes) or Mode B (100% scoped CSS with all utility classes removed).",
          options: [
            {
              mode: "Mode A (100% utility classes)",
              action: "Remove inline layout styles and use framework utilities exclusively in HTML."
            },
            {
              mode: "Mode B (100% scoped CSS)",
              action: "Remove layout utility classes from the element and declare full layout in component scoped <style>."
            }
          ]
        }
      }));
    }

    // 3. External CDN Dependencies (ERR_EXTERNAL_CDN) - skip public demo assets
    if (!relativePath.includes("/public/")) {
      const cdnMatch = line.match(/<(?:script|link)\b[^>]*(?:src|href)=["'](https?:\/\/(?:cdn\.|unpkg\.|cdnjs\.|jsdelivr\.|fonts\.googleapis)[^"']+)["']/i);
      if (cdnMatch) {
        issues.push(issue("ERR_EXTERNAL_CDN", {
          file: relativePath,
          line: lineNum,
          snippet: trimmed,
          message: `Found external third-party CDN reference (${cdnMatch[1]}).`,
          repair: {
            problem: `External CDN dependencies compromise privacy, security, and offline resilience.`,
            solution: `Self-host the asset or use framework packages (@stnd/fonts, @stnd/icon, or npm imports).`,
            bad: trimmed,
            good: `// Self-host asset or install via pnpm`
          }
        }));
      }
    }
  });

  return issues;
}

/**
 * 2. Check rhythm conformance (No arbitrary decimal multipliers on --space)
 */
export function lintRhythmConformance(content, relativePath = "inline") {
  const lines = content.split("\n");
  const issues = [];

  lines.forEach((line, index) => {
    const lineNum = index + 1;
    const trimmed = line.trim();

    // Skip comments
    if (trimmed.startsWith("/*") || trimmed.startsWith("*") || trimmed.startsWith("//")) {
      return;
    }

    // Detect arbitrary decimal multiplier on var(--space) or var(--space-N)
    // Matches: calc(var(--space) * 1.45), calc(0.85 * var(--space)), calc(var(--space-2) * 1.5), etc.
    const rhythmMatch = line.match(/calc\([^)]*(?:var\(--space(?:-[0-9]+)?\)\s*\*\s*([0-9]*\.[0-9]+)|([0-9]*\.[0-9]+)\s*\*\s*var\(--space(?:-[0-9]+)?\))[^)]*\)/i);
    if (rhythmMatch) {
      const multiplier = rhythmMatch[1] || rhythmMatch[2];
      issues.push(issue("ERR_ARBITRARY_RHYTHM_MULTIPLIER", {
        file: relativePath,
        line: lineNum,
        snippet: trimmed,
        message: `Found arbitrary decimal multiplier "${multiplier}" on "var(--space)". Use canonical rhythm tokens (--space-half, --trim, --space-d*) instead of floating-point multipliers.`,
        repair: {
          problem: `Multiplying "var(--space)" by decimal "${multiplier}" creates an off-grid interval that breaks vertical rhythm and misaligns borders.`,
          solution: `Compose canonical rhythm steps: calc(var(--space) + var(--space-half)), calc(var(--space) + var(--trim)), or var(--space-d*).`,
          bad: rhythmMatch[0],
          good: `calc(var(--space) + var(--space-half))`
        }
      }));
    }
  });

  return issues;
}
