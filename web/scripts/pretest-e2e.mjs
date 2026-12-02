#!/usr/bin/env node
// Persiapan deterministik sebelum e2e lokal:
//  1. Bunuh proses wrangler/workerd zombie yang menahan port 8787.
//  2. astro build (dist segar -> admin.js/public.js selalu versi terbaru).
//  3. Schema + seed D1 lokal (config dist) + reset tabel test (gallery/media_objects).
//  4. Uji migration 0003 di DB terisolasi (fixture legacy -> position terisi semua).
//  5. Verifikasi baseline via SQL; gagal keras jika salah.
import { execSync } from 'node:child_process';

const PORT = 8787;

function run(cmd) {
  execSync(cmd, { stdio: 'inherit', shell: 'powershell.exe' });
}

function query(sql, persistTo) {
  const extra = persistTo ? ` --persist-to ${JSON.stringify(persistTo)}` : '';
  const out = execSync(
    `npx wrangler d1 execute DB --local --config dist/server/wrangler.json${extra} --json --command ${JSON.stringify(sql)}`,
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const parsed = JSON.parse(out);
  return parsed?.[0]?.results ?? [];
}

function sh(cmd) {
  execSync(cmd, { stdio: 'ignore', shell: 'powershell.exe' });
}

console.log('[pretest] 1. Membersihkan proses zombie di port ' + PORT + '...');
sh(
  "Get-NetTCPConnection -LocalPort " + PORT + " -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }; " +
  "Get-Process workerd -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue; " +
  "Get-Process node -ErrorAction SilentlyContinue | Where-Object { (Get-CimInstance Win32_Process -Filter \"ProcessId=$($_.Id)\").CommandLine -match 'wrangler|miniflare|workerd' } | Stop-Process -Force -ErrorAction SilentlyContinue"
);

console.log('[pretest] 2. Build (dist segar)...');
run('npm run build');

console.log('[pretest] 3. Schema + seed D1 lokal + reset tabel test...');
run('npx wrangler d1 execute DB --local --config dist/server/wrangler.json --file=./db/schema.sql');
run('npx wrangler d1 execute DB --local --config dist/server/wrangler.json --file=./db/seed.sql');
run(
  'npx wrangler d1 execute DB --local --config dist/server/wrangler.json --command "DELETE FROM gallery; DELETE FROM media_objects;"'
);

console.log('[pretest] 4. Uji migration legacy di DB terisolasi...');
const smokeDir = '.wrangler-migrate-smoke';
sh(`if (Test-Path '${smokeDir}') { Remove-Item -Recurse -Force '${smokeDir}' }`);
run(
  `npx wrangler d1 execute DB --local --config dist/server/wrangler.json --persist-to ${smokeDir} --file=./db/legacy_officials.sql`
);
run(
  `node scripts/apply-migrations.mjs --config dist/server/wrangler.json --persist-to ${smokeDir}`
);
const smokeReport = query(
  'SELECT position, COUNT(*) AS total FROM officials GROUP BY position',
  smokeDir
);
const smokeExpected = {
  kades: 1,
  sekdes: 1,
  kasiPemerintahan: 1,
  kasiKesejahteraan: 1,
  kasiPelayanan: 1,
  kaurTu: 1,
  kaurKeuangan: 1,
  kaurPerencanaan: 1,
  kadus: 5,
  staff: 1,
};
const smokeMap = Object.fromEntries(smokeReport.map((row) => [row.position, Number(row.total)]));
for (const [position, total] of Object.entries(smokeExpected)) {
  if (Number(smokeMap[position] || 0) !== total) {
    console.error(
      `[pretest] MIGRATION SMOKE SALAH: ${position} = ${smokeMap[position] || 0} (harap ${total}).`
    );
    process.exit(1);
  }
}
console.log('[pretest] Migration legacy OK:', JSON.stringify(smokeMap));
sh(`Remove-Item -Recurse -Force '${smokeDir}' -ErrorAction SilentlyContinue`);

console.log('[pretest] 5. Verifikasi baseline...');
const [row] = query(
  'SELECT (SELECT COUNT(*) FROM articles) AS articles, (SELECT COUNT(*) FROM officials) AS officials, (SELECT COUNT(*) FROM events) AS events, (SELECT COUNT(*) FROM gallery) AS gallery'
);
const expected = { articles: 7, officials: 14, events: 8, gallery: 0 };
for (const [key, value] of Object.entries(expected)) {
  if (Number(row[key]) !== value) {
    console.error(`[pretest] BASELINE SALAH: ${key} = ${row[key]} (harap ${value}). Test dibatalkan.`);
    process.exit(1);
  }
}

const positions = Object.fromEntries(
  query('SELECT position, COUNT(*) AS total FROM officials GROUP BY position').map((item) => [
    item.position,
    Number(item.total),
  ])
);
for (const [position, total] of Object.entries(smokeExpected)) {
  if (Number(positions[position] || 0) !== total) {
    console.error(
      `[pretest] BASELINE POSITION SALAH: ${position} = ${positions[position] || 0} (harap ${total}).`
    );
    process.exit(1);
  }
}
console.log('[pretest] Baseline OK:', JSON.stringify(row), JSON.stringify(positions));
