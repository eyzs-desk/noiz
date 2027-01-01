import * as FileSystem from 'expo-file-system';
import {
  computeLanguageStats,
  DEFAULT_KOP_SURAT,
  type KopSuratConfig,
  type LangTag,
  type NotulenSummary,
  type NotulenTemplate,
  type TodoItem,
  type TranscriptSegment,
} from '@noiz/shared';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function extractJsonObject<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function normalizeTag(raw: unknown): LangTag {
  const u = String(raw || '').toUpperCase();
  if (u.includes('KROMO') || u.includes('KRAMA')) return 'KROMO';
  if (u.includes('NGOKO')) return 'NGOKO';
  return 'INDO';
}

function getAudioMimeType(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.webm')) return 'audio/webm';
  if (lower.endsWith('.3gp')) return 'audio/3gpp';
  return 'audio/mp4'; // standard expo-av .m4a container
}

interface GeminiTranscriptResponse {
  judul?: string;
  ringkasan?: string;
  keputusan?: string[];
  keputusanAkhir?: string;
  peserta?: string[];
  todoList?: Array<{ task?: string; owner?: string; due?: string; done?: boolean }>;
  segments?: Array<{
    speaker?: string;
    timestamp?: string;
    text?: string;
    tag?: string;
    translationIndo?: string;
  }>;
}

async function callGeminiGenerateContent(params: {
  apiKey: string;
  model?: string;
  parts: Array<Record<string, unknown>>;
}): Promise<string> {
  const model = (params.model || DEFAULT_GEMINI_MODEL).trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(params.apiKey.trim())}`;

  // Note: Do NOT send deprecated custom temperature/topK/topP/penalties for Gemini 3.5+ Flash-Lite
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: params.parts,
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    let detail = errBody.slice(0, 180);
    try {
      const parsed = JSON.parse(errBody) as { error?: { message?: string } };
      if (parsed?.error?.message) detail = parsed.error.message;
    } catch {
      // keep raw slice
    }
    throw new Error(`Gemini API (${res.status}): ${detail}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini tidak mengembalikan output teks.');
  }
  return text;
}

function mapSegmentsFromGemini(rawSegments: GeminiTranscriptResponse['segments']): TranscriptSegment[] {
  if (!Array.isArray(rawSegments)) return [];
  const speakerMap = new Map<string, string>();
  let nextSlot = 1;

  return rawSegments
    .map((seg, i) => {
      const cleanText = String(seg.text || '').trim();
      if (!cleanText) return null;
      const rawSpeaker = String(seg.speaker || 'Pembicara 1').trim();
      let speakerId = speakerMap.get(rawSpeaker);
      if (!speakerId) {
        const matchNum = rawSpeaker.match(/(\d+)/);
        speakerId = matchNum ? `speaker-${matchNum[1]}` : `speaker-${nextSlot++}`;
        speakerMap.set(rawSpeaker, speakerId);
      }
      return {
        id: `gem-${Date.now()}-${i + 1}`,
        speakerId,
        speaker: rawSpeaker,
        timestamp: String(seg.timestamp || '00:00:00'),
        text: cleanText,
        tag: normalizeTag(seg.tag),
        matchedWords: [],
        translationIndo: seg.translationIndo ? String(seg.translationIndo).trim() : undefined,
        verified: false,
      } as TranscriptSegment;
    })
    .filter((s): s is TranscriptSegment => Boolean(s));
}

