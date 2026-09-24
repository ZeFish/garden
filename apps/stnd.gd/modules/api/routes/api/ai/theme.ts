/**
 * API Endpoint: AI theme token generation
 * POST /api/ai/theme
 *
 * Authenticated via x-api-key (the same Standard Garden account key used by
 * publish/sync — obtained automatically via Connect, never typed by hand).
 * Runs on Cloudflare Workers AI (@cf/meta/llama-3.1-8b-instruct-fast) server-side,
 * same as Hyphe (see ai/ask.ts) — no Anthropic/Claude involved, no separate
 * AI provider key for users to manage.
 *
 * Request:
 *   Headers: { "x-api-key": "sg_..." }
 *   Body: { instruction?: string, noteContent?: string, currentTokens?: Record<string, string> }
 *
 * Response:
 *   200: { tokens: Record<string, string> }
 *   401: { error: string }
 *   500: { error: string }
 */

import { ALL_TOKEN_NAMES } from "@stnd/utils/theme-tokens";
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

  const apiKey = request.headers.get("x-api-key");
  if (!apiKey) {
    return json({ error: "Missing x-api-key header" }, 401);
  }

  // Was querying user.api_key_hash directly, missing keys issued through the
  // newer per-app api_keys table — the same key publish/sync accept (via
  // Author.resolveApiKey) would 401 here. Use the shared resolver instead.
  const row = await Author.resolveApiKey(root.db, apiKey);

  if (!row) {
    return json({ error: "Invalid API key" }, 401);
  }

  // Chaque appel consomme des ressources de calcul d'IA — maintenir un budget strict par utilisateur.
  const limited = await rateLimit(root.db, `ai:${row.id}`, 10, 60);
  if (limited) return limited;

  const ai = root.ai;
  if (!ai) {
    return json({ error: "AI service not configured" }, 503);
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const { instruction = "", noteContent = "", currentTokens = {} } = body;

  const excludedTokens = new Set(["margin", "margin-block"]);
  const tokenList = ALL_TOKEN_NAMES.filter((t) => !excludedTokens.has(t)).join(", ");

  const systemPrompt = `You are a design token generator for an Obsidian note styling system. You will be provided with 'Note content' and optionally a 'Style instruction'.

Your goal is to return a JSON object with design tokens that suit the note.

Rules for Token Generation:
1. ONLY use these valid token keys: ${tokenList}.
2. PRIORITIZE the 'Style instruction' if provided. If the instruction is empty, analyze the 'Note content' to determine the best mood, palette, and typography.
3. Color system:
   - There are TWO sets of color tokens: "color-light-*" for light mode and "color-dark-*" for dark mode.
   - "color-light-background" must be LIGHT, "color-light-foreground" must be DARK.
   - "color-dark-background" must be DARK, "color-dark-foreground" must be LIGHT.
   - ALWAYS generate BOTH light and dark variants for any color you change.
   - Ensure semantic colors (red, blue, etc.) are readable on their respective backgrounds.
4. Typography:
   - Use Google Font names (e.g., "Inter", "Merriweather", "Playfair Display").
   - Match the font personality to the note content (e.g., Serif for literature/history, Sans/Monospace for tech/code).
5. Output:
   - Return ONLY valid JSON.
   - No markdown fences, no explanation, no chatter.
   - Only include tokens that you are intentionally setting or changing.

Contextual Guidance:
- If 'Note content' is technical/dry: Prefer high-contrast, clean lines, and monospaced accents.
- If 'Note content' is personal/poetic: Prefer warm palettes, serifs, and softer margins.
- If 'Style instruction' is provided (e.g., "make it look like a terminal"): Follow it strictly, using the note content only for secondary mood hints.`;

  const userMessage = [
    noteContent
      ? `Note content (source for mood and topic):\n${noteContent.slice(0, 5000)}`
      : "",
    instruction
      ? `\nStyle instruction (PRIORITY):\n${instruction}`
      : "\nStyle instruction: (None provided, generate based on note content mood)",
    Object.keys(currentTokens).length > 0
      ? `\nCurrent tokens (reference): ${JSON.stringify(currentTokens)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  let aiResult: any;
  try {
    aiResult = await ai.run("@cf/meta/llama-3.1-8b-instruct-fast", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      max_tokens: 1500,
    });
  } catch (error: any) {
    console.error("Erreur de l'API Cloudflare AI :", error);
    return json({ error: `AI service error: ${error.message || error}` }, 502);
  }

  const raw = (aiResult?.response || "").trim();

  let tokens: any = null;
  try {
    // 1. Extract from code block if present
    const codeBlockMatch = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    let jsonString = codeBlockMatch ? codeBlockMatch[1].trim() : raw;

    // 2. If surrounded by text, slice outermost { ... }
    const firstBrace = jsonString.indexOf("{");
    const lastBrace = jsonString.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      jsonString = jsonString.slice(firstBrace, lastBrace + 1);
    }

    // 3. Strip trailing commas before closing braces/brackets
    jsonString = jsonString.replace(/,\s*([}\]])/g, "$1");

    tokens = JSON.parse(jsonString);
  } catch {
    // Fallback: extract valid token keys and string values via regex in case of truncated or slight syntax glitch
    const tokenRegex = /"([a-zA-Z0-9\-_]+)"\s*:\s*"([^"]+)"/g;
    const extracted: Record<string, string> = {};
    let m;
    while ((m = tokenRegex.exec(raw)) !== null) {
      if (ALL_TOKEN_NAMES.includes(m[1]) && !excludedTokens.has(m[1])) {
        extracted[m[1]] = m[2];
      }
    }
    if (Object.keys(extracted).length > 0) {
      tokens = extracted;
    }
  }

  if (!tokens || typeof tokens !== "object" || Object.keys(tokens).length === 0) {
    console.warn("AI returned unparseable theme tokens:", raw);
    return json({ error: "AI returned invalid JSON" }, 502);
  }

  return json({ tokens }, 200);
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
