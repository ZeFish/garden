import { createExcerpt } from "./packages/press/helpers.js";

const content = `---
title: Portrait sur Mathys
---

![[Mathys Girard_portrait-068-Modifier_1536x2048_U_100_Flickr  500px 1.jpg]]
\`\`\`yml
Nom: Mathys Girard
Poste: Motion Designer
Medium: Un crayon
Instagram: https://www.instagram.com/girardmathys/
Behance: https://www.behance.net/mathysgirard2102
Chez Metah Nomis depuis: 2020
\`\`\`

Diplômé d'une école de motion design parmi les plus réputées du Québec, Mathys est un professionnel au talent indéniable...`;

console.log("--- ORIGINAL EXCERPT ---");
const excerpt = createExcerpt(content);
console.log(JSON.stringify(excerpt));

if (excerpt.includes("yml Nom")) {
  console.log("\n❌ BUG REPRODUCED: Code block content found in excerpt.");
} else if (excerpt === "") {
  console.log("\n⚠️ ISSUE: Excerpt is empty because it stopped at the image.");
} else {
  console.log("\n✅ Excerpt is clean!");
}