function mapNotulenFromGemini(
  parsed: GeminiTranscriptResponse,
  fallbackTitle: string,
  segments: TranscriptSegment[],
  options: { location: string; template: NotulenTemplate; kopSurat?: KopSuratConfig }
): NotulenSummary {
  const todos: TodoItem[] = Array.isArray(parsed.todoList)
    ? parsed.todoList
        .map((t, i) => ({
          id: `gem-todo-${Date.now()}-${i + 1}`,
          task: String(t.task || '').trim(),
          owner: String(t.owner || 'Tim').trim(),
          due: String(t.due || 'Segera').trim(),
          done: Boolean(t.done),
        }))
        .filter((t) => Boolean(t.task))
    : [];

  const keputusan = Array.isArray(parsed.keputusan)
    ? parsed.keputusan.map((k) => String(k).trim()).filter(Boolean)
    : [];

  if (parsed.keputusanAkhir && parsed.keputusanAkhir.trim()) {
    const finalText = parsed.keputusanAkhir.trim();
    if (!keputusan.some((k) => k.toLowerCase() === finalText.toLowerCase())) {
      keputusan.unshift(`Keputusan Akhir: ${finalText}`);
    }
  }

  const peserta =
    Array.isArray(parsed.peserta) && parsed.peserta.length > 0
      ? parsed.peserta.map((p) => String(p).trim()).filter(Boolean)
      : Array.from(new Set(segments.map((s) => s.speaker)));

  return {
    judul: String(parsed.judul || fallbackTitle).trim() || fallbackTitle,
    template: options.template,
    nomorSurat: options.template === 'instansi' ? '005 / 001 / 2027' : undefined,
    tanggal: new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    lokasi: options.location,
    peserta: peserta.length > 0 ? peserta : ['Pembicara 1'],
    ringkasan:
      String(parsed.ringkasan || '').trim() ||
      'Ringkasan otomatis dihasilkan oleh Google Gemini dari transkrip 3 bahasa.',
    keputusan,
    todoList: todos,
    statistikBahasa: computeLanguageStats(segments),
    kopSurat: options.kopSurat ?? DEFAULT_KOP_SURAT,
    crosschecked: false,
  };
}

/**
 * Multimodal direct audio transcription + speaker separation + summarization via Google Gemini.
 * Handles Bahasa Indonesia, Jawa Ngoko (East/Central Java), and Jawa Kromo Alus in one call!
 */
