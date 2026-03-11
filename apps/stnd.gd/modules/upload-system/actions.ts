// @ts-nocheck
/**
 * Upload System Actions
 */
import { defineAction } from "astro:actions";
import { z } from "zod";
import { ANONYMOUS_CONSTANTS } from "@modules/core/models/User";

export const actions = {
  uploadImage: defineAction({
    accept: "form",
    input: z.object({
      file: z.instanceof(File),
      noteId: z.string(),
    }),
    handler: async (input, context) => {
      const { file, noteId } = input;
      const { root } = context.locals;
      if (!root) throw new Error("Service unavailable");

      const ALLOWED_IMAGE_TYPES = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/gif",
        "image/webp",
        "image/svg+xml",
      ];
      if (!ALLOWED_IMAGE_TYPES.includes(file.type))
        throw new Error("Invalid file type");

      const { db, bucket } = root;
      const ext = file.name.split(".").pop()?.toLowerCase();
      const isTempNote = noteId.startsWith("temp-");
      let userId = root?.user?.raw?.id || ANONYMOUS_CONSTANTS.USER_ID;

      const hash = crypto.randomUUID();
      const filename = `${userId}/${noteId}/${hash}.${ext}`;

      // Convert file to bytes (Cloudflare Workers can't use streams across request contexts)
      const fileBytes = await file.arrayBuffer();

      await bucket.put(filename, fileBytes, {
        httpMetadata: { contentType: file.type },
      });

      if (!isTempNote) {
        await db
          .prepare(
            "INSERT INTO attachments (id, nano_id, filename, content_type, size, url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
          )
          .bind(
            filename,
            noteId,
            `${hash}.${ext}`,
            file.type,
            file.size,
            `/cdn/${filename}`,
            new Date().toISOString(),
          )
          .run();
      }

      return {
        success: true,
        url: `/cdn/${filename}`,
        filename: `${hash}.${ext}`,
      };
    },
  }),
};

export default actions;
