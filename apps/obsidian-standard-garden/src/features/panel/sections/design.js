"use strict";

const { Notice } = require("obsidian");
const {
  KNOWN_TOKENS,
  RAW_SANITIZER_MAP,
} = require("../../../constants");
const { StndConfirmModal } = require("../../garden/modals/confirm-modal");

const BASE_DESIGN_FIELDS = [
  { key: "foreground", label: "foreground", type: "color" },
  { key: "background", label: "background", type: "color" },
  { key: "accent", label: "accent", type: "color" },
  { key: "font-text", label: "font-text", type: "text" },
  { key: "font-header", label: "font-header", type: "text" },
  { key: "font-monospace", label: "font-monospace", type: "text" },
  { key: "optical-ratio", label: "optical-ratio", type: "number", step: "0.05" },
];

module.exports = {
  _humanizeTokenKey(key) {
    const customLabels = {
      "font-text": "Body font",
      "font-header": "Heading font",
      "font-monospace": "Code font",
      "font-interface": "UI font",
      "font-weight": "Body weight",
      "font-weight-bold": "Bold weight",
      "font-header-weight": "Heading weight",
      "font-header-letter-spacing": "Letter spacing",
      "font-header-line-height": "Line height",
      "font-header-style": "Heading style",
      "density": "Density",
      "optical-ratio": "Optical ratio",
      "line-width": "Line width",
      "body-max-width": "Max width",
      "margin": "Base unit",
      "margin-block": "Block multiplier",
      "foreground": "Foreground",
      "background": "Background",
      "accent": "Accent",
    };
    if (customLabels[key]) return customLabels[key];

    const clean = key
      .replace(/^color-(light|dark)-/, "")
      .replace(/^color-/, "")
      .replace(/^font-/, "");
    return clean.charAt(0).toUpperCase() + clean.slice(1).replace(/-/g, " ");
  },

  _getTokenFieldType(key) {
    const sanitizer = RAW_SANITIZER_MAP?.get(key);
    if (
      sanitizer === "color" ||
      key.startsWith("color-") ||
      key === "accent" ||
      key === "foreground" ||
      key === "background"
    ) {
      return "color";
    }
    if (sanitizer === "number") {
      return "number";
    }
    return "text";
  },

  _getComputedDesignDefaults(container) {
    const defaults = {};
    if (typeof window === "undefined" || !container) return defaults;
    try {
      const target =
        document.querySelector(".workspace-leaf.mod-active .view-content") ||
        document.body;
      const cs = window.getComputedStyle(target);

      const probe = document.createElement("span");
      probe.style.display = "none";
      target.appendChild(probe);

      const resolveColor = (cssVar) => {
        probe.style.color = "";
        probe.style.color = cssVar;
        return this._toHex(window.getComputedStyle(probe).color);
      };

      const resolveFont = (cssVar, fallback) => {
        probe.style.fontFamily = "";
        probe.style.fontFamily = cssVar;
        const raw = window.getComputedStyle(probe).fontFamily || fallback || "";
        return raw.replace(/["']/g, "").split(",")[0]?.trim() || "";
      };

      defaults.foreground = resolveColor("var(--color-foreground, var(--text-normal))");
      defaults.background = resolveColor("var(--color-background, var(--background-primary))");
      defaults.accent = resolveColor("var(--color-accent, var(--interactive-accent))");
      defaults["font-text"] = resolveFont("var(--font-text)", cs.fontFamily);
      defaults["font-header"] = resolveFont("var(--font-header, var(--font-text))", cs.fontFamily);
      defaults["font-monospace"] = resolveFont("var(--font-monospace)", "monospace");
      defaults["optical-ratio"] =
        window.getComputedStyle(document.body).getPropertyValue("--ratio").trim() || "1.33";

      probe.remove();
    } catch (_) {
      // Fallback gracefully if DOM probe fails
    }
    return defaults;
  },

  _renderDesignSection(container, file, fm) {
    if (!this.plugin?.settings?.enableDesignSystem) return;

    const hasTokens = Object.keys(fm).some(
      (key) =>
        KNOWN_TOKENS.has(key) ||
        key.startsWith("stnd-") ||
        key.startsWith("stnd_"),
    );

    const { body } = this._createCollapsibleSection(container, "design", "Design", {
      badge: hasTokens ? "Custom" : null,
    });

    const computedDefaults = this._getComputedDesignDefaults(body);
    const list = body.createEl("div", { cls: "stnd-panel-fields" });
    for (const field of BASE_DESIGN_FIELDS) {
      this._renderField(list, file, fm, {
        ...field,
        placeholder: computedDefaults[field.key] || field.placeholder || "",
      });
    }

    if (hasTokens) {
      const footer = body.createEl("div", { cls: "stnd-panel-design-reset" });
      const resetBtn = footer.createEl("button", {
        cls: "stnd-panel-link-btn",
        text: "Reset design tokens",
      });
      resetBtn.addEventListener("click", () => {
        new StndConfirmModal(
          this.plugin.app,
          `Remove all design tokens from "${file.basename}"?\n\nThis will delete fonts, colors, rhythm and layout tokens from frontmatter.`,
          "Reset",
          async () => {
            let removed = 0;
            await this.plugin.app.fileManager.processFrontMatter(file, (f) => {
              for (const key of Object.keys(f)) {
                if (
                  !key.startsWith("garden-") &&
                  !key.startsWith("garden_") &&
                  (KNOWN_TOKENS.has(key) ||
                    key.startsWith("stnd-") ||
                    key.startsWith("stnd_"))
                ) {
                  delete f[key];
                  removed++;
                }
              }
            });
            new Notice(
              removed > 0
                ? `Cleared ${removed} design token${removed > 1 ? "s" : ""}.`
                : "No design tokens found.",
            );
            this.plugin.design?.updateBodyClasses();
            this.render();
          },
          () => {},
        ).open();
      });
    }
  },

  // ── Individual Field Renderers ────────────────────────────────────────

  _renderField(parent, file, fm, field) {
    const row = parent.createEl("div", { cls: "stnd-panel-field" });
    row.createEl("label", { text: field.label, cls: "stnd-panel-field-label" });

    const current = fm[field.key];

    switch (field.type) {
      case "text": {
        const input = row.createEl("input", {
          cls: "stnd-panel-input",
          type: "text",
        });
        input.placeholder = field.placeholder || "";
        input.value = current ?? "";
        input.addEventListener("input", () => {
          this._setFrontmatter(file, field.key, input.value || null);
        });
        break;
      }
      case "number": {
        const input = row.createEl("input", {
          cls: "stnd-panel-input",
          type: "number",
        });
        input.placeholder = field.placeholder || "";
        input.step = field.step || "1";
        input.value = current ?? "";
        input.addEventListener("input", () => {
          const v = input.value === "" ? null : Number(input.value);
          this._setFrontmatter(file, field.key, v);
        });
        break;
      }
      case "toggle": {
        const isEnabled =
          current !== undefined
            ? Boolean(current && current !== "false")
            : (field.default ?? false);
        const toggle = row.createEl("div", {
          cls: "checkbox-container" + (isEnabled ? " is-enabled" : ""),
        });
        toggle.addEventListener("click", () => {
          const next = !toggle.hasClass("is-enabled");
          toggle.toggleClass("is-enabled", next);
          this._setFrontmatter(file, field.key, next);
        });
        break;
      }
      case "dropdown": {
        const select = row.createEl("select", {
          cls: "dropdown stnd-panel-select",
        });
        for (const opt of field.options) {
          const el = select.createEl("option", {
            text: opt || "—",
            value: opt,
          });
          if ((current ?? "") === opt) el.selected = true;
        }
        select.addEventListener("change", () => {
          this._setFrontmatter(file, field.key, select.value || null);
        });
        break;
      }
      case "color": {
        const wrapper = row.createEl("div", { cls: "stnd-panel-color-wrap" });
        const colorInput = wrapper.createEl("input", {
          type: "color",
          cls: "stnd-panel-color",
        });
        const textInput = wrapper.createEl("input", {
          type: "text",
          cls: "stnd-panel-input stnd-panel-color-text",
        });
        textInput.placeholder = field.placeholder || "#000000";

        const raw = current ?? "";
        const hex = this._toHex(raw);
        const fallbackHex = this._toHex(field.placeholder);
        colorInput.value = hex || fallbackHex || "#000000";
        textInput.value = raw;

        colorInput.addEventListener("input", () => {
          textInput.value = colorInput.value;
          this._setFrontmatter(file, field.key, colorInput.value);
        });
        textInput.addEventListener("input", () => {
          const h = this._toHex(textInput.value);
          if (h) colorInput.value = h;
          this._setFrontmatter(file, field.key, textInput.value || null);
        });
        break;
      }
    }
  },

  _toHex(value) {
    if (!value) return null;
    const s = String(value)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (/^#[0-9a-f]{6}$/i.test(s)) return s;
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    }
    const rgb = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) {
      const toHexByte = (n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0");
      return `#${toHexByte(rgb[1])}${toHexByte(rgb[2])}${toHexByte(rgb[3])}`;
    }
    return null;
  },
};
