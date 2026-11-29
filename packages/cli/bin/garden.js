#!/usr/bin/env node

import { createGarden } from "../src/commands/create-garden.js";
import { runPress } from "../src/commands/press.js";
import { runSyncStatus } from "../src/commands/sync.js";

const [, , firstArg, ...restArgs] = process.argv;

const HELP = `
🌱 Standard Garden CLI

Usage:
  garden <file.md | dir> [options]   Build standalone HTML or an offline garden
  garden new <name> [options]        Scaffold a full Astro Standard Garden project
  garden help                        Show this help

Press Options:
  -o, --out <path>                   Output .html file or directory (default: ./dist)
  -t, --theme <name|path>            Theme name (editorial, documentation, forest, ...) or .md file
      --title <string>               Site title for directory builds
      --mode <auto|manual|garden>    Layout mode for directory builds (default: auto)
      --strict                       Require \`publish: true\` frontmatter in directory builds
      --inline                       Inline CSS into every HTML page
      --no-search                    Skip generating search-index.json
      --config <path>                Path to a manual.json configuration file

Examples:
  garden note.md                     Compile one note to note.html (zero server)
  garden ./vault --theme editorial   Compile a Markdown folder into an offline garden
`;

async function main() {
  if (
    !firstArg ||
    firstArg === "help" ||
    firstArg === "--help" ||
    firstArg === "-h"
  ) {
    console.log(HELP);
    return;
  }

  if (firstArg === "new" || firstArg === "create") {
    await createGarden(restArgs);
    return;
  }

  if (firstArg === "press" || firstArg === "html") {
    await runPress(restArgs, { commandName: "garden" });
    return;
  }

  if (firstArg === "sync" || firstArg === "status" || firstArg === "sync-status") {
    await runSyncStatus(restArgs);
    return;
  }

  await runPress([firstArg, ...restArgs], { commandName: "garden" });
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
