#!/usr/bin/env node

import { runPress } from "../src/press.js";
import { runPush, runUnpublish } from "../src/publish.js";
import { runList, runNew, runPull, runWhoami } from "../src/account.js";
import { runSyncStatus } from "../src/sync.js";
import { runAutoSync } from "../src/autosync.js";
import { runLogin, runLogout } from "../src/login.js";

const [, , firstArg, ...restArgs] = process.argv;

const HELP = `
Standard Garden CLI (@stnd/garden)

Usage:
  garden push <file.md...>           Publish or update note(s) on Standard Garden
  garden unpublish <file.md | slug>  Unpublish note(s) from Standard Garden
  garden login [--url site]          Connect this computer through the browser
  garden logout                      Forget the saved key on this computer
  garden whoami                      Show the account this key belongs to
  garden list [--json]               List the notes online for this account
  garden pull <slug> [--out dir]     Download an online note to a local file
  garden new "Title" [--out dir]     Create a local note ready to push
  garden sync [dir] [--apply]        Plan sync between a folder and the garden; --apply creates and updates (never deletes)
  garden status [vault-dir]          Obsidian vault status (needs the plugin's data.json)
  garden <file.md | dir> [options]   Build standalone HTML or an offline garden
  garden help                        Show this help

Remote Options:
  --key <api_key>                    API key (or set STANDARD_GARDEN_API_KEY)
  --url <api_url>                    API base URL (default: https://standard.garden/api)
  --vault <path>                     Obsidian vault path (optional; reads plugin data.json)
  --force                            Overwrite (push: skip the online-date check; pull/new: replace a file)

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

  if (firstArg === "login") {
    const username = await runLogin(restArgs);
    console.log(`Connected${username ? ` as @${username}` : ""}. The key is saved for this user on this computer.`);
    return;
  }

  if (firstArg === "logout") {
    runLogout();
    return;
  }

  if (firstArg === "whoami") {
    await runWhoami(restArgs);
    return;
  }

  if (firstArg === "list") {
    await runList(restArgs);
    return;
  }

  if (firstArg === "pull") {
    await runPull(restArgs);
    return;
  }

  if (firstArg === "new") {
    await runNew(restArgs);
    return;
  }

  if (firstArg === "unpublish") {
    await runUnpublish(restArgs);
    return;
  }

  if (firstArg === "sync") {
    await runAutoSync(restArgs);
    return;
  }

  if (firstArg === "status" || firstArg === "sync-status") {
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
