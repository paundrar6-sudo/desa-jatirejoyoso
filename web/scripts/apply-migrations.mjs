#!/usr/bin/env node
// Menerapkan migration D1 (db/migrations/*.sql) secara idempoten.
//  - Menjalankan hanya migration yang efeknya belum ada (deteksi via PRAGMA table_info).
//  - Setelah migration, mencatat (dan memblokir) record yang tidak terpetakan position.
// Pemakaian:
//   node scripts/apply-migrations.mjs [--config dist/server/wrangler.json] [--local]
import { execSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const index = args.indexOf(name);
  if (index === -1) return fallback;
  return args[index + 1];
}
const config = argValue('--config', 'dist/server/wrangler.json');
const persistTo = argValue('--persist-to', '');
const local = args.includes('--local') || persistTo ? '--local' : '';
const flags = `${local} --config ${JSON.stringify(config)}${persistTo ? ` --persist-to ${JSON.stringify(persistTo)}` : ''}`;

function d1(sql) {
  const out = execSync(
    `npx wrangler d1 execute DB ${flags} --json --command ${JSON.stringify(sql)}`,
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const parsed = JSON.parse(out);
  return parsed?.[0]?.results ?? [];
}

function d1File(path) {
  const out = execSync(
    `npx wrangler d1 execute DB ${flags} --json --file ${JSON.stringify(path)}`,
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const parsed = JSON.parse(out);
  return parsed?.[0]?.results ?? [];
}

console.log('[migrations] Memeriksa struktur officials...');
const columns = d1('PRAGMA table_info(officials)').map((row) => row.name);
console.log('[migrations] Kolom officials:', columns.join(', '));

const migrationDir = join(__dirname, '..', 'db', 'migrations');
const files = readdirSync(migrationDir)
  .filter((file) => file.endsWith('.sql'))
  .sort();

let applied = 0;
for (const file of files) {
  if (file.startsWith('0003_')) {
    if (columns.includes('position')) {
      console.log(`[migrations] ${file}: sudah diterapkan, dilewati.`);
      continue;
    }
  } else {
    console.log(`[migrations] ${file}: sudah termasuk di schema.sql, dilewati.`);
    continue;
  }
  console.log(`[migrations] Menjalankan ${file}...`);
  d1File(join(migrationDir, file));
  applied += 1;
}

const after = d1('PRAGMA table_info(officials)').map((row) => row.name);
if (!after.includes('position')) {
  console.error('[migrations] GAGAL: kolom position tidak tersedia setelah migration.');
  process.exit(1);
}
console.log(`[migrations] Selesai: ${applied} migration dijalankan.`);

const unmapped = d1(
  `SELECT id, name, role, tier, unit FROM officials WHERE position IS NULL OR position = ''`
);
if (unmapped.length) {
  console.error('[migrations] RECORD TIDAK TERPEMAPKAN (position kosong):');
  for (const row of unmapped) {
    console.error(
      `  - id=${row.id} ${row.name} | role="${row.role}" | tier=${row.tier} | unit="${row.unit ?? ''}"`
    );
  }
  console.error(
    '[migrations] Perbaiki data terkait di admin (pilih posisi) lalu jalankan ulang.'
  );
  process.exit(1);
}

const report = d1(
  `SELECT position, COUNT(*) AS total FROM officials GROUP BY position ORDER BY position`
);
console.log('[migrations] Rekap position:');
for (const row of report) {
  console.log(`  - ${row.position}: ${row.total}`);
}
console.log('[migrations] Semua record terpetakan. OK.');
