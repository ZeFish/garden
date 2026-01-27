// @ts-nocheck
/**
 * Astro Actions - Server-side mutations
 *
 * This file is now a lean aggregation shell that pulls actions 
 * from the Standard Plugin System.
 */
import { actions as pluginActions } from "virtual:standard/actions";

export const server = {
  ...(pluginActions || {})
};
