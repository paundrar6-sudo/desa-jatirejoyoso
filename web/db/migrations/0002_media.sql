ALTER TABLE articles ADD COLUMN image TEXT;

CREATE TABLE IF NOT EXISTS gallery (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT,
  taken_at TEXT,
  media_key TEXT NOT NULL UNIQUE,
  download_key TEXT,
  width INTEGER,
  height INTEGER,
  bytes INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_gallery_pub ON gallery (is_published, taken_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_gallery_cat ON gallery (category);

CREATE TABLE IF NOT EXISTS media_objects (
  key TEXT PRIMARY KEY,
  owner_type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  content_type TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_media_owner ON media_objects (owner_type, created_at);
