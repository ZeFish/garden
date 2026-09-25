---
publish: false
---
# Standard Garden Domain Models

**"Every request creates a root context."** - The Root Architecture

---

## 🌍 The Root Context Pattern

Standard Garden follows a **Root Context Architecture** where each request creates a single, centralized context containing all services and actors.

### The Three Pillars

1. **Root** - The CONTEXT (contains db, env, services, user, author, mycelium)
2. **User** - The ACTOR viewing (who is looking now)
3. **Author** - The ACTOR owning (who owns content)

### Key Distinction: User vs Author

- **User** = WHO IS VIEWING (request context, session-based, can be anonymous)
- **Author** = WHO OWNS CONTENT (persistent identity, the creator)
- A User CAN BE the same person as an Author, but they're different roles

Example: Alice (User) viewing Bob's content

- `root.user.raw.id = 2` (Alice is viewing)
- `root.author.raw.id = 3` (Bob owns the content)
- Alice and Bob are different people in this request

### Basic Usage

```typescript
import { Root } from "../garden";

// 🌍 CREATE ROOT: The central context for this request
const root = await Root.enter(context);

// Access services directly
const db = root.db;
const env = root.env;
const bucket = root.bucket;

// Check who's viewing
if (!root.user.raw.isAuthenticated) {
  console.log("Welcome, stranger");
} else {
  console.log(`Logged in as ${root.user.raw.username}`);
}

// Check who owns this content
if (root.author) {
  console.log(`This is ${root.author.raw.username}'s content`);
} else {
  console.log("This is the global commons");
}

// Work with notes using root as the context
const note = await Note.load(root, "my-note");
if (note) {
  const author = await note.author();
  console.log(`Note by: ${author.raw.username}`);

  // Instance methods
  const html = await note.getHtml();
  const related = await note.getRelated();
}

// Collection operations (static methods on Note)
const random = await Note.wander(root);
const feed = await Note.feed(root, { sort: "popular" });
const { notes, total } = await Note.search(root, "my search");
```

**Philosophy**: Instead of passing `db`, `env`, and `cookies` into every function, Root provides a single context object. This agnostic naming makes it clear to any developer what they're working with.

---

## 🌿 Overview

Standard Garden's domain layer follows a clear separation of concerns:

- **Root** = The CONTEXT (contains db, env, user, author, mycelium)
- **Note** = The THING (one item, one piece of content)
- **Mycelium** = The NETWORK (finding many, connections)
- **User** = The ACTOR viewing (permissions, session identity)
- **Author** = The ACTOR owning (profile, content creator)
- **Garden** = Context for content (root-scoped)

This architecture provides a single, clear entry point for all request context.

---

## 🎭 The Cast of Characters

### **Root** - The Context

> _"Every request creates a root context."_

Root is the centralized context for each request. It contains all services and actors.

```typescript
// Primary factory method (used in middleware)
const root = await Root.enter(context);
// Returns Root instance with: db, env, bucket, user, author, mycelium

// Create a global root (for system operations)
const root = await Root.global(services);

// Create a personal root (when you know the owner)
const root = await Root.personal(services, user, author);
```

**What Root Contains:**

1. Services: db, bucket, ai, vectorize, env
2. Connects to services (DB, Bucket, AI)
3. Creates the User (who is viewing)
4. Resolves the Author (who owns the garden, if applicable)
5. Initializes the Garden (the complete context with Mycelium)

**The Storage Strategy:**

| Data Type   | Storage       | Why?                             |
| ----------- | ------------- | -------------------------------- |
| Identity    | Cookie (JWT)  | Stateless, instant, free         |
| Preferences | Cookie (JSON) | Instant UI without DB lag        |
| Metadata    | D1 (SQLite)   | Fast queries, filtering, sorting |
| Frontmatter | D1 (JSON)     | Instant styling before R2 loads  |
| Content     | R2 (Object)   | Cheap storage for large text     |
| OTP Codes   | KV (TTL)      | Auto-expiring for security       |

---

### **Garden** - The Context

> _"The plot of land where everything happens."_

The Garden is lightweight—it holds the **actors** and provides **context**, but delegates heavy lifting to others.

```typescript
// ✅ NEW: Use Root to get the garden context
const root = await Root.enter(context);
const garden = root.garden;

if (garden.isPersonal) {
  console.log(`This is ${garden.owner.raw.username}'s garden`);
}

// THE NEW PATTERN: Use Note static methods for operations
// Garden provided the context used by these methods

