import { describe, it, expect } from "vitest";
import { countLinks, scriptMismatch, suspicionReasons } from "../suspicion";

const note = (content: string, lang = "en", visibility = "public") => ({ content, lang, visibility });
const account = (o: any = {}) => ({ ageDays: 5, notes: [note("A quiet note about gardens.")], hasApiKey: false, ...o });

describe("countLinks", () => {
  it("counts http and https links", () => {
    expect(countLinks("see https://a.test and http://b.test")).toBe(2);
    expect(countLinks(null)).toBe(0);
  });
});

describe("scriptMismatch", () => {
  it("flags Cyrillic text declared as English", () => {
    expect(scriptMismatch("Это текст на русском языке, который объявлен как английский.", "en")).toBe(true);
  });
  it("does not flag text in the declared script", () => {
    expect(scriptMismatch("This is an ordinary English paragraph about gardens.", "en")).toBe(false);
  });
  it("does not flag a Chinese note declared as Chinese", () => {
    expect(scriptMismatch("这是一个关于花园的普通笔记，内容完全正常。", "zh")).toBe(false);
  });
});

describe("suspicionReasons", () => {
  it("says nothing about an old account", () => {
    const old = account({ ageDays: 60, notes: [note("x https://a https://b https://c https://d")] });
    expect(suspicionReasons(old)).toEqual([]);
  });
  it("flags a new account with a link-heavy public note", () => {
    const r = suspicionReasons(account({ notes: [note("https://a https://b https://c https://d")] }));
    expect(r.join(" ")).toMatch(/links/);
  });
  it("flags an API key used for public notes within days of signing up", () => {
    const r = suspicionReasons(account({ hasApiKey: true, ageDays: 1 }));
    expect(r.join(" ")).toMatch(/API key/);
  });
  it("flags nothing for an ordinary new account", () => {
    expect(suspicionReasons(account({ ageDays: 2, notes: [note("Hello garden.", "en", "private")] }))).toEqual([]);
  });
});
