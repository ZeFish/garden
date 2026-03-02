/**
 * Standard Art — Style Registry
 *
 * All available generative styles.
 * Each style exports a `draw(p, S, hue, utils)` function.
 * Add new styles here — they're automatically available everywhere.
 */

import { draw as blobs } from "./Blobs.js";
import { draw as waves } from "./Waves.js";
import { draw as geo } from "./Geo.js";
import { draw as field } from "./Field.js";

export { blobs, waves, geo, field };

/** All styles as an array for random picking */
export const all = [
  { name: "blobs", draw: blobs },
  { name: "waves", draw: waves },
  { name: "geo", draw: geo },
  { name: "field", draw: field },
];
