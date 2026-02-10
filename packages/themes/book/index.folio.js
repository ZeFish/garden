export default {
  id: "theme-book",
  name: "Theme: Book",
  description: "Registers the Book theme.",
  dependencies: [
    "@stnd/fonts/fern",
    "@stnd/fonts/source-serif-4",
    "@stnd/fonts/sohne",
    "@stnd/fonts/graveur",
  ],
  styles: ["./book.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
