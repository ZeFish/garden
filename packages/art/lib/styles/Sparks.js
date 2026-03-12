/**
 * Style: Sparks — Radial burst with glints and particles.
 * Energy radiating from center: rays, scattered dots, cross sparkles.
 *
 * @param {import("p5")} p
 * @param {number} S - Canvas size
 * @param {number} hue - Base hue (0–360)
 * @param {import("../seed.js").createUtils} u - Seeded utilities
 */
export function draw(p, S, hue, u) {
  const px = (n) => n * S;
  const cx = S / 2;
  const cy = S / 2;

  // Radial burst lines from center
  const rays = u.randInt(12, 24);
  for (let i = 0; i < rays; i++) {
    const angle = (p.TWO_PI / rays) * i + u.rand(-0.15, 0.15);
    const len = u.rand(0.15, 0.48);
    const start = u.rand(0.05, 0.12);
    const h = u.hueShift(hue, u.rand(-25, 50));
    p.stroke(h, u.rand(50, 80), u.rand(85, 100), u.rand(35, 75));
    p.strokeWeight(px(u.rand(0.004, 0.012)));
    p.line(
      cx + Math.cos(angle) * px(start),
      cy + Math.sin(angle) * px(start),
      cx + Math.cos(angle) * px(len),
      cy + Math.sin(angle) * px(len),
    );
  }

  // Scattered bright particles
  p.noStroke();
  const dots = u.randInt(20, 35);
  for (let i = 0; i < dots; i++) {
    const r = u.rand(0.08, 0.46);
    const a = u.rand(0, p.TWO_PI);
    const x = cx + Math.cos(a) * px(r);
    const y = cy + Math.sin(a) * px(r);
    const size = u.rand(0.008, 0.028);
    const h = u.hueShift(hue, u.rand(-20, 60));
    p.fill(h, u.rand(30, 60), u.rand(90, 100), u.rand(60, 100));
    p.ellipse(x, y, px(size), px(size));
  }

  // Cross-shaped glints (the classic ✦ sparkle)
  const glints = u.randInt(3, 6);
  for (let i = 0; i < glints; i++) {
    const r = u.rand(0.15, 0.45);
    const a = u.rand(0, p.TWO_PI);
    const x = cx + Math.cos(a) * px(r);
    const y = cy + Math.sin(a) * px(r);
    const size = u.rand(0.02, 0.06);
    const h = u.hueShift(hue, u.rand(-10, 40));
    p.stroke(h, u.rand(20, 50), 100, u.rand(70, 90));
    p.strokeWeight(px(0.004));
    p.line(x - px(size), y, x + px(size), y);
    p.line(x, y - px(size), x, y + px(size));
    p.strokeWeight(px(0.002));
    p.line(x - px(size * 0.5), y - px(size * 0.5), x + px(size * 0.5), y + px(size * 0.5));
    p.line(x + px(size * 0.5), y - px(size * 0.5), x - px(size * 0.5), y + px(size * 0.5));
  }

  // Soft center glow
  p.noStroke();
  for (let j = 5; j > 0; j--) {
    const t = j / 5;
    p.fill(u.hueShift(hue, 20), 30, 100, t * 15);
    p.ellipse(cx, cy, px(0.18 * t), px(0.18 * t));
  }
}
