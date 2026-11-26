"use strict";

const {
  KNOWN_TOKENS,
  TOKEN_GROUPS,
  RAW_SANITIZER_MAP,
} = require("../../../constants");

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

  _renderTokenGroups(container, file, fm) {
    for (const group of TOKEN_GROUPS) {
      const details = container.createEl("details", {
        cls: "stnd-panel-group stnd-panel-token-group",
      });
      details.createEl("summary", { text: group.title });

      const list = details.createEl("div", { cls: "stnd-panel-fields" });

      for (const key of group.keys) {
        const type = this._getTokenFieldType(key);
        const def = group.defaults?.[key];
        const placeholder = def ? String(def).replace(/^["']|["']$/g, "") : "";
        const step =
          key.includes("line-height") || key.includes("margin")
            ? "0.05"
            : key.includes("weight")
              ? "50"
              : "1";

        this._renderField(list, file, fm, {
          key,
          label: this._humanizeTokenKey(key),
          type,
          placeholder,
          step,
        });
      }
    }
  },

  _renderDesignSection(container, file, fm) {
    const hasTokens = Object.keys(fm).some(
      (key) =>
        KNOWN_TOKENS.has(key) ||
        key.startsWith("stnd-") ||
        key.startsWith("stnd_"),
    );

    const { body } = this._createCollapsibleSection(container, "design", "Design", {
      badge: hasTokens ? "Custom" : null,
    });

    // 1. Hyphe AI Design Button + Reset
    this._renderAIGenerate(body, file, fm);

    // 2. Token Groups
    this._renderTokenGroups(body, file, fm);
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
        colorInput.value = hex || "#000000";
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
    return null;
  },
};
