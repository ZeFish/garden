import { describe, it, expect, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  discoverThemeMarkdownEntries,
  compileThemeMarkdownToScss,
  isThemeScssStale,
} from "./theme-watch.js";

const tmpDirs = [];

function makeTmpDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stnd-theme-watch-"));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length) {
    fs.rmSync(tmpDirs.pop(), { recursive: true, force: true });
  }
});

describe("theme-watch", () => {
  it("discovers only sibling <name>.md files with type: theme", () => {
    const dir = makeTmpDir();
    const themeDir = path.join(dir, "brand");
    const docDir = path.join(dir, "notes");
    fs.mkdirSync(themeDir);
    fs.mkdirSync(docDir);

    const themeScss = path.join(themeDir, "brand.scss");
    const themeMd = path.join(themeDir, "brand.md");
    fs.writeFileSync(themeScss, "");
    fs.writeFileSync(
      themeMd,
      `---\ntype: theme\ntheme: brand\ncolor-light-background: "#faf8f5"\n---\n`,
    );

    const docScss = path.join(docDir, "notes.scss");
    const docMd = path.join(docDir, "notes.md");
    fs.writeFileSync(docScss, "");
    fs.writeFileSync(docMd, `---\ntype: note\ntitle: Not a theme\n---\n`);

    const entries = discoverThemeMarkdownEntries([themeScss, docScss, themeScss]);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      name: "brand",
      mdPath: path.resolve(themeMd),
      scssPath: path.resolve(themeScss),
    });
  });

  it("compiles standalone <name>.md to <name>.scss cleanly", () => {
    const dir = makeTmpDir();
    const mdPath = path.join(dir, "custom.md");
    const scssPath = path.join(dir, "custom.scss");

    fs.writeFileSync(
      mdPath,
      [
        "---",
        "type: theme",
        "theme: custom",
        'color-light-background: "#ffffff"',
        "ratio: 1.25",
        "---",
        "",
        "```css",
        "h1 { letter-spacing: -0.02em; }",
        "```",
        "",
        "```css global",
        "@media print { body { background: white; } }",
        "```",
        "",
      ].join("\n"),
    );

    expect(compileThemeMarkdownToScss(mdPath, scssPath)).toBe(true);
    const out = fs.readFileSync(scssPath, "utf8");
    expect(out).toContain("// AUTO-GENERATED from custom.md");
    expect(out).toContain("--color-light-background: #ffffff;");
    expect(out).toContain("--ratio: 1.25;");
    expect(out).toContain("h1 { letter-spacing: -0.02em; }");
    expect(out).toContain("@media print { body { background: white; } }");

    // Second run with identical contents should be a no-op.
    expect(compileThemeMarkdownToScss(mdPath, scssPath)).toBe(false);
  });

  it("detects stale .scss when .md mtime is newer or .scss is missing", () => {
    const dir = makeTmpDir();
    const mdPath = path.join(dir, "t.md");
    const scssPath = path.join(dir, "t.scss");
    fs.writeFileSync(mdPath, "---\ntype: theme\n---\n");

    expect(isThemeScssStale({ mdPath, scssPath })).toBe(true);

    fs.writeFileSync(scssPath, "");
    const now = new Date();
    const earlier = new Date(now.getTime() - 10_000);
    fs.utimesSync(scssPath, earlier, earlier);
    fs.utimesSync(mdPath, now, now);
    expect(isThemeScssStale({ mdPath, scssPath })).toBe(true);

    fs.utimesSync(mdPath, earlier, earlier);
    fs.utimesSync(scssPath, now, now);
    expect(isThemeScssStale({ mdPath, scssPath })).toBe(false);
  });
});
