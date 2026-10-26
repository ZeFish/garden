import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The rules themselves are tested in @stnd/diagnostics; this only checks that the
// CLI wires them to a command: finds the files, runs the rules, reports the code.
const BIN = fileURLToPath(new URL("../bin/stnd.js", import.meta.url));

test("stnd check: reports a diagnostic code and its doc page for a bad file", () => {
  const dir = mkdtempSync(join(tmpdir(), "stnd-check-"));
  try {
    mkdirSync(join(dir, "modules", "core", "layouts"), { recursive: true });
    writeFileSync(
      join(dir, "modules", "core", "layouts", "Base.astro"),
      `---\nimport Sidebar from "@modules/manual/Sidebar.astro";\n---\n<Sidebar />\n`,
    );
    const run = spawnSync(process.execPath, [BIN, "check", dir, "--json"], { encoding: "utf-8" });
    const output = run.stdout + run.stderr;
    assert.match(output, /ERR_FOUNDATION_IMPORTS_FEATURE/);
    assert.match(output, /manual\/diagnostic\/foundation-imports-feature/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
