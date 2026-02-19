export default {
  id: "theme-occult",
  name: "Stnd :: Theme :: Occult",
  description: "Registers the Occult theme.",
  meta: { type: "theme", themeId: "occult", label: "Occult" },
  styles: ["./occult.scss"],
  dependencies: [
    "@stnd/fonts/tc-jimmy-serif-pro",
    "@stnd/fonts/brixton-tc",
    "@stnd/fonts/monaspace-xenon",
  ],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
