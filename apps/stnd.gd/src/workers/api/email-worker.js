/**
 * Cloudflare Email Worker - Email to Note
 * Receives emails and creates notes in Standard Garden
 *
 * Setup:
 * 1. Deploy this worker: wrangler deploy functions/api/email-worker.js
 * 2. Configure Cloudflare Email Routing:
 *    - Domain: notes.standard.garden
 *    - Destination: This worker
 *    - Catch-all: Enabled
 * 3. Add D1 and R2 bindings in wrangler.toml
 */

import PostalMime from "postal-mime";
import { getUserByEmailToken } from "../../lib/core/users/data.js";
import { generateShortId, slugify } from "../../lib/shared/string.js";
import { constructNoteUrl } from "../../shared/urls.js";
import Log from "@stnd/log";

const log = Log({ scope: "email-worker" });

/**
 * Extract plain text from email message
 * Prioritizes text/plain. HTML emails without plain text are rejected for security.
 */
async function extractPlainText(message) {
  try {
    const parser = new PostalMime();
    const email = await parser.parse(message.raw);

    // Only accept plain text emails for security
    // HTML emails are rejected to prevent XSS vulnerabilities
    if (email.text) {
      return email.text.trim();
    }

    // No plain text content - reject the email
    return null;
  } catch (error) {
    log.error("Failed to parse email:", error);
    return null;
  }
}

/**
 * Extract email token from recipient address
 * Format: {username}-{token}@notes.standard.garden
 * Returns the token part (16 lowercase hex characters)
 */
function extractEmailToken(toAddress) {
  // Parse email address (e.g., "john-abc123def456@notes.standard.garden")
  // Token is 16 lowercase hex characters [0-9a-f]
  const match = toAddress.match(/^[^-]+-([0-9a-f]{16})@/);
  return match ? match[1] : null;
}

/**
 * Create a note from email content
 */
async function createNoteFromEmail(env, user, subject, content, fromEmail) {
  const db = env.DB;
  const bucket = env.GARDEN_BUCKET;

  if (!db || !bucket) {
    throw new Error("Database or storage not available");
  }

  // Generate note identifiers
  const nanoId = generateShortId();
  const title = subject || "Untitled Note";
  const slug = slugify(title) || nanoId;

  // Store content in R2
  const r2Key = `notes/${nanoId}.md`;
  await bucket.put(r2Key, content, {
    httpMetadata: {
      contentType: "text/markdown",
    },
  });

  // Create note in database
  const now = new Date().toISOString();
  await db
    .prepare(
      `
      INSERT INTO notes (
        nano_id, slug, owner_id, title, content,
        visibility, content_r2_key, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    )
    .bind(
      nanoId,
      slug,
      user.id,
      title,
      content,
      "public", // Default to public for email notes
      r2Key,
      now,
      now,
    )
    .run();

  log.info(`Note created from email: ${nanoId} for user ${user.id}`);

  // Build canonical note object for URL construction and use shared helper
  const createdNote = {
    owner_id: user.id,
    username: user.username,
    nano_id: nanoId,
    slug: slug,
  };
  const noteUrl = constructNoteUrl(
    createdNote,
    "https://standard.garden",
    false,
  );

  return {
    nano_id: nanoId,
    slug: slug,
    title: title,
    url: noteUrl,
  };
}

/**
 * Main email handler
 */
export default {
  async email(message, env, ctx) {
    try {
      const to = message.to;
      const from = message.from;
      const subject = message.headers.get("subject") || "Untitled";

      log.info(`Received email from ${from} to ${to}`);

      // Extract email token from recipient address
      const emailToken = extractEmailToken(to);
      if (!emailToken) {
        log.error(`Invalid email format: ${to}`);
        message.setReject("Invalid email address format");
        return;
      }

      // Find user by email token
      const user = await getUserByEmailToken(env.DB, emailToken);
      if (!user) {
        log.error(`User not found for token: ${emailToken}`);
        message.setReject("User not found");
        return;
      }

      // Verify sender email matches user's registered email
      if (from.toLowerCase() !== user.email.toLowerCase()) {
        log.error(
          `Sender email ${from} does not match user email ${user.email}`,
        );
        message.setReject("Sender email does not match account");
        return;
      }

      // Extract email content
      const content = await extractPlainText(message);
      if (!content) {
        log.error("Email has no plain text content");
        message.setReject(
          "Email must contain plain text (HTML-only emails are not supported)",
        );
        return;
      }

      // Create note
      const note = await createNoteFromEmail(env, user, subject, content, from);

      log.success(`Successfully created note: ${note.url}`);

      // Optional: Send confirmation email back to user
      // (Requires Resend or similar email service)
      // await sendConfirmationEmail(user.email, note);
    } catch (error) {
      log.error("Error processing email:", error);
      message.setReject("Failed to process email");
    }
  },
};
