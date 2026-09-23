/**
 * Launcher actions for the Raw View module.
 *
 * Registered via the module manifest's `hooks["launcher:action"]` (the live
 * API — the engine reads hooks, not a top-level `launcher:` key). Each entry is
 * { trigger, meta, action }; the default export is the bundle.
 *
 * ::raw / ::source → open the current note's raw markdown view (the
 * /[...slug]/raw route this module serves).
 */

const openRaw = () => {
  const currentPath = window.location.pathname.replace(/\/$/, "");
  if (!currentPath.endsWith("/raw")) {
    window.location.href = currentPath + "/raw";
  }
};

const meta = {
  title: "View Raw Source",
  desc: "Open this note's raw markdown",
  icon: "ph:code",
  context: "note",
};

const rawCommands = [
  { trigger: "::raw", meta, action: openRaw },
  { trigger: "::source", meta: { ...meta, hidden: true }, action: openRaw },
];

export default rawCommands;
