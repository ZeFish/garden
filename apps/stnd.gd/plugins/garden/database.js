/**
 * Test Utilities for Garden Services
 *
 * Provides mock implementations of Cloudflare services for testing.
 * In production, services come from Cloudflare Workers env.
 * In tests, use these mocks.
 *
 * Example:
 * ```typescript
 * import { createMockGarden } from './database.js';
 * const mockGarden = createMockGarden();
 * const user = await Visitor.findById(mockGarden, 1);
 * ```
 */

// ============================================================================
// MOCK D1 DATABASE
// ============================================================================

/**
 * Mock D1 Database for testing
 * All queries return empty results
 */
class MockD1Database {
  prepare(query) {
    return {
      bind: (...params) => ({
        first: async () => null,
        all: async () => ({ results: [], success: true }),
        run: async () => ({ success: true }),
      }),
      first: async () => null,
      all: async () => ({ results: [], success: true }),
      run: async () => ({ success: true }),
    };
  }

  batch(statements) {
    return Promise.resolve(statements.map(() => ({ success: true })));
  }

  exec(query) {
    return Promise.resolve({ success: true });
  }

  transaction(fn) {
    return Promise.resolve(fn());
  }
}

// ============================================================================
// MOCK R2 BUCKET
// ============================================================================

/**
 * Mock R2 object storage for testing
 * All operations succeed but don't persist
 */
class MockR2Bucket {
  async get(key) {
    return null;
  }

  async put(key, value, options) {
    return { key };
  }

  async delete(key) {
    return true;
  }

  async head(key) {
    return null;
  }

  async list(options = {}) {
    return {
      objects: [],
      truncated: false,
      delimitedPrefixes: [],
    };
  }
}

// ============================================================================
// MOCK VECTORIZE (AI EMBEDDINGS)
// ============================================================================

/**
 * Mock Vectorize index for testing
 * Returns empty results, logs warnings once
 */
class MockVectorize {
  constructor() {
    this._hasWarned = false;
  }

  _logWarning(method) {
    if (!this._hasWarned) {
      console.warn(
        `[MockVectorize] Using mock for AI search. ` +
          `Method: ${method}. ` +
          `Enable Vectorize in wrangler.toml for real semantic search.`,
      );
      this._hasWarned = true;
    }
  }

  async query(vector, options = {}) {
    this._logWarning("query");
    return { matches: [], count: 0 };
  }

  async insert(vectors) {
    this._logWarning("insert");
    return { count: vectors.length };
  }

  async upsert(vectors) {
    this._logWarning("upsert");
    return { count: vectors.length };
  }

  async getByIds(ids) {
    this._logWarning("getByIds");
    return [];
  }

  async deleteByIds(ids) {
    this._logWarning("deleteByIds");
    return { count: ids.length };
  }
}

// ============================================================================
// MOCK AI (CLOUDFLARE AI)
// ============================================================================

/**
 * Static mock embedding vector (768 dimensions)
 * Consistent for reproducible testing
 */
const MOCK_EMBEDDING_768 = new Array(768)
  .fill(0)
  .map(() => Math.random() * 0.1);

/**
 * Mock AI binding for testing
 * Returns mock embeddings for text-to-embedding models
 */
class MockAI {
  constructor() {
    this._hasWarned = false;
  }

  _logWarning(model) {
    if (!this._hasWarned) {
      console.warn(
        `[MockAI] Using mock for embeddings. ` +
          `Model: ${model}. ` +
          `Enable AI in wrangler.toml for real embeddings.`,
      );
      this._hasWarned = true;
    }
  }

  _isEmbeddingModel(model) {
    const lowerModel = model.toLowerCase();
    return (
      lowerModel.includes("bge") ||
      lowerModel.includes("embed") ||
      lowerModel.includes("@cf/baai")
    );
  }

  async run(model, options) {
    this._logWarning(model);

    // Return mock embeddings for text embedding models
    if (this._isEmbeddingModel(model)) {
      return {
        data: [MOCK_EMBEDDING_768],
        shape: [1, 768],
      };
    }

    return null;
  }
}

// ============================================================================
// MOCK VISITOR
// ============================================================================

/**
 * Mock Visitor for testing
 * Represents an anonymous or test user
 */
class MockVisitor {
  constructor(data = {}) {
    this.raw = {
      id: data.id || 1,
      username: data.username || null,
      email: data.email || null,
      role: data.role || "user",
      tier: data.tier || "free",
      isAnonymous: data.id ? false : true,
      ...data,
    };
  }

  isAnonymous() {
    return this.raw.isAnonymous;
  }

  canView(note) {
    if (note.visibility === "public") return true;
    if (this.raw.isAnonymous) return false;
    return note.owner_id === this.raw.id;
  }

  canEdit(note) {
    return !this.raw.isAnonymous && note.owner_id === this.raw.id;
  }

  canDelete(note) {
    return !this.raw.isAnonymous && note.owner_id === this.raw.id;
  }
}

// ============================================================================
// FACTORY: CREATE MOCK GARDEN
// ============================================================================

/**
 * Create a mock Garden instance for testing
 *
 * Usage in tests:
 * ```typescript
 * const mockGarden = createMockGarden({
 *   visitor: { id: 123, username: 'alice' },
 * });
 * const user = await Author.findById(mockGarden, 123);
 * ```
 */
export function createMockGarden(options = {}) {
  const { visitor: visitorData, db, bucket, ai, vectorize } = options;

  // Create visitor (anonymous by default)
  const visitor = new MockVisitor(visitorData);

  // Create garden-like object with all services
  return {
    db: db || new MockD1Database(),
    bucket: bucket || new MockR2Bucket(),
    ai: ai || new MockAI(),
    vectorize: vectorize || new MockVectorize(),
    visitor,
    author: null, // Personal garden owner (null for common garden)
    mycelium: null, // Will be initialized by real Garden
    env: {
      ASTRO_SITE_URL: "http://localhost:3000",
      JWT_SECRET: "test-secret",
      ...options.env,
    },
    // Utility methods
    isPersonal() {
      return this.author !== null;
    },
    isGlobal() {
      return this.author === null;
    },
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

export { MockD1Database, MockR2Bucket, MockVectorize, MockAI, MockVisitor };
