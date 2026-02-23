export default {
  id: "theme-book",
  name: "Stnd :: Theme :: Book",
  description: "Registers the Book theme.",
  meta: { type: "theme", themeId: "book", label: "Book" },
  dependencies: [
    "@stnd/fonts/fern",
    "@stnd/fonts/source-serif-4",
    "@stnd/fonts/sohne",
    "@stnd/fonts/graveur",
  ],
  styles: ["./book.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
