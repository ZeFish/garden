/**
 * Endpoint API : Hyphe's Inquiries (Socratic mirror for active writing)
 * POST /api/ai/inquire
 *
 * Authenticated via x-api-key or session.
 * Prompts Llama 3.1 8B on Cloudflare Workers AI to generate 1-2 sharp,
 * constructive questions to deepen the author's note.
 */

import { getCorsHeaders } from "@stnd/server/cors";
import { rateLimit } from "../../../rate-limit";
import Author from "@modules/core/models/Author";

const CORS = getCorsHeaders(undefined, {
  methods: ["POST", "OPTIONS"],
  headers: ["x-api-key", "Content-Type"],
});

export async function POST({ request, locals }: any) {
  const { root } = locals;
  if (!root?.db) {
    return json({ error: "Service unavailable" }, 503);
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
    userId = root.user.raw.id;
    username = root.user.raw.username;
  }

  const clientIp = request.headers.get("cf-connecting-ip") || "anonymous";

  // Rate limiting (15 inquiries per minute)
  const rateLimitKey = userId ? `ai-inquire:${userId}` : `ai-inquire-anon:${clientIp}`;
  const limited = await rateLimit(root.db, rateLimitKey, 15, 60);
  if (limited) return limited;

  const { ai } = root;
  if (!ai) {
    return json({ error: "AI service unavailable" }, 503);
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const { title = "", content = "" } = body;
  if (!content.trim() && !title.trim()) {
    return json({ error: "Note content or title is required" }, 400);
  }

  try {
    const systemPrompt = `You are Hyphe, the thoughtful philosophical companion of standard.garden.
The author is writing a note in their garden and asks for your Socratic inquiry to deepen their thinking.

Rules:
1. Generate 1 or 2 sharp, evocative, and constructive questions that challenge, stretch, or clarify the note's ideas.
2. Probe unstated assumptions, explore boundary conditions, or highlight compelling tensions.
3. Never use generic praise or filler ("Great note!", "Interesting thoughts"). Be direct, concise, and organic.
4. Reply in the same language as the note (French if French, English if English).
5. Output ONLY the questions, each starting on a new line with "- " (markdown bullet). Do not add any introductory or concluding text.`;

    const userMessage = `Note Title: "${title || "Untitled"}"\n\nContent:\n${content.slice(0, 4000)}`;

    const aiResult = await ai.run("@cf/meta/llama-3.1-8b-instruct-fast", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    });

    const responseText = (aiResult?.response || "").trim();
    const rawLines = responseText.split("\n");
    const parsedQuestions: string[] = [];

    for (const rawLine of rawLines) {
      const cleaned = rawLine.replace(/^[-*•\d.)]+\s*/, "").trim();
      if (cleaned.length > 5) {
        parsedQuestions.push(cleaned);
      }
    }

    const questions = parsedQuestions.slice(0, 2);

    return json({
      success: true,
      questions: questions.length > 0 ? questions : [responseText],
    }, 200);
  } catch (error: any) {
    console.error("Erreur Inquire :", error);
    return json({ error: `Error generating inquiry: ${error.message || error}` }, 500);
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
