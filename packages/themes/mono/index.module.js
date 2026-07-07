export default {
  id: "theme-mono",
  name: "Stnd :: Theme :: Mono",
  description: "A Mono theme.",
  meta: { type: "theme", themeId: "mono", label: "Mono" },
  styles: ["./mono.scss"],

  dependencies: [
    "@stnd/fonts/sohne",
    "@stnd/fonts/inter"
  ],
};
