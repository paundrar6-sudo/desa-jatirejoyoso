import { GALLERY_MAX_PAGE_SIZE, GALLERY_PAGE_SIZE } from '../gallery';
import type { GalleryItem } from '../types';

type Row = Record<string, unknown>;

const GALLERY_COLUMNS = [
  'title',
  'description',
  'category',
  'taken_at',
  'media_key',
  'download_key',
  'width',
  'height',
  'bytes',
  'sort_order',
  'is_published',
];

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

function mapGallery(row: Row): GalleryItem {
  return {
    id: asNumber(row.id) ?? 0,
    title: asString(row.title) ?? '',
    description: asString(row.description),
    category: asString(row.category),
    taken_at: asString(row.taken_at),
    media_key: asString(row.media_key) ?? '',
    download_key: asString(row.download_key),
    width: asNumber(row.width),
    height: asNumber(row.height),
    bytes: asNumber(row.bytes),
    sort_order: asNumber(row.sort_order) ?? 0,
    is_published: asNumber(row.is_published) ?? 0,
    created_at: asString(row.created_at) ?? undefined,
    updated_at: asString(row.updated_at) ?? undefined,
  };
}

export type GallerySort = 'newest' | 'oldest';

export interface PublishedGalleryQuery {
  limit?: number;
  offset?: number;
  category?: string | null;
  query?: string | null;
  sort?: GallerySort;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => '\\' + match);
}

function buildPublishedWhere(query: PublishedGalleryQuery): {
  clause: string;
  params: unknown[];
} {
  const conditions = ['is_published = 1'];
  const params: unknown[] = [];

  const category = query.category?.trim() || null;
  if (category) {
    conditions.push('category = ?');
    params.push(category);
  }

  const search = query.query?.trim() || null;
  if (search) {
    conditions.push("title LIKE ? ESCAPE '\\' COLLATE NOCASE");
    params.push('%' + escapeLike(search) + '%');
  }

  return { clause: 'WHERE ' + conditions.join(' AND '), params };
}

function orderBy(sort: GallerySort | undefined): string {
  return sort === 'oldest'
    ? 'ORDER BY created_at ASC, id ASC'
    : 'ORDER BY created_at DESC, id DESC';
}

export async function listPublishedGallery(
  db: D1Database,
  query: PublishedGalleryQuery = {}
): Promise<GalleryItem[]> {
  const limit = Math.min(Math.max(query.limit ?? GALLERY_PAGE_SIZE, 1), GALLERY_MAX_PAGE_SIZE);
  const offset = Math.max(query.offset ?? 0, 0);
  const { clause, params } = buildPublishedWhere(query);

  const statement = db.prepare(
    `SELECT * FROM gallery ${clause} ${orderBy(query.sort)} LIMIT ? OFFSET ?`
  );
  const { results } = await statement
    .bind(...params, limit, offset)
    .all<Row>();
  return results.map(mapGallery);
}

export async function countPublishedGallery(
  db: D1Database,
  query: PublishedGalleryQuery = {}
): Promise<number> {
  const { clause, params } = buildPublishedWhere(query);
  const statement = db.prepare(`SELECT COUNT(*) AS total FROM gallery ${clause}`);
  const row = await statement.bind(...params).first<{ total: number }>();
  return row?.total ?? 0;
}

export async function listGalleryAdmin(db: D1Database): Promise<GalleryItem[]> {
  const { results } = await db
    .prepare('SELECT * FROM gallery ORDER BY sort_order ASC, id DESC')
    .all<Row>();
  return results.map(mapGallery);
}

export async function nextGallerySortOrder(db: D1Database): Promise<number> {
  const row = await db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM gallery')
    .first<{ next: number }>();
  return row?.next ?? 0;
}

export async function reorderGallery(
  db: D1Database,
  order: number[]
): Promise<void> {
  const statements = order.map((id, index) =>
    db
      .prepare('UPDATE gallery SET sort_order = ?, updated_at = datetime(\'now\') WHERE id = ?')
      .bind(index, id)
  );
  await db.batch(statements);
}

export async function getGalleryById(
  db: D1Database,
  id: number
): Promise<GalleryItem | null> {
  const row = await db.prepare('SELECT * FROM gallery WHERE id = ?').bind(id).first<Row>();
  return row ? mapGallery(row) : null;
}

function assertGalleryColumns(fields: Record<string, unknown>): string[] {
  const keys = Object.keys(fields).filter((key) => GALLERY_COLUMNS.includes(key));
  if (!keys.length) throw new Error('Tidak ada kolom valid untuk disimpan.');
  return keys;
}

export async function createGallery(
  db: D1Database,
  fields: Record<string, unknown>
): Promise<GalleryItem | null> {
  const keys = assertGalleryColumns(fields);
  const placeholders = keys.map(() => '?').join(', ');
  const values = keys.map((key) => fields[key]);
  const row = await db
    .prepare(`INSERT INTO gallery (${keys.join(', ')}) VALUES (${placeholders}) RETURNING *`)
    .bind(...values)
    .first<Row>();
  return row ? mapGallery(row) : null;
}

export async function updateGallery(
  db: D1Database,
  id: number,
  fields: Record<string, unknown>
): Promise<GalleryItem | null> {
  const keys = assertGalleryColumns(fields);
  if (!keys.length) {
    return getGalleryById(db, id);
  }
  const assignments = keys.map((key) => `${key} = ?`).join(', ');
  const values = keys.map((key) => fields[key]);
  const row = await db
    .prepare(
      `UPDATE gallery SET ${assignments}, updated_at = datetime('now') WHERE id = ? RETURNING *`
    )
    .bind(...values, id)
    .first<Row>();
  return row ? mapGallery(row) : null;
}

export async function deleteGallery(db: D1Database, id: number): Promise<boolean> {
  const result = await db.prepare('DELETE FROM gallery WHERE id = ?').bind(id).run();
  return (result.meta?.changes ?? 0) > 0;
}
