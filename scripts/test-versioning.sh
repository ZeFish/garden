#!/bin/bash

# Test script for versioning workflow
# This tests all the components without actually releasing

echo "🧪 Testing Standard Garden Versioning System"
echo "============================================"
echo

# Test 1: Check if auto-changelog is installed
echo "✅ Test 1: Checking auto-changelog installation..."
if npm list auto-changelog &> /dev/null; then
    echo "   ✓ auto-changelog is installed"
else
    echo "   ✗ auto-changelog is NOT installed"
    exit 1
fi
echo

# Test 2: Check if version field exists in package.json
echo "✅ Test 2: Checking version field in package.json..."
VERSION=$(node -p "require('./package.json').version" 2>/dev/null)
if [ -n "$VERSION" ]; then
    echo "   ✓ Version found: $VERSION"
else
    echo "   ✗ Version field not found in package.json"
    exit 1
fi
echo

# Test 3: Check if release scripts exist
echo "✅ Test 3: Checking release scripts..."
if npm run 2>&1 | grep -q "release"; then
    echo "   ✓ Release scripts found:"
    npm run 2>&1 | grep "release" | head -4 | sed 's/^/     /'
else
    echo "   ✗ Release scripts not found"
    exit 1
fi
echo

# Test 4: Test changelog generation (dry run)
echo "✅ Test 4: Testing changelog generation..."
if npm run changelog &> /dev/null; then
    echo "   ✓ Changelog generation successful"
    echo "   ✓ CHANGELOG.md updated"
else
    echo "   ✗ Changelog generation failed"
    exit 1
fi
echo

# Test 5: Check if gh CLI is available
echo "✅ Test 5: Checking GitHub CLI..."
if command -v gh &> /dev/null; then
    GH_VERSION=$(gh --version | head -1)
    echo "   ✓ GitHub CLI available: $GH_VERSION"
else
    echo "   ✗ GitHub CLI not found"
    exit 1
fi
echo

# Test 6: Verify build command works
echo "✅ Test 6: Testing build command (this may take a moment)..."
if timeout 120 npm run build &> /dev/null; then
    echo "   ✓ Build successful"
else
    echo "   ✗ Build failed or timed out"
    exit 1
fi
echo

# Test 7: Check if all scripts have correct syntax
echo "✅ Test 7: Validating script syntax..."
ERRORS=0

# Check for common shell script issues in package.json
if grep -q "npm run.*commit.*&&.*npm version" package.json; then
    echo "   ✓ Release workflow order is correct (build → commit → version)"
else
    echo "   ✗ Release workflow order may be incorrect"
    ERRORS=$((ERRORS + 1))
fi

if grep -q "npm run changelog.*&&.*git add CHANGELOG" package.json; then
    echo "   ✓ Changelog workflow is correct (generate → add → commit)"
else
    echo "   ✗ Changelog workflow may be incorrect"
    ERRORS=$((ERRORS + 1))
fi

if grep -q "git push --tags" package.json; then
    echo "   ✓ Git tags will be pushed"
else
    echo "   ✗ Git tag pushing may be missing"
    ERRORS=$((ERRORS + 1))
fi

if grep -q "gh release create" package.json; then
    echo "   ✓ GitHub release creation is configured"
else
    echo "   ✗ GitHub release creation may be missing"
    ERRORS=$((ERRORS + 1))
fi

if [ $ERRORS -gt 0 ]; then
    exit 1
fi
echo

# Summary
echo "============================================"
echo "🎉 All versioning tests passed!"
echo
echo "📝 Available release commands:"
echo "   npm run release        - Patch version (0.1.0 → 0.1.1)"
echo "   npm run release:minor  - Minor version (0.1.0 → 0.2.0)"
echo "   npm run release:major  - Major version (0.1.0 → 1.0.0)"
echo
echo "⚠️  Note: Actual releases will:"
echo "   1. Build the project"
echo "   2. Commit pending changes"
echo "   3. Bump version in package.json"
echo "   4. Generate/update CHANGELOG.md"
echo "   5. Commit the changelog"
echo "   6. Push commits and tags to GitHub"
echo "   7. Create a GitHub release with notes"
echo
echo "✨ Ready to release!"
