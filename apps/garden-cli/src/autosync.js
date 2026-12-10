import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { publishState } from "./core/index.js";
import { createEngine, createGardenClient } from "./engine/index.js";
import { createNodeFolder } from "./node-folder.js";
import { resolveCredentials } from "./publish.js";

// `garden sync`: a thin shell around the engine, which holds every decision. It
// shows the plan; with --apply it creates, updates and downloads. A conflict is
// reported and never overwritten. A note online that no longer says to publish is
// taken offline (the garden keeps it 30 days); no file is ever deleted.
//   --policy merge|local   merge (default): both ways, the newer copy wins.
//                          local: this folder wins, nothing is brought down.

export function wantsPublish(fm, today) {
  return publishState(fm, today).synced;
}

const LABEL = {
  create: "create",
  update: "update",
  current: "up to date",
  pull: "pull",
  conflict: "CONFLICT",
  blocked: "BLOCKED",
  unpublish: "unpublish",
  download: "download",
};

function policyFrom(args) {
  const i = args.indexOf("--policy");
  const value = i >= 0 ? args[i + 1] : "merge";
  if (!["merge", "local"].includes(value)) throw new Error(`Unknown policy "${value}". Use merge or local.`);
  return value;
}

export async function runAutoSync(args = []) {
  const policy = policyFrom(args);
  const flags = new Set(args.filter((a) => a.startsWith("-")));
  const positional = args.filter((a, i) => !a.startsWith("-") && args[i - 1] !== "--policy");
  const dir = resolve(positional[0] || process.cwd());
  if (!existsSync(dir)) throw new Error(`Folder not found: ${dir}`);

  const { apiKey, apiUrl } = resolveCredentials({});
  const engine = createEngine({
    folder: createNodeFolder(dir),
    garden: createGardenClient({ apiUrl, apiKey }),
    policy,
  });
  const plan = await engine.plan();

  if (flags.has("--json")) {
    console.log(JSON.stringify(plan.actions, null, 2));
    return plan.actions;
  }

  const counts = {};
  for (const a of plan.actions) counts[a.action] = (counts[a.action] || 0) + 1;
  console.log(`Garden sync — ${dir}`);
  console.log(`Local: ${plan.localCount} note(s) · Online: ${plan.onlineCount} note(s)`);
  const showAll = flags.has("--all");
  for (const a of plan.actions) {
    if (a.action === "current") continue;
    if (a.action === "download" && !showAll) continue;
    console.log(`  ${LABEL[a.action].padEnd(12)}  ${a.path || a.slug}${a.reason ? ` — ${a.reason}` : ""}`);
  }
  if (!showAll && counts.download) {
    console.log(`  (${counts.download} note(s) to download not listed; add --all to list them)`);
  }
  if (plan.fixes.length) console.log(`  (${plan.fixes.length} note(s) with front matter the garden owns to update)`);
  console.log(
    `\nSummary: ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(", ") || "nothing to do"}`,
  );

  if (!flags.has("--apply")) {
    if ((counts.create || 0) + (counts.update || 0) + (counts.download || 0) + (counts.pull || 0) + (counts.unpublish || 0) > 0) {
      console.log("\nPreview only. Run again with --apply to upload, download, update and take offline.");
    }
    return plan.actions;
  }

  if (plan.fixes.length) console.log(`Updating the garden's front matter in ${plan.fixes.length} note(s).`);
  const results = await engine.apply(plan, {
    onResult(r) {
      if (r.status === "failed") console.log(`  failed: ${r.path || r.slug} — ${r.error}`);
      else if (r.status === "skipped") console.log(`Not published: ${r.path} ${r.reason}`);
      else if (r.action === "unpublish") console.log(`Taken offline: ${r.path}`);
      else if (r.action === "download" || r.action === "pull") console.log(`Pulled: ${r.slug} -> ${r.path}`);
      else console.log(`Published: ${r.path} -> ${r.url}`);
    },
  });
  const failed = results.filter((r) => r.status === "failed").length;
  const done = results.filter((r) => r.status === "done").length;
  console.log(`\nApplied: ${done} · Failed: ${failed}`);
  return plan.actions;
}
