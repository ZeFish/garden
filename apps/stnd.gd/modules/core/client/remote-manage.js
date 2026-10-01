/**
 * Management commands for a gardener browsing their own personal domain.
 *
 * A personal domain is a publication, not the app: the writer, the account
 * views and the API keys only live on the commons (standard.garden). So here
 * the familiar commands exist as *signposts* — same triggers, same palette —
 * that send the owner there. That is deliberate: publishing happens at
 * standard.garden, and every hop is a reminder of it.
 *
 * Which commands appear is decided by the `manage` context that boot.js sets
 * from the owner hint (see models/ownerHandoff.ts). The hint is not authority:
 * the commons authenticates the actual action. The way *in* is ::login, whose
 * view hands the visitor to the commons (launcher/views/LoginView.svelte).
 */
import { register, registry } from "@stnd/launcher/launcher";

/** Commands that exist on the commons and just need to be opened there. */
const VIA_COMMONS_PROMPT = [
  { trigger: "::notes", title: "My Notes", desc: "Manage your published notes", icon: "ph:notebook" },
  { trigger: "::api", title: "API Key & Obsidian", desc: "Your API key and Obsidian sync", icon: "key" },
  { trigger: "::settings", title: "Settings", desc: "Account and garden settings", icon: "ph:gear" },
];

const where = " — opens on standard.garden";

function install({ commons, note }) {
  const go = (path) => () => {
    window.location.href = `${commons}${path}`;
  };
  const base = { type: "action", override: true };

  // ── Recognised owner: management commands ──────────────────────────
  register("::new", { ...base, title: "New Note", desc: `Create a new note${where}`, icon: "ph:plus-circle", context: "manage" }, go("/writer"));

  register(
    "::edit",
    { ...base, title: "Edit This Note", desc: `Edit the note you're viewing${where}`, icon: "ph:pencil-simple", context: ["note", "owner", "manage"] },
    () => {
      if (!note?.id) return window.toast?.("No editable note on this page", "error");
      go(`/writer/${encodeURIComponent(note.id)}`)();
    },
  );

  for (const c of VIA_COMMONS_PROMPT) {
    register(
      c.trigger,
      { ...base, title: c.title, desc: `${c.desc}${where}`, icon: c.icon, context: "manage", requireAuth: false },
      go(`/?cmd=${encodeURIComponent(c.trigger)}`),
    );
  }

  register(
    "::forget",
    { ...base, title: "Forget this browser", desc: "Stop recognising you as the owner here (your standard.garden session is untouched)", icon: "logout", context: "manage" },
    () => (window.location.href = "/handoff/forget"),
  );
}

/**
 * The launcher registry is filled when the Launcher component mounts, which
 * can be after boot.js runs — so wait for the core commands to exist, then
 * install the overrides exactly once.
 */
export function installRemoteManagement(options) {
  let done = false;
  registry.subscribe((r) => {
    if (done || !r.commands?.some((c) => c.trigger === "::new")) return;
    done = true;
    queueMicrotask(() => install(options));
  });
}
