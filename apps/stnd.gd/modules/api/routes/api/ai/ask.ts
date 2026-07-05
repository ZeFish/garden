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

async function hashApiKey(key: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function POST({ request, locals }: any) {
  const { root } = locals;
  if (!root?.db) {
    return json({ error: "Service indisponible" }, 503);
  }

  let userId = null;
  let username = null;

  const apiKey = request.headers.get("x-api-key");
  if (apiKey) {
    const keyHash = await hashApiKey(apiKey);
    const row = await root.db
      .prepare('SELECT id, username FROM "user" WHERE api_key_hash = ?')
      .bind(keyHash)
      .first();
    if (row) {
      userId = row.id;
      username = row.username;
    } else {
      return json({ error: "Clé API invalide" }, 401);
    }
  } else if (root.user?.raw?.id && root.user.raw.isAuthenticated) {
    // Authentification par session de navigateur (appel depuis le Launcher web)
    userId = root.user.raw.id;
    username = root.user.raw.username;
  }

  if (!userId) {
    return json({ error: "Non autorisé" }, 401);
  }

  // Limitation stricte du taux d'appels IA
  const limited = await rateLimit(root.db, `ai-ask:${userId}`, 15, 60);
  if (limited) return limited;

  const { ai, vectorize } = root;
  if (!ai || !vectorize) {
    return json({ error: "Service d'IA ou de recherche sémantique non disponible" }, 503);
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Corps JSON invalide" }, 400);
  }

  const { question = "" } = body;
  if (!question.trim()) {
    return json({ error: "Question vide" }, 400);
  }

  try {
    // 1. Vectoriser la question
    const embeddingResult = await ai.run("@cf/baai/bge-base-en-v1.5", {
      text: question,
    });
    const questionVector = embeddingResult?.data?.[0];
    if (!questionVector) {
      return json({ error: "Échec de génération de l'embedding pour la question" }, 500);
    }

    // 2. Recherche des notes proches sur Vectorize (top 15)
    const matchesResult = await vectorize.query(questionVector, {
      topK: 15,
      returnMetadata: true,
    });

    const candidateIds = (matchesResult?.matches || []).map((m: any) => m.id);
    if (candidateIds.length === 0) {
      return json({ answer: "Je n'ai pas trouvé de notes pertinentes dans votre jardin pour répondre à cette question." }, 200);
    }

    // 3. Charger les notes correspondantes appartenant à l'utilisateur dans D1
    const placeholders = candidateIds.map(() => "?").join(",");
    const { results: notes } = await root.db
      .prepare(
        `SELECT title, slug, content FROM notes 
         WHERE owner_id = ? AND nano_id IN (${placeholders}) AND composted = 0 AND visibility != 'private'`
      )
      .bind(userId, ...candidateIds)
      .all();

    if (!notes || notes.length === 0) {
      return json({ answer: "Je n'ai pas trouvé de notes pertinentes ou accessibles dans votre jardin pour répondre à cette question." }, 200);
    }

    // 4. Construire le prompt système et utilisateur
    const systemPrompt = `Tu es l'intelligence connectée de standard.garden. Ton but est de répondre précisément à la question de l'utilisateur en utilisant uniquement les extraits de notes de son propre jardin numérique fournis ci-dessous.

Règles strictes :
1. Base tes réponses UNIQUEMENT sur le contexte fourni. N'invente rien.
2. Si le contexte ne contient pas assez d'informations pour répondre, dis-le clairement.
3. Rédige ta réponse en français, de manière concise, claire et polie.
4. Utilise des liens de type markdown s'ils sont utiles.`;

    const contextText = notes
      .map((n: any) => `--- Note: ${n.title} (Slug: ${n.slug}) ---\n${n.content}`)
      .join("\n\n");

    const userMessage = `Notes du jardin (Contexte) :\n${contextText}\n\nQuestion de l'utilisateur : ${question}`;

    // 5. Exécuter l'inférence avec Llama 3.1 8B (version fast)
    const aiResult = await ai.run("@cf/meta/llama-3.1-8b-instruct-fast", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    });

    const answer = (aiResult?.response || "").trim();

    return json({ success: true, answer }, 200);
  } catch (error: any) {
    console.error("Erreur RAG :", error);
    return json({ error: `Erreur lors de la génération de la réponse : ${error.message || error}` }, 500);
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
