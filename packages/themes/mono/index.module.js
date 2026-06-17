export default {
  id: "theme-mono",
  name: "Stnd :: Theme :: Mono",
  description: "Registers the mono theme.",
  meta: { type: "theme", themeId: "mono", label: "Mono" },
  styles: ["./mono.scss"],

  dependencies: [
    "@stnd/fonts/sohne",
    "@stnd/fonts/inter"
  ],
};
