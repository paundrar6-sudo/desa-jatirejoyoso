import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireAdmin } from '../../../lib/admin-guard';
import { apiError, json } from '../../../lib/http';
import {
  buildMediaKey,
  detectImageKind,
  IMAGE_CONTENT_TYPES,
  isMediaScope,
  MAX_IMAGE_BYTES,
  MAX_UPLOAD_REQUEST_BYTES,
  mediaPath,
  type ImageKind,
  type MediaScope,
} from '../../../lib/media';
import { getMediaStore } from '../../../lib/storage';
import {
  getMediaUsage,
  releaseMediaObjects,
  reserveMediaObjects,
  type MediaReservation,
} from '../../../lib/media-quota';
import { createGallery, nextGallerySortOrder } from '../../../lib/repositories/gallery';
import { validateGalleryUploadMeta, ValidationError } from '../../../lib/validation';

export const prerender = false;

interface PreparedImage {
  bytes: ArrayBuffer;
  kind: ImageKind;
}

async function prepareImage(entry: FormDataEntryValue | null, field: string): Promise<PreparedImage | null> {
  if (!entry || typeof entry === 'string') return null;
  const file = entry as File;
  if (file.size === 0) return null;
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ValidationError(`${field} maksimal 8 MB setelah dikompres.`);
  }
  const bytes = await file.arrayBuffer();
  const kind = detectImageKind(new Uint8Array(bytes.slice(0, 16)));
  if (!kind) {
    throw new ValidationError(`${field} harus berupa gambar JPEG, PNG, atau WebP.`);
  }
  return { bytes, kind };
}

function readDimension(form: FormData, name: string): number | null {
  const raw = form.get(name);
  if (typeof raw !== 'string' || !raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0 || value > 20000) return null;
  return Math.round(value);
}

function fileBaseName(form: FormData): string {
  const title = form.get('title');
  if (typeof title === 'string' && title.trim()) return title.trim().slice(0, 200);
  const file = form.get('file');
  if (file && typeof file !== 'string') {
    return (file as File).name.replace(/\.[^./\\]+$/, '').slice(0, 200) || 'Foto Kegiatan';
  }
  return 'Foto Kegiatan';
}

export const POST: APIRoute = async ({ request }) => {
  const guard = await requireAdmin(request, env);
  if ('error' in guard) return guard.error;

  const url = new URL(request.url);
  const scopeParam = url.searchParams.get('scope');
  if (!isMediaScope(scopeParam)) return apiError(400, 'Parameter scope tidak valid.');
  const scope: MediaScope = scopeParam;

  const lengthHeader = request.headers.get('content-length');
  if (lengthHeader && Number(lengthHeader) > MAX_UPLOAD_REQUEST_BYTES) {
    return apiError(413, 'Ukuran unggahan terlalu besar.');
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return apiError(400, 'Format unggahan tidak valid.');
  }

  try {
    const display = await prepareImage(form.get('file'), 'Foto');
    if (!display) return apiError(400, 'Foto wajib diunggah.');

    const download = scope === 'gallery' ? await prepareImage(form.get('download'), 'File unduh') : null;

    const displayKey = buildMediaKey(scope, display.kind);
    const downloadKey = download ? buildMediaKey(scope, download.kind) : null;

    const reservations: MediaReservation[] = [
      {
        key: displayKey,
        ownerType: scope,
        bytes: display.bytes.byteLength,
        contentType: IMAGE_CONTENT_TYPES[display.kind],
      },
    ];
    if (download && downloadKey) {
      reservations.push({
        key: downloadKey,
        ownerType: scope,
        bytes: download.bytes.byteLength,
        contentType: IMAGE_CONTENT_TYPES[download.kind],
      });
    }

    const reserved = await reserveMediaObjects(env.DB, reservations);
    if (!reserved) {
      const usage = await getMediaUsage(env.DB);
      return apiError(
        507,
        `Kapasitas penyimpanan hampir penuh (${Math.round(usage.bytes / 1_000_000)} MB dari ${Math.round(
          usage.limit / 1_000_000
        )} MB). Hapus foto lama terlebih dahulu.`
      );
    }

    const store = getMediaStore(env);
    try {
      await store.put(displayKey, display.bytes, IMAGE_CONTENT_TYPES[display.kind]);
      if (download && downloadKey) {
        await store.put(downloadKey, download.bytes, IMAGE_CONTENT_TYPES[download.kind]);
      }
    } catch (error) {
      console.error('media upload: gagal menulis ke KV', error);
      await releaseMediaObjects(env.DB, reservations.map((item) => item.key));
      return apiError(500, 'Gagal menyimpan foto. Coba lagi.');
    }

    const width = readDimension(form, 'width');
    const height = readDimension(form, 'height');

    let gallery = null;
    if (scope === 'gallery') {
      const meta = validateGalleryUploadMeta({
        title: fileBaseName(form),
        description: form.get('description'),
        category: form.get('category'),
        taken_at: form.get('taken_at'),
      });
      const sortOrder = await nextGallerySortOrder(env.DB);
      try {
        gallery = await createGallery(env.DB, {
          ...meta,
          media_key: displayKey,
          download_key: downloadKey,
          width,
          height,
          bytes: display.bytes.byteLength,
          sort_order: sortOrder,
        });
      } catch (error) {
        console.error('media upload: gagal membuat baris galeri', error);
        await store.delete(displayKey);
        if (downloadKey) await store.delete(downloadKey);
        await releaseMediaObjects(env.DB, reservations.map((item) => item.key));
        return apiError(500, 'Gagal menyimpan data galeri.');
      }
    }

    return json(
      {
        mediaKey: displayKey,
        downloadKey,
        url: mediaPath(displayKey),
        downloadUrl: downloadKey ? `${mediaPath(downloadKey)}?download=1` : null,
        contentType: IMAGE_CONTENT_TYPES[display.kind],
        width,
        height,
        bytes: display.bytes.byteLength,
        gallery,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ValidationError) return apiError(400, error.message);
    console.error('POST /api/admin/media failed', error);
    return apiError(500, 'Gagal mengunggah foto.');
  }
};