export async function transcribeAndSummarizeWithGemini(params: {
  audioUri: string;
  apiKey: string;
  model?: string;
  title?: string;
  location: string;
  template?: NotulenTemplate;
  kopSurat?: KopSuratConfig;
}): Promise<{ segments: TranscriptSegment[]; notulen: NotulenSummary }> {
  const info = await FileSystem.getInfoAsync(params.audioUri);
  if (!info.exists) {
    throw new Error('File audio rekaman tidak ditemukan.');
  }
  const sizeBytes = (info as { size?: number }).size ?? 0;
  if (sizeBytes > 18 * 1024 * 1024) {
    throw new Error(
      `Ukuran audio terlalu besar (${(sizeBytes / 1024 / 1024).toFixed(1)} MB) untuk upload inline. Rekam durasi lebih pendek (maks ~15-20 menit) atau gunakan Live STT.`
    );
  }

  const base64Audio = await FileSystem.readAsStringAsync(params.audioUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const mimeType = getAudioMimeType(params.audioUri);
  const prompt = `Kamu adalah asisten transkrip & notulis ahli bahasa Indonesia dan Jawa (baik Jawa Ngoko Kasar/Santai seperti arek, kon, koen, rek, cak, wes, durung, piye, lapo, opo, gak, nang, maupun Jawa Kromo Alus seperti kulo, panjenengan, njenengan, nyuwun, matur nuwun, dinten niki, sampun, dereng, saged, ngapunten, monggo).

TUGAS:
1. Dengarkan seluruh audio dengan teliti dari awal sampai akhir. JANGAN lewatkan kata-kata bahasa Jawa atau campuran kode (code-switching).
2. Pisahkan pembicara secara berurutan. Jika nama pembicara TIDAK disebut di audio, beri label "Pembicara 1", "Pembicara 2", dst. Jika namanya disebut jelas, boleh pakai namanya.
3. Untuk setiap ucapan/segmen, tentukan:
   - speaker
   - timestamp (format MM:SS atau HH:MM:SS)
   - text (transkrip asli apa adanya sesuai bahasa yang diucapkan)
   - tag ("KROMO" | "NGOKO" | "INDO")
   - translationIndo (terjemahan/parafrasa Bahasa Indonesia baku yang natural)
4. Buat ringkasan rapat yang JELAS dan ektrak KEPUTUSAN AKHIR serta daftar To-Do yang konkret berdasarkan isi audio.

Kembalikan HANYA JSON valid dengan struktur persis ini:
{
  "judul": "string judul rapat yang relevan dan singkat",
  "ringkasan": "string 2-4 kalimat ringkasan inti pembahasan dalam Bahasa Indonesia baku",
  "keputusanAkhir": "string 1-2 kalimat kesimpulan/keputusan akhir paling utama dari rapat ini",
  "keputusan": ["poin keputusan 1", "poin keputusan 2"],
  "peserta": ["Pembicara 1", "Pembicara 2"],
  "todoList": [{"task": "string tindakan", "owner": "Pembicara 1", "due": "string target waktu atau 'Segera'", "done": false}],
  "segments": [{"speaker": "Pembicara 1", "timestamp": "00:00:03", "text": "...", "tag": "NGOKO", "translationIndo": "..."}]
}`;

  const rawText = await callGeminiGenerateContent({
    apiKey: params.apiKey,
    model: params.model,
    parts: [
      { text: prompt },
      {
        inlineData: {
          mimeType,
          data: base64Audio,
        },
      },
    ],
  });

  const parsed = extractJsonObject<GeminiTranscriptResponse>(rawText);
  const segments = mapSegmentsFromGemini(parsed.segments);
  const fallbackTitle = params.title?.trim() || `Notulen ${new Date().toLocaleDateString('id-ID')}`;
  const notulen = mapNotulenFromGemini(parsed, fallbackTitle, segments, {
    location: params.location,
    template: params.template ?? 'umum',
    kopSurat: params.kopSurat,
  });

  return { segments, notulen };
}

/**
 * Re-summarize & extract final decisions from any existing transcript (Live STT or post-Crosscheck).
 */
export async function summarizeTranscriptWithGemini(params: {
  title: string;
  segments: TranscriptSegment[];
  apiKey: string;
  model?: string;
  location: string;
  template?: NotulenTemplate;
  kopSurat?: KopSuratConfig;
}): Promise<{ segments: TranscriptSegment[]; notulen: NotulenSummary }> {
  const formatted = params.segments
    .map((s) => `${s.speaker} (${s.timestamp}) [${s.tag}]: ${s.text}`)
    .join('\n');

  const prompt = `Kamu adalah asisten notulis profesional yang fasih Bahasa Indonesia, Jawa Ngoko (Surabaya/Lamongan/Jawa Timur & umum), dan Jawa Kromo Alus.

Judul saat ini: ${params.title}
Lokasi/Media: ${params.location}

Berikut transkrip rapat (mungkin mengandung salah dengar ringan dari pengenalan suara, tolong pahami konteks aslinya):
${formatted}

TUGAS:
1. Pahami seluruh konteks diskusi dalam Bahasa Indonesia + Jawa Ngoko + Jawa Kromo Alus.
2. Buat "judul" yang akurat (pertahankan jika judul saat ini sudah spesifik).
3. Buat "ringkasan" yang padat & jelas (2-4 kalimat Bahasa Indonesia baku).
4. Tentukan "keputusanAkhir" (kesimpulan final yang disepakati — jika belum ada kesepakatan tegas, tulis status tindak lanjut yang disepakati sementara).
5. Daftar "keputusan" penting dan "todoList" konkret lengkap dengan "owner" (pakai nama pembicara yang persis sama dengan transkrip!).
6. Untuk setiap baris transkrip, kembalikan juga koreksi "tag" ("KROMO" | "NGOKO" | "INDO") dan "translationIndo" (Bahasa Indonesia baku).

Kembalikan HANYA JSON valid:
{
  "judul": "string",
  "ringkasan": "string",
  "keputusanAkhir": "string",
  "keputusan": ["string"],
  "peserta": ["string"],
  "todoList": [{"task": "string", "owner": "string", "due": "string", "done": false}],
  "translations": [{"index": 0, "tag": "KROMO", "translationIndo": "string"}]
}`;

  const rawText = await callGeminiGenerateContent({
    apiKey: params.apiKey,
    model: params.model,
    parts: [{ text: prompt }],
  });

  const parsed = extractJsonObject<
    GeminiTranscriptResponse & {
      translations?: Array<{ index?: number; tag?: string; translationIndo?: string }>;
    }
  >(rawText);

  const enrichedSegments = params.segments.map((seg, idx) => {
    const tr = parsed.translations?.find((x) => x.index === idx);
    if (!tr) return seg;
    return {
      ...seg,
      tag: tr.tag ? normalizeTag(tr.tag) : seg.tag,
      translationIndo: tr.translationIndo ? String(tr.translationIndo).trim() : seg.translationIndo,
    };
  });

  const notulen = mapNotulenFromGemini(parsed, params.title, enrichedSegments, {
    location: params.location,
    template: params.template ?? 'umum',
    kopSurat: params.kopSurat,
  });

  return { segments: enrichedSegments, notulen };
}
