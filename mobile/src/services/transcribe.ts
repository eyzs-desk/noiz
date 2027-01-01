import {
  buildOfflineNotulen,
  classifySentence,
  glossToIndoBaku,
  MANDATORY_DICTIONARY,
  type MeetingRecord,
  type TranscriptSegment,
} from '@noiz/shared';
import {
  summarizeTranscriptWithGemini,
  transcribeAndSummarizeWithGemini,
} from './gemini';

const GROQ_WHISPER_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

export interface ProcessMeetingResult {
  mode: 'gemini-audio' | 'gemini-summary' | 'live-stt' | 'groq-direct' | 'backend-api' | 'empty-draft';
  segments: TranscriptSegment[];
  meeting: MeetingRecord;
  notice?: string;
}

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
  preferredEngine?: 'live-stt' | 'gemini-audio' | 'groq-audio';
  geminiApiKey?: string;
  geminiModel?: string;
  groqApiKey?: string;
  apiBaseUrl?: string;
}): Promise<ProcessMeetingResult> {
  const location = params.location || 'Tatap Muka';
  let segments = [...params.liveSegments];
  let mode: ProcessMeetingResult['mode'] = 'live-stt';
  let notice: string | undefined;
  let customNotulen = null;

  // 1) Preferred multimodal Gemini audio mode (transcribe + diarize + summarize + keputusan in ONE call!)
  if (
    (params.preferredEngine === 'gemini-audio' || segments.length === 0) &&
    params.audioUri &&
    params.geminiApiKey?.trim()
  ) {
    try {
      const gem = await transcribeAndSummarizeWithGemini({
        audioUri: params.audioUri,
        apiKey: params.geminiApiKey,
        model: params.geminiModel,
        title: params.title,
        location,
      });
      if (gem.segments.length > 0) {
        segments = gem.segments;
        customNotulen = gem.notulen;
        mode = 'gemini-audio';
      }
    } catch (err) {
      notice = err instanceof Error ? err.message : 'Gagal menghubungi Google Gemini.';
    }
  }

  // 2) Groq Whisper audio fallback
  if (segments.length === 0 && params.audioUri && params.groqApiKey?.trim()) {
    try {
      segments = await transcribeWithGroqDirect(params.audioUri, params.groqApiKey, params.lang);
      mode = 'groq-direct';
    } catch (err) {
      notice = err instanceof Error ? err.message : 'Gagal menghubungi Groq Whisper.';
    }
  }

  // 3) Optional deployed backend API fallback
  if (segments.length === 0 && params.audioUri && params.apiBaseUrl?.trim()) {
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

  // 4) If we captured Live STT (or Groq) segments AND have Gemini key, let Gemini intelligently summarize & extract Keputusan Akhir!
  if (!customNotulen && segments.length > 0 && params.geminiApiKey?.trim()) {
    try {
      const gemSum = await summarizeTranscriptWithGemini({
        title: params.title,
        segments,
        apiKey: params.geminiApiKey,
        model: params.geminiModel,
        location,
      });
      segments = gemSum.segments;
      customNotulen = gemSum.notulen;
      mode = mode === 'live-stt' ? 'gemini-summary' : mode;
    } catch (err) {
      notice = err instanceof Error ? err.message : 'Ringkasan Gemini gagal, memakai ringkasan lokal.';
    }
  }

  if (segments.length === 0) {
    mode = 'empty-draft';
  }

  const notulen =
    customNotulen ?? buildOfflineNotulen(params.title, segments, { location });

  const meeting: MeetingRecord = {
    id: `mtg-${Date.now()}`,
    folderId: params.folderId,
    title: notulen.judul || params.title,
    date: notulen.tanggal,
    duration: params.duration,
    location,
    audioUrl: params.audioUri ?? undefined,
    source:
      mode === 'gemini-audio' || mode === 'gemini-summary' || mode === 'groq-direct' || mode === 'backend-api'
        ? 'online-groq'
        : 'live-stt',
    segments,
    notulen: {
      ...notulen,
      crosschecked: false,
    },
  };

  return { mode, segments, meeting, notice };
}
