// @ts-nocheck
/**
 * Mycelium Module Actions
 */
import { defineAction } from "astro:actions";
import { z } from "zod";

export const actions = {
  getMycelium: defineAction({
    accept: "json",
    input: z.object({
      limit: z.number().min(1).max(100).default(20),
      offset: z.number().min(0).default(0),
      sort: z.enum(["recent", "random", "neighborhood", "roots"]).default("recent"),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      const { notes, total, hasMore } = await root.garden.getPublicNotes(input);
      return {
        success: true,
        notes: notes.map((n) => n.raw),
        pagination: { ...input, total, hasMore },
      };
    },
  }),
};

export default actions;
