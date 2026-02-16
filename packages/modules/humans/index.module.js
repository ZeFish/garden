/**
 * humans.txt core module
 *
 * Exposes the /humans.txt route via the Standard module system.
 * A small signal of craft — who built this, and with what.
 */
export default {
  id: "stnd-humans",
  name: "Stnd :: humans.txt",
  description: "Serves humans.txt — the people and tools behind the site.",
  routes: [
    {
      path: "/humans.txt",
      entrypoint: "./route.js",
    },
  ],
};
