---
title: billing module
last_audited: 2026-07-06
publish: false
---

# billing module

Stripe-powered perennial subscription flows.

## Responsibilities

- Expose billing actions (checkout and portal).
- Handle Stripe webhook lifecycle updates to keep user tier state in sync.

## Entrypoints

- Manifest: `index.module.js`
- Actions: `actions.ts`
- Webhook route: `routes/api/webhooks/stripe.ts`
- Stripe client helper: `stripe-client.ts`

## Notes

- Designed to be safe when not configured: missing Stripe secrets returns explicit config errors instead of failing silently.
