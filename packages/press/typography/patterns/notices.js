/**
 * Built-in ::patterns — Notices — inline alerts, callouts, toggles.
 *
 * Same shape an app uses for `press.patterns` in its index.module.js:
 * `name: { type, priority, handler }`.
 */
export default {
  // Legacy inline alerts
  note: {
    type: "inline",
    priority: 60,
    handler: (match) => {
      return `<aside class="note">${match.value}</aside>`;
    },
  },
  alert: {
    type: "inline",
    priority: 60,
    handler: (match) => {
      return `<div class="alert">${match.value}</div>`;
    },
  },
  warning: {
    type: "inline",
    priority: 60,
    handler: (match) => {
      return `<div class="alert warning">${match.value}</div>`;
    },
  },
  error: {
    type: "inline",
    priority: 60,
    handler: (match) => {
      return `<div class="alert error">${match.value}</div>`;
    },
  },
  success: {
    type: "inline",
    priority: 60,
    handler: (match) => {
      return `<div class="alert success">${match.value}</div>`;
    },
  },
  muted: {
    type: "inline",
    priority: 60,
    handler: (match) => {
      return `<p class="muted">${match.value}</p>`;
    },
  },
  subtle: {
    type: "inline",
    priority: 60,
    handler: (match) => {
      return `<p class="subtle">${match.value}</p>`;
    },
  },
  /**
   * Register Block Patterns
   * Multi-line containers with ::end delimiter
   */

  // Callout system (Obsidian-style)
  callout: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const args = String(match.args || "").trim();
      const content = String(match.content || "");

      // Parse args: [+-]? type
      const argsMatch = args.match(/^([+-])?\s*(.+)$/);
      if (!argsMatch) {
        return match.raw;
      }

      const [, fold, header] = argsMatch;
      const type = header.toLowerCase();
      const title = header.charAt(0).toUpperCase() + header.slice(1);
      const isCollapsible = fold === "+" || fold === "-";
      const isOpen = fold === "+";

      // Obsidian callout icons
      const icons = {
        note: "📝",
        tip: "💡",
        info: "ℹ️",
        warning: "⚠️",
        danger: "⚡",
        success: "✅",
        question: "❓",
        quote: "💬",
        abstract: "📋",
        bug: "🐛",
        example: "📄",
        failure: "❌",
        todo: "☑️",
      };

      const icon = icons[type] || icons.note;

      if (isCollapsible) {
        return `<details class="callout" data-callout="${type}"${isOpen ? " open" : ""}>
<summary class="callout-title">
<span class="callout-icon">${icon}</span>
<span class="callout-title-inner">${title}</span>
</summary>
<div class="callout-content">

${content}

</div>
</details>\n`;
      } else {
        return `<div class="callout" data-callout="${type}">
<div class="callout-title">
<span class="callout-icon">${icon}</span>
<span class="callout-title-inner">${title}</span>
</div>
<div class="callout-content">

${content}

</div>
</div>\n`;
      }
    },
  },
  // Toggle / Collapsible block
  toggle: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const title = String(match.args || "Détails").trim();
      return `<details class="toggle-block">
<summary>${title}</summary>
<div class="toggle-content">

${match.content}

</div>
</details>\n`;
    },
  },
};
