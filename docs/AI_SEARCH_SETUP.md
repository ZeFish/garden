# AI Search Setup Guide

This guide explains how to enable and verify the AI-powered search feature (Mycelium) in Standard Garden.

## Overview

Standard Garden uses two Cloudflare services for AI-powered discovery:

1. **Cloudflare AI** - Generates 768-dimensional embeddings from note content using the BGE-Base model
2. **Cloudflare Vectorize** - Stores and queries embeddings for semantic similarity search

These features enable:
- **Related Notes** - Automatically discover semantically similar notes
- **Semantic Search** - Find notes by meaning, not just keywords
- **Knowledge Network** - Build a web of connected ideas

## Why Mock Bindings?

The application includes mock implementations of Vectorize and AI for development convenience:

- **Purpose**: Allow rapid development with `npm run dev` without requiring Cloudflare infrastructure
- **Behavior**: Mocks return empty results but don't crash the app
- **When Used**: Only when running with Node adapter (`npm run dev`)
- **When NOT Used**: When running with Wrangler (`npm run preview`, `npm run dev:all`) or deployed to Cloudflare

**The mocks are optional** - you can always use real bindings by running with Wrangler locally. They exist purely for development workflow flexibility.

## Prerequisites

- Cloudflare account with Workers access
- Wrangler CLI installed (`npm install -g wrangler`)
- Authenticated with Cloudflare (`wrangler login`)

## Setup Steps

### 1. Create Vectorize Index

The Vectorize index stores note embeddings for similarity search.

```bash
# From the project root
cd apps/web

# Create the index with 768 dimensions (matches BGE-Base model)
wrangler vectorize create standard-garden-embeddings \
  --dimensions=768 \
  --metric=cosine

# Verify the index was created
wrangler vectorize list
```

**Expected output:**
```
✅ Successfully created index 'standard-garden-embeddings'
   Dimensions: 768
   Metric: cosine
```

### 2. Verify Bindings in wrangler.toml

Check that your `apps/web/wrangler.toml` includes the AI and Vectorize bindings:

```toml
# Local development bindings
[[vectorize]]
binding = "VECTORIZE"
index_name = "standard-garden-embeddings"

[ai]
binding = "AI"

# Production bindings
[[env.production.vectorize]]
binding = "VECTORIZE"
index_name = "standard-garden-embeddings"

[env.production.ai]
binding = "AI"
```

These bindings are already configured in the repository. No changes needed unless you're using a custom index name.

### 3. Test Locally with Wrangler

The standard `npm run dev` uses Astro's Node adapter, which doesn't have access to Cloudflare bindings. To test AI features locally, you have two options:

**Option A: Use the preview command (recommended for AI testing)**
```bash
# From apps/web directory
# First build the site
npm run build

# Then run with Wrangler (has access to real bindings)
npm run preview
```

**Option B: Run both Astro dev and Wrangler concurrently**
```bash
# From apps/web directory
npm run dev:all
```

This runs Astro dev server (port 8089) and Wrangler proxy (port 8088) concurrently. The Wrangler proxy provides access to Cloudflare bindings including D1, R2, Vectorize, and AI.

### 4. Verify AI Search is Working

#### Check Health Endpoint

Visit the health check endpoint to verify bindings are connected:

```bash
curl http://localhost:8089/api/health/ai.json
```

**Expected response (development mode):**
```json
{
  "timestamp": "2025-01-20T10:30:00Z",
  "vectorize": {
    "available": false,
    "status": "mock",
    "message": "Using mock Vectorize binding. AI search will not work."
  },
  "ai": {
    "available": false,
    "status": "mock",
    "message": "Using mock AI binding. Embedding generation will not work."
  },
  "mycelium": {
    "enabled": false,
    "status": "development",
    "message": "Running with mock bindings. Deploy to Cloudflare for full functionality."
  }
}
```

**Expected response (with real bindings):**
```json
{
  "timestamp": "2025-01-20T10:30:00Z",
  "vectorize": {
    "available": true,
    "status": "connected",
    "message": "Vectorize index is connected and ready."
  },
  "ai": {
    "available": true,
    "status": "connected",
    "message": "Cloudflare AI is connected and ready."
  },
  "mycelium": {
    "enabled": true,
    "status": "operational",
    "message": "AI-powered discovery is fully operational."
  }
}
```

