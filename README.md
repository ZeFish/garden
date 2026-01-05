# Standard Garden

A revolutionary digital publishing platform that combines classical typography, AI-powered discovery, and sustainable infrastructure.

## ✨ Features

- **Classical Typography**: 500 years of design principles with mathematical precision
- **AI Librarian**: Knowledge graph connectivity for intelligent content discovery
- **Multi-Input Channels**: Web, CLI, Obsidian, macOS Menu Bar, Telegram, Email integration
- **Sustainable Infrastructure**: Cloudflare edge delivery with zero server costs
- **Radical Simplicity**: Markdown-based with zero configuration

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

| Command              | Description                          |
|---------------------|--------------------------------------|
| `npm run dev`       | Start development server on port 8088 |
| `npm run build`     | Build for production                 |
| `npm run check`     | Build and run validation checks      |
| `npm run test`      | Run capacity checks                  |
| `npm run test:playwright` | Run Playwright E2E tests         |
| `npm run build:desktop` | Build Tauri desktop app            |
| `npm run build:macos` | Build native macOS menu bar app    |
| `npm run dev:macos` | Run macOS app in development mode    |

**Wrangler / Cloudflare Pages (local dev)**

- `npm run dev:all` will start the local Astro dev server and, if `CLOUDFLARE_API_TOKEN` is set, attempt to start `wrangler pages dev` to provide a remote preview proxy.
- If Wrangler fails with a 403 or preview-token error, verify your token permissions and run:

```bash
# Quick check your token's ability to access Pages and Workers
node scripts/check-wrangler-permissions.mjs
```

- Required token scopes for remote preview (minimum):
  - Account: Read
  - Cloudflare Pages: Edit
  - Workers Scripts: Edit (or Scripts Read/Write)

- Token management:
  - Create or edit tokens at: https://dash.cloudflare.com/profile/api-tokens
  - Prefer using a per-machine `.env` (copied from `.env.example`) or CI secrets. Never commit tokens to the repo.



## 📦 Versioning & Releases

