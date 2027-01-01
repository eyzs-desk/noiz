import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import {
  classifySentence,
  glossToIndoBaku,
  MANDATORY_DICTIONARY,
  tagTranscriptText,
  type TranscriptSegment,
} from '@noiz/shared';

export const runtime = 'nodejs';
export const maxDuration = 60;

const GROQ_WHISPER_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get('content-type') || '';
    const groqKey = process.env.GROQ_API_KEY;
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN;

    let audioUrl: string | null = null;
    let rawText = '';
    let provider: 'groq-whisper' | 'text-classifier' | 'no-stt-configured' = 'no-stt-configured';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const audioFile = formData.get('audio') as File | null;
      const providedText = formData.get('text');

      if (audioFile && audioFile.size > 0) {
        if (blobToken) {
          try {
            const safeName = `rapat-${Date.now()}-${audioFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
            const uploaded = await put(safeName, audioFile, {
              access: 'public',
              token: blobToken,
            });
            audioUrl = uploaded.url;
          } catch (blobErr) {
            console.warn('[NOIZ blob] Upload skipped:', blobErr);
          }
        }

        if (groqKey) {
          const groqForm = new FormData();
          groqForm.append('file', audioFile, audioFile.name || 'recording.webm');
          groqForm.append('model', 'whisper-large-v3-turbo');
          groqForm.append('language', 'id');
          groqForm.append('response_format', 'verbose_json');
          groqForm.append(
            'prompt',
            `Rapat atau diskusi dalam campuran Bahasa Indonesia, Jawa Ngoko, dan Jawa Kromo Alus. Kosakata umum: ${MANDATORY_DICTIONARY.join(', ')}.`
          );

          const groqRes = await fetch(GROQ_WHISPER_URL, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${groqKey}`,
            },
            body: groqForm,
          });

          if (!groqRes.ok) {
            const errBody = await groqRes.text();
            throw new Error(`Groq Whisper failed (${groqRes.status}): ${errBody}`);
          }

          const data = (await groqRes.json()) as { text?: string };
          rawText = data.text ?? '';
          provider = 'groq-whisper';
        } else if (typeof providedText === 'string' && providedText.trim()) {
          rawText = providedText.trim();
          provider = 'text-classifier';
        } else {
          // Honest empty response instead of returning fake demo text as user speech!
          rawText = '';
          provider = 'no-stt-configured';
        }
      } else if (typeof providedText === 'string' && providedText.trim()) {
        rawText = providedText.trim();
        provider = 'text-classifier';
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as { text?: string; lines?: string[] };
      if (Array.isArray(body.lines) && body.lines.length > 0) {
        rawText = body.lines.join('\n');
        provider = 'text-classifier';
      } else if (typeof body.text === 'string' && body.text.trim()) {
        rawText = body.text.trim();
        provider = 'text-classifier';
      }
    }

    const tagged = rawText ? tagTranscriptText(rawText) : [];
    const segments: TranscriptSegment[] = tagged.map((item, idx) => {
      const cls = classifySentence(item.text);
      const mins = Math.floor((idx * 25) / 60);
      const secs = (idx * 25) % 60;
      return {
        id: `seg-${Date.now()}-${idx + 1}`,
        speakerId: 'speaker-1',
        speaker: 'Pembicara 1',
        timestamp: `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
        text: item.text,
        tag: cls.tag,
        matchedWords: cls.matchedWords,
        translationIndo: glossToIndoBaku(item.text),
        verified: false,
      };
    });

    const taggedTranscript = tagged.map((t) => t.formattedLine).join('\n');

    return NextResponse.json({
      ok: true,
      provider,
      message:
        provider === 'no-stt-configured' && !rawText
          ? 'Audio diterima, namun GROQ_API_KEY belum diset di server. Gunakan live transkrip browser atau tambahkan GROQ_API_KEY.'
          : undefined,
      languagesSupported: ['id-ID', 'jv-ID-ngoko', 'jv-ID-kromo'],
      audioUrl,
      rawText,
      transcript: taggedTranscript,
      segments,
      counts: {
        KROMO: segments.filter((s) => s.tag === 'KROMO').length,
        NGOKO: segments.filter((s) => s.tag === 'NGOKO').length,
        INDO: segments.filter((s) => s.tag === 'INDO').length,
      },
    });
  } catch (error) {
    console.error('[/api/transcribe] error:', error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'Transcription error' },
      { status: 500 }
    );
  }
}
