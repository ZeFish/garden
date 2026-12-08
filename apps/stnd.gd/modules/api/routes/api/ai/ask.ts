/**
 * Endpoint API : Recherche sémantique RAG sur les notes
 * POST /api/ai/ask
 *
 * Authentifié via x-api-key.
 * Vectorise la question, trouve les notes associées dans Vectorize,
 * puis interroge Llama 3.1 8B sur Cloudflare Workers AI pour formuler la réponse.
 */

import { getCorsHeaders } from "@stnd/server/cors";
import { rateLimit } from "../../../rate-limit";

const CORS = getCorsHeaders(undefined, {
  methods: ["POST", "OPTIONS"],
  headers: ["x-api-key", "Content-Type"],
});

import Author from "@modules/core/models/Author";
import { Note } from "@modules/core/models/Note";

export async function POST({ request, locals }: any) {
  const { root } = locals;
  if (!root?.db) {
    return json({ error: "Service unavailable" }, 503);
  }
  if (locals?.runtime?.env?.HYPHE_DISABLED === "true") {
    return json({ error: "Hyphe AI is temporarily paused for maintenance." }, 503);
  }

  let userId = null;
  let username = null;

  const apiKey = request.headers.get("x-api-key")?.trim();
  if (apiKey) {
    const row = await Author.resolveApiKey(root.db, apiKey);
    if (row) {
      userId = row.id;
      username = row.username;
    } else {
      return json({ error: "Invalid API key" }, 401);
    }
  } else if (root.user?.raw?.id && root.user.raw.isAuthenticated) {
    // Authentification par session de navigateur (appel depuis le Launcher web)
    userId = root.user.raw.id;
    username = root.user.raw.username;
  }

  const clientIp = request.headers.get("cf-connecting-ip") || "anonymous";
  const isAnonymous = !userId;

  // Limitation stricte du taux d'appels IA
  // Pour les utilisateurs anonymes, on limite par adresse IP pour protéger le serveur
  const rateLimitKey = userId ? `ai-ask:${userId}` : `ai-ask-anon:${clientIp}`;
  const limited = await rateLimit(root.db, rateLimitKey, 15, 60);
  if (limited) return limited;

  const { ai, vectorize } = root;
  if (!ai || !vectorize) {
    return json({ error: "AI or semantic search service unavailable" }, 503);
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const { question = "", scope } = body;
  if (!question.trim()) {
    return json({ error: "Empty question" }, 400);
  }

  // Détection d'intention explicite d'interroger le Mycélium / Communs
  const myceliumPattern = /\b(myc[eé]lium|communs?|commons?|les autres|d'autres jardiniers|d'autres auteurs|le r[eé]seau|the network|other gardeners|other authors)\b/i;
  const hasMyceliumIntent = myceliumPattern.test(question);
  const isMyceliumQuery = scope === "mycelium" || hasMyceliumIntent;

  try {
    // 1. Vectoriser la question
    const embeddingResult = await ai.run("@cf/baai/bge-base-en-v1.5", {
      text: question,
    });
    const questionVector = embeddingResult?.data?.[0];
    if (!questionVector) {
      return json({ error: "Failed to generate embedding for question" }, 500);
    }

    // 2. Recherche des notes proches sur Vectorize (top 15)
    const matchesResult = await vectorize.query(questionVector, {
      topK: 15,
      returnMetadata: true,
    });

    const candidateIds = (matchesResult?.matches || []).map((m: any) => m.id);
    if (candidateIds.length === 0) {
      return json({ answer: "Hyphe couldn't find relevant notes in the garden to answer this question." }, 200);
    }

    // 3. Charger les notes sémantiques correspondantes, scopées à ce qui est accessible.
    const placeholders = candidateIds.map(() => "?").join(",");
    const conditions = [
      `n.nano_id IN (${placeholders})`,
      "n.composted = 0",
      "n.password_hash IS NULL",
      `COALESCE(json_extract(u.settings, '$.profileDefaults."garden-hyphe"'), 1) != 0`,
    ];
    const queryParams: any[] = [...candidateIds];

    // Hyphe reads private notes only for an author on Pro who allowed it, and
    // then only for that author. A gardener who left the Mycelium
    // (`garden-mycelium: false`) stays in their own Hyphe, but never surfaces
    // in anyone else's question.
    const privateOk = userId ? await Note.hypheMayReadPrivate(root, userId) : false;
    const ownVisibility = privateOk ? "1 = 1" : "n.visibility != 'private'";
    const inMyceliumClause = `(u.tier != 'paid' OR u.tier IS NULL OR COALESCE(json_extract(u.settings, '$.profileDefaults."garden-mycelium"'), json_extract(u.settings, '$.profileDefaults.mycelium'), 1) != 0)`;

    const gardenOwnerId = root.garden?.isPersonal
      ? (root.garden?.owner?.raw?.id ?? null)
      : null;

    let myceliumHints: { count: number; authors: string[] } | null = null;

    if (gardenOwnerId) {
      const isGardenOwner = userId === gardenOwnerId;
      conditions.push("n.owner_id = ?");
      queryParams.push(gardenOwnerId);
      conditions.push(isGardenOwner ? ownVisibility : "n.visibility = 'public'");
    } else if (isAnonymous) {
      // Les visiteurs anonymes ont uniquement accès aux notes publiques de tout le réseau
      conditions.push("n.visibility = 'public'");
      conditions.push(inMyceliumClause);
    } else if (isMyceliumQuery) {
      // Requête étendue au Mycélium public :
      // Notes personnelles de l'auteur (non privées) + Notes publiques des autres auteurs
      conditions.push(`((n.owner_id = ? AND ${ownVisibility}) OR (n.owner_id != ? AND n.visibility = 'public' AND ${inMyceliumClause}))`);
      queryParams.push(userId, userId);
    } else {
      // L'artisan connecté recherche dans ses propres notes (excluant les privées)
      conditions.push("n.owner_id = ?");
      queryParams.push(userId);
      conditions.push(ownVisibility);

      // Vérifier proactivement s'il y a des notes publiques de tiers dans les candidats
      try {
        const publicCheckQuery = `SELECT n.nano_id, n.title, u.username
          FROM notes n
          LEFT JOIN "user" u ON n.owner_id = u.id
          WHERE n.nano_id IN (${placeholders})
            AND n.composted = 0
            AND n.owner_id != ?
            AND n.visibility = 'public'
            AND ${inMyceliumClause}
          LIMIT 5`;
        const { results: pubMatches } = await root.db
          .prepare(publicCheckQuery)
          .bind(...candidateIds, userId)
          .all();

        if (pubMatches && pubMatches.length > 0) {
          const authors = Array.from(
            new Set(
              pubMatches
                .map((m: any) => (m.username ? `@${m.username.replace(/^@/, "")}` : null))
                .filter(Boolean)
            )
          ) as string[];
          myceliumHints = {
            count: pubMatches.length,
            authors,
          };
        }
      } catch (e) {
        console.warn("Could not check public mycelium hints:", e);
      }
    }

    const queryStr = `SELECT n.nano_id, n.slug, n.owner_id, n.title, n.content, n.created_at, n.updated_at, u.username
      FROM notes n
      LEFT JOIN "user" u ON n.owner_id = u.id
      WHERE ${conditions.join(" AND ")}`;

    const { results: semanticNotes } = await root.db
      .prepare(queryStr)
      .bind(...queryParams)
      .all();

    // 4. Récupérer également les notes les plus récentes de l'utilisateur
    // pour garantir la connaissance chronologique exacte (ex: "Donne-moi ma dernière note")
    let recentNotes: any[] = [];
    if (userId) {
      try {
        const { results } = await root.db
          .prepare(
            `SELECT n.nano_id, n.slug, n.owner_id, n.title, n.content, n.created_at, n.updated_at, u.username
             FROM notes n
             LEFT JOIN "user" u ON n.owner_id = u.id
             WHERE n.owner_id = ? AND n.composted = 0 AND ${ownVisibility}
             ORDER BY n.created_at DESC
             LIMIT 5`
          )
          .bind(userId)
          .all();
        recentNotes = results || [];
      } catch (e) {
        console.warn("Could not fetch user's recent notes:", e);
      }
    }

    // Fusionner et dédoublonner les notes sémantiques et récentes
    const seenSlugs = new Set<string>();
    const allNotes: any[] = [];
    for (const note of [...recentNotes, ...(semanticNotes || [])]) {
      const key = `${note.owner_id || ""}:${note.slug}`;
      if (note?.slug && !seenSlugs.has(key)) {
        seenSlugs.add(key);
        allNotes.push(note);
      }
    }

    if (allNotes.length === 0) {
      if (myceliumHints && myceliumHints.count > 0) {
        const authorsList = myceliumHints.authors.length > 0 ? ` (notamment de ${myceliumHints.authors.join(", ")})` : "";
        return json(
          {
            success: true,
            answer: `Je n'ai pas trouvé de notes sur ce sujet dans votre jardin personnel. En revanche, le Mycélium public contient ${myceliumHints.count} réflexion(s) d'autres jardiniers${authorsList}. Souhaitez-vous que j'explore le Mycélium ?`,
            mycelium_hints: myceliumHints,
            scope: "garden",
          },
          200
        );
      }
      return json({ answer: "Hyphe couldn't find relevant or accessible notes in your garden to answer this question." }, 200);
    }

    // 5. Calculer l'URL canonique pour chaque note
    for (const n of allNotes) {
      if (root.garden?.isPersonal && n.owner_id === gardenOwnerId) {
        n.url = `/${n.slug}`;
      } else {
        const uname = (n.username || username || "user").replace(/^@/, "");
        n.url = `/@${uname}/${n.slug}`;
      }
    }

    // 6. Construire le prompt système et utilisateur enrichi
    const isGardenOwner = userId && (!gardenOwnerId || userId === gardenOwnerId);
    const userLabel = username ? `@${username}` : (userId ? "Author" : "Anonymous Visitor");

    let systemPrompt = `You are Hyphe, the connected semantic intelligence of standard.garden.
You are conversing with ${userLabel} ${isGardenOwner ? "(the gardener and author of this garden)" : "(a visitor)"}.

Core instructions:
1. Base your answers strictly on the garden notes provided in the Context below.
2. LINK RULE: Whenever you mention, cite, or list ANY note, you MUST ALWAYS format its title as a clickable Markdown link using its Link property: [Note Title](Link). Never mention a note without linking it.
3. If the user asks for a link to a note, or asks for their notes, output the markdown link: [Note Title](Link).
4. When asked for their latest or recent note(s) ("ma dernière note", "mes notes récentes"), check the Date fields in the notes authored by Current User to identify chronologically the most recent one(s).
5. Always reply in the same language as the user's question (French if the question is in French, English if in English).
6. Be concise, organic, polite, and direct.`;

    if (isMyceliumQuery) {
      systemPrompt += `\n7. Mycelium exploration: You are synthesizing thoughts from both Current User and other gardeners in the public Mycelium. When citing notes from other authors, explicitly mention their author handle (e.g. "Comme le formule @username dans [Titre](lien)..."). Clearly distinguish Current User's ideas from those in the Commons.`;
    } else if (myceliumHints && myceliumHints.count > 0) {
      const authorsStr = myceliumHints.authors.length > 0 ? ` (notamment de ${myceliumHints.authors.join(", ")})` : "";
      systemPrompt += `\n7. Proactive Mycelium hint: After answering the user's question from their personal garden, add a brief, natural one-sentence note at the very end mentioning that the public Mycelium also has ${myceliumHints.count} note(s) on this topic${authorsStr}, and invite them to explore the Mycelium if they wish. Do not reveal the content of those public notes yet.`;
    }

    const contextText = allNotes
      .map((n: any) => {
        const isMine = userId && n.owner_id === userId;
        const dateStr = n.created_at ? new Date(n.created_at).toISOString().split("T")[0] : "unknown";
        return `--- Note: "${n.title}"
Link: ${n.url}
Author: ${isMine ? `Current User (${userLabel})` : `@${n.username || "unknown"}`}
Date: ${dateStr}
Content:
${n.content}
---`;
      })
      .join("\n\n");

    const userMessage = `Garden notes (Context):\n${contextText}\n\nUser question: ${question}`;

    // 7. Exécuter l'inférence avec Llama 3.1 8B (version fast)
    const aiResult = await ai.run("@cf/meta/llama-3.1-8b-instruct-fast", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    });

    const answer = (aiResult?.response || "").trim();

    return json({
      success: true,
      answer,
      mycelium_hints: myceliumHints,
      scope: isMyceliumQuery ? "mycelium" : "garden",
    }, 200);
  } catch (error: any) {
    console.error("Erreur RAG :", error);
    return json({ error: `Error generating response: ${error.message || error}` }, 500);
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}
