import { expect, test } from './fixtures';

const PAGES = ['/', '/profil/', '/informasi/', '/galeri/', '/agenda/', '/statistik/', '/layanan/', '/kontak/'];

test.describe('halaman publik', () => {
  test('semua halaman terbuka dengan judul yang benar', async ({ page }) => {
    const titles = [
      'Desa Jatirejoyoso - Website Resmi Pemerintah Desa',
      'Profil Desa - DESA JATIREJOYOSO',
      'Informasi & Berita - DESA JATIREJOYOSO',
      'Galeri Foto Desa - DESA JATIREJOYOSO',
      'Agenda & Kalender Desa - DESA JATIREJOYOSO',
      'Statistik Desa - DESA JATIREJOYOSO',
      'Layanan Masyarakat - DESA JATIREJOYOSO',
      'Kontak & Lokasi - DESA JATIREJOYOSO',
    ];
    for (let index = 0; index < PAGES.length; index += 1) {
      const response = await page.goto(PAGES[index]);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(titles[index]);
    }
  });

  test('background memakai foto balai desa dan berganti otomatis', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'autoplay: chromium saja (butuh tunggu 6 detik)');
    await page.goto('/');

    const slides = page.locator('#bgSceneContainer .bg-slide');
    await expect(slides).toHaveCount(11);
    await expect(slides.first()).toHaveClass(/active/);
    await expect(slides.first()).toHaveAttribute(
      'data-bg',
      /\/foto\/foto-desa\/balai-desa\/DSCN4123\.webp$/
    );
    await expect(slides.first()).toHaveCSS('background-image', /DSCN4123\.webp/);

    await page.waitForFunction(
      () => {
        const all = Array.from(document.querySelectorAll('.bg-slide'));
        return all.findIndex((slide) => slide.classList.contains('active')) !== 0;
      },
      undefined,
      { timeout: 15_000 }
    );
    await expect(slides.first()).not.toHaveClass(/active/);
  });

  test('background aktif di semua halaman dan menu tanpa Beranda', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('#bgSceneContainer .bg-slide')).toHaveCount(11);
      await expect(page.locator('#bgSceneContainer .bg-slide.active')).toHaveCount(1);
      const background = await page
        .locator('#bgSceneContainer .bg-slide.active')
        .evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(background).toContain('.webp');
    }

    await page.goto('/');
    await expect(page.locator('.main-nav .nav-link')).toHaveCount(7);
    await expect(page.locator('.main-nav .nav-link', { hasText: 'Beranda' })).toHaveCount(0);
    await expect(page.locator('.footer-links a', { hasText: 'Beranda' })).toHaveCount(0);
    await expect(page.locator('.brand-logo')).toHaveAttribute('href', '/');
  });

  test('beranda menampilkan 3 berita dari API', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-content-loaded', 'true');
    await expect(page.locator('#homeNewsGrid .news-card')).toHaveCount(3);
    await expect(page.locator('#homeNewsGrid .news-card').first()).toContainText(
      'Gotong Royong Normalisasi Saluran Irigasi'
    );
  });

  test('profil menampilkan 14 aparatur', async ({ page }) => {
    await page.goto('/profil/');
    await expect(page.locator('html')).toHaveAttribute('data-content-loaded', 'true');
    await expect(page.locator('#orgStructure .team-spotlight-card')).toHaveCount(14);
    await expect(page.locator('#orgStructure').locator('text=Didit Mulyo Santoso')).toBeVisible();
    await expect(
      page.locator('#orgStructure').locator('text=Mukhamad Afifudin')
    ).toBeVisible();
    await expect(page.locator('.yt-iframe-wrap iframe')).toHaveAttribute(
      'src',
      /youtube-nocookie\.com\/embed\/hPxtlOlqxl8/
    );
  });

  test('informasi: daftar berita dan filter', async ({ page }) => {
    await page.goto('/informasi/');
    await expect(page.locator('html')).toHaveAttribute('data-content-loaded', 'true');
    await expect(page.locator('#newsList .news-card-horizontal')).toHaveCount(4);

    await page.locator('#newsFilterPills .pill', { hasText: 'Pengumuman' }).click();
    await expect(page.locator('#newsList .news-card-horizontal')).toHaveCount(1);
    await expect(page.locator('#newsList')).toContainText('Penyaluran Bantuan Pangan');

    await page.locator('#newsFilterPills .pill', { hasText: 'Bansos & Pertanian' }).click();
    await expect(page.locator('#newsList .news-empty-state')).toBeVisible();

    await page.locator('#newsFilterPills .pill', { hasText: 'Semua' }).first().click();
    await expect(page.locator('#newsList .news-card-horizontal')).toHaveCount(4);
  });

  test('agenda: kalender menampilkan daftar acara', async ({ page }) => {
    await page.goto('/agenda/');
    await expect(page.locator('#calendarDays .calendar-day')).toHaveCount(42);
    await expect(page.locator('#calendarAgendaItems .calendar-agenda-item')).toHaveCount(8);
    await expect(page.locator('#calendarEventCount')).toContainText('8 Kegiatan Terdata');
  });

  test('galeri: section, filter, dan API publik', async ({ page }) => {
    await page.goto('/galeri/');
    await expect(page.locator('#galleryFilterPills .pill')).toHaveCount(6);
    await expect(page.locator('#galleryFilterPills .pill').first()).toContainText('Semua');

    // Test admin galeri bisa berjalan paralel memodifikasi data galeri,
    // jadi cukup pastikan grid ter-attach di DOM dan API publik merespon.
    await expect(page.locator('#galleryGrid')).toBeAttached();
    const gal = await page.request.get('/api/gallery');
    expect(gal.ok()).toBeTruthy();

    await page.locator('#galleryFilterPills .pill', { hasText: 'Posyandu' }).click();
    await expect(page.locator('#galleryFilterPills .pill', { hasText: 'Posyandu' })).toHaveClass(
      /active/
    );
  });

  test('galeri: pencarian nama file dan sort waktu', async ({ page }) => {
    await page.goto('/galeri/');
    await expect(page.locator('#gallerySearch')).toBeVisible();
    await expect(page.locator('#gallerySort')).toHaveValue('newest');

    // Input search memanggil API dengan parameter q (debounce).
    const searchRequest = page.waitForRequest((request) => {
      if (!request.url().includes('/api/gallery')) return false;
      return new URL(request.url()).searchParams.get('q') === 'foto-tes';
    });
    await page.locator('#gallerySearch').fill('foto-tes');
    await searchRequest;

    // Sort memanggil API dengan parameter sort dan tidak menghapus query aktif.
    const sortRequest = page.waitForRequest((request) => {
      if (!request.url().includes('/api/gallery')) return false;
      const url = new URL(request.url());
      return url.searchParams.get('sort') === 'oldest' && url.searchParams.get('q') === 'foto-tes';
    });
    await page.locator('#gallerySort').selectOption('oldest');
    await sortRequest;

    // Empty state khusus pencarian kosong.
    const emptyQuery = 'zzz-tidak-ada-' + Date.now();
    await page.locator('#gallerySearch').fill(emptyQuery);
    await expect(page.locator('#galleryEmpty')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#galleryEmpty')).toContainText(emptyQuery);

    // API: query tak cocok -> total 0, parameter echo benar.
    const emptyApi = await page.request.get(
      '/api/gallery?q=' + encodeURIComponent('tidak-ada-hasil-xyz') + '&sort=oldest'
    );
    const emptyData = await emptyApi.json();
    expect(emptyData.total).toBe(0);
    expect(emptyData.query).toBe('tidak-ada-hasil-xyz');
    expect(emptyData.sort).toBe('oldest');
  });

  test('statistik, layanan, dan kontak menampilkan konten statis', async ({ page }) => {
    await page.goto('/statistik/');
    await expect(page.locator('body')).toContainText('Dokumen Resmi APBDes Jatirejoyoso');
    await expect(page.locator('.pdf-preview-frame')).toBeVisible();
    const pdf = await page.request.get('/docs/APBDes-Jatirejoyoso-TA-2026.pdf');
    expect(pdf.ok()).toBeTruthy();
    expect(pdf.headers()['content-type']).toContain('application/pdf');
    await page.goto('/layanan/');
    await expect(page.locator('body')).toContainText('Surat Keterangan Domisili');
    await page.goto('/kontak/');
    await expect(page.locator('body')).toContainText('Balai Desa Jatirejoyoso');
  });
});
