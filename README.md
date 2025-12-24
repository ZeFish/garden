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
