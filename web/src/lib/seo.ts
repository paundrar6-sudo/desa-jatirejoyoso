export const SITE_NAME = 'Desa Jatirejoyoso';
export const SITE_URL = import.meta.env.SITE.replace(/\/+$/, '');
export const DEFAULT_DESCRIPTION =
  'Website resmi Pemerintah Desa Jatirejoyoso, Kecamatan Kepanjen, Kabupaten Malang, Jawa Timur.';
export const DEFAULT_OG_IMAGE = '/images/logo-desa.jpeg';
export const GOOGLE_SITE_VERIFICATION = 'G8DcFqB8ZzlKPrjdE19zSoCADS4MfxpuYVd8VKRIaD0';

export const ORG = {
  name: 'Pemerintah Desa Jatirejoyoso',
  alternateName: 'Desa Jatirejoyoso',
  streetAddress: 'Jl. Raya Balai Desa Jatirejoyoso No. 01',
  addressLocality: 'Kepanjen',
  addressRegion: 'Jawa Timur',
  postalCode: '65163',
  addressCountry: 'ID',
  email: 'pemdes@jatirejoyoso.desa.id',
  telephone: '0857-4632-0214',
  logo: '/images/logo-desa.jpeg',
};

export interface PublicPage {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority: string;
}

export const PUBLIC_PAGES: PublicPage[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/profil/', changefreq: 'monthly', priority: '0.8' },
  { path: '/informasi/', changefreq: 'weekly', priority: '0.9' },
  { path: '/galeri/', changefreq: 'weekly', priority: '0.7' },
  { path: '/agenda/', changefreq: 'weekly', priority: '0.7' },
  { path: '/statistik/', changefreq: 'monthly', priority: '0.6' },
  { path: '/layanan/', changefreq: 'monthly', priority: '0.6' },
  { path: '/kontak/', changefreq: 'monthly', priority: '0.6' },
];

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function organizationJsonLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'GovernmentOrganization',
    name: ORG.name,
    alternateName: ORG.alternateName,
    url: `${SITE_URL}/`,
    logo: absoluteUrl(ORG.logo),
    image: absoluteUrl(ORG.logo),
    email: ORG.email,
    telephone: ORG.telephone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: ORG.streetAddress,
      addressLocality: ORG.addressLocality,
      addressRegion: ORG.addressRegion,
      postalCode: ORG.postalCode,
      addressCountry: ORG.addressCountry,
    },
    areaServed: {
      '@type': 'AdministrativeArea',
      name: ORG.alternateName,
    },
  };
}
