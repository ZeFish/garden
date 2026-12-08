/**
 * StorageQuota.ts
 *
 * Defines storage quotas per tier and maximum upload file sizes.
 * Provides quota validation and assertion for R2 attachments and uploads.
 */

import Author from "./Author";

export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB per file

export const STORAGE_QUOTAS_BYTES: Record<string, number> = {
  anonymous: 100 * 1024 * 1024, // 100 MB per temporary note
  free: 1024 * 1024 * 1024, // 1 GB total
  paid: 25 * 1024 * 1024 * 1024, // 25 GB total
  moderator: 50 * 1024 * 1024 * 1024, // 50 GB
  admin: 100 * 1024 * 1024 * 1024, // 100 GB
};

export interface StorageUsage {
  usedBytes: number;
  quotaBytes: number;
  remainingBytes: number;
  percentUsed: number;
  isExceeded: boolean;
  tier: string;
  notesCount: number;
  formattedUsed: string;
  formattedQuota: string;
}

/**
 * Formats a byte count into a human-readable string (e.g. "2.4 MB", "1 GB").
 */
export function formatBytes(bytes: number): string {
  if (bytes <= 0 || isNaN(bytes)) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  const val = bytes / Math.pow(k, i);
  const formatted = val % 1 === 0 ? val.toString() : parseFloat(val.toFixed(1)).toString();
  return `${formatted} ${sizes[i]}`;
}

/**
 * Calculates current storage used by a user from all their attachments in D1.
 */
export async function getUserStorageUsage(
  db: any,
  userId: string,
  userTier: string = "free",
): Promise<StorageUsage> {
  const quotaBytes = STORAGE_QUOTAS_BYTES[userTier] ?? STORAGE_QUOTAS_BYTES.free;

  if (!db || !userId || userId === Author.ANONYMOUS_ID) {
    return {
      usedBytes: 0,
      quotaBytes,
      remainingBytes: quotaBytes,
      percentUsed: 0,
      isExceeded: false,
      tier: userTier,
      notesCount: 0,
      formattedUsed: "0 B",
      formattedQuota: formatBytes(quotaBytes),
    };
  }

  const row = await db
    .prepare(
      // The ledger: one row per active file the owner uploaded, with its real size.
      // Files already marked orphaned_at (pending nightly sweep) no longer count against quota.
      `SELECT COALESCE(SUM(size), 0) AS total_size FROM assets WHERE owner_id = ? AND orphaned_at IS NULL`,
    )
    .bind(userId)
    .first();

  let notesCount = 0;
  try {
    const notesRow = await db
      .prepare(
        `SELECT COUNT(*) AS notes_count
         FROM notes
         WHERE owner_id = ? AND composted = 0`,
      )
      .bind(userId)
      .first();
    notesCount = Number(notesRow?.notes_count || 0);
  } catch {
    notesCount = 0;
  }

  const usedBytes = Number(row?.total_size || 0);
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);
  const percentUsed = quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0;

  return {
    usedBytes,
    quotaBytes,
    remainingBytes,
    percentUsed: Math.min(100, Math.round(percentUsed * 10) / 10),
    isExceeded: usedBytes >= quotaBytes,
    tier: userTier,
    notesCount,
    formattedUsed: formatBytes(usedBytes),
    formattedQuota: formatBytes(quotaBytes),
  };
}

/**
 * Calculates current storage used by attachments belonging to a single note.
 */
export async function getNoteStorageUsage(
  db: any,
  nanoId: string,
): Promise<number> {
  if (!db || !nanoId) return 0;
  const row = await db
    .prepare(
      `SELECT COALESCE(SUM(a.size), 0) AS total_size
       FROM note_assets na JOIN assets a ON a.key = na.asset_key
       WHERE na.nano_id = ?`,
    )
    .bind(nanoId)
    .first();
  return Number(row?.total_size || 0);
}

/**
 * Asserts that adding `newFileSizeBytes` will not exceed file limits or tier storage quota.
 * Throws an Error with a clear message if exceeded.
 */
export async function assertStorageQuota(
  db: any,
  options: {
    userId?: string | null;
    userTier?: string | null;
    nanoId?: string | null;
    fileSizeBytes: number;
  },
): Promise<void> {
  const { userId, userTier = "free", nanoId, fileSizeBytes } = options;

  // 1. Check max file size limit (100 MB)
  if (fileSizeBytes > MAX_FILE_SIZE_BYTES) {
    const sizeMb = Math.round(fileSizeBytes / 1024 / 1024);
    const maxMb = MAX_FILE_SIZE_BYTES / 1024 / 1024;
    throw new Error(
      `File too large (${sizeMb}MB). Maximum file size is ${maxMb}MB.`,
    );
  }

  if (!db) return;

  // 2. If authenticated user, check user account quota
  if (userId && userId !== Author.ANONYMOUS_ID) {
    const usage = await getUserStorageUsage(db, userId, userTier || "free");
    if (usage.usedBytes + fileSizeBytes > usage.quotaBytes) {
      const usedMb = Math.round(usage.usedBytes / 1024 / 1024);
      const quotaGb = (usage.quotaBytes / (1024 * 1024 * 1024)).toFixed(0);
      throw new Error(
        `Storage quota exceeded. You are using ${usedMb}MB of your ${quotaGb}GB quota. Upgrade to Pro for more space or delete existing attachments.`,
      );
    }
  } else if (nanoId) {
    // 3. Anonymous / temporary note quota check (100 MB max per note)
    const noteUsed = await getNoteStorageUsage(db, nanoId);
    const anonQuota = STORAGE_QUOTAS_BYTES.anonymous;
    if (noteUsed + fileSizeBytes > anonQuota) {
      const noteUsedMb = Math.round(noteUsed / 1024 / 1024);
      const anonQuotaMb = anonQuota / 1024 / 1024;
      throw new Error(
        `Anonymous note attachment limit exceeded (${noteUsedMb}MB used of ${anonQuotaMb}MB limit). Create a free account for 1GB permanent storage.`,
      );
    }
  }
}
