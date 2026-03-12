-- Recreate passkey table to match @better-auth/passkey@1.4.x schema
-- webauthnUserID was removed in newer versions and its NOT NULL constraint
-- prevents inserts since Better Auth no longer writes that field.

DROP TABLE IF EXISTS "passkey";

CREATE TABLE "passkey" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT,
  "publicKey" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "credentialID" TEXT,
  "counter" INTEGER NOT NULL,
  "deviceType" TEXT NOT NULL,
  "backedUp" INTEGER NOT NULL,
  "transports" TEXT,
  "aaguid" TEXT,
  "createdAt" INTEGER,
  FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "passkey_credentialID_idx" ON "passkey" ("credentialID");
CREATE INDEX IF NOT EXISTS "passkey_userId_idx" ON "passkey" ("userId");
