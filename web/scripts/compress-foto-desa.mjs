#!/usr/bin/env node
// Kompres foto desa (JPEG asli) menjadi WebP berdampingan tanpa menghapus file asli.
// Pemakaian: node scripts/compress-foto-desa.mjs [--force]
//
// Profil:
//   balai-desa     -> sisi panjang maks 1920px, quality 72 (background fullscreen, ada overlay gelap)
//   perangkat-desa -> sisi panjang maks 800px,  quality 80 (avatar/placeholder)
//
// Foto asli TIDAK dihapus. Hapus manual setelah hasilnya disetujui.

import { readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..', 'public', 'foto', 'foto-desa');

const PROFILES = {
  'balai-desa': { maxEdge: 1920, quality: 72 },
  'perangkat-desa': { maxEdge: 800, quality: 80 },
};

const IMAGE_RE = /\.(jpe?g|png)$/i;
const force = process.argv.includes('--force');

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error('sharp tidak tersedia. Jalankan `npm install` lebih dulu.');
  process.exit(1);
}

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;

async function compressFolder(folder, profile) {
  const dir = path.join(ROOT, folder);
  const entries = (await readdir(dir)).filter((name) => IMAGE_RE.test(name));
  if (!entries.length) {
    console.log(`\n[${folder}] tidak ada file gambar.`);
    return { count: 0, originalBytes: 0, outputBytes: 0 };
  }

  console.log(`\n[${folder}] ${entries.length} foto -> maks ${profile.maxEdge}px, webp q${profile.quality}`);
  let originalBytes = 0;
  let outputBytes = 0;
  let done = 0;

  for (const name of entries) {
    const src = path.join(dir, name);
    const outName = name.replace(IMAGE_RE, '.webp');
    const out = path.join(dir, outName);
    const srcStat = await stat(src);
    originalBytes += srcStat.size;

    let outStat = null;
    if (!force) {
      outStat = await stat(out).catch(() => null);
    }
    if (outStat && outStat.mtimeMs >= srcStat.mtimeMs) {
      outputBytes += outStat.size;
      done += 1;
      console.log(`  = ${outName.padEnd(24)} ${kb(outStat.size).padStart(8)} (sudah ada, dilewati)`);
      continue;
    }

    const buffer = await sharp(src)
      .rotate()
      .resize({ width: profile.maxEdge, height: profile.maxEdge, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: profile.quality, effort: 5 })
      .toBuffer();

    await writeFile(out, buffer);
    outputBytes += buffer.length;
    done += 1;
    const saved = Math.round((1 - buffer.length / srcStat.size) * 100);
    console.log(
      `  + ${outName.padEnd(24)} ${kb(srcStat.size).padStart(8)} -> ${kb(buffer.length).padStart(8)}  (-${saved}%)`
    );
  }

  return { count: done, originalBytes, outputBytes };
}

const results = [];
for (const [folder, profile] of Object.entries(PROFILES)) {
  results.push(await compressFolder(folder, profile));
}

const totalOriginal = results.reduce((sum, r) => sum + r.originalBytes, 0);
const totalOutput = results.reduce((sum, r) => sum + r.outputBytes, 0);
const totalCount = results.reduce((sum, r) => sum + r.count, 0);

console.log('\n=== Ringkasan ===');
console.log(`Foto diproses : ${totalCount}`);
console.log(`Total asli    : ${mb(totalOriginal)}`);
console.log(`Total WebP    : ${mb(totalOutput)}`);
if (totalOriginal) {
  console.log(`Hemat         : ${Math.round((1 - totalOutput / totalOriginal) * 100)}%`);
}
console.log('\nFoto asli belum dihapus. Periksa hasil .webp, lalu hapus .JPG manual bila sudah oke.');
