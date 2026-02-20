# @stnd/modules/account

A comprehensive, self-contained authentication module for the Standard Garden framework, leveraging [BetterAuth](https://better-auth.com).

## Features

- **Google OAuth:** Pre-configured social login integration.
- **Passkeys:** Built-in support for Touch ID / Face ID / WebAuthn.
- **Magic Links:** Ready to be wired up with email service providers.
- **Astro Integration:** Automatic API route generation (`/api/auth/[...all]`) and middleware protection.
- **D1 Compatibility:** Seamlessly integrates with Cloudflare D1 and `cloudflare:workers` environment variables.

## Getting Started

### 1. Database Setup
This module requires specific tables in your Cloudflare D1 database. A `schema.sql` file is provided in this directory. 

When you're ready to test locally or deploy, apply the schema using Wrangler:
```bash
wrangler d1 execute <YOUR_DB_NAME> --local --file=packages/modules/account/schema.sql
```
*(Remove `--local` when applying to your production database).*

### 2. Environment Variables
Ensure your application's `.dev.vars` (for local development) and Cloudflare environment secrets contain the following:

```env
BETTER_AUTH_SECRET="your-generated-secret"
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
```

> **Note:** Generate a secure secret using `npx @better-auth/cli secret` or `openssl rand -base64 32`.

### 3. Application Integration
In your app's `astro.config.js` (e.g., `apps/ade/astro.config.js`), ensure the module is loaded:

```javascript
import standard from "@stnd/core";

export default defineConfig({
  integrations: [
    standard({
      moduleLoad: [
        "@stnd/modules/account",
        // ... other modules
      ],
    }),
  ],
});
```

### 4. Client Usage
In your Svelte frontend components, you can import the pre-configured better-auth clients:

```javascript
import { signIn, signUp, useSession, signOut } from "@account/client";

// Example Sign In
const handleSignIn = async () => {
  await signIn.social({
    provider: "google"
  });
};
```
