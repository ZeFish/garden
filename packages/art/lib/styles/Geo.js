/**
 * Style: Geo — Geometric shapes.
 * Rotated rectangles, ellipses, and polygons. Bauhaus energy.
 *
 * @param {import("p5")} p
 * @param {number} S - Canvas size
 * @param {number} hue - Base hue (0–360)
 * @param {import("../seed.js").createUtils} u - Seeded utilities
 */
export function draw(p, S, hue, u) {
  const px = (n) => n * S;

  p.noStroke();
  const count = u.randInt(4, 8);

  for (let i = 0; i < count; i++) {
    const h = u.hueShift(hue, i * 35);
    p.fill(h, u.rand(30, 70), u.rand(60, 90), u.rand(20, 50));

    const size = u.rand(0.1, 0.5);
    const shape = u.randInt(0, 2);

    p.push();
    p.translate(px(u.rand(0, 1)), px(u.rand(0, 1)));
    p.rotate(u.rand(0, p.TWO_PI));

    if (shape === 0) {
      p.rectMode(p.CENTER);
      p.rect(0, 0, px(size), px(size), px(u.rand(0, size * 0.3)));
    } else if (shape === 1) {
      p.ellipse(0, 0, px(size), px(size * u.rand(0.5, 1.5)));
    } else {
      p.beginShape();
      const sides = u.randInt(3, 6);
      for (let s = 0; s < sides; s++) {
        const a = (p.TWO_PI / sides) * s;
        p.vertex(Math.cos(a) * px(size * 0.5), Math.sin(a) * px(size * 0.5));
      }
      p.endShape(p.CLOSE);
    }

    p.pop();
  }
}
