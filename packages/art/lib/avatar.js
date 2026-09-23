/**
 * Standard Art — Procedural SVG Avatar Engine
 *
 * Deterministic, zero-dependency, SSR-ready procedural avatar generator.
 * Produces crisp vector graphics at any scale (16px dock icon to 1024px hero)
 * with organic, harmonious OKLCH color science inspired by the Garden.
 *
 * Variants:
 *   - "aura": Luminous radial gradient mesh with organic atmospheric depth.
 *   - "botanical": Concentric growth rings and curved organic contours.
 *   - "bauhaus": Swiss / Bauhaus geometric harmony of overlapping arcs and sectors.
 *   - "mosaic": Modernized symmetric identicon matrix with rounded organic cells.
 */

import { hashCode, hashStrategy } from "./seed.js";

export const VARIANTS = ["aura", "botanical", "bauhaus", "mosaic"];

/**
 * Garden-inspired OKLCH color palettes.
 * Each palette defines cohesive hue ranges, lightness, and chroma for organic elegance.
 */
const PALETTES = [
  // Sage & Moss (botanical greens)
  { name: "moss", primaryHue: 140, hueSpread: 35, c: 0.12, lMin: 0.40, lMax: 0.85 },
  // Terracotta & Ochre (warm earth & ceramics)
  { name: "terracotta", primaryHue: 42, hueSpread: 25, c: 0.14, lMin: 0.42, lMax: 0.88 },
  // Slate & Mineral (deep stone, ocean, ink)
  { name: "slate", primaryHue: 235, hueSpread: 30, c: 0.11, lMin: 0.38, lMax: 0.84 },
  // Clay & Sand (soft organic neutrals & warm dusk)
  { name: "clay", primaryHue: 75, hueSpread: 40, c: 0.10, lMin: 0.45, lMax: 0.88 },
  // Lichen & Flora (golden green & meadow)
  { name: "lichen", primaryHue: 110, hueSpread: 30, c: 0.13, lMin: 0.42, lMax: 0.86 },
  // Twilight & Heather (deep indigo, wild berry, dusk)
  { name: "twilight", primaryHue: 295, hueSpread: 35, c: 0.13, lMin: 0.38, lMax: 0.82 },
  // Rust & Bronze (autumn leaves, bark)
  { name: "bronze", primaryHue: 28, hueSpread: 20, c: 0.15, lMin: 0.36, lMax: 0.82 },
];

/**
 * Derives a deterministic color palette from a seed.
 */
export function getAvatarPalette(seed) {
  const hash = hashCode(seed || "guest");
  const rng = hashStrategy(hash);

  const paletteTemplate = PALETTES[hash % PALETTES.length];
  const baseHue = (paletteTemplate.primaryHue + Math.floor(rng() * 30 - 15) + 360) % 360;

  const bgHue = baseHue;
  const bgL = 0.22 + rng() * 0.12; // deep, rich background
  const bgC = paletteTemplate.c * 0.7;

  const color1 = `oklch(${Math.round((paletteTemplate.lMax - 0.1 + rng() * 0.1) * 100)}% ${paletteTemplate.c.toFixed(3)} ${baseHue})`;
  const color2 = `oklch(${Math.round((0.55 + rng() * 0.2) * 100)}% ${(paletteTemplate.c * 1.2).toFixed(3)} ${(baseHue + paletteTemplate.hueSpread) % 360})`;
  const color3 = `oklch(${Math.round((0.65 + rng() * 0.2) * 100)}% ${(paletteTemplate.c * 0.9).toFixed(3)} ${(baseHue - paletteTemplate.hueSpread + 360) % 360})`;
  const color4 = `oklch(${Math.round((0.85 + rng() * 0.1) * 100)}% ${(paletteTemplate.c * 0.7).toFixed(3)} ${(baseHue + 180) % 360})`;
  const bg = `oklch(${Math.round(bgL * 100)}% ${bgC.toFixed(3)} ${bgHue})`;

  return {
    bg,
    colors: [color1, color2, color3, color4],
    baseHue,
    hash,
  };
}

/**
 * Generates an SVG avatar model from a seed string.
 *
 * @param {Object} options
 * @param {string} options.seed - Unique identifier (username, email, or id)
 * @param {string} [options.variant="auto"] - "auto" | "aura" | "botanical" | "bauhaus" | "mosaic"
 * @param {string} [options.initials=""] - Optional initials string (e.g. "FL")
 * @param {boolean} [options.showInitials=false] - Whether to overlay the monogram
 * @param {number} [options.size=128] - ViewBox resolution
 * @returns {Object} Structured avatar data and raw SVG string
 */
