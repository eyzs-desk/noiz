import {
  buildOfflineNotulen,
  classifySentence,
  glossToIndoBaku,
  MANDATORY_DICTIONARY,
  type MeetingRecord,
  type TranscriptSegment,
} from '@noiz/shared';

const GROQ_WHISPER_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

export interface ProcessMeetingResult {
  mode: 'live-stt' | 'groq-direct' | 'backend-api' | 'empty-draft';
  segments: TranscriptSegment[];
  meeting: MeetingRecord;
  notice?: string;
}

/**
 * Direct Groq Whisper upload straight from the Android phone (no Vercel backend required!).
 */
async function transcribeWithGroqDirect(
  audioUri: string,
  groqApiKey: string,
  lang: 'id-ID' | 'jv-ID'
): Promise<TranscriptSegment[]> {
  const form = new FormData();
  form.append('file', {
    uri: audioUri,
    name: `noiz-${Date.now()}.m4a`,
    type: 'audio/m4a',
  } as unknown as Blob);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('language', lang === 'jv-ID' ? 'jw' : 'id');
  form.append('response_format', 'verbose_json');
  form.append(
    'prompt',
    `Rapat atau diskusi dalam campuran Bahasa Indonesia, Jawa Ngoko, dan Jawa Kromo Alus. Kosakata: ${MANDATORY_DICTIONARY.join(', ')}.`
  );

  const res = await fetch(GROQ_WHISPER_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${groqApiKey.trim()}` },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq Whisper (${res.status}): ${errText.slice(0, 120)}`);
  }

  const data = (await res.json()) as {
    text?: string;
    segments?: Array<{ start?: number; text?: string }>;
  };

  if (Array.isArray(data.segments) && data.segments.length > 0) {
    let speakerNum = 1;
    let prevEnd = 0;
    return data.segments
      .map((seg, i) => {
        const clean = (seg.text ?? '').trim();
        if (!clean) return null;
        const startSec = Math.max(0, Math.round(seg.start ?? 0));
        // Heuristic pause-based speaker change hint (user can refine in Crosscheck)
        if (i > 0 && startSec - prevEnd >= 3) {
          speakerNum = speakerNum === 1 ? 2 : 1;
        }
        prevEnd = startSec + 2;
        const cls = classifySentence(clean);
        const h = Math.floor(startSec / 3600);
        const m = Math.floor((startSec % 3600) / 60);
        const s = startSec % 60;
        return {
          id: `groq-${Date.now()}-${i}`,
          speakerId: `speaker-${speakerNum}`,
          speaker: `Pembicara ${speakerNum}`,
          timestamp: [h, m, s].map((v) => String(v).padStart(2, '0')).join(':'),
          text: clean,
          tag: cls.tag,
          matchedWords: cls.matchedWords,
          translationIndo: glossToIndoBaku(clean),
          verified: false,
        } as TranscriptSegment;
      })
      .filter((x): x is TranscriptSegment => Boolean(x));
  }

  const rawLines = (data.text ?? '')
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return rawLines.map((line, i) => {
    const cls = classifySentence(line);
    const sec = i * 8;
    return {
      id: `groq-${Date.now()}-${i}`,
      speakerId: 'speaker-1',
      speaker: 'Pembicara 1',
      timestamp: `00:${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`,
      text: line,
      tag: cls.tag,
      matchedWords: cls.matchedWords,
      translationIndo: glossToIndoBaku(line),
      verified: false,
    };
  });
}

export async function processRecordedMeeting(params: {
  folderId: string;
  title: string;
  location?: string;
  duration: string;
  audioUri: string | null;
  liveSegments: TranscriptSegment[];
  lang: 'id-ID' | 'jv-ID';
  groqApiKey?: string;
  apiBaseUrl?: string;
}): Promise<ProcessMeetingResult> {
  const location = params.location || 'Tatap Muka / Offline';
  let segments = [...params.liveSegments];
  let mode: ProcessMeetingResult['mode'] = 'live-stt';
  let notice: string | undefined;

  // If we recorded audio without live STT lines, transcribe via Groq direct OR custom backend API
  if (segments.length === 0 && params.audioUri) {
    if (params.groqApiKey?.trim()) {
      try {
        segments = await transcribeWithGroqDirect(params.audioUri, params.groqApiKey, params.lang);
        mode = 'groq-direct';
      } catch (err) {
        notice = err instanceof Error ? err.message : 'Gagal menghubungi Groq Whisper.';
      }
    } else if (params.apiBaseUrl?.trim()) {
      try {
        const form = new FormData();
        form.append('audio', {
          uri: params.audioUri,
          name: `noiz-${Date.now()}.m4a`,
          type: 'audio/m4a',
        } as unknown as Blob);
        const res = await fetch(`${params.apiBaseUrl.replace(/\/$/, '')}/api/transcribe`, {
          method: 'POST',
          body: form,
        });
        const data = await res.json();
        if (data?.ok && Array.isArray(data.segments) && data.segments.length > 0) {
          segments = data.segments;
          mode = 'backend-api';
        }
      } catch {
        notice = 'Server transkrip tidak dapat dijangkau.';
      }
    }
  }

  if (segments.length === 0) {
    mode = 'empty-draft';
  }

  const notulen = buildOfflineNotulen(params.title, segments, { location });
  const meeting: MeetingRecord = {
    id: `mtg-${Date.now()}`,
    folderId: params.folderId,
    title: params.title,
    date: notulen.tanggal,
    duration: params.duration,
    location,
    audioUrl: params.audioUri ?? undefined,
    source: mode === 'groq-direct' || mode === 'backend-api' ? 'online-groq' : 'live-stt',
    segments,
    notulen: {
      ...notulen,
      crosschecked: false,
    },
  };

  return { mode, segments, meeting, notice };
}
