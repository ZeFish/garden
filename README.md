# Standard Garden

**Pastebin for Prose. A digital utility that pays homage to 500 years of typographic history.**

Standard Garden is a platform that turns raw text into beautifully typeset webpages in seconds. It is built on the belief that speed is respect, beauty should be default, and friction is the enemy.

---

## ✨ Features

- **Classical Typography**: 500 years of design principles applied automatically (Swiss Grid, Golden Ratio).
- **Zero Friction**: No account needed to start. Just paste and share.
- **The Six Temperaments**: Content-aware design systems (International, Technical, Humanist, Editorial, Academic, Gallery).
- **Mycelium Network**: AI-powered discovery that connects related thoughts.
- **Edge Native**: Built on Cloudflare Workers/Pages for zero-latency delivery.
- **Sustainable**: Minimal JS, static-first, efficient storage.

---

## 🏗️ The Semantic Architecture (Physical Metaphors)

We have abandoned abstract programmer naming ("utils", "components", "services") for **Semantic Physical Metaphors**. The codebase mimics the structure of a real workshop and garden.

| Directory | Metaphor | Responsibility |
| :--- | :--- | :--- |
| **`src/garden/`** | **The Domain** | Business logic, Entities (Note, Visitor). The heart of the system. |
| **`src/client/`** | **The Interface** | Client-side code, Browser interactions, UI utilities. Where user interactions happen. |
| **`src/shed/`** | **The Tools** | Pure utilities (server/client agnostic), Infrastructure helpers. Where the tools live. |
| **`src/press/`** | **The Printer** | Typography engine. Turns Markdown into HTML. |
| **`src/atelier/`** | **The Workshop** | Editor & Creation tools. Where the work happens. |
| **`src/landscape/`** | **The Terrain** | UI System, Layouts, Physical components. |
| **`src/compass/`** | **Navigation** | The Compass (Command Palette), Navigation, Routing. |
| **`src/spores/`** | **Growth** | Plugins, Extensions, Modular features. |

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Run tests
npm run test
```

## 📋 Development Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start local Astro server (Port 8089) |
| `npm run dev:ssr` | Run in production mode with Wrangler (Port 8088) |
| `npm run build` | Build for production |
| `npm run db:reset:local` | Reset local D1 database with fresh seed data |
| `node scripts/manage-notes.mjs` | CLI tool for managing notes in dev |
| `node scripts/journal.mjs` | Append/view/edit small daily journal notes (`logs/YYMMDD.md`) |

---

## 🎨 The Six Temperaments

**From the [Atlas](./ATLAS.md):** These are not just themes—they are **Temperaments**. The DNA of how content expresses itself.

1. **The Construct (International)** - Rigid, mathematical, precise. Swiss minimalism.
2. **The Blueprint (Technical)** - Manual, monospace, safety-first. Graph paper, safety orange.
3. **The Letter (Humanist)** - Warm, organic, personal. Cream paper, soft serifs.
4. **The Chronicle (Editorial)** - Authority, journalism, contrast. Newspaper-style, drop caps.
5. **The Treatise (Academic)** - Scholarly, marginal, annotated. Journal-style, sidenotes.
6. **The Exhibit (Gallery)** - Invisible, spatial, minimalist. Museum-style, receded captions.

---

## 📚 Documentation

**We document as we build.** The primary documentation lives in `AGENTS.md` and `ATLAS.md`.

- [**AGENTS.md**](./AGENTS.md) - **The Developer Guide**: Architecture, coding standards, and collaboration rules. **Start here.**
- [**ATLAS.md**](./ATLAS.md) - **The Soul**: The poetic framework and metaphors behind the system.
- [**AI_SEARCH_SETUP.md**](./AI_SEARCH_SETUP.md) - **Vectorize Guide**: How to set up AI search.
- [**CHANGELOG.md**](./CHANGELOG.md) - Release history.

---

## 🤝 Contributing

1. **Read `AGENTS.md`**: Understand the metaphors and the mission.
2. **Respect the Craft**: We value code quality and semantic meaning over speed.
3. **Use the Metaphors**: Call it `Garden`, not `Domain`. Call it `Ink`, not `Color`.
4. **Test Thoroughly**: Use `npm run test` before submitting.

---

## 📄 License

This project is part of the Standard Garden ecosystem.