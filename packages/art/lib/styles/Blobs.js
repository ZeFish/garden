/**
 * Style: Blobs — Soft, layered orbs.
 * Dreamy, glowing circles that overlap.
 *
 * @param {import("p5")} p
 * @param {number} S - Canvas size
 * @param {number} hue - Base hue (0–360)
 * @param {import("../seed.js").createUtils} u - Seeded utilities
 */
export function draw(p, S, hue, u) {
  const px = (n) => n * S;

  p.noStroke();
  const count = u.randInt(3, 6);

  for (let i = 0; i < count; i++) {
    const h = u.hueShift(hue, u.rand(-40, 40));
    const x = u.rand(0, 1);
    const y = u.rand(0, 1);
    const r = u.rand(0.3, 0.8);

    for (let j = 10; j > 0; j--) {
      const t = j / 10;
      p.fill(h, u.rand(30, 70), u.rand(70, 95), t * 8);
      p.ellipse(px(x), px(y), px(r * t), px(r * t));
    }
  }
}
