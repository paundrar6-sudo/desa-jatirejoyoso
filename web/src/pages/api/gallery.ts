import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { apiError, json } from '../../lib/http';
import { GALLERY_MAX_PAGE_SIZE, GALLERY_PAGE_SIZE, isGalleryCategory } from '../../lib/gallery';
import {
  countPublishedGallery,
  listPublishedGallery,
  type GallerySort,
} from '../../lib/repositories/gallery';

export const prerender = false;

const MAX_QUERY_LENGTH = 100;

function parseLimit(value: string | null): number {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return GALLERY_PAGE_SIZE;
  return Math.min(Math.floor(number), GALLERY_MAX_PAGE_SIZE);
}

function parseOffset(value: string | null): number {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.floor(number);
}

function parseQuery(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim().slice(0, MAX_QUERY_LENGTH);
  return trimmed || null;
}

function parseSort(value: string | null): GallerySort {
  return value === 'oldest' ? 'oldest' : 'newest';
}

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const limit = parseLimit(url.searchParams.get('limit'));
  const offset = parseOffset(url.searchParams.get('offset'));
  const query = parseQuery(url.searchParams.get('q'));
  const sort = parseSort(url.searchParams.get('sort'));

  const categoryParam = url.searchParams.get('category');
  let category: string | null = null;
  if (categoryParam && categoryParam !== 'all') {
    if (!isGalleryCategory(categoryParam)) return apiError(400, 'Kategori tidak dikenal.');
    category = categoryParam;
  }

  try {
    const [items, total] = await Promise.all([
      listPublishedGallery(env.DB, { limit, offset, category, query, sort }),
      countPublishedGallery(env.DB, { category, query }),
    ]);
    return json({ items, total, limit, offset, query, sort });
  } catch (error) {
    console.error('GET /api/gallery failed', error);
    return apiError(500, 'Gagal memuat galeri.');
  }
};
