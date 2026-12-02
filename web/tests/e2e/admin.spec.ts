import { expect, test } from './fixtures';
import { readFileSync } from 'node:fs';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Jatirejoyoso2026!';
const SAMPLE_JPEG = readFileSync('public/images/logo-desa.jpeg');

test.describe.configure({ mode: 'serial' });

function skipOnMobile(testInfo: { project: { name: string } }) {
  test.skip(testInfo.project.name !== 'chromium', 'galeri test: chromium saja (share DB lokal)');
}

// Tab admin kini berada di nav header: di mobile (<=1024px) harus buka hamburger dulu.
async function openAdminTab(
  page: import('@playwright/test').Page,
  name: string,
  testInfo: { project: { name: string } }
) {
  if (testInfo.project.name === 'mobile-chrome') {
    await page.locator('#mobileToggle').click();
  }
  await page.getByRole('button', { name }).click();
}

// Aksi destruktif/berdampak kini lewat modal konfirmasi kustom (bukan window.confirm).
async function confirmModal(page: import('@playwright/test').Page) {
  await expect(page.locator('#adminConfirmModal')).toBeVisible();
  await page.locator('#adminConfirmOk').click();
  await expect(page.locator('#adminConfirmModal')).toBeHidden();
}



test.describe('admin', () => {
  test('login menampilkan dashboard dan tab konten', async ({ page }, testInfo) => {
    await page.goto('/admin/');
    await expect(page.locator('#adminLoginCard')).toBeVisible();

    await page.locator('#adminPassword').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Masuk' }).click();

    await expect(page.locator('#adminDashboard')).toBeVisible();
    await expect(page.locator('#adminTableBody tr')).not.toHaveCount(0);

    await openAdminTab(page, 'Aparatur', testInfo);
    await expect(page.locator('#adminTableBody tr')).toHaveCount(14);
    await openAdminTab(page, 'Agenda', testInfo);
    await expect(page.locator('#adminTableBody tr')).toHaveCount(8);
  });

  test('password salah ditolak', async ({ page }) => {
    await page.goto('/admin/');
    await page.locator('#adminPassword').fill('password-salah');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.locator('#adminLoginStatus')).toContainText('Password salah');
    await expect(page.locator('#adminDashboard')).toBeHidden();
  });

  test('modal konfirmasi: batal membatalkan aksi hapus, tombol lanjut danger', async ({ page }) => {
    await page.goto('/admin/');
    await page.locator('#adminPassword').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.locator('#adminDashboard')).toBeVisible();
    const rowCount = await page.locator('#adminTableBody tr').count();

    const firstDelete = page.locator('#adminTableBody button[data-action="delete"]').first();
    await firstDelete.click();
    await expect(page.locator('#adminConfirmModal')).toBeVisible();
    await expect(page.locator('#adminConfirmOk')).toHaveClass(/admin-btn-danger/);
    await page.locator('#adminConfirmCancel').click();
    await expect(page.locator('#adminConfirmModal')).toBeHidden();
    await expect(page.locator('#adminTableBody tr')).toHaveCount(rowCount);
  });

  test('logout memakai modal konfirmasi', async ({ page }, testInfo) => {
    await page.goto('/admin/');
    await page.locator('#adminPassword').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.locator('#adminDashboard')).toBeVisible();

    if (testInfo.project.name === 'mobile-chrome') {
      await page.locator('#mobileToggle').click();
    }
    await page.locator('#adminLogoutBtn').click();
    await expect(page.locator('#adminConfirmModal')).toBeVisible();
    await expect(page.locator('#adminConfirmText')).toContainText('Keluar dari panel admin');
    await page.locator('#adminConfirmOk').click();
    await expect(page.locator('#adminLoginCard')).toBeVisible();
  });

  test('galeri: unggah, filter, terbit auto-Lainnya, bulk, hapus', async ({ page }, testInfo) => {
    skipOnMobile(testInfo);
    await page.goto('/admin/');
    await page.locator('#adminPassword').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.locator('#adminDashboard')).toBeVisible();

    await page.getByRole('button', { name: 'Galeri' }).click();
    await expect(page.locator('#adminGalleryCard')).toBeVisible();
    await expect(page.locator('#adminContentFormCard')).toBeHidden();
    await expect(page.locator('#adminQuotaText')).toContainText('terpakai');

    // Upload 2 foto (baris upload memuat nama file unik)
    await page.locator('#galleryFileInput').setInputFiles([
      { name: 'foto-tes-1.jpg', mimeType: 'image/jpeg', buffer: SAMPLE_JPEG },
      { name: 'foto-tes-2.jpg', mimeType: 'image/jpeg', buffer: SAMPLE_JPEG },
    ]);
    await expect(page.locator('#galleryUploadList .admin-upload-row.is-done')).toHaveCount(2, {
      timeout: 30_000,
    });
    await expect(page.locator('#galleryUploadList .admin-upload-row.is-done').first()).toContainText(
      'Tersimpan sebagai draft'
    );
    const card1 = page.locator('.admin-gcard', { hasText: 'foto-tes-1' });
    const card2 = page.locator('.admin-gcard', { hasText: 'foto-tes-2' });
    await expect(card1).toHaveCount(1, { timeout: 15_000 });
    await expect(card2).toHaveCount(1);
    await expect(page.locator('#galleryDraftNote')).toBeVisible();

    // Quick publish 1 klik: tanpa kategori -> server auto 'Lainnya'
    await card1.getByRole('button', { name: 'Terbitkan' }).click();
    await confirmModal(page);
    await expect(page.locator('#galleryListStatus')).toContainText('diterbitkan', { timeout: 15_000 });
    await expect(card1.locator('.admin-gcard-status')).toContainText('Terbit');

    // Toolbar: filter Draft -> hanya foto-tes-2
    await page.locator('#galleryStatusPills [data-status="draft"]').click();
    await expect(page.locator('#galleryGrid .admin-gcard')).toHaveCount(1);
    await expect(page.locator('#galleryGrid .admin-gcard')).toContainText('foto-tes-2');
    await page.locator('#galleryStatusPills [data-status="all"]').click();

    // Bulk: pilih draft -> terapkan kategori massal -> terbitkan massal
    await card2.locator('.admin-gcard-select').check();
    await expect(page.locator('#galleryBulkBar')).toBeVisible();
    await page.locator('#galleryBulkCategory').selectOption('Posyandu');
    await page.locator('#galleryBulkApplyCategory').click();
    await confirmModal(page);
    await expect(page.locator('#galleryListStatus')).toContainText('diterapkan', { timeout: 15_000 });
    await expect(card2).toContainText('Posyandu');
    await card2.locator('.admin-gcard-select').check();
    await page.locator('#galleryBulkPublish').click();
    await confirmModal(page);
    await expect(page.locator('#galleryListStatus')).toContainText('diterbitkan', { timeout: 15_000 });

    // Publik: kedua foto terbit (kategori Lainnya + Posyandu)
    const pub = await page.request.get('/api/gallery');
    const pubData = await pub.json();
    expect(pubData.total).toBe(2);
    const categories = pubData.items.map((item: { category: string }) => item.category).sort();
    expect(categories).toEqual(['Lainnya', 'Posyandu']);

    // Hapus massal semua
    await card1.locator('.admin-gcard-select').check();
    await card2.locator('.admin-gcard-select').check();
    await page.locator('#galleryBulkDelete').click();
    await confirmModal(page);
    await expect(page.locator('#galleryGrid .admin-gcard')).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator('#galleryDraftNote')).toBeHidden();

    const after = await page.request.get('/api/gallery');
    expect((await after.json()).total).toBe(0);
  });

  test('galeri: sort waktu, reorder kustom tersimpan (autosave)', async ({ page }, testInfo) => {
    skipOnMobile(testInfo);
    await page.goto('/admin/');
    await page.locator('#adminPassword').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.locator('#adminDashboard')).toBeVisible();

    await page.getByRole('button', { name: 'Galeri' }).click();
    await expect(page.locator('#adminGalleryCard')).toBeVisible();

    await page.locator('#galleryFileInput').setInputFiles([
      { name: 'reorder-a.jpg', mimeType: 'image/jpeg', buffer: SAMPLE_JPEG },
      { name: 'reorder-b.jpg', mimeType: 'image/jpeg', buffer: SAMPLE_JPEG },
    ]);
    const cardA = page.locator('.admin-gcard', { hasText: 'reorder-a' });
    const cardB = page.locator('.admin-gcard', { hasText: 'reorder-b' });
    await expect(cardA).toHaveCount(1, { timeout: 30_000 });
    await expect(cardB).toHaveCount(1);

    // Terbitkan keduanya (auto-Lainnya)
    await cardA.getByRole('button', { name: 'Terbitkan' }).click();
    await confirmModal(page);
    await expect(cardA.locator('.admin-gcard-status')).toContainText('Terbit', { timeout: 15_000 });
    await cardB.getByRole('button', { name: 'Terbitkan' }).click();
    await confirmModal(page);
    await expect(cardB.locator('.admin-gcard-status')).toContainText('Terbit', { timeout: 15_000 });

    // Default newest: unggahan terakhir (B) tampil paling atas
    await expect(page.locator('#gallerySort')).toHaveValue('newest');
    await expect(page.locator('.admin-gcard-title').first()).toContainText('reorder-b');

    // Oldest: unggahan pertama (A) di atas
    await page.locator('#gallerySort').selectOption('oldest');
    await expect(page.locator('.admin-gcard-title').first()).toContainText('reorder-a');

    // Urutan kustom = urutan manual tersimpan (sort_order ASC): A lalu B
    await page.locator('#gallerySort').selectOption('custom');
    await expect(page.locator('.admin-gcard-title').first()).toContainText('reorder-a');

    // Geser A turun -> otomatis mode kustom + autosave
    await cardA.getByRole('button', { name: 'Turunkan urutan' }).click();
    await expect(page.locator('#galleryListStatus')).toContainText('Urutan galeri tersimpan', {
      timeout: 15_000,
    });
    await expect(page.locator('#gallerySort')).toHaveValue('custom');
    await expect(page.locator('.admin-gcard-title').first()).toContainText('reorder-b');

    // API publik mengikuti sort waktu (created_at), bukan sort_order
    const newest = await (await page.request.get('/api/gallery?sort=newest')).json();
    expect(newest.items[0].title).toBe('reorder-b');
    const oldest = await (await page.request.get('/api/gallery?sort=oldest')).json();
    expect(oldest.items[0].title).toBe('reorder-a');

    // Cleanup
    await cardA.locator('.admin-gcard-select').check();
    await cardB.locator('.admin-gcard-select').check();
    await page.locator('#galleryBulkDelete').click();
    await confirmModal(page);
    await expect(page.locator('#galleryGrid .admin-gcard')).toHaveCount(0, { timeout: 15_000 });
  });

  test('sampul berita: dropzone mengunggah dan menghapus foto', async ({ page }) => {
    await page.goto('/admin/');
    await page.locator('#adminPassword').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.locator('#adminDashboard')).toBeVisible();

    const field = page.locator('[data-image-field][data-scope="articles"]');
    await field.locator('[data-file-input]').setInputFiles({
      name: 'sampul.jpg',
      mimeType: 'image/jpeg',
      buffer: SAMPLE_JPEG,
    });

    await expect(field.locator('[data-image-status]')).toContainText('Foto tersimpan', {
      timeout: 20_000,
    });
    await expect(field.locator('input[type="hidden"][name="image"]')).toHaveValue(/^\/media\/articles\//);

    await field.locator('[data-image-clear]').click();
    await expect(field.locator('input[type="hidden"][name="image"]')).toHaveValue('');
  });

  test('foto aparatur: dropzone mengunggah foto', async ({ page }) => {
    await page.goto('/admin/');
    await page.locator('#adminPassword').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.locator('#adminDashboard')).toBeVisible();

    const field = page.locator('[data-image-field][data-scope="officials"]');
    await field.locator('[data-file-input]').setInputFiles({
      name: 'official.jpg',
      mimeType: 'image/jpeg',
      buffer: SAMPLE_JPEG,
    });

    await expect(field.locator('[data-image-status]')).toContainText('Foto tersimpan', {
      timeout: 20_000,
    });
    await expect(field.locator('input[type="hidden"][name="photo"]')).toHaveValue(/^\/media\/officials\//);
  });

  test('aparatur: validasi posisi/dusun dan edge bagan dinamis', async ({ page }, testInfo) => {
    skipOnMobile(testInfo);
    await page.goto('/admin/');
    await page.locator('#adminPassword').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.locator('#adminDashboard')).toBeVisible();

    await openAdminTab(page, 'Aparatur', testInfo);
    await expect(page.locator('#adminFormCard select[name="position"] option')).toHaveCount(11);
    await expect(page.locator('#adminFormCard select[name="unit"] option')).toHaveCount(6);

    const api = (
      method: 'POST' | 'PUT' | 'DELETE',
      id: number | null,
      body?: Record<string, unknown>
    ) =>
      page.evaluate(
        async (args: { method: string; id: number | null; body?: Record<string, unknown> }) => {
          const csrf = document.cookie
            .split('; ')
            .find((item) => item.indexOf('csrf_token=') === 0);
          const suffix = args.id ? '&id=' + args.id : '';
          const response = await fetch('/api/admin/content?type=officials' + suffix, {
            method: args.method,
            headers: {
              'Content-Type': 'application/json',
              'x-csrf-token': csrf ? csrf.slice('csrf_token='.length) : '',
            },
            body: args.body === undefined ? undefined : JSON.stringify(args.body),
            credentials: 'same-origin',
          });
          const text = await response.text();
          let data: { error?: string; id?: number; unit?: string | null } | null = null;
          try {
            data = text ? JSON.parse(text) : null;
          } catch {
            data = null;
          }
          return { status: response.status, data };
        },
        { method, id, body }
      );

    const base = {
      name: 'Aparatur Uji',
      role: 'Staff Administrasi Desa',
      position: 'staff',
      unit: '',
      photo: '/foto/staff.svg',
      sort_order: 99,
    };

    const dupKades = await api('POST', null, { ...base, position: 'kades', role: 'Kepala Desa' });
    expect(dupKades.status).toBe(400);
    expect(String(dupKades.data?.error || '')).toContain('Kepala Desa');

    const kadusNoUnit = await api('POST', null, {
      ...base,
      position: 'kadus',
      role: 'Kepala Dusun',
    });
    expect(kadusNoUnit.status).toBe(400);

    const kadusClash = await api('POST', null, {
      ...base,
      position: 'kadus',
      role: 'Kepala Dusun',
      unit: 'Dusun Dawuhan',
    });
    expect(kadusClash.status).toBe(400);
    expect(String(kadusClash.data?.error || '')).toContain('Dawuhan');

    const created = await api('POST', null, { ...base, unit: 'Dusun Balong' });
    expect(created.status).toBe(201);
    expect(created.data?.unit ?? null).toBeNull();
    const createdId = Number(created.data?.id);
    expect(createdId).toBeGreaterThan(0);

    try {
      const updated = await api('PUT', createdId, {
        ...base,
        role: 'Staf Administrasi Desa',
        unit: 'Dusun Balong',
      });
      expect(updated.status).toBe(200);
      expect(updated.data?.unit ?? null).toBeNull();

      await page.goto('/profil/');
      await expect(page.locator('html')).toHaveAttribute('data-content-loaded', 'true');
      await expect(page.locator('#orgStructure [data-org-node="staff2"]')).toHaveCount(1);
      await expect(page.locator('#orgStructure path[data-to="staff2"]')).toHaveCount(2);
      await expect(page.locator('#orgStructure [data-org-node="staff"]')).toHaveCount(1);
    } finally {
      const removed = await api('DELETE', createdId);
      expect(removed.status).toBe(200);

      await page.goto('/profil/');
      await expect(page.locator('html')).toHaveAttribute('data-content-loaded', 'true');
      await expect(page.locator('#orgStructure [data-org-node="staff2"]')).toHaveCount(0);
      await expect(page.locator('#orgStructure path[data-to="staff2"]')).toHaveCount(0);
    }
  });
});
