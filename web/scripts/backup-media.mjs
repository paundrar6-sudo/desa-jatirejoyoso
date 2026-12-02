#!/usr/bin/env node
// Backup media KV ke folder lokal (metadata + file biner).
// NOTE: `wrangler d1 export` TIDAK menyertakan isi KV, jadi jalankan skrip ini
// secara berkala di samping backup D1 (lihat docs/backup.md).
// Pemakaian:
//   node scripts/backup-media.mjs                -> ./backup/media-remote-<tanggal>/
//   node scripts/backup-media.mjs --local        -> ./backup/media-local-<tanggal>/
//   node scripts/backup-media.mjs --out C:\path  -> folder kustom
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const local = args.includes('--local');
const outIndex = args.indexOf('--out');
const outDir =
  outIndex !== -1 && args[outIndex + 1]
    ? args[outIndex + 1]
    : join('backup', `media-${local ? 'local' : 'remote'}-${new Date().toISOString().slice(0, 10)}`);

function sh(cmd, opts = {}) {
  return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28, ...opts });
}

function listKeys() {
  const flag = local ? '--local' : '--remote';
  const out = sh(`npx wrangler kv key list --binding MEDIA ${flag} --json`);
  const parsed = JSON.parse(out);
  return Array.isArray(parsed) ? parsed.map((item) => item.name) : [];
}

function getKey(key, outFile) {
  const flag = local ? '--local' : '--remote';
  sh(`npx wrangler kv key get --binding MEDIA ${flag} ${JSON.stringify(key)} --pipe > ${JSON.stringify(outFile)}`);
}

async function main() {
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  console.log(`Backup media KV (mode: ${local ? 'LOKAL' : 'REMOTE'}) -> ${outDir}`);

  const keys = listKeys();
  if (!keys.length) {
    console.log('Tidak ada key di namespace MEDIA.');
    return;
  }

  const manifest = [];
  let index = 0;
  for (const key of keys) {
    index += 1;
    const safeName = key.replace(/[^a-zA-Z0-9._-]+/g, '__');
    const outFile = join(outDir, `${index}-${safeName}`);
    try {
      getKey(key, outFile);
      manifest.push({ key, file: `${index}-${safeName}` });
      if (index % 10 === 0 || index === keys.length) console.log(`  ${index}/${keys.length} file...`);
    } catch (error) {
      console.error(`  [!] gagal mengambil ${key}: ${error.message}`);
    }
  }

  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`Selesai: ${manifest.length}/${keys.length} file tersimpan + manifest.json.`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
