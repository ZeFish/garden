#!/usr/bin/env node

import { runPress } from "../src/press.js";
import { runPush, runUnpublish } from "../src/publish.js";
import { runSyncStatus } from "../src/sync.js";

const [, , firstArg, ...restArgs] = process.argv;

const HELP = `
Standard Garden CLI (@stnd/garden)

Usage:
  garden push <file.md...>           Publish or update note(s) on Standard Garden
  garden unpublish <file.md | slug>  Unpublish note(s) from Standard Garden
  garden sync [vault-dir]            Show local vault vs online sync status
  garden <file.md | dir> [options]   Build standalone HTML or an offline garden
  garden help                        Show this help

Remote Options:
  --key <api_key>                    API key (or set STANDARD_GARDEN_API_KEY)
  --url <api_url>                    API base URL (default: https://standard.garden/api)
  --vault <path>                     Obsidian vault path (to read plugin data.json)

Press Options:
  -o, --out <path>                   Output .html file or directory (default: ./dist)
  -t, --theme <name|path>            Theme name (editorial, documentation, forest, ...) or .md file
      --title <string>               Site title for directory builds
      --mode <auto|manual|garden>    Layout mode for directory builds (default: auto)
      --strict                       Require \`publish: true\` frontmatter in directory builds
      --inline                       Inline CSS into every HTML page
      --no-search                    Skip generating search-index.json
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

  if (firstArg === "push" || firstArg === "publish") {
    await runPush(restArgs);
    return;
  }

  if (firstArg === "unpublish") {
    await runUnpublish(restArgs);
    return;
  }

  if (firstArg === "sync" || firstArg === "status" || firstArg === "sync-status") {
    await runSyncStatus(restArgs);
    return;
  }

  if (firstArg === "press" || firstArg === "html") {
    await runPress(restArgs, { commandName: "garden" });
    return;
  }

  await runPress([firstArg, ...restArgs], { commandName: "garden" });
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
