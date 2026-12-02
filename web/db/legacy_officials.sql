-- Fixture data legacy (sebelum migration 0003): tabel officials TANPA kolom position,
-- termasuk bug lama record 12 (role "Kepala Desa" padahal Kadus Dawuhan).
DROP TABLE IF EXISTS officials;

CREATE TABLE officials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  tier INTEGER NOT NULL,
  unit TEXT,
  photo TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO officials (id, name, role, tier, unit, photo, sort_order) VALUES
  (1, 'Didit Mulyo Santoso', 'Kepala Desa', 1, NULL, '/foto/kades.svg', 1),
  (2, 'Isbakhul Munir', 'Sekretaris Desa', 2, NULL, '/foto/sekdes.svg', 1),
  (3, 'Very Dwi Nurdianto', 'Kasi Pemerintahan', 3, NULL, '/foto/aparatur-pria.svg', 1),
  (4, 'Sholikin', 'Kasi Kesejahteraan', 3, NULL, '/foto/aparatur-pria.svg', 2),
  (5, 'Ekwan', 'Kasi Pelayanan', 3, NULL, '/foto/aparatur-pria.svg', 3),
  (6, 'Muhamad Sulton', 'Kaur TU dan UMUM', 4, NULL, '/foto/aparatur-pria.svg', 1),
  (7, 'Mochammad Arifin', 'Kaur Keuangan', 4, NULL, '/foto/aparatur-pria.svg', 2),
  (8, 'Muhamad Rudi', 'Kaur Perencanaan', 4, NULL, '/foto/aparatur-pria.svg', 3),
  (9, 'Agus Hermanto', 'Kepala Dusun', 5, 'Dusun Tamanayu', '/foto/kasun.svg', 1),
  (10, 'Dwi Chandra Setya Budi', 'Kepala Dusun', 5, 'Dusun Wonoayu', '/foto/kasun.svg', 2),
  (11, 'Mochamad Badrus Salam', 'Kepala Dusun', 5, 'Dusun Mergosingo', '/foto/kasun.svg', 3),
  (12, 'Mukhamad Afifudin', 'Kepala Desa', 5, 'Dusun Dawuhan', '/foto/kasun.svg', 4),
  (13, 'Vio Lita Dewi Islamia', 'Kepala Dusun', 5, 'Dusun Balong', '/foto/aparatur-wanita.svg', 5),
  (14, 'Alivian Praditama Santoso P', 'Staff Administrasi Desa', 6, NULL, '/foto/staff.svg', 1);
