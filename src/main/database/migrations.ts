import type Database from 'better-sqlite3'

const MIGRATIONS: Array<{ version: number; up: (db: Database.Database) => void }> = [
  {
    version: 1,
    up: (db) => {
      // Schema version tracking
      db.exec(`
        CREATE TABLE IF NOT EXISTS schema_version (
          version    INTEGER NOT NULL,
          applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
      `)

      // Core PDF table
      db.exec(`
        CREATE TABLE IF NOT EXISTS pdfs (
          id               INTEGER PRIMARY KEY AUTOINCREMENT,
          file_path        TEXT NOT NULL UNIQUE,
          file_name        TEXT NOT NULL,
          file_size_bytes  INTEGER NOT NULL DEFAULT 0,
          file_hash        TEXT,
          meta_title       TEXT,
          meta_author      TEXT,
          meta_subject     TEXT,
          meta_keywords    TEXT,
          meta_creator     TEXT,
          meta_producer    TEXT,
          meta_created_at  TEXT,
          meta_modified_at TEXT,
          page_count       INTEGER,
          is_favorite      INTEGER NOT NULL DEFAULT 0,
          is_missing       INTEGER NOT NULL DEFAULT 0,
          user_notes       TEXT,
          added_at         TEXT NOT NULL DEFAULT (datetime('now')),
          last_opened_at   TEXT,
          last_scanned_at  TEXT NOT NULL DEFAULT (datetime('now'))
        )
      `)

      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_pdfs_is_favorite ON pdfs(is_favorite) WHERE is_favorite = 1;
        CREATE INDEX IF NOT EXISTS idx_pdfs_is_missing  ON pdfs(is_missing);
        CREATE INDEX IF NOT EXISTS idx_pdfs_added_at    ON pdfs(added_at);
        CREATE INDEX IF NOT EXISTS idx_pdfs_file_name   ON pdfs(file_name COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_pdfs_meta_author ON pdfs(meta_author);
      `)

      // Full-text search virtual table
      db.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS pdfs_fts USING fts5(
          pdf_id    UNINDEXED,
          title,
          author,
          subject,
          keywords,
          notes,
          content='pdfs',
          content_rowid='id'
        )
      `)

      // FTS sync triggers
      db.exec(`
        CREATE TRIGGER IF NOT EXISTS pdfs_ai AFTER INSERT ON pdfs BEGIN
          INSERT INTO pdfs_fts(rowid, pdf_id, title, author, subject, keywords, notes)
          VALUES (new.id, new.id, new.meta_title, new.meta_author,
                  new.meta_subject, new.meta_keywords, new.user_notes);
        END;

        CREATE TRIGGER IF NOT EXISTS pdfs_au AFTER UPDATE ON pdfs BEGIN
          INSERT INTO pdfs_fts(pdfs_fts, rowid, pdf_id, title, author, subject, keywords, notes)
          VALUES ('delete', old.id, old.id, old.meta_title, old.meta_author,
                  old.meta_subject, old.meta_keywords, old.user_notes);
          INSERT INTO pdfs_fts(rowid, pdf_id, title, author, subject, keywords, notes)
          VALUES (new.id, new.id, new.meta_title, new.meta_author,
                  new.meta_subject, new.meta_keywords, new.user_notes);
        END;

        CREATE TRIGGER IF NOT EXISTS pdfs_ad AFTER DELETE ON pdfs BEGIN
          INSERT INTO pdfs_fts(pdfs_fts, rowid, pdf_id, title, author, subject, keywords, notes)
          VALUES ('delete', old.id, old.id, old.meta_title, old.meta_author,
                  old.meta_subject, old.meta_keywords, old.user_notes);
        END;
      `)

      // Tags
      db.exec(`
        CREATE TABLE IF NOT EXISTS tags (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          name       TEXT NOT NULL UNIQUE COLLATE NOCASE,
          color      TEXT NOT NULL DEFAULT '#6366f1',
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS pdf_tags (
          pdf_id  INTEGER NOT NULL REFERENCES pdfs(id) ON DELETE CASCADE,
          tag_id  INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
          PRIMARY KEY (pdf_id, tag_id)
        );

        CREATE INDEX IF NOT EXISTS idx_pdf_tags_tag_id ON pdf_tags(tag_id);
      `)

      // Collections
      db.exec(`
        CREATE TABLE IF NOT EXISTS collections (
          id          INTEGER PRIMARY KEY AUTOINCREMENT,
          name        TEXT NOT NULL,
          description TEXT,
          icon        TEXT DEFAULT '📁',
          parent_id   INTEGER REFERENCES collections(id) ON DELETE SET NULL,
          sort_order  INTEGER NOT NULL DEFAULT 0,
          created_at  TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS pdf_collections (
          pdf_id        INTEGER NOT NULL REFERENCES pdfs(id) ON DELETE CASCADE,
          collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
          added_at      TEXT NOT NULL DEFAULT (datetime('now')),
          PRIMARY KEY (pdf_id, collection_id)
        );

        CREATE INDEX IF NOT EXISTS idx_pdf_collections_coll_id ON pdf_collections(collection_id);
      `)

      // Smart Collections (saved searches)
      db.exec(`
        CREATE TABLE IF NOT EXISTS smart_collections (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          name       TEXT NOT NULL,
          query_json TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
      `)

      // Watched folders
      db.exec(`
        CREATE TABLE IF NOT EXISTS watched_folders (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          folder_path     TEXT NOT NULL UNIQUE,
          is_recursive    INTEGER NOT NULL DEFAULT 1,
          last_scanned_at TEXT,
          added_at        TEXT NOT NULL DEFAULT (datetime('now'))
        )
      `)

      // Metadata edit history
      db.exec(`
        CREATE TABLE IF NOT EXISTS metadata_history (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          pdf_id     INTEGER NOT NULL REFERENCES pdfs(id) ON DELETE CASCADE,
          changed_at TEXT NOT NULL DEFAULT (datetime('now')),
          field_name TEXT NOT NULL,
          old_value  TEXT,
          new_value  TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_metadata_history_pdf_id ON metadata_history(pdf_id);
      `)

      // App settings
      db.exec(`
        CREATE TABLE IF NOT EXISTS settings (
          key        TEXT PRIMARY KEY,
          value      TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        INSERT OR IGNORE INTO settings (key, value) VALUES
          ('theme', 'dark'),
          ('grid_columns', '4'),
          ('default_sort', 'added_at_desc'),
          ('open_pdf_in', 'internal');
      `)
    }
  }
]

export function runMigrations(db: Database.Database): void {
  const currentVersion = getCurrentVersion(db)

  const pending = MIGRATIONS.filter((m) => m.version > currentVersion)

  if (pending.length === 0) {
    console.log(`[DB] Schema is up to date (version ${currentVersion})`)
    return
  }

  const migrate = db.transaction(() => {
    for (const migration of pending) {
      console.log(`[DB] Running migration v${migration.version}...`)
      migration.up(db)
      db.prepare('INSERT INTO schema_version (version) VALUES (?)').run(migration.version)
    }
  })

  migrate()
  console.log(`[DB] Migrations complete. Now at version ${pending[pending.length - 1].version}`)
}

function getCurrentVersion(db: Database.Database): number {
  try {
    const row = db
      .prepare('SELECT MAX(version) as v FROM schema_version')
      .get() as { v: number | null }
    return row?.v ?? 0
  } catch {
    return 0
  }
}
