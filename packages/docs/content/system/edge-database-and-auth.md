---
title: Edge Database & Authentication
order: 9
aliases: []
created: 2026-07-01 12:00
modified: 2026-08-10T12:15:27.129Z
description: Structural implementation of Kysely, D1, and Better-Auth within Cloudflare Workers.
mode: read
permalink: system/edge-database-auth
publish: true
tags:
  - manual
theme:
type: note
visibility: public
garden-url: https://francisfontaine.com/2-system/edge-database-auth
garden-short: https://stnd.gd/pB4NfA
---

# Edge Database & Authentication

> *“Global state in serverless environments is a structural defect.”* — Standard Technical Directives, 2026

The `@stnd/account` package implements authentication and database connectivity. The architecture strictly mandates dynamic, request-bound instantiations to prevent severe systemic failures inherent to Cloudflare Workers.

## 1. The Singleton Anti-Pattern

In traditional Node.js environments, it is standard practice to export a globally initialized database or authentication client. **This pattern is explicitly forbidden in the Standard Framework.**

Cloudflare Workers execute multiple concurrent requests across the same V8 isolate. Variables bound to specific requests (such as Cloudflare D1 database bindings provided via `env`) cannot be safely stored in global scope. Attempting to do so triggers the fatal `Cannot perform I/O on behalf of a different request` exception.

## 2. Dynamic Initialization (initAuth)

To ensure absolute operational safety, the `auth.js` instance is constructed dynamically during the execution of Astro's middleware.

### Implementation Protocol
1. The `middleware.js` intercepts the request.
2. It extracts the contextual environment bindings (`context.locals.runtime.env`).
3. It passes these bindings to the `initAuth(env)` factory function.
4. `initAuth` initializes a transient instance of `better-auth` combined with the `kysely-adapter`, actively binding the correct D1 instance (`env.ADE_DB` or `env.DB`).
5. The instance is immediately utilized to validate the session (`auth.api.getSession`) and is safely garbage-collected post-response.

## 3. Cryptographic Verification

Password-based authentication introduces unnecessary friction and insecure user behavior. It is deprecated.

The Standard Framework enforces cryptographic verification via `@better-auth/passkey` (WebAuthn) and `magicLink` (Email OTP). All secrets must be securely provided via Cloudflare environment variables (`BETTER_AUTH_SECRET`, `RESEND_API_KEY`). Hardcoding cryptographic parameters in source control constitutes a critical violation of system integrity.

## 4. Ephemeral Thoughts & 1-Click Note Adoption

The Garden embraces frictionless thought capture without requiring upfront sign-up:

- **Anonymous Lifecycle**: Notes published without authentication are assigned `owner_id: 1` (`anonymous`) with an `expires_at` timestamp set 7 days into the future.
- **Natural Soil Return**: A scheduled background worker (`compost.js`) periodically sweeps expired thoughts, cascading deletions across Cloudflare D1, R2 storage, search indices, and Vectorize neural embeddings.
- **1-Click Adoption (`actions.claimNote`)**: Anonymous note pages present a conversion banner with a direct claim trigger. Once authenticated, a single click claims ownership of the note, migrates it to the user's permanent garden, clears the expiration timer, and renders it immediately available for Obsidian bidirectional synchronization.

## 5. Account Destruction & Data Sovereignty

In alignment with sovereignty principles and privacy regulations, gardeners retain absolute control over their data:

- **Cascading Teardown (`actions.deleteAccount`)**: Deleting an account initiates a comprehensive teardown across both edge storage and transactional databases.
- **Atomic Operations**: All associated records in `user`, `session`, `account`, `passkey`, and `notes` are purged in ordered D1 statements (`WHERE owner_id = ?` and `WHERE user_id = ?`).
- **Cloudflare Edge Hygiene**: Custom hostname records on Cloudflare for custom domains are deregistered, local caches are purged, and session cookies are immediately invalidated.
