import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireAdmin } from '../../../lib/admin-guard';
import { apiError, json, readJson } from '../../../lib/http';
import {
  createContent,
  deleteContent,
  getContentById,
  listContent,
  updateContent,
} from '../../../lib/repositories/content';
import { ValidationError, parseContentType, parseId, validateContentInput } from '../../../lib/validation';
import { orgPositionDef } from '../../../lib/org-positions';
import { keyFromMediaPath } from '../../../lib/media';
import { getMediaStore } from '../../../lib/storage';
import { releaseMediaObjects } from '../../../lib/media-quota';
import type { ContentType } from '../../../lib/types';

export const prerender = false;

const jsonBody = (data: unknown, status = 200) => json(data, { status });

type Row = Record<string, unknown>;

function mediaPathOf(type: ContentType, row: Row | null): string | null {
  if (!row) return null;
  if (type === 'articles') return typeof row.image === 'string' ? row.image : null;
  if (type === 'officials') return typeof row.photo === 'string' ? row.photo : null;
  return null;
}

async function cleanupMediaPath(pathValue: string | null): Promise<void> {
  const key = keyFromMediaPath(pathValue);
  if (!key) return;
  try {
    await getMediaStore(env).delete(key);
  } catch (error) {
    console.error('content: gagal menghapus objek media', key, error);
  }
  await releaseMediaObjects(env.DB, [key]);
}

function officialPositionLabel(row: Row): string {
  const position = typeof row.position === 'string' ? row.position : '';
  return orgPositionDef(position)?.label ?? position ?? '-';
}

async function assertNoPositionConflict(
  fields: Record<string, unknown>,
  id: number | null
): Promise<void> {
  const position = typeof fields.position === 'string' ? fields.position : '';
  const definition = orgPositionDef(position);
  if (!definition) return;

  const { results } = await env.DB.prepare('SELECT * FROM officials').all<Row>();
  const unit = fields.unit === null ? null : (fields.unit as string | null) ?? null;

  if (position === 'kadus' && unit) {
    const clashUnit = results.find(
      (row) =>
        Number(row.id) !== id &&
        row.position === 'kadus' &&
        typeof row.unit === 'string' &&
        row.unit.toLowerCase() === unit.toLowerCase()
    );
    if (clashUnit) {
      throw new ValidationError(
        `Dusun ${unit} sudah dijabat oleh ${clashUnit.name}. Pilih dusun lain.`
      );
    }
  }

  if (!definition.singular) return;

  const clash = results.find(
    (row) =>
      Number(row.id) !== id &&
      row.position === position &&
      (row.unit ?? null) === unit
  );
  if (clash) {
    throw new ValidationError(
      `Posisi ${officialPositionLabel(clash)} sudah dijabat oleh ${clash.name}.`
    );
  }
}

export const GET: APIRoute = async ({ request }) => {
  const guard = await requireAdmin(request, env);
  if ('error' in guard) return guard.error;

  const url = new URL(request.url);
  const type = parseContentType(url.searchParams.get('type'));
  if (!type) return apiError(400, 'Parameter type tidak valid.');

  try {
    return jsonBody(await listContent(env.DB, type));
  } catch (error) {
    console.error('GET /api/admin/content failed', error);
    return apiError(500, 'Gagal memuat data.');
  }
};

export const POST: APIRoute = async ({ request }) => {
  const guard = await requireAdmin(request, env);
  if ('error' in guard) return guard.error;

  const url = new URL(request.url);
  const type = parseContentType(url.searchParams.get('type'));
  if (!type) return apiError(400, 'Parameter type tidak valid.');

  const body = await readJson<unknown>(request);
  if (body === null) return apiError(400, 'Body permintaan harus JSON.');

  try {
    const fields = validateContentInput(type, body, false);
    if (type === 'officials') await assertNoPositionConflict(fields, null);
    const row = await createContent(env.DB, type, fields);
    return jsonBody(row, 201);
  } catch (error) {
    if (error instanceof ValidationError) {
      return apiError(400, error.message);
    }
    console.error('POST /api/admin/content failed', error);
    return apiError(500, 'Gagal menyimpan data.');
  }
};

export const PUT: APIRoute = async ({ request }) => {
  const guard = await requireAdmin(request, env);
  if ('error' in guard) return guard.error;

  const url = new URL(request.url);
  const type = parseContentType(url.searchParams.get('type'));
  const id = parseId(url.searchParams.get('id'));
  if (!type || !id) return apiError(400, 'Parameter type/id tidak valid.');

  const body = await readJson<unknown>(request);
  if (body === null) return apiError(400, 'Body permintaan harus JSON.');

  try {
    const fields = validateContentInput(type, body, true);
    const existing = await getContentById(env.DB, type, id);
    if (!existing) return apiError(404, 'Data tidak ditemukan.');
    if (type === 'officials') await assertNoPositionConflict(fields, id);
    const row = await updateContent(env.DB, type, id, fields);

    const previousMedia = mediaPathOf(type, existing);
    const currentMedia = mediaPathOf(type, row);
    if (previousMedia && previousMedia !== currentMedia) {
      await cleanupMediaPath(previousMedia);
    }

    return jsonBody(row);
  } catch (error) {
    if (error instanceof ValidationError) {
      return apiError(400, error.message);
    }
    console.error('PUT /api/admin/content failed', error);
    return apiError(500, 'Gagal memperbarui data.');
  }
};

export const DELETE: APIRoute = async ({ request }) => {
  const guard = await requireAdmin(request, env);
  if ('error' in guard) return guard.error;

  const url = new URL(request.url);
  const type = parseContentType(url.searchParams.get('type'));
  const id = parseId(url.searchParams.get('id'));
  if (!type || !id) return apiError(400, 'Parameter type/id tidak valid.');

  try {
    const existing = await getContentById(env.DB, type, id);
    if (!existing) return apiError(404, 'Data tidak ditemukan.');
    await deleteContent(env.DB, type, id);
    await cleanupMediaPath(mediaPathOf(type, existing));
    return jsonBody({ ok: true });
  } catch (error) {
    console.error('DELETE /api/admin/content failed', error);
    return apiError(500, 'Gagal menghapus data.');
  }
};
