# Versioning and Release Guide

This document describes how to create releases for Standard Garden using the automated versioning system.

## Overview

Standard Garden uses semantic versioning (semver) with automated release scripts that handle:
- Version bumping
- Changelog generation
- Git tagging
- GitHub release creation

## Release Commands

Three npm scripts are available for different types of releases:

```bash
# Patch Release (0.1.0 → 0.1.1)
# Use for: Bug fixes, minor updates, documentation changes
npm run release

# Minor Release (0.1.0 → 0.2.0)
# Use for: New features, significant improvements (backward compatible)
npm run release:minor

# Major Release (0.1.0 → 1.0.0)
# Use for: Breaking changes, major rewrites
npm run release:major
```

## What Happens During a Release

Each release command performs the following steps automatically:

1. **Build** - Runs `npm run build` to ensure everything compiles
2. **Commit** - Stages and commits any pending changes
3. **Version Bump** - Updates version in `package.json` (creates a commit and tag)
4. **Changelog** - Generates/updates `CHANGELOG.md` from git history
5. **Commit Changelog** - Commits the updated changelog
6. **Push** - Pushes commits and tags to GitHub
7. **GitHub Release** - Creates a GitHub release with auto-generated notes

## Prerequisites

Before running a release command, ensure:

1. ✅ All changes are tested and working
2. ✅ You're on the main branch (or appropriate release branch)
3. ✅ You have push access to the repository
4. ✅ GitHub CLI (`gh`) is authenticated
5. ✅ You're using conventional commit messages (see below)

## Conventional Commits

For meaningful changelogs, use conventional commit format:

```bash
# Features
feat: add new typography style
feat(api): add user authentication endpoint

# Bug Fixes
fix: resolve navigation issue on mobile
fix(build): correct TypeScript compilation error

# Documentation
docs: update installation instructions
docs(api): add API reference documentation

# Other Types
style: format code with prettier
refactor: simplify authentication logic
test: add unit tests for parser
chore: update dependencies
perf: improve image loading performance

# Breaking Changes
feat!: redesign API endpoints
BREAKING CHANGE: API endpoints now require authentication
```

## Testing the Versioning System

A test script is provided to verify the versioning system is set up correctly:

```bash
./test-versioning.sh
```

This checks:
- Dependencies are installed
- Scripts are configured correctly
- Build process works
- GitHub CLI is available

## Manual Release (Advanced)

If you need more control, you can run steps manually:

```bash
# 1. Build
npm run build

# 2. Commit changes
git add .
git commit -m "your message"

# 3. Bump version
npm version patch  # or minor, or major

# 4. Generate changelog
npm run changelog

# 5. Commit changelog
git add CHANGELOG.md
git commit -m "docs: update changelog"

# 6. Push
git push && git push --tags

# 7. Create GitHub release
gh release create v0.1.1 --generate-notes
```

## Example Workflow

```bash
# 1. Make your changes
git add src/new-feature.js
git commit -m "feat: add new feature"

# 2. Test your changes
npm run build
npm run test

# 3. Create a minor release
npm run release:minor

# 4. Done! 🎉
# The new version is now live on GitHub with a release page
```

## Troubleshooting

### "nothing to commit, working tree clean"
This is expected if `npm run commit` has nothing to commit. The release will continue.

### "Could not create tag"
The version tag already exists. Either:
- Choose a different version bump (minor instead of patch)
- Delete the existing tag: `git tag -d v0.1.1 && git push --delete origin v0.1.1`

### "GitHub CLI not authenticated"
Run `gh auth login` to authenticate with GitHub.

### "Permission denied"
Ensure you have push access to the repository.

## Related Documentation

- [README.md](./README.md) - Project overview and quick start
- [CHANGELOG.md](./CHANGELOG.md) - Generated changelog
- [Semantic Versioning](https://semver.org/) - Version numbering guide
- [Conventional Commits](https://www.conventionalcommits.org/) - Commit message format
- [Keep a Changelog](https://keepachangelog.com/) - Changelog format

## Changelog Generation

The changelog is auto-generated using `auto-changelog` with the Keep a Changelog template. It:
- Reads git history and tags
- Groups commits by type (Features, Bug Fixes, etc.)
- Links to commits on GitHub
- Follows semantic versioning

To manually regenerate the changelog:

```bash
npm run changelog
```

## Version History

- **0.1.0** - Initial version with automated release system
