import { resolveIcon } from "./packages/icon/resolve.server.js";

async function run() {
  const svg = await resolveIcon("mingcute:sad-line", { width: "1em", height: "1em" });
  console.log("SVG:", svg);
}

run();
