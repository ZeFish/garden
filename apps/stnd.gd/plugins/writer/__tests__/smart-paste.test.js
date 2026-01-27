/**
 * Tests for Smart Paste Extension
 * "The Magic Paste" - URL paste over selected text creates markdown links
 */

import { describe, it, expect } from "vitest";
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { smartPasteExtension } from "../smart-paste.js";

describe("Smart Paste Extension", () => {
  /**
   * Helper function to create an editor with smart paste
   */
  function createEditor(doc = "", selection = { anchor: 0, head: 0 }) {
    const container = document.createElement("div");
    const view = new EditorView({
      state: EditorState.create({
        doc,
        selection,
        extensions: [smartPasteExtension],
      }),
      parent: container,
    });
    return view;
  }

  /**
   * Helper to simulate paste event with proper clipboard data.
   * 
   * Note: We access the extension's paste handler directly for testing.
   * This is acceptable in unit tests where we're verifying the handler logic
   * rather than the full CodeMirror event dispatch system.
   */
  function simulatePaste(view, text) {
    // Get the paste handler from the extension's domEventHandlers
    const handlers = smartPasteExtension.domEventHandlers;
    if (!handlers || typeof handlers.paste !== 'function') {
      throw new Error('smartPasteExtension does not expose a paste handler');
    }
    
    // Create a mock clipboard event
    const clipboardData = {
      getData: (format) => (format === "text/plain" ? text : null),
    };
    
    const event = {
      clipboardData,
      preventDefault: function() {
        this.defaultPrevented = true;
      },
      defaultPrevented: false,
    };

    const handled = handlers.paste(event, view);
    return { handled, event };
  }

  describe("URL Detection", () => {
    it("should detect https URLs", () => {
      const view = createEditor("Standard Garden", { anchor: 0, head: 15 });
      const { handled } = simulatePaste(view, "https://standard.garden");

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe(
        "[Standard Garden](https://standard.garden)",
      );
    });

    it("should detect http URLs", () => {
      const view = createEditor("Example Site", { anchor: 0, head: 12 });
      const { handled } = simulatePaste(view, "http://example.com");

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe(
        "[Example Site](http://example.com)",
      );
    });

    it("should detect www URLs and normalize them", () => {
      const view = createEditor("GitHub", { anchor: 0, head: 6 });
      const { handled } = simulatePaste(view, "www.github.com");

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe("[GitHub](https://www.github.com)");
    });

    it("should detect bare domain URLs and normalize them", () => {
      const view = createEditor("My Site", { anchor: 0, head: 7 });
      const { handled } = simulatePaste(view, "example.com");

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe("[My Site](https://example.com)");
    });

    it("should handle URLs with paths", () => {
      const view = createEditor("Repository", { anchor: 0, head: 10 });
      const { handled } = simulatePaste(
        view,
        "https://github.com/zefish/standard-garden",
      );

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe(
        "[Repository](https://github.com/zefish/standard-garden)",
      );
    });
  });

  describe("Non-URL Text", () => {
    it("should not transform plain text paste", () => {
      const view = createEditor("Standard Garden", { anchor: 0, head: 15 });
      const { handled } = simulatePaste(view, "not a url");

      expect(handled).toBe(false);
    });

    it("should not transform incomplete URLs", () => {
      const view = createEditor("Test", { anchor: 0, head: 4 });
      const { handled } = simulatePaste(view, "just-text-with-dash");

      expect(handled).toBe(false);
    });
  });

  describe("Selection Requirements", () => {
    it("should not transform when no text is selected", () => {
      const view = createEditor("Standard Garden", { anchor: 0, head: 0 });
      const { handled } = simulatePaste(view, "https://standard.garden");

      expect(handled).toBe(false);
    });

    it("should work with partial selection", () => {
      const view = createEditor("Visit Standard Garden here", {
        anchor: 6,
        head: 21,
      });
      const { handled } = simulatePaste(view, "https://standard.garden");

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe(
        "Visit [Standard Garden](https://standard.garden) here",
      );
    });
  });

  describe("Edge Cases", () => {
    it("should handle whitespace in URLs", () => {
      const view = createEditor("Link", { anchor: 0, head: 4 });
      const { handled } = simulatePaste(
        view,
        "  https://example.com  \n",
      );

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe("[Link](https://example.com)");
    });

    it("should handle special characters in selected text", () => {
      const view = createEditor("Standard's Garden (v2)", {
        anchor: 0,
        head: 22,
      });
      const { handled } = simulatePaste(view, "https://standard.garden");

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe(
        "[Standard's Garden (v2)](https://standard.garden)",
      );
    });

    it("should escape square brackets in selected text", () => {
      const view = createEditor("Example [citation]", {
        anchor: 0,
        head: 18,
      });
      const { handled } = simulatePaste(view, "https://example.com");

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe(
        "[Example \\[citation\\]](https://example.com)",
      );
    });

    it("should escape multiple special characters in selected text", () => {
      const view = createEditor("Example [1] (2018)", {
        anchor: 0,
        head: 18,
      });
      const { handled } = simulatePaste(view, "https://example.com");

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe(
        "[Example \\[1\\] (2018)](https://example.com)",
      );
    });

    it("should escape parentheses in URLs", () => {
      const view = createEditor("Wikipedia", {
        anchor: 0,
        head: 9,
      });
      const { handled } = simulatePaste(view, "https://example.com/page_(section)");

      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe(
        "[Wikipedia](https://example.com/page_%28section%29)",
      );
    });

    it("should handle empty clipboard", () => {
      const view = createEditor("Text", { anchor: 0, head: 4 });
      const { handled } = simulatePaste(view, "");

      expect(handled).toBe(false);
    });
  });

  describe("URL Normalization", () => {
    it("should add https:// to bare domains", () => {
      const view = createEditor("Site", { anchor: 0, head: 4 });
      simulatePaste(view, "example.com");

      expect(view.state.doc.toString()).toContain("https://example.com");
    });

    it("should not double-add protocol", () => {
      const view = createEditor("Site", { anchor: 0, head: 4 });
      simulatePaste(view, "https://example.com");

      expect(view.state.doc.toString()).toBe("[Site](https://example.com)");
      expect(view.state.doc.toString()).not.toContain("https://https://");
    });

    it("should preserve http:// when explicitly provided", () => {
      const view = createEditor("Site", { anchor: 0, head: 4 });
      simulatePaste(view, "http://example.com");

      expect(view.state.doc.toString()).toBe("[Site](http://example.com)");
    });
  });
});