// Loading
const note = await Note.load(root, "@username/slug");

// CRUD (requires authentication)
await Note.plant(root, { title, content });
await Note.water(root, "slug", { content: "Updated" });
await Note.uproot(root, "nano_id");

// Collections (within garden context)
const random = await Note.wander(root);
const results = await Note.search(root, "query");
const { notes } = await Note.feed(root);
```

**Key Responsibilities:**

- Holds the **user** (authenticated user) and **owner** (if personal)
- Provides **context** for all operations (Commons vs Author-specific)
- Check if a note **belongs** to this garden context (`garden.contains("slug")`)

**What it DOESN'T do:**

- ❌ Heavy SQL queries (that's Mycelium's job)
- ❌ Business logic (that's Note's job)
- ❌ Permission logic (that's User's job)

---

### **Mycelium** - The Network

> _"The fungal threads that connect all the flowers underground."_

Mycelium is the **query engine**—the repository for connections. It is used internally by `Note` but can be used directly for specific network queries.

```typescript
// Connections (backlinks + AI-related)
const connections = await Mycelium.connections(garden, noteId, {
  limit: 10,
  includeBacklinks: true,
  includeRelated: true,
});
```

---

### **Note** - The Thing

> _"A single flower in the garden."_

The Note model represents **one note**—a single document. It knows how to save itself, render itself, and find its connections.

The Note model represents **one note**—a single document. It now owns all its own operations, delegating to an internal `NoteRepo`.

```typescript
// Load a note (static factory)
const note = await Note.load(root, identifier, {
  incrementViews: true,
});

if (note) {
  // Instance methods
  const html = await note.getHtml();
  const related = await note.getRelated(5);
  const backlinks = await note.getBacklinks();
  const vitality = await note.getVitality();
}

// Create a note
const newNote = await Note.plant(root, {
  title: "My Note",
  content: "# Hello World",
});

// Update a note
const updated = await Note.water(root, "slug", {
  content: "# New Content",
});

// Delete a note
await Note.uproot(root, "nano_id");
```

**Key Responsibilities:**

- **Load** a single note from DB
- **Find** related notes and backlinks
- **CRUD** operations (create, update, delete)

**Instance Methods** (work on loaded note):

- `author()` - Resolve Author instance
- `getRelated()` - AI-powered related notes
- `getBacklinks()` - Notes that link here
- `getVitality()` - Views + citations
- `render()` - Full HTML rendering

**Static Methods** (factory and queries):

- `load()` - Load from DB
- `create()`, `update()`, `delete()` - CRUD
- `getBacklinks()` - Backlinks by target note
- `search()` - Legacy (prefer Mycelium.search)
- `random()` - Legacy (prefer Mycelium.wander)
- `getStats()` - Legacy (prefer Mycelium.stats)

---

### **User** - The Viewing Actor

> _"The person currently looking at the screen."_

The User model represents WHO IS VIEWING—the session-scoped identity. Can be anonymous or authenticated.

```typescript
// ✅ User is created by Root
const root = await Root.enter(context);
const user = root.user;

// Check status
if (!user.raw.isAuthenticated) {
  console.log("Not logged in");
} else {
  console.log(`Logged in as ${user.raw.username}`);
}

// Permission checks (returns { allowed: boolean, reason: string })
const canView = user.canView(note);
const canEdit = user.canEdit(note);
const canDelete = user.canDelete(note);

if (canEdit.allowed) {
  // Edit the note
} else {
  console.log(canEdit.reason); // "Not the owner"
}

// Assert permission (throws if not allowed)
user.assert("edit", note); // Throws error if can't edit

// Update preferences (cookie + DB for authenticated)
await user.updatePreferences({
  theme: "documentation",
  colorMode: "dark",
});

// Note expiration (for anonymous notes)
const daysLeft = user.getDaysUntilNoteExpires(note.created_at);
```

**Key Responsibilities:**

- **Authentication**: Verify JWT tokens from session
- **Permissions**: Check what viewer can do
- **Preferences**: Theme, color mode, language
- **Session State**: Track anonymous vs authenticated

---

### **Author** - The Owning Actor

> _"The creator who planted the flowers."_

Author represents WHO OWNS CONTENT—the persistent identity.

```typescript
// ✅ Author is resolved by Root (if on custom domain)
const root = await Root.enter(context);
const author = root.author; // null if global garden

