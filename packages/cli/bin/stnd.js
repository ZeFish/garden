#!/usr/bin/env node

import { createGarden } from "../src/commands/create-garden.js";
import { createModule } from "../src/commands/create-module.js";
import { runCheck } from "../src/commands/check.js";
import { runPress } from "../src/commands/press.js";
import { runSyncStatus } from "../src/commands/sync.js";

// process.argv looks like: [node_path, bin_path, command, ...args]
const [, , command, ...args] = process.argv;

const HELP = `
🌿 Standard CLI

Usage:
  stnd press <file.md|dir> [options]  Build standalone HTML or an offline site (alias: garden)
  stnd new <name> [options]           Bootstrap a new Standard project
  stnd module <name>                  Scaffold a vertical slice inside the current project
  stnd check [path] [options]         Audit components for semantic purity, styles & framework rules
  stnd sync [vault] [options]         Report Obsidian notes synced vs. unsynced with Standard Garden
  stnd help                           Show this help

Press Options:
  -o, --out <path>                    Output .html file or directory (default: ./dist)
  -t, --theme <name|path>             Theme name or theme .md file
      --title <string>                Site title for directory builds
      --mode <auto|manual|garden>     Layout mode (default: auto)
      --strict                        Require \`publish: true\` frontmatter in directory builds
      --inline                        Inline CSS into every HTML page
      --no-search                     Skip search-index.json

Check Options:
  --ratchet                           Enforce ratchet mode (fails on new violations)
  --update-baseline                   Lock in current violations as the new baseline
  --format=<human|agent|json>         Output format (default: human)
  --compact                           Single-line output format

Sync Options:
  --pending, --unsynced               Show only notes pending publish (not yet synced)
  --all                               Include the full list of already synced notes
  --json                              Emit structured JSON report for AI agents

New Options:
  -t, --template <name>               Template to use: garden, landing, blog, photo (default: garden)

Aliases:
  html → press       create → new       slice → module       doctor → check       audit → check
`;

async function main() {
  switch (command) {
    case "press":
    case "html":
      await runPress(args, { commandName: "stnd press" });
      break;

    case "new":
    case "create":
      await createGarden(args);
      break;

    case "module":
    case "slice":
      await createModule(args);
      break;

    case "check":
    case "doctor":
    case "audit":
      await runCheck(args);
      break;

    case "sync":
    case "sync-status":
    case "garden-status":
      await runSyncStatus(args);
      break;

    case "help":
    case "--help":
    case "-h":
    case undefined:
      console.log(HELP);
      break;

    default:
      console.error(`Unknown command: ${command}\n${HELP}`);
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
