/**
 * Style: Field — Flow field particle trails.
 * Particles follow a vector field made of sin × cos.
 *
 * @param {import("p5")} p
 * @param {number} S - Canvas size
 * @param {number} hue - Base hue (0–360)
 * @param {import("../seed.js").createUtils} u - Seeded utilities
 */
export function draw(p, S, hue, u) {
  const px = (n) => n * S;

  const scale = u.rand(1, 4);
  const off = u.rand(0, 1000);
  const steps = u.randInt(80, 200);

  p.strokeWeight(px(0.0075));
  p.noFill();

  for (let i = 0; i < steps; i++) {
    let x = u.rand(0, 1);
    let y = u.rand(0, 1);
    const h = u.hueShift(hue, u.rand(-30, 30));
    p.stroke(h, u.rand(40, 80), u.rand(60, 95), u.rand(30, 70));

    p.beginShape();
    for (let j = 0; j < 30; j++) {
      p.curveVertex(px(x), px(y));
      const angle =
        Math.sin(x * scale + off) *
        Math.cos(y * scale + off) *
        p.TWO_PI * 2;
      x += Math.cos(angle) * 0.01;
      y += Math.sin(angle) * 0.01;
    }
    p.endShape();
  }
}
