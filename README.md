# Standard Garden

A revolutionary digital publishing platform that combines classical typography, AI-powered discovery, and sustainable infrastructure.

## ✨ Features

- **Classical Typography**: 500 years of design principles with mathematical precision
- **AI Librarian**: Knowledge graph connectivity for intelligent content discovery
- **Multi-Input Channels**: CLI, Obsidian, Telegram, Email integration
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

## 📦 Versioning & Releases

This project uses [semantic versioning](https://semver.org/) and automated changelog generation with [standard-version](https://github.com/conventional-changelog/standard-version).

### Release Commands

```bash
# Release patch version (0.1.0 → 0.1.1)
npm run release:patch

# Release minor version (0.1.0 → 0.2.0)
npm run release:minor

# Release major version (0.1.0 → 1.0.0)
npm run release:major

# Release with automatic version detection from commits
npm run release

# Create prerelease version
npm run release:prerelease
```

### Commit Convention

Follow [Conventional Commits](https://conventionalcommits.org/) specification:

```bash
feat: add new feature
fix: bug fix
docs: documentation changes
style: formatting changes
refactor: code refactoring
test: add tests
chore: maintenance tasks
```

### Publishing a Release

1. Ensure all changes are committed
2. Run the appropriate release command
3. Push commits and tags: `git push --follow-tags origin main`

## 🏗️ Architecture

### The Four Standards (Design System)
1. **Standard International** - Clean, grid-based, technical precision
2. **Standard Technical** - Graph paper, safety orange, monospace fonts
3. **Standard Humanist** - Warm, textured, serif fonts, organic feel
4. **Standard Editorial** - Newspaper-style, drop caps, authority

### Tech Stack
- **Frontend**: Astro + Svelte 5 (runes)
- **Backend**: Cloudflare Workers + Pages Functions
- **Database**: Cloudflare D1
- **Storage**: Cloudflare R2
- **Deployment**: Cloudflare Pages (edge delivery)

## 📚 Documentation

- [CHANGELOG.md](./CHANGELOG.md) - Version history and release notes
- [AGENTS.md](./AGENTS.md) - AI assistant guidelines and project context
- [AI DOC/](./AI DOC/) - Technical documentation and setup guides

## 🤝 Contributing

1. Follow the commit convention above
2. Test your changes thoroughly
3. Update documentation as needed
4. Create a pull request with a clear description

## 📄 License

This project is part of the Standard Garden ecosystem.
