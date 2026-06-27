import type Garden from "./Garden";
import type { Note } from "./Note";
import type Root from "./Root";
import Log from "@stnd/log";

const log = Log({ scope: "Mycelium" }) as any;

export interface ConnectionOptions {
  limit?: number;
  includeBacklinks?: boolean;
  includeRelated?: boolean;
}

/**
 * MYCELIUM - The Network Service
 *
 * Handles connections between nodes in the garden.
 * - Backlinks (SQL)
 * - Related Notes (Vector/AI)
 */
export class Mycelium {
  /**
   * Find all connections (backlinks + related) for a note
   */
  static async connections(
    garden: Garden,
    noteId: string,
    options: ConnectionOptions = {},
  ): Promise<Note[]> {
    const {
      limit = 10,
      includeBacklinks = true,
      includeRelated = true,
    } = options;

    log.info("   Find:       ", { noteId, limit });

    const connections: Note[] = [];

    try {
      if (includeBacklinks) {
        const backlinks = await Mycelium.getBacklinks(garden, noteId);
        connections.push(...backlinks);
      }

      if (includeRelated && garden.root.vectorize && garden.root.ai) {
        const related = await Mycelium.getRelatedByEmbedding(
          garden,
          noteId,
          limit,
        );
        connections.push(...related);
      }

      const uniqueConnections = Array.from(
        new Map(connections.map((note) => [note.raw.nano_id, note])).values(),
      );

      return uniqueConnections.slice(0, limit);
    } catch (error: any) {
      log.error("Connection discovery failed", {
        error: error.message,
        noteId,
      });
      return [];
    }
  }

  /**
   * Get backlinks for a note
   */
  static async getBacklinks(garden: Garden, noteId: string): Promise<Note[]> {
    try {
      const targetRow = await garden.root.db
        .prepare("SELECT slug, owner_id FROM notes WHERE nano_id = ?")
        .bind(noteId)
        .first();

      if (!targetRow) {
        log.warn("Target note not found for backlinks", { noteId });
        return [];
      }

      // @ts-ignore
      const targetSlug = targetRow.slug;
      // @ts-ignore
      const targetOwnerId = targetRow.owner_id;

      const ownerId = garden.owner?.raw?.id ?? null;
      const backlinksResult = await garden.root.db
        .prepare(
          `SELECT DISTINCT n.*, u.username
           FROM edges e
           JOIN notes n ON e.source_id = n.nano_id
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE e.target_slug = ?
           AND (e.target_owner_id IS NULL OR e.target_owner_id = ?)
           AND n.visibility = 'public'
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
           AND (
             (n.owner_id = ? AND ? IS NOT NULL)
             OR NOT (u.tier = 'paid' AND json_extract(u.settings, '$.profileDefaults.mycelium') = false)
           )
           ORDER BY n.created_at DESC`,
        )
        .bind(targetSlug, targetOwnerId, ownerId, ownerId)
        .all();

      const { Note: NoteModel } = await import("./Note");
      return (backlinksResult.results || []).map(
        (row: any) => new NoteModel(garden.root, row),
      );
    } catch (error: any) {
      log.error("Backlink fetch failed", {
        error: error.message,
        noteId,
      });
      return [];
    }
  }

  /**
   * Get related notes by vector embedding
   */
  static async getRelatedByEmbedding(
    garden: Garden,
    noteId: string,
    limit: number = 5,
  ): Promise<Note[]> {
    if (!garden.root.vectorize || !garden.root.ai) {
      log.info("AI/Vectorize not available, skipping semantic search");
      return [];
    }

    try {
      // First, try to get the vector for this note
      // @ts-ignore
      const vectors = await garden.root.vectorize.getByIds([noteId]);
      const noteVector = vectors?.[0]?.values;

      if (!noteVector) {
        log.info(
          "No vector found in index for note, skipping semantic search",
          { noteId },
        );
        return [];
      }

      // @ts-ignore
      const queryResult = await garden.root.vectorize.query(noteVector, {
        topK: limit + 1,
        returnMetadata: true,
      });

      if (!queryResult || !queryResult.matches) {
        return [];
      }

      const relatedIds = queryResult.matches
        .filter((match: any) => match.id !== noteId)
        .map((match: any) => match.id)
        .slice(0, limit);

      if (relatedIds.length === 0) {
        return [];
      }

      const placeholders = relatedIds.map(() => "?").join(",");
      const ownerId = garden.owner?.raw?.id ?? null;
      const result = await garden.root.db
        .prepare(
          `SELECT n.*, u.username
           FROM notes n
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE n.nano_id IN (${placeholders})
           AND n.visibility = 'public'
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
           AND (
             (n.owner_id = ? AND ? IS NOT NULL)
             OR NOT (u.tier = 'paid' AND json_extract(u.settings, '$.profileDefaults.mycelium') = false)
           )`,
        )
        .bind(...relatedIds, ownerId, ownerId)
        .all();

      const { Note: NoteModel } = await import("./Note");
      return (result.results || []).map(
        (row: any) => new NoteModel(garden.root, row),
      );
    } catch (error: any) {
      // If Vectorize binding is not available locally, log as debug to avoid noisy errors.
      if (
        error &&
        error.message === "Binding VECTORIZE needs to be run remotely"
      ) {
        log.warn("Only available remotely");
        return [];
      }
      log.error("Semantic search failed", { error: error.message, noteId });
      return [];
    }
  }

