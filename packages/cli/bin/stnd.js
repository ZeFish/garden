#!/usr/bin/env node

import { createGarden } from "../src/commands/create-garden.js";
import { createModule } from "../src/commands/create-module.js";

// process.argv looks like: [node_path, bin_path, command, ...args]
const [, , command, ...args] = process.argv;

const HELP = `
🌿 Standard CLI

Usage:
  stnd new <name> [options]    Bootstrap a new Standard project
  stnd module <name>           Scaffold a vertical slice inside the current project
  stnd help                    Show this help

Options:
  -t, --template <name>        Template to use: garden, landing, blog (default: garden)

Aliases:
  create → new       slice → module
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
