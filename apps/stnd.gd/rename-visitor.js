import fs from "fs";
import path from "path";

const dir = "."; // We run it from inside apps/stnd.gd

function walk(dir, callback) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const p = path.join(dir, file);
    if (fs.statSync(p).isDirectory()) {
      if (
        !p.includes("node_modules") &&
        !p.includes(".astro") &&
        !p.includes("dist") &&
        !p.includes(".turbo")
      ) {
        walk(p, callback);
      }
    } else if (/\.(js|ts|svelte|astro|md)$/.test(p)) {
      callback(p);
    }
  }
}

const replacements = [
  [/UserData/g, "UserData"],
  [/UserPreferences/g, "UserPreferences"],
  [/getUserPreferences/g, "getUserPreferences"],
  [/fetchUserPreferences/g, "fetchUserPreferences"],
  [/saveUserPreferences/g, "saveUserPreferences"],
  [/userStore/g, "userStore"],
  [/setUser/g, "setUser"],
  [/clearUser/g, "clearUser"],
  [/__INITIAL_USER__/g, "__INITIAL_USER__"],
  [/user-login/g, "user-login"],
  [/user-logout/g, "user-logout"],
  [/\bVisitor\b/g, "User"],
  [/\bvisitor\b/g, "user"],
];

let changedFiles = 0;

walk(dir, (filePath) => {
  let content = fs.readFileSync(filePath, "utf-8");
  let original = content;

  // First handle the specific export aliases in User.ts before global regex
  if (filePath.endsWith("User.ts")) {
    content = content.replace(/userStore as userStore,/g, "userStore,");
    content = content.replace(/setUser as setUser,/g, "setUser,");
    content = content.replace(/clearUser as clearUser,/g, "clearUser,");
  }

  // Handle specific global __INITIAL_USER__ logic in Base.astro
  if (filePath.endsWith("Base.astro")) {
    content = content.replace(
      /define:vars={{ user: root\.user\.raw, noteId: note\?.raw\?.nano_id, ownerId: note\?.raw\?.owner_id }}/g,
      "define:vars={{ user: root.user.raw, noteId: note?.raw?.nano_id, ownerId: note?.raw?.owner_id }}",
    );
  }

  for (const [regex, replacement] of replacements) {
    content = content.replace(regex, replacement);
  }

  if (content !== original) {
    fs.writeFileSync(filePath, content, "utf-8");
    changedFiles++;
    console.log(`Updated: ${filePath}`);
  }
});

console.log(`Done! Modified ${changedFiles} files.`);