This project uses [semantic versioning](https://semver.org/) with npm-based release management.

### Release Commands

The project provides three release scripts for different types of version bumps:

```bash
# Patch release (0.1.0 → 0.1.1) - Bug fixes and minor updates
npm run release

# Minor release (0.1.0 → 0.2.0) - New features, backward compatible
npm run release:minor

# Major release (0.1.0 → 1.0.0) - Breaking changes
npm run release:major
```

### What Each Release Does

Each release command automatically:
1. **Builds** the project (`npm run build`)
2. **Commits** any pending changes (`npm run commit`)
3. **Bumps version** in package.json (patch/minor/major)
4. **Generates changelog** from git history (`auto-changelog`)
5. **Commits changelog** with `docs: update changelog` message
6. **Pushes** commits and tags to GitHub
7. **Creates GitHub release** with auto-generated release notes

### Commit Convention

Follow [Conventional Commits](https://conventionalcommits.org/) specification for meaningful changelogs:

```bash
feat: add new feature
fix: bug fix
docs: documentation changes
style: formatting changes
refactor: code refactoring
test: add tests
chore: maintenance tasks

# For breaking changes:
feat!: breaking change description

BREAKING CHANGE: detailed explanation
```

### Release Process

1. **Make changes** and commit using conventional commit format
2. **Test thoroughly** to ensure everything works
3. **Run release command** based on the type of changes:
   - Bug fixes only? → `npm run release`
   - New features? → `npm run release:minor`
   - Breaking changes? → `npm run release:major`
4. The script handles everything else automatically!

### Manual Steps (if needed)

If you need to perform steps manually:

```bash
# Build the project
npm run build

# Commit pending changes
git add .
git commit -m "your message"

# Bump version
npm version patch  # or minor, or major

# Generate changelog
npm run changelog

# Push changes
git push && git push --tags

# Create GitHub release
gh release create v0.1.1 --generate-notes
```

## 📱 Applications

Standard Garden provides multiple ways to publish content:

### Web App (`apps/web`)
The main web application with beautiful typography and command palette interface.
- Visit [standard.garden](https://standard.garden)
- Drag & drop files or paste text
- Command palette: `::command` for power users

### CLI Tool (`apps/cli`)
Command-line tool for terminal enthusiasts.
```bash
npm install -g stdn.gd
stdn login
stdn note send "Your content here"
```
See [apps/cli/README.md](apps/cli/README.md)

### macOS Menu Bar App (`apps/macos`)
Native macOS app for quick file uploads from your menu bar.
- Drag files onto 🌱 menu bar icon
- Instant upload with URL copied to clipboard
- Secure API key storage in Keychain

**Build from source:**
```bash
cd apps/macos
./build.sh release
mv StandardGarden.app /Applications/
```
See [apps/macos/README.md](apps/macos/README.md)

### Obsidian Plugin (`apps/obsidian`)
One-click publishing from your Obsidian vault.
- Publish notes directly from Obsidian
- Maintain backlinks and connections
- Sync changes bidirectionally

### Desktop App (`apps/desktop`)
Cross-platform Tauri-based desktop application.
```bash
npm run dev:desktop
npm run build:desktop
```

## 🏗️ Architecture

### The Six Temperaments (Design System)

**From the [Standard Garden Atlas](./ATLAS.md):** These are not just themes—they are Temperaments. The DNA of how content expresses itself.

1. **The Construct (International)** - Rigid, mathematical, precise. Swiss minimalism
2. **The Blueprint (Technical)** - Manual, monospace, safety-first. Graph paper, safety orange
3. **The Letter (Humanist)** - Warm, organic, personal. Cream paper, soft serifs
4. **The Chronicle (Editorial)** - Authority, journalism, contrast. Newspaper-style, drop caps
5. **The Treatise (Academic)** - Scholarly, marginal, annotated. Journal-style, sidenotes
6. **The Exhibit (Gallery)** - Invisible, spatial, minimalist. Museum-style, receded captions

### Tech Stack
- **Frontend**: Astro + Svelte 5 (runes)
- **Backend**: Cloudflare Workers + Pages Functions
- **Database**: Cloudflare D1
- **Storage**: Cloudflare R2
- **AI**: Cloudflare Vectorize + Workers AI (BGE embeddings)
- **Deployment**: Cloudflare Pages (edge delivery)

### AI-Powered Discovery (Mycelium)

Standard Garden uses Cloudflare's AI infrastructure to power semantic search and related notes:

- **Vectorize** - Stores 768-dimensional embeddings for semantic similarity search
- **Workers AI** - Generates embeddings using the BGE-Base-en-v1.5 model
- **Related Notes** - Automatically discovers semantically similar content
- **Privacy-First** - Only public notes are embedded; private notes never indexed

#### Setup AI Search

To enable AI-powered features:

1. **Create Vectorize index:**
   ```bash
   wrangler vectorize create standard-garden-embeddings \
     --dimensions=768 --metric=cosine
   ```

2. **Check status:**
   - Visit `/status` page for a visual dashboard
   - Visit `/api/health/ai.json` for detailed JSON health check

3. **Test locally with real bindings:**
   ```bash
   npm run build
   npm run preview  # or: npm run dev:all
   ```

4. **See full documentation:** [AI_SEARCH_SETUP.md](./AI_SEARCH_SETUP.md)

**Note:** Standard `npm run dev` uses mock bindings for development convenience. Use `npm run preview` or `npm run dev:all` to test with real Cloudflare bindings locally.

## 🗺️ The Atlas

The [Standard Garden Atlas](./ATLAS.md) is our poetic documentation—it strips away technical jargon and reveals how the system truly feels. Think of it as the ecosystem's natural laws written in garden metaphors:

- **The Sowing** - How content enters (Web, Email, Plugins)
- **The Bedrock** - Infrastructure as natural foundation (Soil, Key, Mycelium)
- **The Alchemy** - How raw text becomes beauty (The Press, The Six Temperaments)
- **The Flora** - What the world sees (Specimens, Landscapes, Estates)
- **The Seasons** - Lifecycle and time (Annuals, Perennials, Composting)

Read the Atlas to understand the soul of Standard Garden.

## 📚 Documentation

- [ATLAS.md](./ATLAS.md) - **The Standard Garden Atlas**: Poetic framework revealing how the system feels
- [AI_SEARCH_SETUP.md](./AI_SEARCH_SETUP.md) - **AI Search Setup Guide**: Complete guide for enabling Vectorize and semantic search
- [CHANGELOG.md](./CHANGELOG.md) - Version history and release notes
- [AGENTS.md](./AGENTS.md) - AI assistant guidelines and project context
- [AI DOC/](./AI DOC/) - Technical documentation and setup guides

### Key Pages

- `/status` - System status dashboard (shows AI search health)
- `/api/health/ai.json` - AI search health check endpoint
- `/mycelium` - Community feed and discovery page

## 🤝 Contributing

1. Follow the commit convention above
2. Test your changes thoroughly
3. Update documentation as needed
4. Create a pull request with a clear description

## 📄 License

This project is part of the Standard Garden ecosystem.
