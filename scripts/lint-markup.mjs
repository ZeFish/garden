#!/usr/bin/env node
/**
 * scripts/lint-markup.mjs
 *
 * Wrapper around `@stnd/cli check` for monorepo tasks and pre-push checks.
 */
import { runCheck } from "../packages/cli/src/commands/check.js";

runCheck(process.argv.slice(2));
