export const GALLERY_CATEGORIES = [
  'Kegiatan Warga',
  'Pembangunan',
  'Bansos & Pertanian',
  'Posyandu',
  'Lainnya',
] as const;

export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export function isGalleryCategory(value: string): value is GalleryCategory {
  return (GALLERY_CATEGORIES as readonly string[]).includes(value);
}

export const GALLERY_PAGE_SIZE = 24;
export const GALLERY_MAX_PAGE_SIZE = 48;
