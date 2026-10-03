/**
 * 🔒 Password Gate Module
 *
 * Frontmatter `password:` field protection for notes, enforced on the server.
 * The word is hashed on arrival and never stored (password.ts); a visitor
 * sends it to /gate/unlock and gets a signed cookie for that one note; until
 * then the server does not render the note at all.
 */
export default {
  id: "password-gate",
  name: "Password Gate",
  description: "Frontmatter password: field gating for notes.",
  routes: [{ path: "/gate/unlock", entrypoint: "routes/unlock.ts" }],
  scripts: ["./password-gate.js"],
  styles: ["./password-gate.css"],
  hooks: {
    // Server-only: note-gate.ts checks the unlock cookie against a server secret
    // and must never ship into the client bundle of virtual:stnd/hooks
    // (which is also imported client-side by packages/launcher/launcher.ts).
    "note:render": [{ action: "./server/note-gate.ts", server: true }],
  },
};
