import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getMediaStore } from '../../lib/storage';
import { extensionFromKey, isValidMediaKey, sanitizeDownloadName } from '../../lib/media';

export const prerender = false;

const NOT_FOUND = () =>
  new Response('Tidak ditemukan.', {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });

function ifNoneMatchMatches(header: string | null, etag: string): boolean {
  if (!header) return false;
  return header
    .split(',')
    .map((token) => token.trim())
    .some((token) => token === etag || token === `W/${etag}`);
}

async function handle(context: Parameters<APIRoute>[0], withBody: boolean): Promise<Response> {
  const { params, request } = context;
  const key = params.key ?? '';
  if (!isValidMediaKey(key)) return NOT_FOUND();

  const url = new URL(request.url);
  const etag = `"${key}"`;
  const headers = new Headers({
    etag,
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
  });

  if (ifNoneMatchMatches(request.headers.get('if-none-match'), etag)) {
    return new Response(null, { status: 304, headers });
  }

  const object = await getMediaStore(env).get(key);
  if (!object) return NOT_FOUND();

  headers.set('content-type', object.contentType);
  headers.set('content-length', String(object.body.byteLength));

  if (url.searchParams.get('download') === '1') {
    const name = sanitizeDownloadName(url.searchParams.get('name'), extensionFromKey(key));
    headers.set('content-disposition', `attachment; filename="${name}"`);
  }

  return new Response(withBody ? object.body : null, { status: 200, headers });
}

export const GET: APIRoute = (context) => handle(context, true);
export const HEAD: APIRoute = (context) => handle(context, false);
