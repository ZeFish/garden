// @ts-nocheck
/**
 * Upload System Actions
 */
import { defineAction } from "astro:actions";
import { z } from "zod";
import { ANONYMOUS_CONSTANTS } from "@modules/core/models/User";
import { assertStorageQuota } from "@modules/core/models/StorageQuota";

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
      const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
      const isTempNote = noteId.startsWith("temp-");
      let userId = root?.user?.raw?.id || ANONYMOUS_CONSTANTS.USER_ID;
      const userTier = root?.user?.raw?.tier || (userId === ANONYMOUS_CONSTANTS.USER_ID ? "anonymous" : "free");

      // Compute SHA-256 content hash for deterministic storage & deduplication
      const fileBytes = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest("SHA-256", fileBytes);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const contentHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

      const filename = `${userId}/attachments/${contentHash}.${ext}`;

      // Check if file already exists in R2
      const existing = await bucket.head(filename);

      if (!existing) {
        // Only verify and deduct storage quota if file is new
        await assertStorageQuota(db, {
          userId,
          userTier,
          nanoId: isTempNote ? null : noteId,
          fileSizeBytes: file.size,
        });

        await bucket.put(filename, fileBytes, {
          httpMetadata: { contentType: file.type },
        });
      } else {
        // Even for existing files, enforce platform 100MB single-file limit
        const { MAX_FILE_SIZE_BYTES } = await import("@modules/core/models/StorageQuota");
        if (file.size > MAX_FILE_SIZE_BYTES) {
          throw new Error(`File size (${Math.round(file.size / (1024 * 1024))} MB) exceeds maximum allowed (100 MB).`);
        }
      }

      if (!isTempNote) {
        await db
          .prepare(
            "INSERT OR IGNORE INTO attachments (id, nano_id, filename, content_type, size, url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
          )
          .bind(
            filename,
            noteId,
            `${contentHash}.${ext}`,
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
        filename: `${contentHash}.${ext}`,
      };
    },
  }),
};

export default actions;
