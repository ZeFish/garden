import { beforeEach, describe, expect, it } from "vitest";
import { computeMatches, palette } from "../launcher.ts";

const cmd = (trigger, title, extra = {}) => ({ trigger, title, type: "action", ...extra });
const titles = (matches) => matches.map((m) => m.title);

const COMMANDS = [
  cmd("::login", "Log in", { requireGuest: true }),
  cmd("::account", "My account", { requireAuth: true }),
  cmd("::moderate", "Moderate", { requireRole: ["admin", "moderator"] }),
  cmd("::note-share", "Share this note", { context: "note" }),
  cmd("::note-publish", "Publish", { context: ["note", "owner"] }),
  cmd("::debug", "Debug tools", { hidden: true }),
  cmd("::help", "Help"),
];

const guest = null;
const member = { id: "u1", isAuthenticated: true, role: "member" };
const admin = { id: "u2", isAuthenticated: true, role: "admin" };

beforeEach(() => {
  palette.update((p) => ({ ...p, contexts: ["global"] }));
});

describe("who sees what", () => {
  it("shows a guest the guest commands and hides the ones that need a sign-in", () => {
    const shown = titles(computeMatches("", COMMANDS, [], guest));
    expect(shown).toContain("Log in");
    expect(shown).toContain("Help");
    expect(shown).not.toContain("My account");
  });

  it("shows a member the reverse", () => {
    const shown = titles(computeMatches("", COMMANDS, [], member));
    expect(shown).toContain("My account");
    expect(shown).not.toContain("Log in");
  });

  it("treats the anonymous system user as nobody", () => {
    const anon = { id: "anonymous-system-user" };
    const shown = titles(computeMatches("", COMMANDS, [], anon));
    expect(shown).toContain("Log in");
    expect(shown).not.toContain("My account");
  });

  it("keeps a role-gated command for the roles it names, and only for someone signed in", () => {
    expect(titles(computeMatches("", COMMANDS, [], admin))).toContain("Moderate");
    expect(titles(computeMatches("", COMMANDS, [], member))).not.toContain("Moderate");
    expect(titles(computeMatches("", COMMANDS, [], guest))).not.toContain("Moderate");
  });
});

describe("context", () => {
  it("shows a contextual command only while the palette has that context", () => {
    expect(titles(computeMatches("", COMMANDS, [], member))).not.toContain("Share this note");
    palette.update((p) => ({ ...p, contexts: ["global", "note"] }));
    expect(titles(computeMatches("", COMMANDS, [], member))).toContain("Share this note");
  });

  it("wants every context of a list", () => {
    palette.update((p) => ({ ...p, contexts: ["global", "note"] }));
    expect(titles(computeMatches("", COMMANDS, [], member))).not.toContain("Publish");
    palette.update((p) => ({ ...p, contexts: ["global", "note", "owner"] }));
    expect(titles(computeMatches("", COMMANDS, [], member))).toContain("Publish");
  });
});

describe("searching", () => {
  it("matches a title, ignoring case, and never offers a hidden command", () => {
    expect(titles(computeMatches("HELP", COMMANDS, [], guest))).toEqual(["Help"]);
    expect(titles(computeMatches("debug", COMMANDS, [], guest))).not.toContain("Debug tools");
  });

  it("a query that starts with :: looks at the triggers, and lets a hidden command be found by name", () => {
    expect(titles(computeMatches("::hel", COMMANDS, [], guest))).toEqual(["Help"]);
    expect(titles(computeMatches("::debug", COMMANDS, [], guest))).toEqual(["Debug tools"]);
    // with nothing after the ::, hidden ones stay hidden
    expect(titles(computeMatches("::", COMMANDS, [], guest))).not.toContain("Debug tools");
  });

  it("puts the search results after the commands", () => {
    const results = [{ id: "n1", title: "A note about help", type: "link" }];
    expect(titles(computeMatches("help", COMMANDS, results, guest))).toEqual(["Help", "A note about help"]);
  });

  it("offers a way to the full search page when nothing matches", () => {
    const out = computeMatches("zzz qq", COMMANDS, [], guest);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("search-fallback");
    expect(out[0].url).toBe("/search?q=zzz%20qq");
  });

  it("offers nothing for an empty query that matches nothing, and no fallback for a ::command", () => {
    expect(computeMatches("::zzz", COMMANDS, [], guest)).toEqual([]);
    expect(computeMatches("   ", [], [], guest)).toEqual([]);
  });
});
