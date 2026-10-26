/**
 * Built-in ::patterns — Media — images, galleries, video embeds.
 *
 * Same shape an app uses for `press.patterns` in its index.module.js:
 * `name: { type, priority, handler }`.
 */
import { splitContent } from "./shared.js";
import { extractYouTubeId, extractVimeoId } from "../../helpers.js";

export default {
  // Image with caption
  image: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const variant = (match.args || "").trim();
      const lines = String(match.content || "").split("\n");
      const url = (lines[0] || "").trim();
      const caption = lines.slice(1).join("\n").trim();

      let html = `<figure class="image-${variant}">\n`;
      html += `  <img src="${url}" alt="${caption || ""}">\n`;
      if (caption) html += `  <figcaption>${caption}</figcaption>\n`;
      html += `</figure>\n`;
      return html;
    },
  },
  // Gallery
  gallery: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const images = splitContent(match.content);
      const count = images.length;
      const colSpan = Math.max(1, Math.floor(12 / count));

      let html = '<div class="gallery grid gap-4">\n';
      images.forEach((img) => {
        const url = String(img || "").trim();
        html += `  <div class="col-12 md:col-${colSpan}">\n`;
        html += `    <img src="${url}" alt="">\n`;
        html += `  </div>\n`;
      });
      html += "</div>\n";
      return html;
    },
  },
  // Video embed
  video: {
    type: "inline",
    priority: 40,
    handler: (match) => {
      const url = String(match.value || "").trim();
      if (!url) return "";

      let html = "";
      const ytId = extractYouTubeId(url);
      if (ytId) {
        html = `<div class="video-container">
  <iframe src="https://www.youtube-nocookie.com/embed/${ytId}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
</div>\n`;
      } else {
        const vimeoId = extractVimeoId(url);
        if (vimeoId) {
          html = `<div class="video-container">
  <iframe src="https://player.vimeo.com/video/${vimeoId}" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>
</div>\n`;
        } else {
          // Fallback to native video tag
          html = `<div class="video-container">
  <video src="${url}" controls preload="metadata"></video>
</div>\n`;
        }
      }

      if (match.context && typeof match.context.preserve === "function") {
        return match.context.preserve(html, true);
      }
      return html;
    },
  },
};
