-- Complete Standard Garden Database Schema (Baseline v1.0)
-- Migration: 0000_complete_schema.sql
-- Includes: Base schema + API key hashing + Note expiration + Language support + Content scoring + Triggers + Wiki Links + Frontmatter Protocol v1.0
-- Date: 2025-01-20 (Updated: 2026-01-16)
--
-- This is the comprehensive baseline schema that includes ALL columns and features:
-- - Email-to-note functionality (email_address, email_token)
-- - Stripe subscription fields (stripe_customer_id, subscription_status, etc.)
-- - Custom domain support (custom_domain, custom_domain_verified, etc.)
-- - User roles for moderation (role: user/moderator/admin)
-- - Frontmatter protocol (frontmatter column)
-- - Content score as REAL (0.0-1.0 range)

-- - Performance optimization indexes
-- - OTP codes moved to Cloudflare KV (no otp_codes table)

-- ============================================================================
-- USERS & AUTHENTICATION
-- ============================================================================

-- Users table with hashed API keys and all feature columns
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    username TEXT UNIQUE,
    api_key_hash TEXT UNIQUE, -- SHA-256 hashed API keys
    api_key_updated_at TEXT, -- Track when API key was last rotated
    tier TEXT DEFAULT 'anonymous' CHECK (tier IN ('anonymous', 'free', 'paid')),
    lang TEXT DEFAULT 'en', -- User language preference
    settings TEXT DEFAULT '{}', -- JSON column for user preferences (theme, colorMode, etc.)
    custom_css TEXT, -- User-provided CSS from standard.profile.md (max 100KB enforced at app level)
    custom_css_etag TEXT, -- SHA-256 hex digest for cache invalidation

    -- Email-to-note feature (from 0001_add_email_address.sql)
    email_address TEXT, -- Unique email address for sending notes
    email_token TEXT, -- Token for email authentication

    -- Stripe subscription fields (from 0001_add_stripe_fields.sql)
    stripe_customer_id TEXT, -- Stripe customer ID
    stripe_subscription_id TEXT, -- Stripe subscription ID
    subscription_status TEXT CHECK (subscription_status IN ('active', 'canceled', 'past_due', 'trialing', 'incomplete', 'incomplete_expired', 'unpaid')),
    subscription_start_date TEXT,
    subscription_end_date TEXT,

    -- Custom domain support (from 0002_add_custom_domain_fields.sql)
    custom_domain TEXT, -- Custom domain name (e.g., "myblog.com")
    custom_domain_verified INTEGER DEFAULT 0, -- 0 = unverified, 1 = verified
    custom_domain_verification_token TEXT, -- DNS TXT record verification token
    custom_domain_verified_at TEXT, -- Timestamp when domain was verified

    -- User role for moderation (from 0007_add_user_role.sql)
    role TEXT DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    token_version INTEGER DEFAULT 0
);

-- NOTE: OTP codes table removed - now using Cloudflare KV with automatic TTL
-- See migration 0010_drop_otp_codes_table.sql and docs/MIGRATION_OTP_KV.md

-- User sessions
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================================================================
-- NOTES & CONTENT
-- ============================================================================

-- Notes table with expiration support and Standard Garden Protocol v1.0 fields
CREATE TABLE IF NOT EXISTS notes (
    nano_id TEXT PRIMARY KEY,  -- Short ID (7 chars) is the PRIMARY KEY
    slug TEXT,                  -- URL-friendly name (for authenticated users)
    owner_id INTEGER NOT NULL,
    title TEXT,
    excerpt TEXT,
    content TEXT,
    visibility TEXT DEFAULT 'private' CHECK (visibility IN ('public', 'private', 'unlisted')),
    expires_at TEXT,            -- ISO datetime for anonymous note expiration (NULL = permanent)
    lang TEXT DEFAULT 'en',    -- Note language for internationalization
    content_score REAL DEFAULT 0.0, -- Algorithm-based quality assessment score (0.0-1.0, from 0004_update_content_score_to_real.sql)
    featured_at TEXT,           -- When note was featured as "Daily Note"
    pinned INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    views INTEGER DEFAULT 0,
    last_viewed TEXT,
    composted INTEGER DEFAULT 0,

    -- Standard Garden Protocol v1.0 / R2 Storage
    content_r2_key TEXT,        -- R2 storage key for markdown content

    -- Obsidian / Sync Support
    original_filename TEXT,     -- Original path/filename from Obsidian

    -- Frontmatter Protocol (Serialized JSON for instant theme/customization)
    frontmatter TEXT,           -- Serialized JSON frontmatter for instant access

    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Attachments (images, files linked to notes)
CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    nano_id TEXT NOT NULL,  -- References notes.nano_id
    filename TEXT NOT NULL,
    content_type TEXT,
    size INTEGER,
    url TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (nano_id) REFERENCES notes(nano_id) ON DELETE CASCADE
);

