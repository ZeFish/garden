export default {
    id: "theme-book",
    name: "Theme: Book",
    description: "Registers the Book theme.",
    dependencies: [
        "font-fern",
        "font-source-serif-4",
        "font-sohne",
        "font-graveur",
    ],
    styles: ["./book.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
