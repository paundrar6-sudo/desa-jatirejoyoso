export const STORAGE_LIMIT_BYTES = 1_000_000_000;
export const STORAGE_WARN_PERCENT = 80;
export const STORAGE_BLOCK_PERCENT = 92;

export interface MediaUsage {
  bytes: number;
  count: number;
  limit: number;
  percent: number;
  remaining: number;
  warn: boolean;
  blocked: boolean;
}

export interface MediaReservation {
  key: string;
  ownerType: 'gallery' | 'officials' | 'articles';
  bytes: number;
  contentType: string;
}

function toUsage(bytes: number, count: number): MediaUsage {
  const safeBytes = Math.max(0, bytes);
  const percent = STORAGE_LIMIT_BYTES > 0 ? (safeBytes / STORAGE_LIMIT_BYTES) * 100 : 0;
  return {
    bytes: safeBytes,
    count,
    limit: STORAGE_LIMIT_BYTES,
    percent: Math.round(percent * 10) / 10,
    remaining: Math.max(0, STORAGE_LIMIT_BYTES - safeBytes),
    warn: percent >= STORAGE_WARN_PERCENT,
    blocked: percent >= STORAGE_BLOCK_PERCENT,
  };
}

export async function getMediaUsage(db: D1Database): Promise<MediaUsage> {
  const row = await db
    .prepare('SELECT COALESCE(SUM(bytes), 0) AS bytes, COUNT(*) AS count FROM media_objects')
    .first<{ bytes: number; count: number }>();
  return toUsage(row?.bytes ?? 0, row?.count ?? 0);
}

export async function releaseMediaObjects(db: D1Database, keys: string[]): Promise<void> {
  const unique = Array.from(new Set(keys.filter(Boolean)));
  if (!unique.length) return;
  await db.batch(
    unique.map((key) => db.prepare('DELETE FROM media_objects WHERE key = ?').bind(key))
  );
}

export async function reserveMediaObjects(
  db: D1Database,
  entries: MediaReservation[]
): Promise<boolean> {
  if (!entries.length) return true;

  const added = entries.reduce((total, entry) => total + entry.bytes, 0);
  const current = await getMediaUsage(db);
  if (current.bytes + added > STORAGE_LIMIT_BYTES) return false;

  await db.batch(
    entries.map((entry) =>
      db
        .prepare(
          `INSERT INTO media_objects (key, owner_type, bytes, content_type)
           VALUES (?, ?, ?, ?)`
        )
        .bind(entry.key, entry.ownerType, entry.bytes, entry.contentType)
    )
  );

  const after = await getMediaUsage(db);
  if (after.bytes > STORAGE_LIMIT_BYTES) {
    await releaseMediaObjects(
      db,
      entries.map((entry) => entry.key)
    );
    return false;
  }
  return true;
}