-- Edges table for explicit Wiki Links (Mycelium Network)
CREATE TABLE IF NOT EXISTS edges (
    source_id TEXT NOT NULL,       -- The note containing the link
    target_slug TEXT NOT NULL,     -- The resolved slug of the target
    target_owner_id INTEGER,       -- The user ID of the target (NULL if local link)
    is_valid INTEGER DEFAULT 0,    -- 1 if target exists, 0 if ghost link
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (source_id, target_slug, target_owner_id),
    FOREIGN KEY (source_id) REFERENCES notes(nano_id) ON DELETE CASCADE
);

-- Note views tracking (for analytics and future expiration extension)
CREATE TABLE IF NOT EXISTS note_views (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nano_id TEXT NOT NULL,
    viewed_at TEXT NOT NULL DEFAULT (datetime('now')),
    ip_address TEXT,
    user_agent TEXT,
    FOREIGN KEY (nano_id) REFERENCES notes(nano_id) ON DELETE CASCADE
);

-- Referrers table for analytics
CREATE TABLE IF NOT EXISTS referrers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nano_id TEXT NOT NULL,  -- References notes.nano_id
    url TEXT NOT NULL,
    count INTEGER DEFAULT 1,
    last_seen TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (nano_id) REFERENCES notes(nano_id) ON DELETE CASCADE,
    UNIQUE(nano_id, url)
);

-- ============================================================================
-- FULL-TEXT SEARCH (FTS5)
-- ============================================================================

