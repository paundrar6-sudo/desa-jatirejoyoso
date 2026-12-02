import { expect, test } from './fixtures';

const SITE_URL = 'https://desa.web-jatirejoyoso.workers.dev';

const PAGES: Array<{ path: string; title: string; description: string }> = [
  {
    path: '/',
    title: 'Desa Jatirejoyoso - Website Resmi Pemerintah Desa',
    description:
      'Website resmi Pemerintah Desa Jatirejoyoso, Kecamatan Kepanjen, Kabupaten Malang, Jawa Timur. Informasi berita, profil, agenda, galeri, dan layanan desa.',
  },
  {
    path: '/profil/',
    title: 'Profil Desa - DESA JATIREJOYOSO',
    description:
      'Profil Pemerintah Desa Jatirejoyoso: sejarah, visi misi, dan struktur organisasi desa.',
  },
  {
    path: '/informasi/',
    title: 'Informasi & Berita - DESA JATIREJOYOSO',
    description:
      'Berita, pengumuman, dan informasi kegiatan Desa Jatirejoyoso, Kecamatan Kepanjen, Kabupaten Malang.',
  },
  {
    path: '/galeri/',
    title: 'Galeri Foto Desa - DESA JATIREJOYOSO',
    description:
      'Galeri foto dokumentasi kegiatan masyarakat dan program Pemerintah Desa Jatirejoyoso.',
  },
  {
    path: '/agenda/',
    title: 'Agenda & Kalender Desa - DESA JATIREJOYOSO',
    description:
      'Agenda dan kalender kegiatan Desa Jatirejoyoso, Kecamatan Kepanjen, Kabupaten Malang.',
  },
  {
    path: '/statistik/',
    title: 'Statistik Desa - DESA JATIREJOYOSO',
    description: 'Statistik dan transparansi APBDes Desa Jatirejoyoso.',
  },
  {
    path: '/layanan/',
    title: 'Layanan Masyarakat - DESA JATIREJOYOSO',
    description: 'Layanan administrasi dan persuratan Desa Jatirejoyoso.',
  },
  {
    path: '/kontak/',
    title: 'Kontak & Lokasi - DESA JATIREJOYOSO',
    description: 'Kontak, alamat Balai Desa, dan jam pelayanan Desa Jatirejoyoso.',
  },
];

test.describe('SEO metadata', () => {
  test('setiap halaman publik punya title, description, canonical, robots, dan Open Graph', async ({
    page,
  }) => {
    for (const entry of PAGES) {
      await page.goto(entry.path);
      await expect(page).toHaveTitle(entry.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        'content',
        entry.description
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `${SITE_URL}${entry.path}`
      );
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'index, follow'
      );
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
      await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
        'content',
        'Desa Jatirejoyoso'
      );
      await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'id_ID');
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', entry.title);
      await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
        'content',
        entry.description
      );
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
        'content',
        `${SITE_URL}${entry.path}`
      );
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        'content',
        `${SITE_URL}/images/logo-desa.jpeg`
      );
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
        'content',
        'summary_large_image'
      );
    }
  });

  test('JSON-LD organisasi memakai data aktual dan valid', async ({ page }) => {
    await page.goto('/');
    const raw = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(raw).toBeTruthy();
    const data = JSON.parse(raw ?? '{}');
    expect(data['@context']).toBe('https://schema.org');
    expect(data['@type']).toBe('GovernmentOrganization');
    expect(data.name).toBe('Pemerintah Desa Jatirejoyoso');
    expect(data.url).toBe(`${SITE_URL}/`);
    expect(data.logo).toBe(`${SITE_URL}/images/logo-desa.jpeg`);
    expect(data.email).toBe('pemdes@jatirejoyoso.desa.id');
    expect(data.telephone).toBe('0857-4632-0214');
    expect(data.address['@type']).toBe('PostalAddress');
    expect(data.address.streetAddress).toBe('Jl. Raya Balai Desa Jatirejoyoso No. 01');
    expect(data.address.addressLocality).toBe('Kepanjen');
    expect(data.address.addressRegion).toBe('Jawa Timur');
    expect(data.address.postalCode).toBe('65163');
    expect(data.address.addressCountry).toBe('ID');
  });

  test('admin noindex nofollow dan tidak masuk sitemap', async ({ page, request }) => {
    const admin = await request.get('/admin/');
    expect(admin.status()).toBe(200);
    const html = await admin.text();
    expect(html).toMatch(/<meta name="robots" content="noindex, nofollow">/);
    expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/admin/">`);

    const sitemap = await request.get('/sitemap.xml');
    const xml = await sitemap.text();
    expect(xml).not.toContain('/admin');

    await page.goto('/admin/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow'
    );
  });

  test('meta verifikasi Google dirender dengan token GSC', async ({ request }) => {
    const home = await request.get('/');
    const html = await home.text();
    expect(html).toContain(
      '<meta name="google-site-verification" content="G8DcFqB8ZzlKPrjdE19zSoCADS4MfxpuYVd8VKRIaD0">'
    );
  });

  test('robots.txt mengizinkan crawler dan menunjuk sitemap', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/plain');
    const body = await response.text();
    expect(body).toContain('User-agent: *');
    expect(body).toContain('Allow: /');
    expect(body).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
    expect(body).not.toMatch(/Disallow:\s*\/admin/);
  });

  test('sitemap.xml hanya memuat route publik yang ada', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/xml');
    const xml = await response.text();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');

    const locs = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g)).map((match) => match[1]);
    expect(locs).toHaveLength(PAGES.length);
    for (const entry of PAGES) {
      expect(locs).toContain(`${SITE_URL}${entry.path}`);
    }
    expect(locs.some((loc) => loc.includes('/admin'))).toBe(false);
    expect(locs.some((loc) => loc.includes('/api/'))).toBe(false);
  });
});
