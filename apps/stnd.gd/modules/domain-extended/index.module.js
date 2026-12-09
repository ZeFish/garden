export default {
  id: "domain-extended",
  name: "Domain Extended",
  description: "Advanced domain and email features",
  actions: "./actions.ts",
  // The launcher's settings read this as `inject("customDomain")`, so they
  // never call this module's actions themselves (Law 4).
  store: {
    customDomain: "./client.js#customDomain",
  },
};
