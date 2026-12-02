#!/usr/bin/env node
// Audit media KV: temukan orphan di kedua arah.
//   1. Baris media_objects tanpa file di KV, atau file KV tanpa baris registry.
//   2. File gallery/officials/articles yang tidak direferensikan tabel content.
// Pemakaian:
//   node scripts/media-audit.mjs                 (remote, butuh wrangler login / CLOUDFLARE_API_TOKEN)
//   node scripts/media-audit.mjs --local         (database D1 lokal + KV lokal wrangler)
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const local = args.includes('--local');
const binding = 'MEDIA';
const db = 'DB';

function sh(cmd) {
  return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function d1(sql) {
  const flag = local ? '--local' : '--remote';
  const out = sh(
    `npx wrangler d1 execute ${db} ${flag} --json --command ${JSON.stringify(sql)}`
  );
  const parsed = JSON.parse(out);
  const rows = parsed?.[0]?.results ?? [];
  return rows;
}

function kvKeys() {
  // wrangler tidak punya perintah "kv key list" berbasis binding; pakai namespace id via --binding tidak didukung,
  // jadi kita pakai "wrangler kv key list --binding" yang tersedia sejak wrangler 3.60+.
  const flag = local ? '--local' : '--remote';
  const out = sh(`npx wrangler kv key list --binding ${binding} ${flag} --json`);
  const parsed = JSON.parse(out);
  return Array.isArray(parsed) ? parsed.map((item) => item.name) : [];
}

async function main() {
  console.log(`Media audit (mode: ${local ? 'LOKAL' : 'REMOTE'})\n`);

  const registry = d1('SELECT key, owner_type, bytes FROM media_objects');
  const registryKeys = new Set(registry.map((row) => row.key));
  const keys = kvKeys();
  const kvSet = new Set(keys);

  const missingInKv = registry.filter((row) => !kvSet.has(row.key));
  const missingInRegistry = keys.filter((key) => !registryKeys.has(key));

  const galleryRefs = d1(
    "SELECT media_key AS k FROM gallery UNION ALL SELECT download_key AS k FROM gallery WHERE download_key IS NOT NULL"
  );
  const officialsRefs = d1(
    "SELECT photo AS k FROM officials WHERE photo LIKE '/media/%'"
  );
  const articlesRefs = d1(
    "SELECT image AS k FROM articles WHERE image LIKE '/media/%'"
  );

  const toKey = (path) => (path && path.startsWith('/media/') ? path.slice('/media/'.length) : path);
  const referenced = new Set();
  for (const row of [...galleryRefs, ...officialsRefs, ...articlesRefs]) {
    const key = toKey(row.k);
    if (key) referenced.add(key);
  }

  const unreferenced = keys.filter((key) => key.startsWith('gallery/') && !referenced.has(key));

  let hasProblem = false;
  if (missingInKv.length) {
    hasProblem = true;
    console.log(`[!] ${missingInKv.length} baris registry TANPA file di KV:`);
    missingInKv.forEach((row) => console.log(`    - ${row.key} (${row.owner_type})`));
  }
  if (missingInRegistry.length) {
    hasProblem = true;
    console.log(`[!] ${missingInRegistry.length} file KV TANPA baris registry:`);
    missingInRegistry.forEach((key) => console.log(`    - ${key}`));
  }
  if (unreferenced.length) {
    hasProblem = true;
    console.log(`[!] ${unreferenced.length} foto galeri tidak direferensikan tabel mana pun:`);
    unreferenced.forEach((key) => console.log(`    - ${key}`));
  }
  if (!hasProblem) console.log('Semua media konsisten. Tidak ada orphan.');

  const total = d1('SELECT COUNT(*) AS n, COALESCE(SUM(bytes),0) AS b FROM media_objects')[0] ?? {};
  console.log(
    `\nRegistry: ${total.n ?? 0} objek, ${((total.b ?? 0) / (1024 * 1024)).toFixed(1)} MB. File KV: ${keys.length}.`
  );
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
