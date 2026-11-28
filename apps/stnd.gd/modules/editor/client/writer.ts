// @ts-nocheck
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import {
  placeholder,
  showTooltip,
  type Tooltip,
  keymap,
} from "@codemirror/view";
import { autocompletion } from "@codemirror/autocomplete";

import { modules as folios } from "virtual:stnd/modules-metadata";
import { isModuleAllowed } from "@modules/core/models/plugin-utils";

import { navigate } from "astro:transitions/client";

// Import the Standard Editor system
import { editorPreset } from "@modules/editor/ui/codemirror";
import { imageUploadExtension } from "@modules/editor/ui/image-upload.js";
import { KNOWN_TOKENS_SET as KNOWN_TOKENS } from "@stnd/utils/theme-tokens";
// Load bubble icons resolved at build time by the Astro frontmatter.
const iconSvgData = JSON.parse(
  document.getElementById("writer-icons")?.textContent ?? "{}",
);

let editorView: EditorView | null = null;

function initEditor() {
  const user = (window as any).__INITIAL_USER__ || {
    tier: "anonymous",
  };

  const form = document.getElementById("editor-form") as HTMLFormElement;
  const contentInput = document.getElementById(
    "content-input",
  ) as HTMLTextAreaElement;
  const cmContainer = document.getElementById("cm-editor");

  if (
    !form ||
    !contentInput ||
    !cmContainer ||
    form.hasAttribute("data-initialized")
  )
    return;
  form.setAttribute("data-initialized", "true");

  if (!contentInput.value) {
    try {
      const rawDraft = sessionStorage.getItem("stnd:writer-draft");
      if (rawDraft) {
        sessionStorage.removeItem("stnd:writer-draft");
        const draft = JSON.parse(rawDraft);
        if (typeof draft?.content === "string") {
          contentInput.value = draft.content;
        }
      }
    } catch {
      // Ignore malformed draft
    }
  }

  // --- BUBBLE LOGIC ---
  // Icons are resolved at build time by the Astro frontmatter and injected
  // as JSON — no hardcoded SVG paths needed here.
  const iconSvgs = {
    bold: iconSvgData.bold ?? "",
    italic: iconSvgData.italic ?? "",
    link: iconSvgData.link ?? "",
    code: iconSvgData.code ?? "",
  };

  const selectionTooltip = (state: EditorState): Tooltip | null => {
    const { from, to } = state.selection.main;
    if (from === to) return null;
    return {
      pos: from,
      end: to,
      above: true,
      create: (view) => {
        const dom = document.createElement("div");
        dom.className = "editor__selection-bubble";
        const buttons = [
          { icon: iconSvgs.bold, action: "bold", label: "Bold" },
          {
            icon: iconSvgs.italic,
            action: "italic",
            label: "Italic",
          },
          { icon: iconSvgs.link, action: "link", label: "Link" },
          { icon: iconSvgs.code, action: "code", label: "Code" },
        ];
        buttons.forEach((btn) => {
          const b = document.createElement("button");
          b.type = "button";
          b.innerHTML = btn.icon;
          b.setAttribute("aria-label", btn.label);
          b.addEventListener("mousedown", (e) => {
            e.preventDefault();
            e.stopPropagation();
            applyFormatting(view, btn.action);
          });
          b.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
          });
          dom.appendChild(b);
        });
        return { dom };
      },
    };
  };

  function applyFormatting(view: EditorView, type: string) {
    const { from, to } = view.state.selection.main;
    const text = view.state.sliceDoc(from, to);
    let insert = text;
    let offset = 0;
    if (type === "bold") insert = `**${text}**`;
    if (type === "italic") insert = `*${text}*`;
    if (type === "code") insert = `\`${text}\``;
    if (type === "link") {
      insert = `[${text}](url)`;
      offset = -1;
    }
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + insert.length + offset },
    });
    view.focus();
  }

  // --- DESIGN SYNC ---
  const escapeKey = (k: string) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Updates frontmatter with canonical token names
  function updateFrontmatter(key: string, value: string) {
    const content = editorView?.state.doc.toString() || "";
    const fmMatch = content.match(/^---[\s\S]*?\n---/);

    if (fmMatch) {
      const inner = fmMatch[0];
      const keyRegex = new RegExp(`^${escapeKey(key)}:\\s*.*$`, "m");

      if (keyRegex.test(inner)) {
        const newInner = inner.replace(keyRegex, `${key}: ${value}`);
        editorView?.dispatch({
          changes: { from: 0, to: fmMatch[0].length, insert: newInner },
        });
      } else {
        const newInner = inner.replace(/\n---$/, `\n${key}: ${value}\n---`);
        editorView?.dispatch({
          changes: { from: 0, to: fmMatch[0].length, insert: newInner },
        });
      }
    } else {
      editorView?.dispatch({
        changes: { from: 0, to: 0, insert: `---\n${key}: ${value}\n---\n\n` },
      });
    }
  }

  syncToolbarToComputed();

  function loadFont(font: string) {
    // Check if font is already loaded
    const fontId = `google-font-${font.replace(/\s+/g, "-").toLowerCase()}`;
    if (document.getElementById(fontId)) {
      return; // Font already loaded
    }

    const link = document.createElement("link");
    link.id = fontId;
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${font.replace(/ /g, "+")}:wght@400;700;900&display=swap`;
    document.head.appendChild(link);
  }

  // --- THEME PRESET SELECT ---
  const CLASSICAL_IDS = new Set([
    "humanist",
    "international",
    "documentation",
    "editorial",
    "academic",
    "gallery",
  ]);
  const COMPANION_IDS = new Set(["forest", "eink"]);

  const allLoadedThemes = folios
    .filter((m) => m.meta?.type === "theme")
    .map((m) => ({ value: m.meta.themeId, label: m.meta.label }));

  const classicalList = allLoadedThemes.filter((t) =>
    CLASSICAL_IDS.has(t.value),
  );
  const companionList = allLoadedThemes.filter((t) =>
    COMPANION_IDS.has(t.value),
  );
  const otherList = allLoadedThemes
    .filter((t) => !CLASSICAL_IDS.has(t.value) && !COMPANION_IDS.has(t.value))
    .sort((a, b) => a.label.localeCompare(b.label));

  const themeSelect = document.getElementById(
    "select-theme",
  ) as HTMLSelectElement | null;
  if (themeSelect) {
    themeSelect.innerHTML = "";
    const defaultOpt = document.createElement("option");
    defaultOpt.value = "";
    defaultOpt.textContent = "Default (Auto)";
    themeSelect.appendChild(defaultOpt);

    if (classicalList.length > 0) {
      const groupClassical = document.createElement("optgroup");
      groupClassical.label = "Six Classical Temperaments";
      for (const t of classicalList) {
        const opt = document.createElement("option");
        opt.value = t.value;
        opt.textContent = t.label;
        groupClassical.appendChild(opt);
      }
      themeSelect.appendChild(groupClassical);
    }

    if (companionList.length > 0) {
      const groupCompanions = document.createElement("optgroup");
      groupCompanions.label = "Companions";
      for (const t of companionList) {
        const opt = document.createElement("option");
        opt.value = t.value;
        opt.textContent = t.label;
        groupCompanions.appendChild(opt);
      }
      themeSelect.appendChild(groupCompanions);
    }

    themeSelect.addEventListener("change", (e) => {
      const val = (e.target as HTMLSelectElement).value;
      if (val) {
        document.documentElement.setAttribute("data-theme", val);
      } else {
        document.documentElement.removeAttribute("data-theme");
      }
      updateFrontmatter("theme", val);
    });
  }

  /**
   * Unified Design Sync: Reads content, applies theme/variables to document,
   * and optionally updates toolbar controls to match.
   */
  function syncDesignFromContent(content: string, updateToolbar = true) {
    if (!content || typeof content !== "string") return;
    const fmMatch = content.match(/^---([\s\S]*?)\n---/);
    if (!fmMatch) return;

    // 1. Parse Frontmatter
    const frontmatter: Record<string, string> = {};
    const lines = fmMatch[1].split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      const m = trimmed.match(/^([^:]+):\s*(.*)$/);
      if (m) {
        frontmatter[m[1].trim()] = m[2].trim();
      }
    }

    // 2. Apply Theme Preset (data-theme)
    const themeVal = frontmatter.theme || "";
    if (themeVal) {
      document.documentElement.setAttribute("data-theme", themeVal);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }

    // 3. Apply Design Tokens (CSS Variables)
    Object.entries(frontmatter).forEach(([key, value]) => {
      if (KNOWN_TOKENS.has(key)) {
        const varName = `--${key}`;
        document.documentElement.style.setProperty(varName, value);
      }
    });

    // 4. Update Toolbar Controls
    if (updateToolbar) {
      // Theme Select
      if (themeSelect) themeSelect.value = themeVal;

      // Wait a frame for CSS variables to apply to document before reading computed styles
      requestAnimationFrame(() => {
        syncToolbarToComputed();
      });
    }
  }

  // Listeners for regular select dropdowns
  // Only wire controls that actually exist in the DOM for this toolbar
  ["optical-ratio", "density", "prose-width"].forEach((id) => {
    document
      .getElementById(`select-${id}`)
      ?.addEventListener("change", (e) => {
        const val = (e.target as HTMLSelectElement).value;
        updateFrontmatter(id, val);
      });
  });

  // Listeners for Combobox components
  // Use delegated handling for `change` so client-loaded Svelte combo boxes
  // are always picked up even if they mount after this script runs.
  function handleDelegatedFontChange(e) {
    // The Combobox dispatches the event from its container element which includes the id.
    const target = e.target as HTMLElement | null;
    if (!target || typeof e !== "object") return;
    const detail = (e as CustomEvent<{ value: string }>).detail;
    if (!detail || !detail.value) return;
    // Expected container id: select-font-header or select-font-body
    const containerId =
      target.id || (target.getAttribute && target.getAttribute("id"));
    if (
      !containerId ||
      (!containerId.startsWith("select-font-header") &&
        !containerId.startsWith("select-font-body"))
    )
      return;

    const key = containerId.replace(/^select-/, ""); // yields 'font-header' or 'font-body'
    const val = detail.value;
    loadFont(val);
    updateFrontmatter(key, val);
  }
  // Delegated listener on document (bubbles)
  document.addEventListener("change", handleDelegatedFontChange);

  // Also attach directly to any elements already present (no-op if absent)
  ["font-header", "font-body"].forEach((id) => {
    document
      .getElementById(`select-${id}`)
      ?.addEventListener("fontchange", (e) => {
        const val = (e as CustomEvent<{ value: string }>).detail.value;
        loadFont(val);
        updateFrontmatter(id, val);
      });
  });

  // Color picker wiring — delegated + initial preview sync
  function handleColorInput(e) {
    const target = e.target as HTMLInputElement | null;
    if (
      !target ||
      target.tagName.toLowerCase() !== "input" ||
      target.type !== "color"
    )
      return;
    const val = target.value;
    const mode = document.documentElement.getAttribute("data-color-mode");
    const isDark =
      mode === "dark" ||
      (mode !== "light" &&
        window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    if (target.id === "color-foreground") {
      const preview = document.getElementById("color-foreground-preview");
      if (preview) preview.style.backgroundColor = val;
      updateFrontmatter(
        isDark ? "color-dark-foreground" : "color-light-foreground",
        val,
      );
    } else if (target.id === "color-background") {
      const preview = document.getElementById("color-background-preview");
      if (preview) preview.style.backgroundColor = val;
      updateFrontmatter(
        isDark ? "color-dark-background" : "color-light-background",
        val,
      );
    }
  }
  // Use delegated input listener so late-mounted inputs are handled
  document.addEventListener("input", handleColorInput);

  function syncToolbarToComputed() {
    const rootStyles = getComputedStyle(document.documentElement);

    function cssVar(name: string): string {
      return rootStyles.getPropertyValue(name).trim();
    }

    // Helper: convert any CSS color to a hex value for <input type="color">
    function toHex(cssColor: string): string | null {
      if (!cssColor) return null;
      // Already hex
      if (/^#[0-9a-f]{6}$/i.test(cssColor)) return cssColor;
      // Use a temporary element to resolve computed color
      const tmp = document.createElement("div");
      tmp.style.color = cssColor;
      tmp.style.display = "none";
      document.body.appendChild(tmp);
      const resolved = getComputedStyle(tmp).color;
      document.body.removeChild(tmp);
      const m = resolved.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return null;
      const hex =
        "#" +
        [m[1], m[2], m[3]]
          .map((c) => Number(c).toString(16).padStart(2, "0"))
          .join("");
      return hex;
    }

    // Sync ratio select
    const ratioVal = cssVar("--optical-ratio");
    if (ratioVal) {
      const ratioSelect = document.getElementById(
        "select-optical-ratio",
      ) as HTMLSelectElement | null;
      if (ratioSelect) {
        // Find closest matching option
        const opts = Array.from(ratioSelect.options);
        const numVal = parseFloat(ratioVal);
        const match = opts.find(
          (o) => Math.abs(parseFloat(o.value) - numVal) < 0.005,
        );
        if (match) ratioSelect.value = match.value;
      }
    }

    // Sync density (line-height) select
    const densityVal = cssVar("--density") || cssVar("--line-height");
    if (densityVal) {
      const densitySelect = document.getElementById(
        "select-density",
      ) as HTMLSelectElement | null;
      if (densitySelect) {
        const opts = Array.from(densitySelect.options);
        const numVal = parseFloat(densityVal);
        if (!Number.isNaN(numVal)) {
          const match = opts.reduce((best, o) =>
            Math.abs(parseFloat(o.value) - numVal) <
            Math.abs(parseFloat(best.value) - numVal)
              ? o
              : best,
          );
          if (match) densitySelect.value = match.value;
        }
      }
    }

    // Sync measure select
    const measureVal = cssVar("--prose-width") || cssVar("--line-width");
    if (measureVal) {
      const measureSelect = document.getElementById(
        "select-prose-width",
      ) as HTMLSelectElement | null;
      if (measureSelect) {
        const opts = Array.from(measureSelect.options);
        const match = opts.find((o) => o.value === measureVal);
        if (match) measureSelect.value = match.value;
      }
    }

    // Sync color inputs + previews from computed page tokens
    const fgHex = toHex(cssVar("--color-foreground"));
    const foregroundInput = document.getElementById(
      "color-foreground",
    ) as HTMLInputElement | null;
    if (foregroundInput && fgHex) {
      foregroundInput.value = fgHex;
    }
    const fgPreview = document.getElementById("color-foreground-preview");
    if (fgPreview)
      fgPreview.style.backgroundColor = foregroundInput?.value || "";

    const bgHex = toHex(cssVar("--color-background"));
    const backgroundInput = document.getElementById(
      "color-background",
    ) as HTMLInputElement | null;
    if (backgroundInput && bgHex) {
      backgroundInput.value = bgHex;
    }
    const bgPreview = document.getElementById("color-background-preview");
    if (bgPreview)
      bgPreview.style.backgroundColor = backgroundInput?.value || "";

    // Sync Combobox components by dispatching initial values
    // Combobox reads its `value` prop on mount, but if already mounted
    // we update via a custom event. The font family string from CSS may include
    // fallbacks ("Inter", system-ui, …) — extract the first family.
    function primaryFont(cssFont: string): string {
      if (!cssFont) return "";
      const first = cssFont
        .split(",")[0]
        .trim()
        .replace(/^["']|["']$/g, "");
      return first;
    }

    const headerFont = primaryFont(cssVar("--font-header"));
    const bodyFont = primaryFont(cssVar("--font-text"));

    if (headerFont) {
      const headerEl = document.getElementById("select-font-header");
      if (headerEl) {
        headerEl.setAttribute("data-initial-value", headerFont);
        headerEl.dispatchEvent(
          new CustomEvent("setvalue", { detail: { value: headerFont } }),
        );
      }
    }
    if (bodyFont) {
      const bodyEl = document.getElementById("select-font-body");
      if (bodyEl) {
        bodyEl.setAttribute("data-initial-value", bodyFont);
        bodyEl.dispatchEvent(
          new CustomEvent("setvalue", { detail: { value: bodyFont } }),
        );
      }
    }
  }

  // --- SUBMIT LOGIC ---
  form.onsubmit = async (e) => {
    e.preventDefault();

    // Normalize route-style slug passed via data-slug attribute so server-side lookup
    // (which expects either a plain slug or a nano_id) receives a usable identifier.
    // Possible incoming forms:
    //  - "a/nanoId"        -> anonymous note (use nanoId)
    //  - "@username/slug"  -> user-scoped note (use the slug part)
    //  - "username/slug"   -> legacy (use second segment)
    //  - "slug"            -> already correct
    const rawNoteId =
      form.getAttribute("data-note-id") ||
      form.getAttribute("data-slug") ||
      form.getAttribute("data-public-slug") ||
      null;
    const normalizeNoteId = (raw) => {
      if (!raw) return null;
      const s = String(raw).trim();
      if (s.startsWith("a/")) {
        const parts = s.split("/");
        return parts[1] || parts[0];
      } else if (s.startsWith("@")) {
        const parts = s.split("/");
        // if just "/@username" there's no note identifier
        if (parts.length === 1) return null;
        return parts.slice(1).join("/");
      } else if (s.includes("/")) {
        const parts = s.split("/");
        return parts[1] || parts[0];
      } else {
        return s;
      }
    };
    const noteId = normalizeNoteId(rawNoteId);

    const noteData = {
      content: contentInput.value,
    };

    try {
      if (import.meta.env.DEV)
        console.debug("[Writer] submit start", { noteId });

      // Ensure astro actions are available on the client-side before calling them.
      const { actions } = await import("astro:actions");

      let actionResult;
      if (noteId) {
        // Use normalized noteId for update requests so the server can resolve the note
        actionResult = await actions.updateNote({
          slug: noteId,
          content: contentInput.value,
        });
      } else {
        actionResult = await actions.createNote(noteData);
      }

      const { data, error } = actionResult ?? {};

      if (import.meta.env.DEV)
        console.debug("[Writer] action result received", {
          data,
          error,
        });

      if (error) {
        // If authentication/authorization issue, show toast only (do not auto-open gate)
        if (error.code === "auth_required" || error.code === "unauthorized") {
          window.toast(
            error.message || "Authentication required",
            "error",
            5000,
            {
              label: "Sign in",
              view: "::login",
            },
          );
          return;
        }

        throw new Error(error.message || "Failed to save");
      }

      if (data?.success !== false) {
        window.toast(noteId ? "Plant updated" : "Note planted!", "success");

        let targetUrl =
          data?.url ||
          (data?.note && (data.note.url?.canonical || data.note.url)) ||
          null;

        const resolvedNoteId =
          data?.newSlug ||
          data?.slug ||
          (data?.note && (data.note.nano_id || data.note.slug)) ||
          data?.noteId ||
          noteId;
        if (resolvedNoteId) {
          form.setAttribute("data-note-id", resolvedNoteId);
        }

        const resolvedPublicSlug =
          data?.newSlug ||
          data?.slug ||
          (data?.note && (data.note.slug || data.note.nano_id)) ||
          noteId;
        if (resolvedPublicSlug) {
          form.setAttribute("data-public-slug", resolvedPublicSlug);
        }

        // If this is a new anonymous note, add welcome parameter
        if (!noteId && !data?.isAuthenticated && targetUrl) {
          const url = new URL(targetUrl, window.location.origin);
          url.searchParams.set("welcome", "true");
          targetUrl = url.pathname + url.search;
        }

        if (targetUrl) {
          if (import.meta.env.DEV) console.time("[Writer] navigate");
          navigate(targetUrl);
          if (import.meta.env.DEV) console.timeEnd("[Writer] navigate");
        } else {
          window.toast("Failed to resolve note URL", "error");
        }
      } else {
        window.toast(data?.error || "Failed to plant", "error");
      }
    } catch (err) {
      console.error("Save Error:", err);
      window.toast("Network error", "error");
    }
  };

  // --- INIT STATE with Standard Editor ---
  // Track whether the editor content has changed since load
  let isDirty = false;

  function submitForm() {
    try {
      if (typeof form.requestSubmit === "function") {
        form.requestSubmit();
      } else {
        const ev = new Event("submit", { cancelable: true });
        form.dispatchEvent(ev);
      }
    } catch (err) {
      console.error("submitForm error:", err);
    }
    return true;
  }

  function computePublicTarget(raw) {
    if (!raw) return "/";
    const s = String(raw).trim();
    // If the route already includes a leading slash-style parts, return as-is
    if (s.startsWith("/")) return s;
    // Keep /a/nanoId and /@username/slug forms
    if (s.startsWith("a/") || s.startsWith("@")) return `/${s}`;
    if (s.includes("/")) return `/${s}`;
    return `/${s}`;
  }

  function closeEditorKey() {
    const publicSlug =
      form.getAttribute("data-public-slug") ||
      form.getAttribute("data-note-id") ||
      noteId;

    // If nothing changed, simply navigate back to public path
    if (!isDirty) {
      const target = computePublicTarget(publicSlug);
      navigate(target);
      return true;
    }

    // Ask to save first
    const shouldSave = confirm(
      "You have unsaved changes. Save before closing?",
    );
    if (shouldSave) {
      submitForm();
    } else {
      const target = computePublicTarget(publicSlug);
      navigate(target);
    }

    return true;
  }

  // Expose the close function on the window object so the template can call it directly.
  // This is registered inside initEditor so it has access to form/slug/isDirty/submitForm context.
  if (typeof window !== "undefined") {
    window.standardWriterClose = closeEditorKey;
  }

  const editorKeymap = keymap.of([
    {
      key: "Mod-s",
      preventDefault: true,
      run: () => {
        submitForm();
        return true;
      },
    },
    {
      key: "Mod-Enter",
      preventDefault: true,
      run: () => {
        submitForm();
        return true;
      },
    },

    {
      key: "Escape",
      run: () => {
        // Simple back navigation - let browser handle it
        window.history.back();
        return true;
      },
    },
    {
      key: "Mod-e",
      run: () => {
        // Mod+E should act like Escape: attempt to close editor (with save prompt if dirty)
        closeEditorKey();
        return true;
      },
    },
  ]);

  const extensions = [
    ...editorPreset({
      frontmatterStyling: true,
      livePreview: true,
    }),
    placeholder(form?.dataset?.placeholder || "Start planting..."),
    imageUploadExtension,
    showTooltip.compute(["selection"], selectionTooltip),
    EditorView.updateListener.of((u) => {
      if (u.docChanged) {
        contentInput.value = u.state.doc.toString();
        // Apply tokens but don't force toolbar sync on every keystroke (perf)
        syncDesignFromContent(contentInput.value, false);
        isDirty = true;
      }
    }),
    editorKeymap,
  ];

  editorView = new EditorView({
    state: EditorState.create({
      doc: contentInput.value,
      extensions: [...extensions],
    }),
    parent: cmContainer,
  });

  (window as any).editorView = editorView;
  syncDesignFromContent(contentInput.value, true);

  // --- SMART FOCUS ---
  // Only autofocus if we are NOT on the homepage to prevent scrolling on landing
  if (window.location.pathname !== "/") {
    setTimeout(() => {
      editorView?.focus();
    }, 100);
  }
}

initEditor();
document.addEventListener("astro:page-load", initEditor);
