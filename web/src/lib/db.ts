import { sql } from '@vercel/postgres';
import {
  SEED_FOLDERS,
  SEED_MEETINGS,
  type MeetingFolder,
  type MeetingRecord,
  type TranscriptSegment,
} from '@noiz/shared';

const hasPostgres = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);

// Resilient in-memory store for local preview & builds before Postgres env is wired
const memoryMeetings: MeetingRecord[] = [...SEED_MEETINGS];

export function isPostgresConfigured() {
  return hasPostgres;
}

export async function listFolders(): Promise<MeetingFolder[]> {
  if (!hasPostgres) {
    return SEED_FOLDERS;
  }

  try {
    const res = await sql`
      SELECT f.id, f.name, f.slug, f.color, f.tab_color, f.filter_tag,
             COUNT(r.id)::int AS item_count
      FROM folders f
      LEFT JOIN rapat r ON r.folder_id = f.id
      GROUP BY f.id
      ORDER BY f.created_at ASC
    `;
    if (res.rows.length === 0) return SEED_FOLDERS;
    return res.rows.map((row, idx) => {
      const fallback = SEED_FOLDERS[idx % SEED_FOLDERS.length];
      return {
        ...fallback,
        id: row.id,
        name: row.name,
        slug: row.slug,
        color: row.color,
        tabColor: row.tab_color,
        filterTag: (row.filter_tag ?? 'ALL') as MeetingFolder['filterTag'],
        itemCount: row.item_count || fallback.itemCount,
      };
    });
  } catch (err) {
    console.warn('[NOIZ db] Falling back to seed folders:', err);
    return SEED_FOLDERS;
  }
}

export async function listMeetings(): Promise<MeetingRecord[]> {
  if (!hasPostgres) {
    return memoryMeetings;
  }

  try {
    const rapatRes = await sql`
      SELECT id, folder_id, title, meeting_date, duration, location, audio_url, source, notulen_json
      FROM rapat
      ORDER BY created_at DESC
      LIMIT 30
    `;
    if (rapatRes.rows.length === 0) return memoryMeetings;

    const meetings: MeetingRecord[] = [];
    for (const r of rapatRes.rows) {
      const segRes = await sql`
        SELECT id, speaker, avatar_key, timestamp_label, lang_tag, raw_text, translation_indo, matched_words
        FROM transcripts
        WHERE rapat_id = ${r.id}
        ORDER BY seq_order ASC
      `;
      const segments: TranscriptSegment[] = segRes.rows.map((s) => ({
        id: s.id,
        speaker: s.speaker,
        avatarKey: (s.avatar_key || 'mbah-roo') as TranscriptSegment['avatarKey'],
        timestamp: s.timestamp_label,
        tag: s.lang_tag,
        text: s.raw_text,
        translationIndo: s.translation_indo ?? undefined,
        matchedWords: Array.isArray(s.matched_words) ? s.matched_words : [],
      }));

      meetings.push({
        id: r.id,
        folderId: r.folder_id || 'rapat-desa',
        title: r.title,
        date: r.meeting_date,
        duration: r.duration,
        location: r.location,
        audioUrl: r.audio_url ?? undefined,
        source: r.source,
        segments,
        notulen: r.notulen_json ?? SEED_MEETINGS[0].notulen,
      });
    }
    return meetings;
  } catch (err) {
    console.warn('[NOIZ db] Falling back to memory meetings:', err);
    return memoryMeetings;
  }
}

export async function saveMeeting(record: MeetingRecord): Promise<MeetingRecord> {
  const existingIdx = memoryMeetings.findIndex((m) => m.id === record.id);
  if (existingIdx >= 0) {
    memoryMeetings[existingIdx] = record;
  } else {
    memoryMeetings.unshift(record);
  }

  if (!hasPostgres) {
    return record;
  }

  try {
    await sql`
      INSERT INTO rapat (id, folder_id, title, meeting_date, duration, location, audio_url, source, notulen_json)
      VALUES (
        ${record.id},
        ${record.folderId},
        ${record.title},
        ${record.date},
        ${record.duration},
        ${record.location},
        ${record.audioUrl ?? null},
        ${record.source},
        ${JSON.stringify(record.notulen)}::jsonb
      )
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        duration = EXCLUDED.duration,
        audio_url = COALESCE(EXCLUDED.audio_url, rapat.audio_url),
        notulen_json = EXCLUDED.notulen_json
    `;

    for (let i = 0; i < record.segments.length; i++) {
      const seg = record.segments[i];
      await sql`
        INSERT INTO transcripts (
          id, rapat_id, speaker, avatar_key, timestamp_label, lang_tag, raw_text, translation_indo, matched_words, seq_order
        )
        VALUES (
          ${seg.id},
          ${record.id},
          ${seg.speaker},
          ${seg.avatarKey},
          ${seg.timestamp},
          ${seg.tag},
          ${seg.text},
          ${seg.translationIndo ?? null},
          ${JSON.stringify(seg.matchedWords)}::jsonb,
          ${i}
        )
        ON CONFLICT (id) DO UPDATE SET
          raw_text = EXCLUDED.raw_text,
          lang_tag = EXCLUDED.lang_tag,
          translation_indo = EXCLUDED.translation_indo
      `;
    }
  } catch (err) {
    console.warn('[NOIZ db] Failed writing to Postgres, kept in memory:', err);
  }

  return record;
}
