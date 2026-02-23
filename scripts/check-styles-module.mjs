#!/usr/bin/env node
/**
 * scripts/check-styles-module.mjs
 *
 * Small local script to verify the `generateStylesModule` output.
 *
 * Usage:
 *   node scripts/check-styles-module.mjs
 *
 * Exits with status 0 on success, non-zero on failure.
 */

import { generateStylesModule } from "../packages/core/src/virtual.js";
import path from "path";
import fs from "fs";

function assert(cond, msg) {
  if (!cond) {
    const err = new Error(msg || "Assertion failed");
    err.name = "AssertionError";
    throw err;
  }
}

async function main() {
  console.log("Checking generateStylesModule...");

  // Test: empty input -> empty string
  let out = generateStylesModule([]);
  assert(typeof out === "string", "output must be a string");
  assert(out === "", "empty input should produce an empty string");

  // Test: undefined input -> empty string
  out = generateStylesModule();
  assert(out === "", "undefined input should produce an empty string");

  // Test: dedupe & preserve order
  const styles = [
    "/abs/path/a.scss",
    "./local/b.scss",
    "/abs/path/a.scss", // duplicate
    "@pkg/styles.css",
  ];

  out = generateStylesModule(styles);
  console.log("Generated module:\n", out);

  // ensure imports present
  assert(out.includes('import "/abs/path/a.scss";'), "missing import for a.scss");
  assert(out.includes('import \"./local/b.scss\";'), "missing import for b.scss");
  assert(out.includes('import \"@pkg/styles.css\";'), "missing import for @pkg/styles.css");

  // dedupe check: only 3 unique import statements
  const importMatches = out.match(/^import\s.*;$/gm) || [];
  assert(importMatches.length === 3, `expected 3 imports, got ${importMatches.length}`);

  // order check: first occurrence indices
  const idxA = out.indexOf('"/abs/path/a.scss"');
  const idxB = out.indexOf('"./local/b.scss"');
  const idxC = out.indexOf('"@pkg/styles.css"');
  assert(idxA >= 0 && idxB >= 0 && idxC >= 0, "one of the expected imports is missing");
  assert(idxA < idxB && idxB < idxC, "order of imports not preserved");

  // Test: ignore falsy entries
  out = generateStylesModule(["", null, undefined, "/only/one.scss"]);
  const onlyMatches = out.match(/^import\s.*;$/gm) || [];
  assert(onlyMatches.length === 1, "expected 1 import for valid entry");
  assert(out.includes('"/only/one.scss"'), "should include /only/one.scss");

  console.log("All tests passed ✅");
  console.log("\nSample final module output:\n---\n" + out + "\n---\n");
}

main().catch((err) => {
  console.error("Test failed:", err && err.stack ? err.stack : err);
  process.exit(1);
});
