/**
 * Standard Art — Package Entry Point
 *
 * The generative art engine for the Standard design system.
 * Seed in → Art out. Any size. Any context.
 *
 * Architecture:
 *   seed.js          → Hash, PRNG, strategies (hash / parametric / lerp)
 *   identity.js      → Username → visual DNA
 *   pointer.svelte.js → Shared reactive pointer for interactivity
 *   styles/*         → Pluggable art styles (Blobs, Waves, Geo, Field)
 *   components/*     → Svelte components that consume the art engine
 */

// ── Lib ──
export { hashCode, createRng, createUtils, hashStrategy, parametricStrategy, lerpStrategy } from "./lib/seed.js";
export { createIdentity } from "./lib/identity.js";
export { getPointer } from "./lib/pointer.svelte.js";
export { generateAvatarSvg, generateAvatarData, getAvatarPalette, VARIANTS } from "./lib/avatar.js";

// ── Styles ──
export { blobs, waves, geo, field, all as allStyles } from "./lib/styles/index.js";

// ── Components ──
export { default as GenerativeArt } from "./components/GenerativeArt.svelte";
export { default as IdentityProvider } from "./components/IdentityProvider.svelte";
export { default as Avatar } from "./components/Avatar.svelte";
export { default as ArtInput } from "./components/ArtInput.svelte";
export { default as ArtButton } from "./components/ArtButton.svelte";
export { default as ArtTextarea } from "./components/ArtTextarea.svelte";