-- FTS5 search index for fast text search
CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(
    nano_id UNINDEXED,
    title,
    content,
    tokenize = 'porter'
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

-- User indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_api_key_hash ON users(api_key_hash);
CREATE INDEX IF NOT EXISTS idx_users_tier ON users(tier);

-- User email-to-note indexes (from 0001_add_email_address.sql)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_address_unique ON users(email_address) WHERE email_address IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_token_unique ON users(email_token) WHERE email_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_email_address ON users(email_address);
CREATE INDEX IF NOT EXISTS idx_users_email_token ON users(email_token);

-- User Stripe indexes (from 0001_add_stripe_fields.sql)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_stripe_customer_id_unique ON users(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_subscription_status ON users(subscription_status);

-- User custom domain indexes (from 0002_add_custom_domain_fields.sql)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_custom_domain_unique ON users(custom_domain) WHERE custom_domain IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_custom_domain_verified ON users(custom_domain_verified);

-- NOTE: OTP indexes removed - OTP codes now stored in Cloudflare KV

-- Session indexes
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- Note indexes
CREATE INDEX IF NOT EXISTS idx_notes_owner_id ON notes(owner_id);
CREATE INDEX IF NOT EXISTS idx_notes_slug ON notes(slug);
CREATE INDEX IF NOT EXISTS idx_notes_visibility ON notes(visibility);
CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes(created_at);
CREATE INDEX IF NOT EXISTS idx_notes_expires_at ON notes(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_notes_owner_slug ON notes(owner_id, slug);
CREATE INDEX IF NOT EXISTS idx_notes_content_score ON notes(content_score);
CREATE INDEX IF NOT EXISTS idx_notes_featured_at ON notes(featured_at);
CREATE INDEX IF NOT EXISTS idx_notes_lang ON notes(lang);

CREATE INDEX IF NOT EXISTS idx_notes_original_filename ON notes(original_filename);

-- Performance optimization indexes (from 0001_performance_indexes.sql)
CREATE INDEX IF NOT EXISTS idx_notes_visibility_created ON notes(visibility, created_at DESC) WHERE visibility = 'public';
CREATE INDEX IF NOT EXISTS idx_notes_owner_visibility ON notes(owner_id, visibility, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_note_views_nano_viewed ON note_views(nano_id, viewed_at DESC);

-- Edge indexes
CREATE INDEX IF NOT EXISTS idx_edges_source ON edges(source_id);
CREATE INDEX IF NOT EXISTS idx_edges_target ON edges(target_slug);

-- Attachment indexes
CREATE INDEX IF NOT EXISTS idx_attachments_nano_id ON attachments(nano_id);

-- Note views indexes (basic indexes + composite from 0001_performance_indexes.sql)
CREATE INDEX IF NOT EXISTS idx_note_views_nano_id ON note_views(nano_id);
CREATE INDEX IF NOT EXISTS idx_note_views_viewed_at ON note_views(viewed_at);

-- ============================================================================
-- TRIGGERS FOR AUTOMATIC BEHAVIOR
-- ============================================================================

-- Trigger: Keep search_index in sync when notes are inserted
CREATE TRIGGER IF NOT EXISTS notes_ai
AFTER INSERT ON notes
BEGIN
    INSERT INTO search_index(rowid, nano_id, title, content)
    VALUES (new.rowid, new.nano_id, new.title, new.content);
END;

-- Trigger: Keep search_index in sync when notes are updated
CREATE TRIGGER IF NOT EXISTS notes_au
AFTER UPDATE ON notes
BEGIN
    UPDATE search_index
    SET title = new.title, content = new.content
    WHERE nano_id = new.nano_id;
END;

-- Trigger: Keep search_index in sync when notes are deleted
CREATE TRIGGER IF NOT EXISTS notes_ad
AFTER DELETE ON notes
BEGIN
    DELETE FROM search_index WHERE nano_id = old.nano_id;
END;

-- Trigger: Automatically set expires_at for new anonymous notes
CREATE TRIGGER IF NOT EXISTS set_anonymous_note_expiry
AFTER INSERT ON notes
WHEN NEW.owner_id IN (SELECT id FROM users WHERE tier = 'anonymous')
BEGIN
    UPDATE notes
    SET expires_at = datetime(NEW.created_at, '+7 days')
    WHERE nano_id = NEW.nano_id;
END;

-- Trigger: Clear expires_at when user upgrades from anonymous to paid
CREATE TRIGGER IF NOT EXISTS clear_expiry_on_upgrade
AFTER UPDATE OF tier ON users
WHEN OLD.tier = 'anonymous' AND NEW.tier != 'anonymous'
BEGIN
    UPDATE notes
    SET expires_at = NULL
    WHERE owner_id = NEW.id;
END;

-- ============================================================================
-- DEFAULT DATA (ANONYMOUS USER + TEST USER)
-- ============================================================================

-- Insert default anonymous user (owner_id = 1)
INSERT OR IGNORE INTO users (id, email, username, tier, created_at)
VALUES (
    1,
    'anonymous@standard.garden',
    'anonymous',
    'anonymous',
    datetime('now')
);

-- Insert test user for development/testing (owner_id = 2)
INSERT OR IGNORE INTO users (id, email, username, tier, api_key_hash, created_at)
VALUES (
    2,
    'test@standard.garden',
    'testuser',
    'free',
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', -- SHA-256 hash of empty string (placeholder)
    datetime('now')
);

-- ============================================================================
-- SAMPLE DATA
-- ============================================================================

-- Sample anonymous welcome note (for testing anonymous notes)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at)
VALUES (
    'W3lc0m1',
    'W3lc0m1',
    1,
    'Welcome to Standard Garden',
    'A simple digital garden for your thoughts.',
    '# Welcome to Standard Garden

Standard Garden is a simple, beautiful place to plant your thoughts.

## Features

- Clean typography
- Markdown support
- Anonymous notes (7-day lifespan)
- Permanent notes with an account

## Getting Started

Just start writing! Anonymous notes last for 7 days. Create an account to keep your notes permanently.

---

*Created by anonymous@standard.garden*',
    'public',
    'en',
    0.80,
    datetime('now', '-7 days'),
    datetime('now', '-7 days')
);

-- Sample user note (permanent, owned by test user)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at)
VALUES (
    'X9tH7cL',
    'my-test-note',
    2,
    'Test Note',
    'A permanent note owned by a registered user.',
    '# My Test Note

This is a note created by a registered user. It will never expire.

## User Features

- Permanent storage
- Custom slug URL
- User ownership
- API key access

## Development Testing

This note is useful for testing:
- User authentication flows
- Note editing features
- API key functionality
- User profile pages',
    'public',
    'en',
    0.75,
    datetime('now', '-1 day'),
    datetime('now', '-1 day')
);

-- Sample private user note (for testing visibility)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at)
VALUES (
    'Q4mN2zP',
    'private-note',
    2,
    'Private Test Note',
    'This note is private and should only be visible to the owner.',
    '# Private Test Note

This note has private visibility. It should only be accessible to the owner.

## Testing Scenarios

- Authentication required
- Private note access
- Permission checking
- User isolation',
    'private',
    'en',
    0.60,
    datetime('now', '-3 hours'),
    datetime('now', '-3 hours')
);

-- Sample featured note (for testing daily/featured functionality)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, featured_at, pinned, created_at, updated_at)
VALUES (
    'Z8rK3Vo',
    'featured-note',
    2,
    'Today''s Featured Note',
    'This note has been featured as today''s inspiration.',
    '# Today''s Featured Note

This note demonstrates the featured note functionality.

## Featured Features

- High content score
- Featured timestamp
- Pinned status
- Daily note rotation

## Content

Some thoughtful content that might be featured as today''s inspiration note.',
    'public',
    'en',
    0.95,
    datetime('now'),
    1,
    datetime('now', '-5 days'),
    datetime('now', '-5 days')
);

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================
