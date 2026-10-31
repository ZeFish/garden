import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const BIN = fileURLToPath(new URL("../bin/stnd.js", import.meta.url));

const TEMPLATES = ["garden", "landing", "blog", "photo"];

for (const tmpl of TEMPLATES) {
  test(`stnd new: scaffolds '${tmpl}' template successfully`, () => {
    const parentDir = mkdtempSync(join(tmpdir(), `stnd-create-${tmpl}-`));
    const targetDir = join(parentDir, "my-app");

    try {
      const run = spawnSync(process.execPath, [BIN, "new", targetDir, "-t", tmpl], {
        encoding: "utf-8",
      });

      assert.equal(run.status, 0, `Command failed: ${run.stderr}`);
      assert.ok(existsSync(join(targetDir, "package.json")), "package.json exists");
      assert.ok(existsSync(join(targetDir, "astro.config.mjs")), "astro.config.mjs exists");
      assert.ok(existsSync(join(targetDir, "modules")), "modules/ exists");

      const pkg = JSON.parse(readFileSync(join(targetDir, "package.json"), "utf-8"));
      assert.equal(pkg.name, "my-app", "Replaced {{PROJECT_NAME}} placeholder in package.json");
    } finally {
      rmSync(parentDir, { recursive: true, force: true });
    }
  });
}
