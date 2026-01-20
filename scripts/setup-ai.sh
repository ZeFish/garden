#!/bin/bash

# Standard Garden AI Setup Script
# This script sets up Vectorize and AI bindings for Cloudflare

echo "🚀 Setting up Standard Garden AI infrastructure..."

# Check if wrangler is installed
if ! command -v wrangler &> /dev/null; then
    echo "❌ Wrangler CLI not found. Please install it first:"
    echo "npm install -g wrangler"
    exit 1
fi

# Check if logged in
if ! wrangler whoami &> /dev/null; then
    echo "❌ Not logged in to Wrangler. Please run:"
    echo "wrangler auth login"
    exit 1
fi

echo "📦 Creating Vectorize index (768 dimensions for Cloudflare AI)..."
wrangler vectorize create standard-garden-embeddings --dimensions=768 --metric=cosine

echo "✅ AI setup complete!"
echo ""
echo "Next steps:"
echo "1. Deploy your worker: wrangler deploy"
echo "2. Test embedding generation by creating a note"
echo ""
echo "Note: The Vectorize index now uses 768 dimensions to match Cloudflare's BGE-Base model."