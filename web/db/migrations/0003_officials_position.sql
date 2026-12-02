-- Migration 0003: field position (sumber kebenaran bagan organisasi)
-- Aman dijalankan berulang (idempotent) dan kompatibel dengan data produksi.
-- Catatan: D1 tidak mendukung "ALTER TABLE ... ADD COLUMN IF NOT EXISTS",
-- karena deteksi kolom dilakukan di lapisan script (scripts/apply-migrations.mjs).

ALTER TABLE officials ADD COLUMN position TEXT NOT NULL DEFAULT '';

UPDATE officials SET position = 'kades'
  WHERE position = '' AND tier = 1 AND lower(role) LIKE '%kepala desa%';

UPDATE officials SET position = 'sekdes'
  WHERE position = '' AND tier = 2 AND lower(role) LIKE '%sekretaris%';

UPDATE officials SET position = 'kasiPemerintahan'
  WHERE position = '' AND tier = 3 AND lower(role) LIKE '%pemerintahan%';

UPDATE officials SET position = 'kasiKesejahteraan'
  WHERE position = '' AND tier = 3 AND lower(role) LIKE '%kesejahteraan%';

UPDATE officials SET position = 'kasiPelayanan'
  WHERE position = '' AND tier = 3 AND lower(role) LIKE '%pelayanan%';

UPDATE officials SET position = 'kaurTu'
  WHERE position = '' AND tier = 4 AND (lower(role) LIKE '%tata usaha%' OR lower(role) LIKE '%kaur%tu%');

UPDATE officials SET position = 'kaurKeuangan'
  WHERE position = '' AND tier = 4 AND lower(role) LIKE '%keuangan%';

UPDATE officials SET position = 'kaurPerencanaan'
  WHERE position = '' AND tier = 4 AND lower(role) LIKE '%perencanaan%';

UPDATE officials SET position = 'kadus'
  WHERE position = '' AND tier = 5 AND (lower(role) LIKE '%kepala dusun%' OR lower(unit) LIKE '%dusun%');

UPDATE officials SET position = 'staff'
  WHERE position = '' AND tier = 6;
