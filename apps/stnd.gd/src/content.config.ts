/**
 * Astro Content Collections Configuration
 *
 * This file defines custom loaders for Standard Garden's content sources:
 * 1. Local markdown files (for docs, manual, etc.)
 * 2. R2 bucket (for user-generated notes) - Direct R2 collection integration
 */

import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";
import type { Loader } from "astro/loaders";
import {
  S3Client,
  ListObjectsV2Command,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { parseFrontmatter } from "@stnd/press/helpers";

/**
 * Custom Loader for Cloudflare R2 Bucket
 * Uses S3 client at build time. Falls back to local glob if credentials are missing.
 */
export function r2Loader(options: { bucket: string }): Loader {
  const globLoader = glob({ pattern: "**/*.md", base: "./content" });

  return {
    name: "r2-loader",
    async load(context) {
      const { store, logger, parseData } = context;

      const accountId = process.env.R2_ACCOUNT_ID;
      const accessKeyId = process.env.R2_ACCESS_KEY_ID;
      const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
      const bucketName = process.env.R2_BUCKET_NAME || options.bucket;

      if (!accountId || !accessKeyId || !secretAccessKey) {
        logger.warn(
          "R2 credentials missing (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY). " +
            "Basculement sur les fichiers markdown locaux du dossier ./content.",
        );
        return globLoader.load(context);
      }

      const s3 = new S3Client({
        region: "auto",
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });

      try {
        logger.info(
          `Récupération des notes depuis le bucket R2 "${bucketName}"...`,
        );
        store.clear();

        const listCommand = new ListObjectsV2Command({
          Bucket: bucketName,
        });
        const listResult = await s3.send(listCommand);

        if (!listResult.Contents) {
          logger.info("Aucun objet trouvé dans le bucket R2.");
          return;
        }

        for (const obj of listResult.Contents) {
          if (!obj.Key || !obj.Key.endsWith(".md")) {
            continue;
          }

          const getCommand = new GetObjectCommand({
            Bucket: bucketName,
            Key: obj.Key,
          });
          const getResult = await s3.send(getCommand);
          const rawContent = await getResult.Body?.transformToString();

          if (!rawContent) {
            continue;
          }

          const { frontmatter, body } = parseFrontmatter(rawContent);

          const id = obj.Key;

          // Parse frontmatter data using Astro's validator/schema if any
          const parsedData = await parseData({ id, data: frontmatter });

          store.set({
            id,
            data: parsedData,
            body,
            digest: obj.ETag?.replace(/"/g, "") || String(Date.now()),
          });
        }

        logger.info(
          `Chargement réussi de ${store.keys().length} notes depuis R2.`,
        );
      } catch (err) {
        logger.error(
          `Échec du chargement depuis R2: ${err}. Basculement sur les fichiers locaux.`,
        );
        return globLoader.load(context);
      }
    },
  };
}

/**
 * Local Documentation Collection
 * Static markdown files in /content directory
 * We should not handle that here, but in the module instead there is the module guide for that
 */
// const docs = defineCollection({
//   loader: glob({ pattern: "**/*.md", base: "./content" }),
//   schema: z.object({
//     title: z.string().optional(),
//     theme: z.preprocess((value) => {
//       // Normalize empty/whitespace strings to undefined (consistent with garden schema)
//       if (typeof value === "string" && value.trim().length === 0) {
//         return undefined;
//       }
//       return value;
//     }, z.string().min(1).optional()),
//     visibility: z.enum(["public", "private", "unlisted"]).optional(),
//     // CSS custom properties (stdn-* variables)
//     "stdn-note-class": z.string().optional(),
//     "data-theme": z.string().optional(),
//   }),
// });

/**
 * Notes Collection (Database + R2)
 */
const notes = defineCollection({
  loader: r2Loader({ bucket: "standard-garden-content" }),
  schema: z.object({
    title: z.string(),
    content: z.string().optional(),
    theme: z.preprocess((value) => {
      // Normalize empty/whitespace strings to undefined (consistent with garden schema)
      if (typeof value === "string" && value.trim().length === 0) {
        return undefined;
      }
      return value;
    }, z.string().min(1).optional()),
    visibility: z.enum(["public", "private", "unlisted"]).default("public"),
    owner_id: z.number().optional(),
    username: z.string().optional(),
    nano_id: z.string().optional(),
    slug: z.string().optional(),
    created_at: z.coerce.date().optional(),
    updated_at: z.coerce.date().optional(),
    expires_at: z.coerce.date().optional().nullable(),
  }),
});

export const collections = {
  docs,
  notes,
};