if (author) {
  console.log(`This is ${author.raw.username}'s garden`);
  console.log(`Paying tier: ${author.raw.isPaying}`);
}

// Notes have authors (author property)
const note = await garden.harvest("slug");
const author = await note.author(); // The Author who created it
console.log(`Written by: ${author.raw.displayName}`);

// Find authors
const alice = await Author.findByUsername(root, "alice");
const byId = await Author.findById(root, 2);
const byDomain = await Author.findByCustomDomain(root, "alice.com");

// Get author's public notes
const notes = await Author.getPublicNotes(garden, author.id, 50);
```

**Key Responsibilities:**

- **Identity**: Persistent user profile
- **Settings**: Custom CSS, domain, API keys
- **Ownership**: Notes belong to authors
- **Profile**: Display name, URLs, tier status

**User vs Author:**

- Same person CAN be both (Alice viewing her own garden)
- But they serve different roles in the architecture
- User = request context (session)
- Author = persistent identity (ownership)

---

## 📐 The Philosophy: One vs Many

The old problem:

```typescript
// How do I get ONE note?
const note = await Note.load(root, slug);

// How do I get MANY notes?
const notes = await Note.search(root, query); // Logic scattered?
const random = await Note.wander(root);
```

The new solution:

```typescript
// ONE note? note = await Note.load(root, slug)
// MANY notes? Use Note static methods which use Garden context

const notes = await Note.search(root, query);
const feed = await Note.feed(root);
const random = await Note.wander(root);
```

**The mental model:**

- **Note** = Working with a **specific flower** you're holding
- **Mycelium** = Finding flowers **across the network**
- **Garden** = The **context** that holds everything together

---

## 🎨 Usage Patterns

### Server-Side (API Endpoints)

```typescript
// apps/web/src/pages/api/notes/[slug].js
export async function GET(context) {
  const { slug } = context.params;

  const root = await Root.enter(context);
  const { user } = root;

  // Load a single note
  const note = await Note.load(root, slug);

  if (!note) {
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
    });
  }

  // Check permissions
  if (!user.canView(note).allowed) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
    });
  }

  // Get note author
  const author = await note.author();

  // Get related notes
  const related = await note.getRelated(5);

  return new Response(
    JSON.stringify({
      note: note.raw,
      author: author.raw,
      related: related.map((r) => r.raw),
    }),
    {
      headers: { "Content-Type": "application/json" },
    },
  );
}
```

### Search Endpoint

```typescript
// apps/web/src/pages/api/search.js
export async function GET(context) {
  const root = await Root.enter(context);

  const query = context.url.searchParams.get("q");

  // Search via Note static method
  const notes = await Note.search(root, query, {
    limit: 20,
  });

  return new Response(
    JSON.stringify({
      results: notes.map((n) => n.raw),
    }),
    {
      headers: { "Content-Type": "application/json" },
    },
  );
}
```

### Feed Endpoint

```typescript
// apps/web/src/pages/api/feed.js
export async function GET(context) {
  const root = await Root.enter(context);

  // Get the public feed via Note static method
  const { notes, total, hasMore } = await Note.feed(root, {
    sort: "recent",
    limit: 20,
  });

  return new Response(
    JSON.stringify({
      notes: notes.map((n) => n.raw),
      total,
      hasMore,
    }),
    {
      headers: { "Content-Type": "application/json" },
    },
  );
}
```

### Client-Side (Svelte Components)

```svelte
<script>
  // Note: Client-side doesn't create Garden instances
  // It calls API endpoints that use Garden internally

  async function searchNotes(query) {
    const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await response.json();
    return data.results;
  }

  async function getRelated(noteId) {
    const response = await fetch(`/api/notes/${noteId}/related`);
    const data = await response.json();
    return data.related;
  }
</script>
```

---

## 🧭 Migration Guide

### Before (Old Pattern)

```typescript
// ❌ LEGACY: scattered statics (root-first context)
const root = await Root.enter(context);

// Scattered static methods
const note = await Note.load(root, slug);
const notes = await Note.search(root, query);
const random = await Note.random(root);
const stats = await Note.getStats(root);
```

### After (New Pattern with Root)

```typescript
// ✅ NEW: Root factory creates the world
const root = await Root.enter(context);
const { garden, user, author } = root;

// Loading: Note.load
const note = await Note.load(root, slug);

// Collections: Note static methods
const notes = await Note.search(root, query);
const feed = await Note.feed(root, { limit: 20 });
const random = await Note.wander(root);
const stats = await Note.stats(root);