  /**
   * Automatically generate semantic grafts (links) inside a note in the background.
   */
  static async generateGrafts(
    root: Root,
    noteId: string,
    content: string,
  ): Promise<void> {
    const { db, vectorize, ai } = root;
    if (!db || !vectorize || !ai) {
      log.info("AI/Vectorize or DB not available, skipping semantic grafting");
      return;
    }

    try {
      // 1. Delete any existing grafts for this note first
      await db
        .prepare("DELETE FROM mycelial_grafts WHERE source_id = ?")
        .bind(noteId)
        .run();

      // 2. Fetch the note's embedding
      const vectors = await vectorize.getByIds([noteId]);
      const noteVector = vectors?.[0]?.values;
      if (!noteVector) {
        log.info("No vector found in index for note, skipping semantic grafting", { noteId });
        return;
      }

      // 3. Query Vectorize for top 10 matches (potential candidates)
      const queryResult = await vectorize.query(noteVector, {
        topK: 11, // Limit 10 (excluding the note itself)
        returnMetadata: true,
      });

      if (!queryResult || !queryResult.matches) return;

      const candidateIds = queryResult.matches
        .filter((match: any) => match.id !== noteId)
        .map((match: any) => match.id);

      if (candidateIds.length === 0) return;

      // 4. Fetch details of candidates from D1
      const placeholders = candidateIds.map(() => "?").join(",");
      const result = await db
        .prepare(
          `SELECT n.nano_id, n.slug, n.title, n.owner_id, u.username
           FROM notes n
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE n.nano_id IN (${placeholders})
           AND n.visibility = 'public'
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))`
        )
        .bind(...candidateIds)
        .all();

      const candidates = result.results || [];
      if (candidates.length === 0) return;

      // 5. Query Anthropic Claude to find exact spans of text in note content that match candidates
      const anthropicKey = root.env?.ANTHROPIC_API_KEY;
      if (!anthropicKey) {
        log.warn("Anthropic key missing, skipping semantic grafting");
        return;
      }

      const systemPrompt = `You are the Mycelium, the connecting intelligence of standard.garden.
You will be provided with a Note's text, and a list of Candidate target notes.

Your job is to identify exact phrases in the Note's text that represent or refer to the concepts in the Candidate target notes.

Candidates:
${candidates.map((c: any) => `- Title: "${c.title}", Slug: "${c.slug}", Owner: "${c.username || c.owner_id}", ID: "${c.nano_id}"`).join("\n")}

Rules:
1. The 'phrase' MUST exist exactly, word-for-word, case-sensitive, in the Note content.
2. Only match a phrase if it genuinely relates to the candidate note's concept.
3. If a candidate matches, return the exact phrase and its corresponding Candidate ID.
4. If no candidates match, return an empty array.
5. Return ONLY a valid JSON array of objects, with keys: "phrase" and "candidateId".
6. Do NOT return markdown code fences, do NOT explain, do NOT write markdown. Just the raw JSON.`;

      const userMessage = `Note Content:\n${content.slice(0, 8000)}`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": anthropicKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 1024,
          system: systemPrompt,
          messages: [{ role: "user", content: userMessage }],
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        log.error("Anthropic API error in grafting:", response.status, text);
        return;
      }

      const data: any = await response.json();
      const rawText = (data.content?.[0]?.text || "").trim();
      const cleanedText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

      let parsedGrafts: Array<{ phrase: string; candidateId: string }> = [];
      try {
        parsedGrafts = JSON.parse(cleanedText);
      } catch {
        log.error("AI returned invalid JSON for grafting:", cleanedText);
        return;
      }

      // 6. Store valid grafts in SQLite
      for (const graft of parsedGrafts) {
        // Validate exact match exists in the content
        if (!content.includes(graft.phrase)) {
          log.warn("Grafted phrase not found exactly in content, skipping", { phrase: graft.phrase });
          continue;
        }

        const candidate = candidates.find((c: any) => c.nano_id === graft.candidateId);
        if (!candidate) continue;

        await db
          .prepare(
            `INSERT INTO mycelial_grafts (source_id, target_slug, target_owner_id, target_title, target_username, phrase)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .bind(
            noteId,
            candidate.slug,
            candidate.owner_id,
            candidate.title,
            candidate.username || null,
            graft.phrase
          )
          .run();
      }

      log.info(`Generated ${parsedGrafts.length} grafts for note: ${noteId}`);
    } catch (e: any) {
      log.error("Mycelial grafting failed:", { error: e.message, noteId });
    }
  }
}
