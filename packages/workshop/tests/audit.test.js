import { describe, expect, it, beforeEach } from "vitest";
import {
  baselineOffset,
  charsPerLine,
  classifyMeasure,
  columnEdges,
  isRunt,
  onColumns,
} from "../audit/checks.js";
import { LAYERS, debugGuidesOff, isGuideOn, setDebugGuide, setDebugLayer, isDebugLayerOn } from "../debug.js";

describe("the rules", () => {
  it("measures the distance to the nearest baseline line, signed", () => {
    expect(baselineOffset(48, 24)).toBe(0);
    expect(baselineOffset(51, 24)).toBe(3);
    expect(baselineOffset(45, 24)).toBe(-3);
    expect(baselineOffset(-3, 24)).toBe(-3);
    expect(baselineOffset(10, 0)).toBe(0);
  });

  it("finds the edges of columns and what lies on them", () => {
    const edges = columnEdges([100, 100, 100], 20, 10);
    expect(edges.starts).toEqual([10, 130, 250]);
    expect(edges.ends).toEqual([110, 230, 350]);
    expect(onColumns(130, 350, edges)).toBe(true); // columns 2 to 3
    expect(onColumns(130.5, 229.6, edges)).toBe(true); // within a pixel
    expect(onColumns(120, 230, edges)).toBe(false); // starts in a gutter
  });

  it("calls a line length ok from 45 to 75 characters", () => {
    expect(classifyMeasure(60)).toBe("ok");
    expect(classifyMeasure(45)).toBe("ok");
    expect(classifyMeasure(75)).toBe("ok");
    expect(classifyMeasure(80)).toBe("warn");
    expect(classifyMeasure(100)).toBe("bad");
    expect(classifyMeasure(40)).toBe("warn");
    expect(classifyMeasure(20)).toBe("low");
    expect(charsPerLine(600, 10)).toBe(60);
    expect(charsPerLine(600, 0)).toBe(0);
  });

  it("calls a last word on its own line a runt", () => {
    expect(isRunt(100, 124, 24)).toBe(true);
    expect(isRunt(100, 101, 24)).toBe(false); // same line, a pixel of slop
  });
});

describe("the guides", () => {
  beforeEach(() => {
    document.documentElement.className = "";
    document.documentElement.removeAttribute("data-debug-off");
    sessionStorage.clear();
  });

  it("lists each guide once, script-measured ones flagged", () => {
    const ids = LAYERS.map((layer) => layer.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(LAYERS.filter((layer) => layer.script).map((layer) => layer.id)).toEqual([
      "snap",
      "offgrid",
      "overflow",
      "measure",
      "runts",
      "tokens",
    ]);
  });

  it("has every guide on until it is muted, and remembers the muting", () => {
    expect(debugGuidesOff()).toEqual([]);
    setDebugGuide("type", false);
    setDebugGuide("margins", false);
    expect(document.documentElement.getAttribute("data-debug-off")).toBe("type margins");
    expect(isGuideOn("type")).toBe(false);
    expect(isGuideOn("rhythm")).toBe(true);
    expect(sessionStorage.getItem("stnd-debug-off")).toBe("type margins");
    setDebugGuide("type", true);
    expect(document.documentElement.getAttribute("data-debug-off")).toBe("margins");
    setDebugGuide("margins", true);
    expect(document.documentElement.hasAttribute("data-debug-off")).toBe(false);
  });

  it("ignores a guide that does not exist", () => {
    setDebugGuide("nope", false);
    expect(debugGuidesOff()).toEqual([]);
  });

  it("announces the layer with the muted guides", () => {
    const seen = [];
    const listener = (event) => seen.push(event.detail);
    window.addEventListener("stnd:debug-layer", listener);
    setDebugGuide("runts", false);
    window.removeEventListener("stnd:debug-layer", listener);
    expect(seen).toEqual([{ on: false, off: ["runts"] }]);
  });

  it("draws and removes the audit overlay with the layer", async () => {
    // The measuring half is a dynamic import: wait for it rather than for a fixed time.
    const until = async (done) => {
      for (let i = 0; i < 100 && !done(); i++) await new Promise((resolve) => setTimeout(resolve, 10));
    };
    setDebugLayer(true);
    expect(isDebugLayerOn()).toBe(true);
    await until(() => document.querySelector(".stnd-debug-audit"));
    expect(document.querySelector(".stnd-debug-audit")).not.toBeNull();
    setDebugLayer(false);
    await until(() => !document.querySelector(".stnd-debug-audit"));
    expect(document.querySelector(".stnd-debug-audit")).toBeNull();
  });
});

describe("the baseline rule", () => {
  it("measures trimmed text by its baseline and the rest by its top", async () => {
    const { snapEdge } = await import("../audit/checks.js");
    expect(snapEdge("trim-both")).toBe("bottom");
    expect(snapEdge("trim-end")).toBe("bottom");
    expect(snapEdge("none")).toBe("top");
    expect(snapEdge(undefined)).toBe("top");
  });
});
