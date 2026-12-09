import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { missingDates, noteDate } from "../src/core/index.js";

const coreDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "core");

test("the core imports nothing from Node, so any tool can embed it", () => {
  const offenders = fs
    .readdirSync(coreDir)
    .filter((f) => f.endsWith(".js"))
    .filter((f) => /from\s+["']node:|require\(["']node:|process\./.test(fs.readFileSync(path.join(coreDir, f), "utf8")));
  assert.deepEqual(offenders, []);
});

test("missing dates are added from the file; written ones are kept", () => {
  const created = new Date(2026, 0, 1, 9, 0).getTime();
  const modified = new Date(2026, 0, 2, 10, 30).getTime();
  assert.deepEqual(missingDates({}, { createdMs: created, modifiedMs: modified }), {
    created: "2026-01-01 09:00",
    modified: "2026-01-02 10:30",
  });
  assert.deepEqual(missingDates({ created: "2020-05-05", modified: "2021-06-06" }, { createdMs: created, modifiedMs: modified }), {});
  assert.deepEqual(missingDates({ created: "2020-05-05" }, { createdMs: created, modifiedMs: modified }), { modified: "2026-01-02 10:30" });
  assert.equal(noteDate(created), "2026-01-01 09:00");
});
