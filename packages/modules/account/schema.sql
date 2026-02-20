-- BetterAuth Standard Schema for Cloudflare D1
-- Save this file in your app's migrations folder or run directly via wrangler d1 execute

CREATE TABLE "user" (
	"id" TEXT NOT NULL PRIMARY KEY,
	"name" TEXT NOT NULL,
	"email" TEXT NOT NULL UNIQUE,
	"emailVerified" INTEGER NOT NULL,
	"image" TEXT,
	"createdAt" INTEGER NOT NULL,
	"updatedAt" INTEGER NOT NULL,
	"access_rights" TEXT,
	"settings" TEXT,
	"role" TEXT,
	"banned" INTEGER,
	"banReason" TEXT,
	"banExpires" INTEGER
);

CREATE TABLE "session" (
	"id" TEXT NOT NULL PRIMARY KEY,
	"expiresAt" INTEGER NOT NULL,
	"token" TEXT NOT NULL UNIQUE,
	"createdAt" INTEGER NOT NULL,
	"updatedAt" INTEGER NOT NULL,
	"ipAddress" TEXT,
	"userAgent" TEXT,
	"userId" TEXT NOT NULL,
	FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE
);

CREATE TABLE "account" (
	"id" TEXT NOT NULL PRIMARY KEY,
	"accountId" TEXT NOT NULL,
	"providerId" TEXT NOT NULL,
	"userId" TEXT NOT NULL,
	"accessToken" TEXT,
	"refreshToken" TEXT,
	"idToken" TEXT,
	"accessTokenExpiresAt" INTEGER,
	"refreshTokenExpiresAt" INTEGER,
	"scope" TEXT,
	"password" TEXT,
	"createdAt" INTEGER NOT NULL,
	"updatedAt" INTEGER NOT NULL,
	FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE
);

CREATE TABLE "verification" (
	"id" TEXT NOT NULL PRIMARY KEY,
	"identifier" TEXT NOT NULL,
	"value" TEXT NOT NULL,
	"expiresAt" INTEGER NOT NULL,
	"createdAt" INTEGER,
	"updatedAt" INTEGER
);

CREATE TABLE "passkey" (
	"id" TEXT NOT NULL PRIMARY KEY,
	"name" TEXT,
	"publicKey" TEXT NOT NULL,
	"userId" TEXT NOT NULL,
	"webauthnUserID" TEXT NOT NULL,
	"counter" INTEGER NOT NULL,
	"deviceType" TEXT NOT NULL,
	"backedUp" INTEGER NOT NULL,
	"transports" TEXT,
	"createdAt" INTEGER,
	FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE
);
