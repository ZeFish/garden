/**
 * API Endpoint: AI theme token generation
 * POST /api/ai/theme
 *
 * Authenticated via x-api-key (Standard Garden API key).
 * Calls Anthropic server-side so users don't need a separate Anthropic key.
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
import { rateLimit } from "../../../rate-limit";

async function hashApiKey(key: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function POST({ request, locals }: any) {
  const { root } = locals;
  if (!root?.db) {
    return json({ error: "Service unavailable" }, 503);
  }

  const apiKey = request.headers.get("x-api-key");
  if (!apiKey) {
    return json({ error: "Missing x-api-key header" }, 401);
  }

  const keyHash = await hashApiKey(apiKey);
  const row = await root.db
    .prepare('SELECT id, username FROM "user" WHERE api_key_hash = ?')
    .bind(keyHash)
    .first();

  if (!row) {
    return json({ error: "Invalid API key" }, 401);
  }

  // Each call costs real Anthropic tokens — keep a tight per-user budget.
  const limited = await rateLimit(root.db, `ai:${row.id}`, 10, 60);
  if (limited) return limited;

  const anthropicKey = root.env?.ANTHROPIC_API_KEY;
  if (!anthropicKey) {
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
    console.error("Anthropic API error:", response.status, text);
    return json({ error: `AI service error: ${response.status}` }, 502);
  }

  const data: any = await response.json();
  const raw = (data.content?.[0]?.text || "").trim();
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

  let tokens: any;
  try {
    tokens = JSON.parse(cleaned);
  } catch {
    return json({ error: "AI returned invalid JSON" }, 502);
  }

  return json({ tokens }, 200);
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "x-api-key, Content-Type",
    },
  });
}

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