// Check permissions: User
const canEdit = user.canEdit(note);

// Check ownership: Author
const author = await note.author();
if (author.raw.id === user.raw.id) {
  console.log("You're viewing your own note");
}
```

### Key Changes

1. **Root.create() replaces Garden.enter()**
   - Returns a Root instance with `root.garden`, `root.user`, `root.author`
   - Garden.enter() removed

2. **User vs Author distinction**
   - User = WHO IS VIEWING (session context)
   - Author = WHO OWNS CONTENT (persistent identity)

3. **All data in .raw property**
   - `user.raw` = serializable user data
   - `author.raw` = serializable author data
   - `note.raw` = serializable note data
   - Async accessors: `await note.author()` returns Author instance

---

## 🏗️ Architecture Principles

### 1. Separation of Concerns

**Garden** = Context (lightweight, glue)

- Holds actors (user, author)
- Coordinates features
- Delegates heavy lifting

**Mycelium** = Network (heavy lifting)

- All collection queries
- Search, feeds, discovery
- Statistics

**Note** = Item (self-contained)

- One note's data and behavior
- Knows how to render itself
- Knows its connections

**User** = Actor (permissions)

- Identity and authentication
- Permission checks
- Display logic

### 2. Semantic Naming

We use **physical metaphors** that match the domain:

- ❌ `Repository`, `Query`, `Service` (abstract)
- ✅ `Garden`, `Mycelium`, `Note`, `Ward` (concrete)

- ❌ `fetch()`, `getAll()`, `findMany()` (generic)
- ✅ `harvest()`, `wander()`, `discover()` (evocative)

### 3. Return Real Objects, Not JSON

```typescript
// ❌ Bad: Returns raw data
const notes = await mycelium.search("query");
// notes = [{ nano_id: "abc", title: "..." }, ...]

// ✅ Good: Returns Note instances
const notes = await mycelium.search("query");
// notes = [Note, Note, Note]
notes[0].getVitality();
notes[0].render();
```

### 4. Progressive Enhancement

```typescript
// Basic (no AI)
const mycelium = new Mycelium({ db });
const notes = await mycelium.search(query); // SQL text search

// Enhanced (with AI)
const mycelium = new Mycelium({ db, vectorize, ai });
const notes = await mycelium.search(query); // Semantic search
const related = await mycelium.connections(noteId); // AI-powered
```

---

## 🧪 Testing Strategy

### Unit Tests (Domain Logic)

```typescript
describe("Mycelium.search", () => {
  it("should return Note instances", async () => {
    const mycelium = new Mycelium({ db: mockDb });
    const notes = await mycelium.search("test");

    expect(notes).toBeInstanceOf(Array);
    expect(notes[0]).toBeInstanceOf(Note);
  });
});

describe("User.canEdit", () => {
  it("should allow owner to edit", () => {
    const user = new User({ id: 1, username: "alice" });
    const note = { data: { owner_id: 1 } };

    const result = user.canEdit(note);
    expect(result.allowed).toBe(true);
  });
});
```

### Integration Tests (With Real Services)

```typescript
describe("Root.create", () => {
  it("should initialize mycelium", async () => {
    const root = await Root.create(mockContext);
    const garden = root.garden;

    expect(garden.mycelium).toBeDefined();
    expect(garden.user).toBeDefined();
  });

  it("should detect custom domain author", async () => {
    const context = createMockContext("alice.com");
    const root = await Root.enter(context);
    const { garden } = root;

    expect(garden.owner).toBeDefined();
    expect(garden.owner.username).toBe("alice");
  });
});
```

---

## 📚 Related Documentation

- **Garden.ts** - The main context and orchestrator
- **Mycelium.ts** - The network query engine
- **Note.ts** - Single note domain model
- **User.ts** - User identity and permissions
- **AGENTS.md** - Full collaboration guide
- **../../press/** - The rendering engine
- **@stnd/utils/logger.js** - Structured logging

---

## 🌟 Final Thoughts

This architecture is about **clarity** and **intent**:

- When you see `garden.harvest()`, you know you're getting **one note**
- When you see `garden.mycelium.search()`, you know you're querying **many notes**
- When you see `garden.user.canEdit()`, you know you're checking **permissions**

The code reads like a story. The metaphors ground the abstractions in reality.

**This is how Standard Garden grows.**

_"The Garden is the place. The Note is the flower. The Mycelium is the network underneath."_
