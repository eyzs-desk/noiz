import * as FileSystem from 'expo-file-system';
import {
  buildOfflineNotulen,
  classifySentence,
  glossToIndoBaku,
  MANDATORY_DICTIONARY,
  type MeetingRecord,
  type TranscriptSegment,
} from '@noiz/shared';

const API_BASE =
  process.env.EXPO_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://noiz.vercel.app';

export interface TranscribeSyncResult {
  mode: 'online-groq' | 'offline-whisper';
  segments: TranscriptSegment[];
  meeting: MeetingRecord;
}

function loadOptionalModule<T = Record<string, unknown>>(moduleName: string): T | null {
  try {
    const g = globalThis as unknown as {
      __non_webpack_require__?: (m: string) => T;
      require?: (m: string) => T;
    };
    const dynRequire = g.__non_webpack_require__ || g.require;
    if (typeof dynRequire === 'function') {
      return dynRequire(moduleName);
    }
    return null;
  } catch {
    return null;
  }
}

async function checkIsOnline(): Promise<boolean> {
  try {
    const netinfo = loadOptionalModule<{
      fetch?: () => Promise<{ isConnected?: boolean; isInternetReachable?: boolean | null }>;
    }>('@react-native-community/netinfo');
    if (netinfo?.fetch) {
      const state = await netinfo.fetch();
      return Boolean(state.isConnected && state.isInternetReachable !== false);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    await fetch(`${API_BASE}/api/meetings`, { method: 'GET', signal: controller.signal });
    clearTimeout(timeout);
    return true;
  } catch {
    return false;
  }
}

async function runOfflineWhisperCpp(
  audioUri: string | null,
  fallbackSegments: TranscriptSegment[]
): Promise<TranscriptSegment[]> {
  if (!audioUri) return fallbackSegments;
  try {
    const modelPath = `${FileSystem.documentDirectory}models/ggml-base.bin`;
    const info = await FileSystem.getInfoAsync(modelPath);
    if (!info.exists) return fallbackSegments;

    const whisperMod = loadOptionalModule<{
      initWhisper?: (opts: { filePath: string }) => Promise<{
        transcribe: (
          uri: string,
          opts: { language: string; prompt: string }
        ) => { promise: Promise<{ result?: string }> };
      }>;
    }>('whisper.rn');
    if (!whisperMod?.initWhisper) return fallbackSegments;

    const context = await whisperMod.initWhisper({ filePath: modelPath });
    const { promise } = context.transcribe(audioUri, {
      language: 'id',
      prompt: `Rapat campuran Bahasa Indonesia, Jawa Ngoko, dan Jawa Kromo Alus. Kosakata: ${MANDATORY_DICTIONARY.join(', ')}`,
    });
    const result = await promise;
    const rawLines: string[] = String(result?.result || '')
      .split(/\n+|(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (rawLines.length === 0) return fallbackSegments;

    return rawLines.map((line, i) => {
      const cls = classifySentence(line);
      return {
        id: `offline-${Date.now()}-${i}`,
        speakerId: 'speaker-1',
        speaker: 'Pembicara 1',
        timestamp: `00:0${Math.min(i, 9)}:15`,
        text: line,
        tag: cls.tag,
        matchedWords: cls.matchedWords,
        translationIndo: glossToIndoBaku(line),
        verified: false,
      };
    });
  } catch {
    return fallbackSegments;
  }
}

export async function syncAndProcessMeeting(params: {
  title: string;
  location?: string;
  duration: string;
  audioUri: string | null;
  liveSegments: TranscriptSegment[];
}): Promise<TranscribeSyncResult> {
  const online = await checkIsOnline();
  const location = params.location || 'Offline / Tatap Muka';

  if (online) {
    try {
      const formData = new FormData();
      if (params.audioUri) {
        formData.append('audio', {
          uri: params.audioUri,
          name: `noiz-${Date.now()}.m4a`,
          type: 'audio/m4a',
        } as unknown as Blob);
      }
      if (params.liveSegments.length > 0) {
        formData.append('text', params.liveSegments.map((s) => s.text).join('\n'));
      }

      const trRes = await fetch(`${API_BASE}/api/transcribe`, {
        method: 'POST',
        body: formData,
      });
      const trData = await trRes.json();

      if (trData?.ok && Array.isArray(trData.segments) && trData.segments.length > 0) {
        const segmentsToUse =
          params.liveSegments.length > 0 ? params.liveSegments : trData.segments;
        const ntRes = await fetch(`${API_BASE}/api/notulen`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: params.title,
            location,
            duration: params.duration,
            audioUrl: trData.audioUrl,
            segments: segmentsToUse,
          }),
        });
        const ntData = await ntRes.json();
        if (ntData?.ok && ntData?.meeting) {
          return {
            mode: 'online-groq',
            segments: segmentsToUse,
            meeting: {
              ...ntData.meeting,
              notulen: { ...ntData.meeting.notulen, crosschecked: false },
            },
          };
        }
      }
    } catch {
      // fall through cleanly to offline flow
    }
  }

  const offlineSegments = await runOfflineWhisperCpp(params.audioUri, params.liveSegments);
  const segments =
    offlineSegments.length > 0
      ? offlineSegments
      : [
          {
            id: `draft-${Date.now()}`,
            speakerId: 'speaker-1',
            speaker: 'Pembicara 1',
            timestamp: '00:00:00',
            text: '(Audio tersimpan offline. Ketik/tempel hasil transkrip di sini lalu ganti nama pembicara di Mode Crosscheck.)',
            tag: 'INDO' as const,
            matchedWords: [],
            translationIndo: '',
            verified: false,
          },
        ];

  const notulen = buildOfflineNotulen(params.title, segments, { location });
  return {
    mode: 'offline-whisper',
    segments,
    meeting: {
      id: `offline-${Date.now()}`,
      folderId: 'rekaman-audio',
      title: params.title,
      date: notulen.tanggal,
      duration: params.duration,
      location,
      source: 'offline-whisper',
      segments,
      notulen: { ...notulen, crosschecked: false },
    },
  };
}
