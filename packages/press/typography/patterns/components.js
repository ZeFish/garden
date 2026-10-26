/**
 * Built-in ::patterns — Components — download, button, form.
 *
 * Same shape an app uses for `press.patterns` in its index.module.js:
 * `name: { type, priority, handler }`.
 */
export default {
  // Download button — a neutral primitive. Press only emits the markup + the
  // `data-note-download` behaviour hook; the actual download (what it gathers, how
  // it zips) and the default label live in the consuming app, so this stays
  // framework-level and locale-agnostic. The author may bake a label:
  //   ::download                 → app fills the default label
  //   ::download Toutes les photos → uses the given label
  download: {
    type: "standalone",
    priority: 60,
    handler: (match) => {
      const label = (match.value || "").trim();
      const html = `<button type="button" class="btn note-download" data-note-download>${label}</button>\n`;
      if (match.context && typeof match.context.preserve === "function") {
        return match.context.preserve(html);
      }
      return html;
    },
  },
  // Button
  button: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const variant = (match.args || "").trim();
      const linkMatch = String(match.content || "").match(
        /\[([^\]]+)\]\(([^)]+)\)/,
      );

      if (linkMatch) {
        const [, text, url] = linkMatch;
        const classes = variant ? `button button-${variant}` : "button";
        return `<a href="${url}" class="${classes}">${text}</a>\n`;
      }

      return match.raw;
    },
  },
  // Form
  form: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const formType = (match.args || "").trim() || "contact";
      const fields = String(match.content || "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      let html = `<form class="form form-${formType}" method="POST" action="/api/${formType}">\n`;

      fields.forEach((field) => {
        const fieldName = field.toLowerCase();
        const fieldType =
          fieldName === "email"
            ? "email"
            : fieldName === "message"
              ? "textarea"
              : "text";

        html += `  <div class="form-field">\n`;
        html += `    <label for="${fieldName}">${field}</label>\n`;

        if (fieldType === "textarea") {
          html += `    <textarea id="${fieldName}" name="${fieldName}" required></textarea>\n`;
        } else {
          html += `    <input type="${fieldType}" id="${fieldName}" name="${fieldName}" required>\n`;
        }

        html += `  </div>\n`;
      });

      html += `  <button type="submit" class="button button-primary">Send</button>\n`;
      html += `</form>\n`;

      if (match.context && typeof match.context.preserve === "function") {
        return match.context.preserve(html, true);
      }
      return html;
    },
  },
};
