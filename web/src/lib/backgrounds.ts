export const BACKGROUND_PHOTOS = [
  'DSCN4123',
  'DSCN4109',
  'DSCN4120',
  'DSCN4107',
  'DSCN4104',
  'DSCN4105',
  'DSCN4112',
  'DSCN4121',
  'DSCN4111',
  'DSCN4118',
  'DSCN4119',
] as const;

export const BACKGROUND_PHOTO_DIR = '/foto/foto-desa/balai-desa';
export const BACKGROUND_PHOTO_EXT = '.webp';

export function backgroundPhotoUrl(name: string): string {
  return `${BACKGROUND_PHOTO_DIR}/${name}${BACKGROUND_PHOTO_EXT}`;
}

const PAGE_START: Record<string, number> = {
  beranda: 0,
  profil: 3,
  informasi: 6,
  galeri: 4,
  agenda: 9,
  statistik: 1,
  layanan: 8,
  kontak: 5,
  admin: 2,
};

export function backgroundStartIndex(page: string | undefined): number {
  const total = BACKGROUND_PHOTOS.length;
  if (!total) return 0;
  const raw = PAGE_START[page ?? ''] ?? 2;
  return ((raw % total) + total) % total;
}
