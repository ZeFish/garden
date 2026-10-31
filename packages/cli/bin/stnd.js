#!/usr/bin/env node

import { createGarden } from "../src/commands/create-garden.js";
import { createModule } from "../src/commands/create-module.js";
import { runCheck } from "../src/commands/check.js";

// process.argv looks like: [node_path, bin_path, command, ...args]
const [, , command, ...args] = process.argv;

const HELP = `
🌿 Standard CLI

Usage:
  stnd new <name> [options]    Bootstrap a new Standard project
  stnd module <name>           Scaffold a vertical slice inside the current project
  stnd check [path] [options]  Audit components for semantic purity, styles & framework rules
  stnd help                    Show this help

Check Options:
  --ratchet                    Enforce ratchet mode (fails on new violations)
  --update-baseline            Lock in current violations as the new baseline
  --format=<human|agent|json>  Output format (default: human)
  --compact                    Single-line output format

Options:
  -t, --template <name>        Template to use: garden, landing, blog, photo (default: garden)

Aliases:
  create → new       slice → module       doctor → check       audit → check
`;

async function main() {
  switch (command) {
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

main();
