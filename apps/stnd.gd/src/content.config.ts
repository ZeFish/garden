/**
 * Astro Content Collections Configuration
 *
 * This file defines the notes collection loader for Standard Garden:
 * - Cloudflare R2 at build time when credentials are available
 * - Local markdown fallback from ./content when credentials are missing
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
import { vaultLoader } from "@stnd/loader-vault";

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
            "Falling back to local markdown files from ./content.",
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
          `Loading notes from R2 bucket "${bucketName}"...`,
        );
        store.clear();

        const listCommand = new ListObjectsV2Command({
          Bucket: bucketName,
        });
        const listResult = await s3.send(listCommand);

        if (!listResult.Contents) {
          logger.info("No objects found in the R2 bucket.");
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
          `Successfully loaded ${store.keys().length} notes from R2.`,
        );
      } catch (err) {
        logger.error(
          `Failed to load from R2: ${err}. Falling back to local files.`,
        );
        return globLoader.load(context);
      }
    },
  };
}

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

/**
 * Articles Collection (local Obsidian vault, Articles/ only)
 *
 * Sourced directly from `vault/Atelier/Articles/` — used by the
 * build-time RSS feed in `modules/rss/`, independent of the D1-backed
 * `notes` collection above. Scoped to this one folder rather than the
 * whole vault (~5,200 published notes): syncing the entire vault made
 * local `astro dev` startup exceed 30s and blew the content-sync time up
 * to minutes for a feed that only ever needs these ~12 files.
 */
const articles = defineCollection({
  // Every article may be a draft at once: an empty feed is a normal state here.
  loader: vaultLoader({ path: "../../vault/Atelier/Articles", allowEmpty: true }),
  schema: z.object({}).passthrough(),
});

export const collections = {
  notes,
  articles,
};
