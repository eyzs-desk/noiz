-- NOIZ Vercel Postgres Schema
-- Mendukung rapat umum (kerja, kuliah, komunitas, UMKM) maupun instansi/desa dengan Kop Surat opsional

CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  color TEXT NOT NULL,
  tab_color TEXT NOT NULL,
  filter_tag TEXT DEFAULT 'ALL',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rapat (
  id TEXT PRIMARY KEY,
  folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  meeting_date TEXT NOT NULL,
  duration TEXT NOT NULL DEFAULT '00:00:00',
  location TEXT NOT NULL DEFAULT 'Online / Tatap Muka',
  audio_url TEXT,
  source TEXT NOT NULL DEFAULT 'online-groq',
  notulen_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transcripts (
  id TEXT PRIMARY KEY,
  rapat_id TEXT NOT NULL REFERENCES rapat(id) ON DELETE CASCADE,
  speaker TEXT NOT NULL,
  avatar_key TEXT NOT NULL DEFAULT 'mbah-roo',
  timestamp_label TEXT NOT NULL DEFAULT '00:00:00',
  lang_tag TEXT NOT NULL CHECK (lang_tag IN ('KROMO', 'NGOKO', 'INDO')),
  raw_text TEXT NOT NULL,
  translation_indo TEXT,
  matched_words JSONB NOT NULL DEFAULT '[]'::jsonb,
  seq_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transcripts_rapat_id ON transcripts(rapat_id, seq_order);
CREATE INDEX IF NOT EXISTS idx_rapat_folder_id ON rapat(folder_id);