export function generateAvatarData({
  seed = "guest",
  variant = "auto",
  initials = "",
  showInitials = false,
  size = 128,
} = {}) {
  const hash = hashCode(seed || "guest");
  const rng = hashStrategy(hash);
  const palette = getAvatarPalette(seed);

  // Auto-pick variant deterministically if not explicitly provided
  const activeVariant =
    variant && VARIANTS.includes(variant)
      ? variant
      : VARIANTS[hash % VARIANTS.length];

  let innerElements = "";

  switch (activeVariant) {
    case "aura": {
      // Atmospheric radiant mesh with layered radial spheres
      const id = `aura-${hash.toString(36)}`;
      const cx1 = 20 + rng() * 60;
      const cy1 = 20 + rng() * 60;
      const r1 = 50 + rng() * 40;

      const cx2 = 30 + rng() * 60;
      const cy2 = 30 + rng() * 60;
      const r2 = 45 + rng() * 35;

      const cx3 = 40 + rng() * 40;
      const cy3 = 40 + rng() * 40;
      const r3 = 35 + rng() * 30;

      innerElements = `
        <defs>
          <radialGradient id="${id}-g1" cx="${cx1}%" cy="${cy1}%" r="${r1}%">
            <stop offset="0%" stop-color="${palette.colors[0]}" stop-opacity="0.95" />
            <stop offset="60%" stop-color="${palette.colors[1]}" stop-opacity="0.6" />
            <stop offset="100%" stop-color="${palette.bg}" stop-opacity="0" />
          </radialGradient>
          <radialGradient id="${id}-g2" cx="${cx2}%" cy="${cy2}%" r="${r2}%">
            <stop offset="0%" stop-color="${palette.colors[2]}" stop-opacity="0.9" />
            <stop offset="70%" stop-color="${palette.colors[3]}" stop-opacity="0.4" />
            <stop offset="100%" stop-color="${palette.bg}" stop-opacity="0" />
          </radialGradient>
          <radialGradient id="${id}-g3" cx="${cx3}%" cy="${cy3}%" r="${r3}%">
            <stop offset="0%" stop-color="${palette.colors[1]}" stop-opacity="0.8" />
            <stop offset="100%" stop-color="${palette.bg}" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect width="${size}" height="${size}" fill="${palette.bg}" />
        <rect width="${size}" height="${size}" fill="url(#${id}-g1)" />
        <rect width="${size}" height="${size}" fill="url(#${id}-g2)" style="mix-blend-mode: screen;" />
        <circle cx="${(cx3 / 100) * size}" cy="${(cy3 / 100) * size}" r="${(r3 / 100) * size}" fill="url(#${id}-g3)" />
      `;
      break;
    }

    case "botanical": {
      // Concentric organic growth rings and curved contours
      const ringCount = 4 + Math.floor(rng() * 3);
      const centerOffsetX = (rng() - 0.5) * (size * 0.25);
      const centerOffsetY = (rng() - 0.5) * (size * 0.25);
      const cx = size / 2 + centerOffsetX;
      const cy = size / 2 + centerOffsetY;

      let ringsSvg = `<rect width="${size}" height="${size}" fill="${palette.bg}" />`;

      for (let i = ringCount; i >= 1; i--) {
        const radius = (i / ringCount) * (size * 0.58);
        const strokeColor = palette.colors[(i + hash) % palette.colors.length];
        const fillColor = palette.colors[(i + hash + 1) % palette.colors.length];
        const opacity = (0.25 + (i / ringCount) * 0.7).toFixed(2);
        const strokeW = (2 + rng() * 3.5).toFixed(1);

        // Perturb each circle slightly with an elliptical tilt
        const rx = radius * (0.85 + rng() * 0.3);
        const ry = radius * (0.85 + rng() * 0.3);
        const angle = Math.floor(rng() * 360);

        ringsSvg += `
          <ellipse
            cx="${cx.toFixed(1)}"
            cy="${cy.toFixed(1)}"
            rx="${rx.toFixed(1)}"
            ry="${ry.toFixed(1)}"
            transform="rotate(${angle} ${cx.toFixed(1)} ${cy.toFixed(1)})"
            fill="${fillColor}"
            fill-opacity="${(parseFloat(opacity) * 0.25).toFixed(2)}"
            stroke="${strokeColor}"
            stroke-width="${strokeW}"
            stroke-opacity="${opacity}"
          />
        `;
      }

      // Add a central organic seed node
      ringsSvg += `
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(size * 0.08).toFixed(1)}" fill="${palette.colors[0]}" />
      `;
      innerElements = ringsSvg;
      break;
    }

    case "bauhaus": {
      // Swiss / Bauhaus geometric harmony: 4-6 balanced shapes with blend modes
      const shapeCount = 4 + Math.floor(rng() * 3);
      let shapesSvg = `<rect width="${size}" height="${size}" fill="${palette.bg}" />`;

      const gridPositions = [
        [0, 0], [size / 2, 0],
        [0, size / 2], [size / 2, size / 2],
        [size / 4, size / 4],
      ];

      for (let i = 0; i < shapeCount; i++) {
        const shapeType = Math.floor(rng() * 4); // 0: circle, 1: quarter-circle arc, 2: rect/pill, 3: triangle
        const pos = gridPositions[Math.floor(rng() * gridPositions.length)];
        const color = palette.colors[i % palette.colors.length];
        const opacity = (0.45 + rng() * 0.5).toFixed(2);

        if (shapeType === 0) {
          // Circle or ring
          const r = (size * (0.2 + rng() * 0.3)).toFixed(1);
          shapesSvg += `<circle cx="${pos[0] + size / 4}" cy="${pos[1] + size / 4}" r="${r}" fill="${color}" fill-opacity="${opacity}" />`;
        } else if (shapeType === 1) {
          // Quarter-circle sector
          const r = (size * 0.5).toFixed(1);
          const startX = pos[0];
          const startY = pos[1];
          const rot = Math.floor(rng() * 4) * 90;
          shapesSvg += `
            <g transform="rotate(${rot} ${startX + size / 4} ${startY + size / 4})">
              <path d="M ${startX} ${startY} L ${startX + parseFloat(r)} ${startY} A ${r} ${r} 0 0 1 ${startX} ${startY + parseFloat(r)} Z" fill="${color}" fill-opacity="${opacity}" />
            </g>
          `;
        } else if (shapeType === 2) {
          // Pill or rounded rect
          const w = (size * (0.3 + rng() * 0.35)).toFixed(1);
          const h = (size * (0.15 + rng() * 0.3)).toFixed(1);
          const rad = (Math.min(parseFloat(w), parseFloat(h)) / 2).toFixed(1);
          const rot = Math.floor(rng() * 4) * 45;
          shapesSvg += `
            <rect x="${pos[0]}" y="${pos[1]}" width="${w}" height="${h}" rx="${rad}" transform="rotate(${rot} ${pos[0] + parseFloat(w) / 2} ${pos[1] + parseFloat(h) / 2})" fill="${color}" fill-opacity="${opacity}" />
          `;
        } else {
          // Diagonal triangle
          const s = (size * 0.45).toFixed(1);
          shapesSvg += `
            <polygon points="${pos[0]},${pos[1]} ${pos[0] + parseFloat(s)},${pos[1]} ${pos[0]},${pos[1] + parseFloat(s)}" fill="${color}" fill-opacity="${opacity}" />
          `;
        }
      }
      innerElements = shapesSvg;
      break;
    }

    case "mosaic":
    default: {
      // 5x5 symmetric modern matrix identicon with rounded cells
      const gridSize = 5;
      const cellSize = size / gridSize;
      const cornerRad = (cellSize * 0.35).toFixed(1);

      let cellsSvg = `<rect width="${size}" height="${size}" fill="${palette.bg}" />`;

      // Generate half grid (columns 0..2) and mirror to columns 3..4
      for (let row = 0; row < gridSize; row++) {
        for (let col = 0; col < Math.ceil(gridSize / 2); col++) {
          const isFilled = rng() > 0.45;
          if (isFilled) {
            const colorIdx = Math.floor(rng() * palette.colors.length);
            const color = palette.colors[colorIdx];
            const opacity = (0.75 + rng() * 0.25).toFixed(2);

            const x1 = (col * cellSize).toFixed(1);
            const y1 = (row * cellSize).toFixed(1);

            cellsSvg += `<rect x="${x1}" y="${y1}" width="${cellSize.toFixed(1)}" height="${cellSize.toFixed(1)}" rx="${cornerRad}" fill="${color}" fill-opacity="${opacity}" />`;

            // Mirror column if not the center column
            if (col < Math.floor(gridSize / 2)) {
              const mirrorCol = gridSize - 1 - col;
              const x2 = (mirrorCol * cellSize).toFixed(1);
              cellsSvg += `<rect x="${x2}" y="${y1}" width="${cellSize.toFixed(1)}" height="${cellSize.toFixed(1)}" rx="${cornerRad}" fill="${color}" fill-opacity="${opacity}" />`;
            }
          }
        }
      }
      innerElements = cellsSvg;
      break;
    }
  }

  // Monogram / Initials overlay if requested
  let initialsElement = "";
  if (showInitials && initials) {
    const cleanInitials = initials.slice(0, 2).toUpperCase();
    const fontSize = Math.round(size * 0.38);
    initialsElement = `
      <g class="avatar-monogram">
        <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.28}" fill="rgba(0, 0, 0, 0.25)" filter="blur(4px)" />
        <text
          x="50%"
          y="50%"
          dy="0.36em"
          text-anchor="middle"
          fill="#ffffff"
          font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Inter', sans-serif"
          font-weight="700"
          font-size="${fontSize}px"
          letter-spacing="-0.03em"
        >${cleanInitials}</text>
      </g>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style="display:block;border-radius:inherit;">${innerElements}${initialsElement}</svg>`;

  return {
    variant: activeVariant,
    palette,
    svg,
    size,
  };
}

/**
 * Generates an SVG string representation of an avatar.
 */
export function generateAvatarSvg(options = {}) {
  return generateAvatarData(options).svg;
}