#### Create a Test Note

When AI is properly configured, creating a public note will automatically generate an embedding:

1. Navigate to your local site
2. Create a new public note with substantial content (>100 words)
3. Check the console logs for embedding generation messages

**Look for these log messages:**
```
[Mycelium] Generated embedding with 768 dimensions
[Mycelium] Stored embedding for note abc123
```

#### View Related Notes

1. Create 2-3 public notes on similar topics
2. View one of the notes
3. Scroll to the bottom to see "Related Notes" section
4. Should show semantically similar notes

## Deployment

### Deploy to Cloudflare Pages

```bash
# From project root
npm run build

# Deploy with Wrangler (from apps/web)
cd apps/web
wrangler pages deploy dist --project-name=standard-garden
```

The production environment automatically uses the Vectorize and AI bindings configured in `wrangler.toml`.

### Verify Production Deployment

```bash
# Check production health
curl https://standard.garden/api/health/ai.json

# Should show all bindings as "connected"
```

## Generating Embeddings for Existing Notes

If you have existing notes that need embeddings:

```bash
# From apps/web directory
node scripts/generate-embeddings.mjs

# Or force regenerate all embeddings
node scripts/generate-embeddings.mjs --force
```

This script analyzes your notes and provides instructions for triggering embedding generation.

## Troubleshooting

### Issue: Mock bindings in production

**Symptoms:**
- Health check shows "mock" status in production
- Related notes never appear
- Console shows "Using mock Vectorize binding" warnings

**Solution:**
1. Verify Vectorize index exists: `wrangler vectorize list`
2. Check binding names match `wrangler.toml`
3. Redeploy: `wrangler pages deploy dist`

### Issue: "Failed to generate embedding"

**Symptoms:**
- Notes create successfully but no embedding is stored
- Logs show "Failed to generate embedding for storage"

**Solution:**
1. Check Cloudflare AI status: https://www.cloudflarestatus.com/
2. Verify AI binding is available: Check health endpoint
3. Ensure note content is not empty (min 10 characters)

### Issue: Related notes always empty

**Symptoms:**
- Embeddings are stored successfully
- But "Related Notes" section never shows anything

**Solution:**
1. Verify you have multiple public notes (min 3-4)
2. Check notes have different authors (filter excludes own notes)
3. Try notes on clearly similar topics
4. Lower similarity threshold in `mycelium/data.js` (default 0.7)

### Issue: Local development shows "unavailable"

**Expected behavior!** 

The standard `npm run dev` uses Node.js and doesn't have access to Cloudflare bindings. This is normal for development.

**To test AI features locally:**
```bash
# Build first
npm run build

# Then run with Wrangler
npm run preview
```

## Cost Considerations

Cloudflare provides generous free tiers for both services:

- **Cloudflare AI**: 10,000 neurons/day free (roughly 1000 embeddings)
- **Vectorize**: First 5M stored dimensions free, 30M queries/month free

**For 10,000 notes:**
- Storage: ~7.68M dimensions = **Free**
- Queries: 100K page views/month = **Free**
- Embedding generation: 1K new notes = **Free**

Beyond free tier:
- AI: $0.004 per 1M tokens
- Vectorize: $0.04 per 1M dimensions stored/month
- Vectorize queries: $0.01 per 1M queries

**Estimated cost for 10K notes**: Less than $2/month

## Further Reading

- [Cloudflare Vectorize Documentation](https://developers.cloudflare.com/vectorize/)
- [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/)
- [BGE Embeddings Model](https://developers.cloudflare.com/workers-ai/models/bge-base-en-v1.5/)
- [Mycelium Feature Architecture](../apps/web/src/lib/features/mycelium/README.md)

## Support

If you encounter issues:

1. Check the health endpoint: `/api/health/ai.json`
2. Review server logs for error messages
3. Open an issue on GitHub with health check output
4. Include relevant log messages from the console

---

**Last Updated**: 2025-01-20  
**Version**: 1.0.0  
**Status**: Production Ready ✅
