import { describe, it, expect, vi, beforeEach } from 'vitest';
import ThemeResolver, { PROFILE_CACHE_MAX_SIZE, clearProfileCache } from '../../../folio/spine/models/ThemeResolver';

// Mock Note module
vi.mock('../../../folio/spine/models/Note', () => {
  class Note {
    static load = vi.fn();
    raw: any;
    constructor(root: any, data: any) {
        this.raw = data;
    }
  }
  return { Note };
});

describe('ThemeResolver LRU Cache', () => {
  let gardenMock: any;
  let noteMock: any;
  let NoteModel: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    clearProfileCache();

    // Import the mocked Note module
    const NoteModule = await import('../../../folio/spine/models/Note');
    NoteModel = NoteModule.Note;

    // Setup Garden mock
    gardenMock = {
      root: {
        visitor: {
          canView: vi.fn().mockReturnValue({ allowed: true }),
        },
        garden: {}, // Self-reference if needed
      }
    };
    gardenMock.root.garden = gardenMock;

    // Setup Note mock
    noteMock = {
        raw: {
            slug: 'test-note',
            owner_id: 1,
            username: 'user1',
            frontmatter: {},
        }
    };

    // Default mock implementation for Note.load
    NoteModel.load.mockImplementation(async (root: any, slug: string) => {
        return {
            raw: {
                slug: slug,
                content: '```css\n--color-accent: red;\n```',
                owner_id: 1, // Assume same owner for simplicity
            }
        };
    });
  });

  it('evicts oldest entry and preserves recently used entries on overflow', async () => {
    // We want to fill the cache up to its limit (PROFILE_CACHE_MAX_SIZE)
    // Then add one more item (limit + 1)
    // Then check which items are evicted.

    const limit = PROFILE_CACHE_MAX_SIZE;

    // 1. Fill the cache
    for (let i = 0; i < limit; i++) {
        const note = { ...noteMock, raw: { ...noteMock.raw, username: `user${i}` } };
        await ThemeResolver.applyDefaults(gardenMock, note);
    }

    expect(NoteModel.load).toHaveBeenCalledTimes(limit);

    // 2. Add one more item (101st)
    // This should trigger cache eviction.
    // In the current implementation (clear all), this wipes the cache.
    // In the LRU implementation, this removes the oldest item (user0).
    const note101 = { ...noteMock, raw: { ...noteMock.raw, username: `user${limit}` } };
    await ThemeResolver.applyDefaults(gardenMock, note101);

    expect(NoteModel.load).toHaveBeenCalledTimes(limit + 1);

    // 3. Check access to the 2nd item (user1)
    // LRU implementation: Should NOT be reloaded (still in cache).
    // Current implementation: Should be reloaded (cache was cleared).
    const note1 = { ...noteMock, raw: { ...noteMock.raw, username: `user1` } };
    await ThemeResolver.applyDefaults(gardenMock, note1);

    // Explicit assertion: user1 should still be cached (no new DB call)
    expect(NoteModel.load).toHaveBeenCalledTimes(limit + 1);

    // 4. Check access to the 1st item (user0)
    // Both strategies should evict this item (either cleared all or LRU evicted as oldest).
    const note0 = { ...noteMock, raw: { ...noteMock.raw, username: `user0` } };
    await ThemeResolver.applyDefaults(gardenMock, note0);

    // It should be reloaded from DB
    const calls = NoteModel.load.mock.calls.length;
    // For optimized, we expect 102 calls (100 fill + 1 overflow + 0 re-fetch 1 + 1 re-fetch 0)
    expect(calls).toBe(limit + 2);
  });
});
