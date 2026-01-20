#!/bin/bash

# Demo script showing how the versioning system works
# This is a dry-run that shows what would happen without actually releasing

echo "🎬 Standard Garden Versioning System Demo"
echo "=========================================="
echo
echo "This demo shows what happens when you run a release command."
echo "No actual release will be performed."
echo
echo "----------------------------------------"
echo

# Show current version
echo "📦 Current Version:"
CURRENT_VERSION=$(node -p "require('./package.json').version")
echo "   Version: $CURRENT_VERSION"
echo

# Show available release commands
echo "🚀 Available Release Commands:"
echo "   npm run release        → Patch release ($CURRENT_VERSION → 0.1.1)"
echo "   npm run release:minor  → Minor release ($CURRENT_VERSION → 0.2.0)"
echo "   npm run release:major  → Major release ($CURRENT_VERSION → 1.0.0)"
echo

# Show what a release does
echo "📋 What Each Release Command Does:"
echo "   1. Build         - Compiles all packages (turbo run build)"
echo "   2. Commit        - Commits any pending changes"
echo "   3. Version Bump  - Updates package.json and creates git tag"
echo "   4. Changelog     - Generates CHANGELOG.md from git history"
echo "   5. Commit Log    - Commits the updated changelog"
echo "   6. Push          - Pushes commits and tags to GitHub"
echo "   7. Release       - Creates GitHub release with notes"
echo

# Show recent commits
echo "📝 Recent Commits (for changelog generation):"
git log --oneline --pretty=format:"   %h - %s" -5
echo
echo

# Show changelog preview
echo "📄 Current Changelog Status:"
if [ -f CHANGELOG.md ]; then
    echo "   ✓ CHANGELOG.md exists"
    CHANGELOG_SIZE=$(wc -l < CHANGELOG.md)
    echo "   ✓ Size: $CHANGELOG_SIZE lines"
else
    echo "   ✗ CHANGELOG.md not found"
fi
echo

# Show git status
echo "🔍 Git Status:"
if git diff-index --quiet HEAD --; then
    echo "   ✓ No uncommitted changes"
else
    echo "   ⚠ You have uncommitted changes"
    echo "   (These would be committed during release)"
fi
echo

# Check if authenticated with gh
echo "🔐 GitHub CLI Status:"
if gh auth status &> /dev/null; then
    echo "   ✓ Authenticated with GitHub"
else
    echo "   ✗ Not authenticated (run 'gh auth login')"
fi
echo

# Example workflow
echo "----------------------------------------"
echo
echo "📖 Example Workflow:"
echo
echo "   # 1. Make changes and commit"
echo "   $ git add src/new-feature.js"
echo "   $ git commit -m \"feat: add amazing new feature\""
echo
echo "   # 2. Test your changes"
echo "   $ npm run build"
echo "   $ npm run test"
echo
echo "   # 3. Create a release"
echo "   $ npm run release:minor"
echo
echo "   # 4. The script automatically:"
echo "   #    - Builds the project"
echo "   #    - Bumps version to 0.2.0"
echo "   #    - Updates CHANGELOG.md"
echo "   #    - Pushes to GitHub"
echo "   #    - Creates release at github.com/ZeFish/Standard-Garden/releases"
echo
echo "   # 5. Done! 🎉"
echo

echo "----------------------------------------"
echo
echo "💡 Tips:"
echo "   • Use conventional commits for better changelogs"
echo "   • Always test before releasing"
echo "   • Run ./test-versioning.sh to validate setup"
echo "   • See VERSIONING.md for complete documentation"
echo
echo "✨ Ready to release! Run 'npm run release' when ready."
echo
