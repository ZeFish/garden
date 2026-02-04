import { describe, it, expect, vi, beforeEach } from "vitest";
import Garden from "../Garden";
import { Note, NoteRepo } from "../Note";

// Mock virtual module
vi.mock("virtual:standard/plugins", () => {
  return {
    modules: []
  };
});

// Mock NoteRepo
vi.mock("../Note", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    NoteRepo: {
      ...actual.NoteRepo,
      harvest: vi.fn(),
    },
  };
});

describe("Garden Performance Benchmark", () => {
  let mockDb: any;
  let mockBucket: any;
  let mockRoot: any;

  beforeEach(() => {
    mockDb = {
      prepare: vi.fn().mockReturnThis(),
      bind: vi.fn().mockReturnThis(),
      first: vi.fn(),
      all: vi.fn(),
    };
    mockBucket = {};

    // Minimal mock of Root
    mockRoot = {
        db: mockDb,
        bucket: mockBucket,
        visitor: {
            canView: vi.fn().mockReturnValue({ allowed: true }),
            raw: { id: 100 }
        },
        env: {},
    };
  });

  it("measures redundant profile fetches", async () => {
    // Setup mock return values for NoteRepo.harvest
    const noteSpy = vi.mocked(NoteRepo.harvest);

    const mockNote = new Note({
        nano_id: "note-123",
        slug: "my-note",
        owner_id: 1,
        username: "user1",
        content: "Hello",
        visibility: "public"
    } as any);

    const mockProfileNote = new Note({
        nano_id: "profile-123",
        slug: "profile.standard",
        owner_id: 1,
        username: "user1",
        content: JSON.stringify({ frontmatter: { theme: "dark" } }),
        visibility: "public"
    } as any);

    // Mock implementation to return appropriate note based on slug
    noteSpy.mockImplementation(async (garden, slugOrId, options) => {
        if (slugOrId === "@user1/profile.standard") {
            return mockProfileNote;
        }
        return mockNote;
    });

    const ITERATIONS = 100;

    for (let i = 0; i < ITERATIONS; i++) {
        const garden = new Garden(mockRoot, null, "commons");
        await garden.harvest("my-note");
    }

    // Analysis
    const calls = noteSpy.mock.calls;
    const profileCalls = calls.filter(args => args[1] === "@user1/profile.standard").length;
    const noteCalls = calls.filter(args => args[1] === "my-note" || args[1] === "note-123").length; // "my-note" is what we pass in

    console.log(`\nPERFORMANCE METRICS:`);
    console.log(`Total Harvest Calls: ${calls.length}`);
    console.log(`Note Calls: ${noteCalls}`);
    console.log(`Profile Calls: ${profileCalls}`);

    expect(noteCalls).toBe(ITERATIONS);

    // This allows us to see if it is redundant or optimized
    // For now, we expect redundancy
    if (profileCalls > 1) {
        console.log("Status: Unoptimized (Redundant profile fetches detected)");
    } else {
        console.log("Status: Optimized (Profile fetched once/cached)");
    }
  });
});
