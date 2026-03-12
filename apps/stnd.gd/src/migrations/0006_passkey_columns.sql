-- Add missing columns to passkey table for @better-auth/passkey@1.4.x
-- credentialID: unique credential identifier from WebAuthn
-- aaguid: authenticator attestation GUID (optional, from attestation)

ALTER TABLE "passkey" ADD COLUMN "credentialID" TEXT;
ALTER TABLE "passkey" ADD COLUMN "aaguid" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "passkey_credentialID_idx" ON "passkey" ("credentialID");
CREATE INDEX IF NOT EXISTS "passkey_userId_idx" ON "passkey" ("userId");
