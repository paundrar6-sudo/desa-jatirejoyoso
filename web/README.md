# web — Desa Jatirejoyoso (Astro + Cloudflare)

Static-first Astro site with a small Cloudflare Worker API layer backed by D1.

## Stack

- Astro 7 (`output: 'static'`, adapter `@astrojs/cloudflare`)
- Cloudflare Workers + D1 (binding `DB`) + Workers KV (binding `MEDIA` untuk foto)
- Vanilla JS (`public/js`) untuk interaksi dan render konten
- Playwright untuk e2e test

## Perintah

```bash
npm install
npm run dev        # astro dev
npm run build      # astro build
npm run check      # astro check
npm run test:e2e   # playwright test (start wrangler dev otomatis)
```

## Setup lokal

1. Install dependency.

2. Buat file `.dev.vars` (tidak di-commit):

   ```env
   ADMIN_PASSWORD_HASH=pbkdf2_sha256$...
   SESSION_SECRET=...
   IP_HASH_SECRET=...
   ```

   Generate hash password:

   ```bash
   node scripts/hash-password.mjs <password>
   ```

3. Siapkan D1 lokal:

   ```bash
   npx wrangler d1 execute DB --local --file=./db/schema.sql
   npx wrangler d1 execute DB --local --file=./db/seed.sql
   ```

   Untuk menjalankan hasil build dengan `wrangler dev --config dist/server/wrangler.json`,
   gunakan `--config dist/server/wrangler.json` juga saat mengeksekusi schema/seed,
   karena state lokal D1 mengikuti path config.

4. Build dan jalankan Worker lokal:

   ```bash
   npm run build
   npx wrangler dev --config dist/server/wrangler.json --port 8787
   ```

## Admin

- Halaman: `/admin`
- Endpoint: `/api/admin/auth`, `/api/admin/content?type=articles|officials|events`,
  `/api/admin/media?scope=gallery|officials|articles`, `/api/admin/gallery`
- Keamanan: lihat `docs/security.md`
- Backup/restore (termasuk backup media KV): lihat `docs/backup.md`

## Media & Galeri Foto

- Foto tersimpan di KV namespace `MEDIA` (Free: 1 GB). Upload dari `/admin` tab **Galeri**
  (drag & drop, otomatis dikompresi ke WebP display + JPEG download).
- Foto aparatur dan sampul berita juga diunggah via drag & drop di form masing-masing.
- Unggahan galeri masuk sebagai **draft**; tombol "Terbitkan" 1 klik langsung menerbitkan
  (foto tanpa kategori otomatis masuk kategori **Lainnya**, bisa diubah kapan pun via Edit).
- Kuota: widget persentase di tab Galeri; peringatan >= 80%, unggahan ditolak >= 92%.
- Audit file yatim: `npm run media:audit`; backup media: `npm run media:backup`.

## SEO

- Sumber tunggal URL situs: `site` di `astro.config.mjs`. Canonical, Open Graph, sitemap,
  dan robots memakai nilai yang sama (`src/lib/seo.ts`).
- `sitemap.xml` dan `robots.txt` dibuat saat build dari `src/pages/sitemap.xml.ts` dan
  `src/pages/robots.txt.ts` (tanpa dependency tambahan). Sitemap hanya memuat 8 route publik;
  `/admin`, `/api`, dan `/media` tidak disertakan.
- `/admin` memakai `noindex, nofollow` (bukan diblokir di `robots.txt`, agar crawler bisa
  membaca meta tersebut).
- Metadata per halaman (title, description, canonical, Open Graph, Twitter) diatur di
  `src/layouts/BaseLayout.astro`; deskripsi unik di tiap `src/pages/*.astro`.
- JSON-LD `GovernmentOrganization` memakai data aktual desa (alamat, email, telepon, logo).
- Verifikasi Google Search Console: isi `GOOGLE_SITE_VERIFICATION` di `src/lib/seo.ts`
  dengan token GSC; meta verification otomatis muncul saat token tidak kosong.
- Langkah GSC: tambahkan properti **URL prefix** `https://desa.web-jatirejoyoso.workers.dev/`,
  verifikasi (file HTML atau meta tag), lalu submit `https://.../sitemap.xml`. Untuk Bing,
  impor properti dari GSC di Bing Webmaster Tools.
- Jika pindah domain, cukup ubah `site` di `astro.config.mjs` lalu build ulang.

## Deploy (ringkas)

1. Buat D1 produksi dan set `database_id` di `wrangler.jsonc`; buat KV namespace
   (`npx wrangler kv namespace create MEDIA`) dan set `id`-nya di `wrangler.jsonc`.
2. `npx wrangler d1 execute desa-jatirejoyoso-db --remote --file=./db/schema.sql`
   (database existing: jalankan hanya file migrasi terbaru, mis. `db/migrations/0002_media.sql`).
3. `npx wrangler d1 execute desa-jatirejoyoso-db --remote --file=./db/seed.sql` (hanya db baru).
4. Set secret (`ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, `IP_HASH_SECRET`).
5. `npm run build`
6. `npx wrangler deploy`
