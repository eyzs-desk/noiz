import { NextResponse } from 'next/server';
import {
  buildOfflineNotulen,
  classifySentence,
  computeLanguageStats,
  DEFAULT_KOP_SURAT,
  glossToIndoBaku,
  type KopSuratConfig,
  type NotulenSummary,
  type NotulenTemplate,
  type TranscriptSegment,
} from '@noiz/shared';
import { saveMeeting } from '@/lib/db';

export const runtime = 'nodejs';
export const maxDuration = 60;

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';

const TEMPLATE_SYSTEM_HINT: Record<NotulenTemplate, string> = {
  umum: 'Gaya profesional ringkas dan jelas untuk rapat kerja, tim produk, kuliah, atau diskusi umum.',
  komunitas: 'Gaya rapi, kolaboratif, dan ramah untuk kepanitiaan, komunitas, UKM, atau acara.',
  instansi: 'Gaya formal surat resmi pemerintahan, instansi, atau desa yang siap dicetak dengan Kop Surat.',
};

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      id?: string;
      folderId?: string;
      title?: string;
      location?: string;
      duration?: string;
      template?: NotulenTemplate;
      kopSurat?: KopSuratConfig;
      audioUrl?: string;
      transcript?: string;
      segments?: TranscriptSegment[];
      persist?: boolean;
    };

    const template: NotulenTemplate =
      body.template === 'komunitas' || body.template === 'instansi' ? body.template : 'umum';
    const title = body.title?.trim() || 'Notulen Rapat NOIZ';
    const location = body.location?.trim() || 'Online / Tatap Muka';
    const duration = body.duration?.trim() || '00:12:34';
    const kopSurat: KopSuratConfig = body.kopSurat ?? DEFAULT_KOP_SURAT;

    let segments: TranscriptSegment[] = Array.isArray(body.segments) ? body.segments : [];
    if (segments.length === 0 && typeof body.transcript === 'string' && body.transcript.trim()) {
      segments = body.transcript
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, i) => {
          const clean = line.replace(/^\[(KROMO|NGOKO|INDO)\]\s*/i, '');
          const cls = classifySentence(clean);
          return {
            id: `seg-n-${Date.now()}-${i + 1}`,
            speakerId: 'speaker-1',
            speaker: 'Pembicara 1',
            timestamp: `00:0${Math.min(i, 9)}:10`,
            text: clean,
            tag: cls.tag,
            matchedWords: cls.matchedWords,
            translationIndo: glossToIndoBaku(clean),
            verified: false,
          };
        });
    }

    if (segments.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Masukkan field transcript atau segments untuk diringkas.' },
        { status: 400 }
      );
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const geminiModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const groqKey = process.env.GROQ_API_KEY;
    let notulen: NotulenSummary | undefined;
    let provider: 'google-gemini' | 'groq-llama' | 'offline-rules' = 'offline-rules';

    const transcriptFormatted = segments
      .map((s) => `[${s.tag}] ${s.speaker} (${s.timestamp}): ${s.text}`)
      .join('\n');

    if (geminiKey) {
      try {
        const gemRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            geminiModel
          )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `Kamu adalah asisten notulis NOIZ yang fasih Bahasa Indonesia, Jawa Ngoko, dan Jawa Kromo Alus. ${TEMPLATE_SYSTEM_HINT[template]}\n\nJudul: ${title}\nLokasi: ${location}\n\nTranskrip:\n${transcriptFormatted}\n\nKembalikan HANYA JSON valid: {"judul":"string","ringkasan":"string","keputusanAkhir":"string","peserta":["string"],"keputusan":["string"],"todoList":[{"id":"t1","task":"string","owner":"string","due":"string","done":false}]}`,
                    },
                  ],
                },
              ],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        );

        if (gemRes.ok) {
          const gemData = (await gemRes.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const rawJson = gemData.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || '')
            .join('')
            .trim()
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '');
          if (rawJson) {
            const parsed = JSON.parse(rawJson) as Partial<NotulenSummary> & {
              keputusanAkhir?: string;
            };
            const keputusan = Array.isArray(parsed.keputusan) ? [...parsed.keputusan] : [];
            if (parsed.keputusanAkhir?.trim()) {
              keputusan.unshift(`Keputusan Akhir: ${parsed.keputusanAkhir.trim()}`);
            }
            notulen = {
              judul: parsed.judul || title,
              template,
              nomorSurat: template === 'instansi' ? '005 / 001 / 2027' : undefined,
              tanggal: new Date().toLocaleDateString('id-ID', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              }),
              lokasi: location,
              peserta:
                Array.isArray(parsed.peserta) && parsed.peserta.length > 0
                  ? parsed.peserta
                  : Array.from(new Set(segments.map((s) => s.speaker))),
              ringkasan:
                parsed.ringkasan ||
                buildOfflineNotulen(title, segments, { location, template, kopSurat }).ringkasan,
              keputusan,
              todoList: Array.isArray(parsed.todoList) ? parsed.todoList : [],
              statistikBahasa: computeLanguageStats(segments),
              kopSurat,
            };
            provider = 'google-gemini';
          }
        }
      } catch (gemErr) {
        console.warn('[/api/notulen] Gemini fallback:', gemErr);
      }
    }

    if (!notulen && groqKey) {
      try {

        const llmRes = await fetch(GROQ_CHAT_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${groqKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            temperature: 0.2,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content: `Kamu adalah asisten notulis serbaguna NOIZ. ${TEMPLATE_SYSTEM_HINT[template]} Ubah transkrip rapat campuran Bahasa Indonesia, Jawa Ngoko, dan Jawa Kromo Alus menjadi Bahasa Indonesia baku dan kembalikan JSON valid dengan field: judul (string), ringkasan (string), peserta (string[]), keputusan (string[]), todoList (array of {id, task, owner, due, done}).`,
              },
              {
                role: 'user',
                content: `Judul rapat: ${title}\nLokasi: ${location}\nMode template: ${template}\n\nTranskrip:\n${transcriptFormatted}`,
              },
            ],
          }),
        });

        if (llmRes.ok) {
          const completion = (await llmRes.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const rawJson = completion.choices?.[0]?.message?.content;
          if (rawJson) {
            const parsed = JSON.parse(rawJson) as Partial<NotulenSummary>;
            notulen = {
              judul: parsed.judul || title,
              template,
              nomorSurat: template === 'instansi' ? '005 / 001 / 2027' : undefined,
              tanggal: new Date().toLocaleDateString('id-ID', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              }),
              lokasi: location,
              peserta:
                Array.isArray(parsed.peserta) && parsed.peserta.length > 0
                  ? parsed.peserta
                  : Array.from(new Set(segments.map((s) => s.speaker))),
              ringkasan:
                parsed.ringkasan ||
                buildOfflineNotulen(title, segments, { location, template, kopSurat }).ringkasan,
              keputusan: Array.isArray(parsed.keputusan) ? parsed.keputusan : [],
              todoList: Array.isArray(parsed.todoList) ? parsed.todoList : [],
              statistikBahasa: computeLanguageStats(segments),
              kopSurat,
            };
            provider = 'groq-llama';
          } else {
            notulen = buildOfflineNotulen(title, segments, { location, template, kopSurat });
          }
        } else {
          notulen = buildOfflineNotulen(title, segments, { location, template, kopSurat });
        }
      } catch (llmErr) {
        console.warn('[/api/notulen] Groq LLM fallback to offline rules:', llmErr);
        notulen = buildOfflineNotulen(title, segments, { location, template, kopSurat });
      }
    }

    if (!notulen) {
      notulen = buildOfflineNotulen(title, segments, { location, template, kopSurat });
    }

    const meetingRecord = {
      id: body.id || `rapat-${Date.now()}`,
      folderId: body.folderId || 'kerja-kantor',
      title: notulen.judul,
      date: notulen.tanggal,
      duration,
      location,
      audioUrl: body.audioUrl,
      source:
        provider === 'google-gemini' || provider === 'groq-llama'
          ? ('online-groq' as const)
          : ('offline-whisper' as const),
      segments,
      notulen,
    };

    if (body.persist !== false) {
      await saveMeeting(meetingRecord);
    }

    return NextResponse.json({
      ok: true,
      provider,
      notulen,
      meeting: meetingRecord,
    });
  } catch (error) {
    console.error('[/api/notulen] error:', error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'Notulen generation error' },
      { status: 500 }
    );
  }
}
