import { describe, it, expect, vi, beforeEach } from "vitest";
import { handleLlmsTxtRequest, handleMcpRequest } from "../lib/server";
import Author from "@modules/core/models/Author";
import { Note } from "@modules/core/models/Note";

function makeAuthor(overrides: Record<string, any> = {}) {
  return {
    raw: {
      id: "author-1",
      username: "francis",
      custom_domain: "francisfontaine.com",
      custom_domain_verified: true,
      ...overrides,
    },
  } as any;
}

function makeNote(overrides: Record<string, any> = {}) {
  const raw = {
    slug: "hello-world",
    title: "Hello World",
    visibility: "public",
    publish: true,
    content: "# Hello\n\nLinked to [[second-note]].",
    theme: "maker",
    tags: ["essay", "garden"],
    updated_at: "2026-12-02T22:00:00Z",
    frontmatter: {
      description: "First public note",
      publish: true,
      theme: "maker",
      tags: ["essay", "garden"],
    },
    ...overrides,
  };
  return {
    raw,
    isPasswordProtected: Boolean(overrides.password_hash),
    getBacklinks: vi.fn().mockResolvedValue([]),
  } as any;
}

describe("Garden MCP endpoint", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 404 when a requested @username garden does not exist", async () => {
    vi.spyOn(Author, "findByUsername").mockResolvedValue(null);
    const req = new Request("https://standard.garden/@nobody/mcp", { method: "GET" });
    const res = await handleMcpRequest(req, { garden: { isPersonal: false } } as any, "nobody");
    expect(res.status).toBe(404);
  });

  it("serves the official Guide docs on apex standard.garden/mcp", async () => {
    const req = new Request("https://standard.garden/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: { name: "read_note", arguments: { slug: "reference/cli" } },
      }),
    });
    const res = await handleMcpRequest(req, { garden: { isPersonal: false } } as any);
    expect(res.status).toBe(200);
    const body: any = await res.json();
    const parsed = JSON.parse(body.result.content[0].text);
    expect(parsed.slug).toBe("reference/cli");
    expect(parsed.content).toContain("@stnd/garden");
  });

  it("handles initialize and tools/list over POST JSON-RPC", async () => {
    const author = makeAuthor();
    vi.spyOn(Author, "findByUsername").mockResolvedValue(author);

    const initReq = new Request("https://standard.garden/@francis/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
    });
    const initRes = await handleMcpRequest(initReq, { db: {} } as any, "francis");
    expect(initRes.status).toBe(200);
    const initJson: any = await initRes.json();
    expect(initJson.result.serverInfo.name).toBe("standard-garden-mcp");

    const listReq = new Request("https://standard.garden/@francis/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    });
    const listRes = await handleMcpRequest(listReq, { db: {} } as any, "francis");
    const listJson: any = await listRes.json();
    expect(listJson.result.tools.map((t: any) => t.name)).toEqual([
      "list_notes",
      "search_notes",
      "read_note",
      "list_links",
    ]);
  });

  it("excludes password-protected and non-live notes from list_notes and read_note", async () => {
    const author = makeAuthor();
    const publicNote = makeNote();
    const lockedNote = makeNote({ slug: "secret", password_hash: "hash" });
    const draftNote = makeNote({
      slug: "draft",
      publish: false,
      frontmatter: { publish: false },
    });

    vi.spyOn(Author, "findByUsername").mockResolvedValue(author);
    vi.spyOn(Author, "getPublicNotes").mockResolvedValue([
      publicNote,
      lockedNote,
      draftNote,
    ]);
    vi.spyOn(Note, "load").mockResolvedValue(lockedNote);

    const listReq = new Request("https://standard.garden/@francis/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "list_notes", arguments: {} },
      }),
    });
    const listRes: any = await (await handleMcpRequest(listReq, { db: {} } as any, "francis")).json();
    const parsedList = JSON.parse(listRes.result.content[0].text);
    expect(parsedList.count).toBe(1);
    expect(parsedList.notes[0].slug).toBe("hello-world");

    const readReq = new Request("https://standard.garden/@francis/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "read_note", arguments: { slug: "secret" } },
      }),
    });
    const readRes: any = await (await handleMcpRequest(readReq, { db: {} } as any, "francis")).json();
    expect(readRes.result.isError).toBe(true);
  });

  it("renders llms.txt with public notes and MCP endpoint", async () => {
    const author = makeAuthor();
    const publicNote = makeNote();
    vi.spyOn(Author, "findByUsername").mockResolvedValue(author);
    vi.spyOn(Author, "getPublicNotes").mockResolvedValue([publicNote]);

    const req = new Request("https://standard.garden/@francis/llms.txt");
    const res = await handleLlmsTxtRequest(req, { db: {} } as any, "francis");
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("https://francisfontaine.com/mcp");
    expect(body).toContain("[Hello World](https://francisfontaine.com/hello-world)");
  });
});
