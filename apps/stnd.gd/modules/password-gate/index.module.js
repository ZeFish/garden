/**
 * 🔒 Password Gate Module
 *
 * Frontmatter `password:` field protection for notes.
 * Visitors see a password form; content stays hidden in a <template>
 * until the correct password is entered.
 */
export default {
  id: "password-gate",
  name: "Password Gate",
  description: "Frontmatter password: field gating for notes.",
  scripts: ["./password-gate.js"],
  styles: ["./password-gate.css"],
};
