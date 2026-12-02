export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_UPLOAD_REQUEST_BYTES = 20 * 1024 * 1024;

export type ImageKind = 'jpeg' | 'png' | 'webp';

export const IMAGE_CONTENT_TYPES: Record<ImageKind, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export const IMAGE_EXTENSIONS: Record<ImageKind, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
};

export type MediaScope = 'gallery' | 'officials' | 'articles';

const SCOPE_PREFIX: Record<MediaScope, string> = {
  gallery: 'gallery',
  officials: 'officials',
  articles: 'articles',
};

const MEDIA_KEY_PATTERN = /^(gallery|officials|articles)\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function matches(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  for (let index = 0; index < signature.length; index += 1) {
    if (bytes[offset + index] !== signature[index]) return false;
  }
  return true;
}

export function detectImageKind(bytes: Uint8Array): ImageKind | null {
  if (matches(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (matches(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (matches(bytes, [0x52, 0x49, 0x46, 0x46]) && matches(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'webp';
  }
  return null;
}

export function isMediaScope(value: string | null): value is MediaScope {
  return value === 'gallery' || value === 'officials' || value === 'articles';
}

export function buildMediaKey(scope: MediaScope, kind: ImageKind): string {
  return `${SCOPE_PREFIX[scope]}/${crypto.randomUUID()}.${IMAGE_EXTENSIONS[kind]}`;
}

export function isValidMediaKey(value: string): boolean {
  if (!MEDIA_KEY_PATTERN.test(value)) return false;
  const [scope, fileName] = value.split('/');
  const uuid = fileName.slice(0, fileName.lastIndexOf('.'));
  if (!scope || !UUID_PATTERN.test(uuid)) return false;
  return true;
}

export function mediaPath(key: string): string {
  return `/media/${key}`;
}

export function keyFromMediaPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/media/')) return null;
  const key = value.slice('/media/'.length);
  return isValidMediaKey(key) ? key : null;
}

export function sanitizeDownloadName(raw: string | null, extension: string): string {
  const fallback = `foto-desa.${extension}`;
  if (!raw) return fallback;
  const cleaned = raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7e]+/g, '-')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  if (!cleaned) return fallback;
  return cleaned.toLowerCase().endsWith(`.${extension}`) ? cleaned : `${cleaned}.${extension}`;
}

export function extensionFromKey(key: string): string {
  const dot = key.lastIndexOf('.');
  return dot === -1 ? 'jpg' : key.slice(dot + 1);
}
