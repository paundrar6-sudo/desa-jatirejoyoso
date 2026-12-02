import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireAdmin } from '../../../lib/admin-guard';
import { apiError, json, readJson } from '../../../lib/http';
import { getMediaUsage, releaseMediaObjects } from '../../../lib/media-quota';
import { getMediaStore } from '../../../lib/storage';
import {
  deleteGallery,
  getGalleryById,
  listGalleryAdmin,
  reorderGallery,
  updateGallery,
} from '../../../lib/repositories/gallery';
import {
  parseId,
  validateGalleryInput,
  validateGalleryReorder,
  ValidationError,
} from '../../../lib/validation';

export const prerender = false;

async function removeMediaKeys(keys: (string | null)[]): Promise<void> {
  const valid = keys.filter((key): key is string => Boolean(key));
  if (!valid.length) return;
  const store = getMediaStore(env);
  for (const key of valid) {
    try {
      await store.delete(key);
    } catch (error) {
      console.error('gallery: gagal menghapus objek media', key, error);
    }
  }
  await releaseMediaObjects(env.DB, valid);
}

export const GET: APIRoute = async ({ request }) => {
  const guard = await requireAdmin(request, env);
  if ('error' in guard) return guard.error;

  try {
    const [items, usage] = await Promise.all([listGalleryAdmin(env.DB), getMediaUsage(env.DB)]);
    return json({ items, usage });
  } catch (error) {
    console.error('GET /api/admin/gallery failed', error);
    return apiError(500, 'Gagal memuat galeri.');
  }
};

export const POST: APIRoute = async ({ request }) => {
  const guard = await requireAdmin(request, env);
  if ('error' in guard) return guard.error;

  const url = new URL(request.url);
  if (url.searchParams.get('action') !== 'reorder') {
    return apiError(400, 'Aksi tidak dikenal.');
  }

  const body = await readJson<unknown>(request);
  if (body === null) return apiError(400, 'Body permintaan harus JSON.');

  try {
    const order = validateGalleryReorder(body);
    await reorderGallery(env.DB, order);
    return json({ ok: true, count: order.length });
  } catch (error) {
    if (error instanceof ValidationError) return apiError(400, error.message);
    console.error('POST /api/admin/gallery (reorder) failed', error);
    return apiError(500, 'Gagal menyimpan urutan galeri.');
  }
};

export const PUT: APIRoute = async ({ request }) => {
  const guard = await requireAdmin(request, env);
  if ('error' in guard) return guard.error;

  const id = parseId(new URL(request.url).searchParams.get('id'));
  if (!id) return apiError(400, 'Parameter id tidak valid.');

  const body = await readJson<unknown>(request);
  if (body === null) return apiError(400, 'Body permintaan harus JSON.');

  try {
    const existing = await getGalleryById(env.DB, id);
    if (!existing) return apiError(404, 'Foto tidak ditemukan.');

    const fields = validateGalleryInput(body);
    const row = await updateGallery(env.DB, id, fields);
    return json(row);
  } catch (error) {
    if (error instanceof ValidationError) return apiError(400, error.message);
    console.error('PUT /api/admin/gallery failed', error);
    return apiError(500, 'Gagal memperbarui foto.');
  }
};

export const DELETE: APIRoute = async ({ request }) => {
  const guard = await requireAdmin(request, env);
  if ('error' in guard) return guard.error;

  const id = parseId(new URL(request.url).searchParams.get('id'));
  if (!id) return apiError(400, 'Parameter id tidak valid.');

  try {
    const existing = await getGalleryById(env.DB, id);
    if (!existing) return apiError(404, 'Foto tidak ditemukan.');

    await deleteGallery(env.DB, id);
    await removeMediaKeys([existing.media_key, existing.download_key]);
    return json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/admin/gallery failed', error);
    return apiError(500, 'Gagal menghapus foto.');
  }
};
