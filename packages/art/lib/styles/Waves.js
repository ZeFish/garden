/**
 * Style: Waves — Flowing organic lines.
 * Topographic, layered sine curves.
 *
 * @param {import("p5")} p
 * @param {number} S - Canvas size
 * @param {number} hue - Base hue (0–360)
 * @param {import("../seed.js").createUtils} u - Seeded utilities
 */
export function draw(p, S, hue, u) {
  const px = (n) => n * S;

  p.noFill();
  p.strokeWeight(px(u.rand(0.008, 0.02)));
  const layers = u.randInt(5, 10);

  for (let l = 0; l < layers; l++) {
    const h = u.hueShift(hue, l * 25);
    p.stroke(h, u.rand(40, 80), u.rand(60, 90), u.rand(30, 60));

    const amp = u.rand(0.05, 0.25);
    const freq = u.rand(2, 10);
    const off = u.rand(0, 1000);

    p.beginShape();
    for (let nx = -0.05; nx <= 1.05; nx += 0.015) {
      const ny =
        0.2 +
        (l / layers) * 0.6 +
        Math.sin(nx * freq * Math.PI * 2 + off) * amp +
        Math.cos(nx * freq * 1.5 * Math.PI * 2 + off * 0.7) * amp * 0.5;
      p.curveVertex(px(nx), px(ny));
    }
    p.endShape();
  }
}
