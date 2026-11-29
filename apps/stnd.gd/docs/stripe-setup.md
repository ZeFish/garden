# Stripe Setup — Paid tier ($80/year)

> [!NOTE]
> Configuration de production complétée le 2026-11-28 sur le compte Live `stnd.gd` (`acct_1T2v2sPuEfRXXUR3`) avec le produit `prod_ViOhuzIWplwv4F` ($80.00 CAD / an) et le prix `price_1UgxtyPuEfRXXUR3TcuyAVum`. Webhook `we_1Ugxu4PuEfRXXUR3N2Wz9ONz` configuré sur `https://standard.garden/api/webhooks/stripe`.

> The billing module (`modules/billing/`) is fully wired and ships safely
> unconfigured: actions return "Billing is not configured yet" and the webhook
> answers 503 until the keys below are set. Tier flips happen ONLY in the
> webhook after Stripe confirms payment.

## One-time Stripe dashboard setup

1. **Product** — dashboard.stripe.com → Products → Add product
   - Name: `Standard Garden — Paid`
   - Recurring price: **$80.00 / year** → copy the `price_…` id
   - ⚠️ This page used to say $4.00 / month. Check that the already-created `price_…` (see the note above) is really $80.00 / year in the Stripe dashboard — the site, the terms and the Launcher all advertise $80/year.

2. **Webhook** — Developers → Webhooks → Add endpoint
   - URL: `https://standard.garden/api/webhooks/stripe`
   - Events (exactly these three):
     - `checkout.session.completed`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
   - Copy the signing secret `whsec_…`

3. **Customer Portal** — Settings → Billing → Customer portal → activate
   (allows cancel + payment-method update; the "Manage subscription" button
   on /pro sends paid users there)

## Wire the keys

```bash
cd apps/stnd.gd
wrangler secret put STRIPE_SECRET_KEY      # sk_live_…
wrangler secret put STRIPE_WEBHOOK_SECRET  # whsec_…
```

`STRIPE_PRICE_ID` is not sensitive — set it as a var in `wrangler.toml`:

```toml
[vars]
STRIPE_PRICE_ID = "price_…"
```

Then deploy: `pnpm deploy:prod`.

## Local testing (test keys)

```bash
# .dev.vars
STRIPE_SECRET_KEY=sk_test_…
STRIPE_WEBHOOK_SECRET=whsec_…   # from `stripe listen`
STRIPE_PRICE_ID=price_…         # test-mode price

# forward webhooks to the dev server
stripe listen --forward-to localhost:8089/api/webhooks/stripe
# test card: 4242 4242 4242 4242, any future date, any CVC
```

## The flow (for future-you)

```
/pro "Upgrade Now" → action createCheckoutSession → Stripe Checkout
  → success → /pro?checkout=success (toast)
  → webhook checkout.session.completed → tier='paid' + customer/sub ids stored

Stripe lifecycle → webhook customer.subscription.updated
  → active/trialing/past_due = stays 'paid' (past_due = grace, Stripe retries)
  → canceled/unpaid/incomplete_expired = 'free'

/pro "Manage subscription" (paid users) → Customer Portal → cancel there
  → webhook customer.subscription.deleted → tier='free'
```

## Reminder

The homepage link to /pro is available in
`modules/core/routes/index.astro`.
