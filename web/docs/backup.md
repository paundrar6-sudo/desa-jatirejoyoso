# Backup & Restore Database

## Prinsip

- **D1 Time Travel** aktif otomatis untuk database produksi (Free plan: riwayat 7 hari).
- Time Travel **bukan pengganti export**. Export SQL tetap wajib dilakukan rutin dan sebelum perubahan besar.
- **D1 Time Travel dan export TIDAK menyertakan file media KV** (foto galeri, foto aparatur, sampul berita).
  Backup media dilakukan terpisah dengan `npm run media:backup` (lihat bagian bawah).
- Semua perintah di bawah dijalankan dari folder `web/` dengan `wrangler` yang sudah login ke akun Cloudflare.

## Checklist Sebelum Perubahan Berisiko

Lakukan sebelum: migrasi skema, update konten massal, delete massal, atau deploy besar.

1. Export snapshot SQL:

   ```bash
   npx wrangler d1 export desa-jatirejoyoso-db --remote --output "backup/pre-change-$(date +%Y%m%d-%H%M).sql"
   ```

   Di PowerShell, ganti `$(date ...)` dengan format manual, contoh:

   ```powershell
   npx wrangler d1 export desa-jatirejoyoso-db --remote --output "backup/pre-change-20261124-0900.sql"
   ```

2. Catat bookmark Time Travel:

   ```bash
   npx wrangler d1 time-travel info desa-jatirejoyoso-db --json
   ```

   Simpan output (termasuk nilai `bookmark`) di catatan change/go-live.

3. Verifikasi status database:

   ```bash
   npx wrangler d1 info desa-jatirejoyoso-db --json
   ```

4. Pastikan `version: production` pada output (Time Travel hanya aktif untuk versi produksi).

5. Backup media KV (lihat bagian "Backup Media KV" di bawah) — export SQL tidak menyertakan foto.

## Backup Media KV (Wajib Terpisah)

File foto tersimpan di namespace KV `MEDIA`, bukan di D1. Setiap backup D1 harus
disertai backup media agar pasangan data-metadata tetap sinkron.

```bash
# Remote (produksi) -> backup/media-remote-YYYY-MM-DD/
npm run media:backup

# Lokal (dev) -> backup/media-local-YYYY-MM-DD/
npm run media:backup -- --local

# Folder kustom
npm run media:backup -- --out D:\backup\media-20261125
```

Output: satu folder berisi semua file foto + `manifest.json` (pemetaan `key` -> nama file).
Simpan folder ini bersama export SQL pada periode yang sama.

### Audit Konsistensi Media

Jalankan setelah backup, atau kapan pun curiga ada file yatim:

```bash
npm run media:audit            # remote
npm run media:audit -- --local # lokal
```

Skrip ini memeriksa: (1) baris `media_objects` tanpa file KV, (2) file KV tanpa baris registry,
(3) foto galeri yang tidak direferensikan tabel mana pun.

## Restore Media

1. Restore D1 dulu (Time Travel atau file SQL) agar tabel `media_objects` dan `gallery` konsisten.
2. Restore file KV dari folder backup media dengan membandingkan `manifest.json`:

   - Key yang ada di manifest tapi hilang di KV -> upload ulang file:
     ```bash
     npx wrangler kv key put --binding MEDIA --remote "<key>" --path "<file>"
     ```
   - Key yang ada di KV tapi tidak ada di D1 (registry) -> jalankan `npm run media:audit`
     lalu hapus manual:
     ```bash
     npx wrangler kv key delete --binding MEDIA --remote "<key>"
     ```

3. Jalankan `npm run media:audit` sampai bersih.

## Export Rutin

- Minimal 1x per bulan.
- Simpan file di folder `web/backup/` (folder ini tidak di-commit ke git).
- Nama file yang disarankan: `monthly-YYYYMM.sql`.

```bash
npx wrangler d1 export desa-jatirejoyoso-db --remote --output backup/monthly-202611.sql
```

## Restore via Time Travel

1. Tentukan titik waktu target (RFC3339 atau Unix seconds):

   ```bash
   npx wrangler d1 time-travel info desa-jatirejoyoso-db --timestamp "2026-11-24T09:00:00Z" --json
   ```

2. Catat bookmark yang dikembalikan.

3. Restore ke titik tersebut:

   ```bash
   npx wrangler d1 time-travel restore desa-jatirejoyoso-db --bookmark <BOOKMARK>
   ```

   Alternatif tanpa bookmark eksplisit:

   ```bash
   npx wrangler d1 time-travel restore desa-jatirejoyoso-db --timestamp "2026-11-24T09:00:00Z"
   ```

### Peringatan Restore

- Restore **menimpa seluruh isi database** pada titik waktu tersebut.
- Simpan dulu export terbaru sebelum restore.
- Restore bersifat destruktif terhadap data yang dibuat setelah titik waktu target.

## Restore dari File SQL

Gunakan bila Time Travel tidak mencakup keadaan yang dibutuhkan (>7 hari).

1. Buat database baru atau kosongkan tabel yang ada.
2. Import file:

   ```bash
   npx wrangler d1 execute desa-jatirejoyoso-db --remote --file backup/monthly-202611.sql
   ```

## Restore Drill

Lakukan sebelum go-live pertama, lalu minimal tiap 3 bulan:

1. Export snapshot terbaru.
2. Catat bookmark Time Travel saat ini.
3. Buat perubahan uji kecil (mis. tambah 1 artikel dummy via `/admin`).
4. Restore ke bookmark sebelum perubahan.
5. Verifikasi artikel dummy hilang dan data lama utuh.
6. Catat hasil drill di log internal (tanggal, bookmark, hasil).
