'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Mic,
  Pause,
  Play,
  Square,
  Plus,
  Wifi,
  WifiOff,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import {
  classifySentence,
  getInitials,
  getSpeakerColor,
  glossToIndoBaku,
  LANG_META,
  type NotulenTemplate,
  type TranscriptSegment,
} from '@noiz/shared';
import { InitialBadge } from '@/components/InitialBadge';

type RecordPhase = 'idle' | 'recording' | 'paused';

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function formatTimer(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export default function RecordingPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [template, setTemplate] = useState<NotulenTemplate>('umum');
  const [phase, setPhase] = useState<RecordPhase>('idle');
  const [isOnline, setIsOnline] = useState(true);
  const [seconds, setSeconds] = useState(0); // Always starts fresh at 00:00:00!
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: 34 }, () => 12));

  // Initial-based anonymous speaker slots (renamed later in Crosscheck mode)
  const [speakers, setSpeakers] = useState<Array<{ id: string; label: string }>>([
    { id: 'speaker-1', label: 'Pembicara 1' },
    { id: 'speaker-2', label: 'Pembicara 2' },
  ]);
  const [activeSpeakerId, setActiveSpeakerId] = useState('speaker-1');

  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [interimText, setInterimText] = useState('');
  const [sttStatus, setSttStatus] = useState<'ready' | 'listening' | 'unsupported' | 'denied'>('ready');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualLine, setManualLine] = useState('');
  const [processing, setProcessing] = useState(false);

  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const phaseRef = useRef<RecordPhase>('idle');
  const activeSpeakerRef = useRef(activeSpeakerId);
  const speakersRef = useRef(speakers);
  const secondsRef = useRef(seconds);

  phaseRef.current = phase;
  activeSpeakerRef.current = activeSpeakerId;
  speakersRef.current = speakers;
  secondsRef.current = seconds;

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const goOn = () => setIsOnline(true);
    const goOff = () => setIsOnline(false);
    window.addEventListener('online', goOn);
    window.addEventListener('offline', goOff);
    if (!getSpeechRecognitionCtor()) {
      setSttStatus('unsupported');
    }
    return () => {
      window.removeEventListener('online', goOn);
      window.removeEventListener('offline', goOff);
      cleanupAudio();
    };
  }, []);

  const cleanupAudio = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
  };

  // Timer counts strictly while recording (starts at 00:00:00)
  useEffect(() => {
    if (phase !== 'recording') return;
    const t = setInterval(() => setSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  // Real microphone waveform animation
  useEffect(() => {
    if (phase !== 'recording') {
      setBars(Array.from({ length: 34 }, () => 12));
      return;
    }
    const id = setInterval(() => {
      if (analyserRef.current) {
        const arr = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(arr);
        setBars(
          Array.from({ length: 34 }, (_, i) => {
            const v = arr[i % arr.length] || 0;
            return Math.max(10, Math.min(96, Math.round((v / 255) * 115) + 10));
          })
        );
      } else {
        const t = Date.now() / 240;
        setBars(
          Array.from({ length: 34 }, (_, i) => {
            const center = 1 - Math.abs(i - 17) / 18;
            return Math.max(10, Math.round(12 + center * Math.abs(Math.sin(t + i * 0.45)) * 42));
          })
        );
      }
    }, 85);
    return () => clearInterval(id);
  }, [phase]);

  const appendSegment = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const speakerObj =
      speakersRef.current.find((s) => s.id === activeSpeakerRef.current) ??
      speakersRef.current[0] ?? { id: 'speaker-1', label: 'Pembicara 1' };
    const cls = classifySentence(clean);
    setSegments((prev) => [
      ...prev,
      {
        id: `seg-${Date.now()}-${prev.length + 1}`,
        speakerId: speakerObj.id,
        speaker: speakerObj.label,
        timestamp: formatTimer(secondsRef.current),
        text: clean,
        tag: cls.tag,
        matchedWords: cls.matchedWords,
        translationIndo: glossToIndoBaku(clean),
        verified: false,
      },
    ]);
  };

  const startLiveSpeechRecognition = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSttStatus('unsupported');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'id-ID';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event) => {
        let liveInterim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            appendSegment(chunk);
          } else {
            liveInterim += chunk;
          }
        }
        setInterimText(liveInterim.trim());
      };
      rec.onerror = (ev) => {
        if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
          setSttStatus('denied');
          setErrorMsg('Izin mikrofon untuk transkrip live ditolak oleh browser.');
        }
      };
      rec.onend = () => {
        setInterimText('');
        // Automatically keep listening across Chrome's silence timeout while recording
        if (phaseRef.current === 'recording') {
          try {
            rec.start();
          } catch {
            // ignore rapid restart errors
          }
        }
      };
      rec.start();
      recognitionRef.current = rec;
      setSttStatus('listening');
    } catch {
      setSttStatus('unsupported');
    }
  };

  const handleStart = async () => {
    setErrorMsg(null);
    chunksRef.current = [];

    if (phase === 'paused') {
      setPhase('recording');
      if (recorderRef.current?.state === 'paused') {
        recorderRef.current.resume();
      }
      startLiveSpeechRecognition();
      return;
    }

    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const audioCtx = new AudioContext();
        audioCtxRef.current = audioCtx;
        const src = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        analyserRef.current = analyser;

        if (typeof MediaRecorder !== 'undefined') {
          const recorder = new MediaRecorder(stream);
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) chunksRef.current.push(ev.data);
          };
          recorder.start(1000);
          recorderRef.current = recorder;
        }
      }
    } catch {
      setErrorMsg('Izin mikrofon belum aktif. Kamu tetap bisa mengetik catatan manual atau izinkan mikrofon di browser.');
      setSttStatus('denied');
    }

    setPhase('recording');
    startLiveSpeechRecognition();
  };

  const handlePause = () => {
    setPhase('paused');
    setInterimText('');
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.pause();
    }
  };

  const handleAddSpeaker = () => {
    const nextNum = speakers.length + 1;
    const next = { id: `speaker-${nextNum}`, label: `Pembicara ${nextNum}` };
    setSpeakers((prev) => [...prev, next]);
    setActiveSpeakerId(next.id);
  };

  const addManualNote = () => {
    if (!manualLine.trim()) return;
    appendSegment(manualLine);
    setManualLine('');
  };

  const handleStopAndOlah = async () => {
    setPhase('paused');
    setInterimText('');
    setProcessing(true);

    let audioBlob: Blob | null = null;
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }

    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        const r = recorderRef.current!;
        r.onstop = () => resolve();
        r.stop();
      });
      if (chunksRef.current.length > 0) {
        audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
      }
    }
    cleanupAudio();

    let finalSegments = [...segments];
    // If browser live STT captured nothing but we DO have recorded audio, try /api/transcribe (Groq Whisper)
    if (finalSegments.length === 0 && audioBlob && isOnline) {
      try {
        const form = new FormData();
        form.append('audio', audioBlob, `noiz-${Date.now()}.webm`);
        const trRes = await fetch('/api/transcribe', { method: 'POST', body: form });
        const trData = await trRes.json();
        if (trData?.ok && Array.isArray(trData.segments) && trData.segments.length > 0) {
          finalSegments = trData.segments;
        }
      } catch {
        // handled cleanly below
      }
    }

    if (finalSegments.length === 0) {
      setProcessing(false);
      setPhase('idle');
      setErrorMsg(
        'Belum ada ucapan yang tertranskrip. Coba bicara lebih dekat ke mikrofon (Chrome/Edge mendukung transkrip live), atau ketik catatan singkat di kolom bawah lalu tekan Tambah.'
      );
      return;
    }

    try {
      const res = await fetch('/api/notulen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || 'Notulen Rapat Baru',
          location: location.trim() || 'Online / Tatap Muka',
          template,
          duration: formatTimer(seconds),
          segments: finalSegments,
        }),
      });
      const data = await res.json();
      if (data?.ok && data?.meeting) {
        sessionStorage.setItem('noiz_last_meeting', JSON.stringify(data.meeting));
      }
    } catch {
      // Save raw segments locally so Crosscheck still opens!
      sessionStorage.setItem(
        'noiz_last_meeting',
        JSON.stringify({
          id: `local-${Date.now()}`,
          folderId: 'kerja-kantor',
          title: title.trim() || 'Notulen Rapat Baru',
          date: new Date().toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
          duration: formatTimer(seconds),
          location: location.trim() || 'Online / Tatap Muka',
          source: 'live-stt',
          segments: finalSegments,
          notulen: {
            judul: title.trim() || 'Notulen Rapat Baru',
            template,
            tanggal: new Date().toLocaleDateString('id-ID'),
            lokasi: location.trim() || 'Online / Tatap Muka',
            peserta: Array.from(new Set(finalSegments.map((s) => s.speaker))),
            ringkasan: 'Menunggu finalisasi setelah Mode Crosscheck.',
            keputusan: [],
            todoList: [],
            statistikBahasa: {
              KROMO: finalSegments.filter((s) => s.tag === 'KROMO').length,
              NGOKO: finalSegments.filter((s) => s.tag === 'NGOKO').length,
              INDO: finalSegments.filter((s) => s.tag === 'INDO').length,
            },
            crosschecked: false,
          },
        })
      );
    } finally {
      setProcessing(false);
      // Always land straight on Crosscheck tab so user can replace P1/P2 with real names!
      router.push('/result?tab=crosscheck');
    }
  };

  return (
    <main className="bg-dark-studio flex min-h-screen flex-col text-white">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 pb-10 pt-6 sm:px-8">
        {/* Top bar */}
        <header className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Kembali"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-bold">
            <span
              className={`h-2 w-2 rounded-full ${
                phase === 'recording'
                  ? 'animate-pulse bg-[#FF5E78]'
                  : phase === 'paused'
                  ? 'bg-[#FFE66D]'
                  : 'bg-[#6BCB77]'
              }`}
            />
            {phase === 'idle'
              ? 'Siap Rekam'
              : phase === 'recording'
              ? sttStatus === 'listening'
                ? 'Live Transkrip Aktif'
                : 'Merekam Audio'
              : 'Dijeda'}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold">
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-[#6BCB77]" />
                Online
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-[#FFE66D]" />
                Offline
              </>
            )}
          </div>
        </header>

        {/* Editable Metadata */}
        <section className="mt-5 rounded-3xl border border-white/10 bg-white/[0.04] p-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul rapat (opsional, bisa diisi nanti)"
              aria-label="Judul rapat"
              className="rounded-2xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold text-white outline-none placeholder:text-white/35 focus:border-[#52B788]"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Lokasi / link meeting (opsional)"
              aria-label="Lokasi rapat"
              className="rounded-2xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-white outline-none placeholder:text-white/35 focus:border-[#52B788]"
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-white/45">
              Format:
            </span>
            {(
              [
                { id: 'umum', label: 'Umum / Kerja' },
                { id: 'komunitas', label: 'Komunitas' },
                { id: 'instansi', label: 'Instansi / Kop Surat' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTemplate(opt.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                  template === opt.id
                    ? 'bg-[#FFE66D] text-[#2B2300]'
                    : 'bg-white/10 text-white/65 hover:bg-white/15'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Timer (strictly 00:00:00 on start) + Waveform */}
        <section className="mt-6 flex flex-col items-center text-center">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-[#52B788]">
            {phase === 'idle' ? 'Tekan Mulai Rekam untuk Memulai' : 'NOIZ • Merekam'}
          </p>
          <div className="mt-1.5 font-mono text-[50px] font-extrabold tracking-tight text-white tabular-nums sm:text-[62px]">
            {formatTimer(seconds)}
          </div>

          <div
            aria-label="Animasi gelombang suara"
            className="mt-4 flex h-24 w-full items-center justify-center gap-1.5 rounded-3xl border border-[#2D6A4F]/40 bg-[#0F1713] px-5 shadow-[0_0_50px_-10px_rgba(45,106,79,0.45)] sm:gap-2"
          >
            {bars.map((height, i) => (
              <div
                key={i}
                className="w-1.5 rounded-full transition-all duration-100 sm:w-2"
                style={{
                  height: `${phase === 'recording' ? height : 12}%`,
                  background: i % 3 === 0 ? '#52B788' : i % 2 === 0 ? '#2D6A4F' : '#40916C',
                }}
              />
            ))}
          </div>

          {/* Active speaker switcher (P1 / P2 / +) */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[11px] font-semibold text-white/50">Pembicara aktif:</span>
            {speakers.map((sp) => {
              const isOn = activeSpeakerId === sp.id;
              const col = getSpeakerColor(sp.id);
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setActiveSpeakerId(sp.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold transition ${
                    isOn ? 'ring-2 ring-white scale-105' : 'opacity-65 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: col.bg, color: col.text }}
                >
                  {getInitials(sp.label)}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleAddSpeaker}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20"
              aria-label="Tambah pembicara baru"
              title="Tambah pembicara (P3, P4, dst.)"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-white/45">
            Belum tahu namanya? Pakai inisial dulu — nanti ganti nama asli di Mode Crosscheck.
          </p>
        </section>

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#FFE66D]/30 bg-[#FFE66D]/10 px-4 py-3 text-xs font-medium text-[#FFE66D]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Live Transcript Stream (EMPTY until user speaks or adds note) */}
        <section className="mt-5 flex-1 space-y-3 overflow-y-auto">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-lg font-bold text-white/90">Live Transkrip</h2>
            <span className="text-xs font-semibold text-white/45">{segments.length} segmen</span>
          </div>

          {segments.length === 0 && !interimText && (
            <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-5 py-7 text-center">
              <p className="text-sm font-bold text-white/75">
                {phase === 'idle'
                  ? 'Belum ada rekaman.'
                  : sttStatus === 'listening'
                  ? 'Silakan bicara — kata-katamu akan muncul otomatis di sini...'
                  : 'Merekam audio. Gunakan kolom di bawah jika ingin menambah catatan cepat.'}
              </p>
              <p className="mt-1 text-xs text-white/45">
                {sttStatus === 'unsupported'
                  ? 'Browser ini belum mendukung Web Speech API live. Audio tetap direkam & bisa dikirim ke Groq Whisper saat Stop & Olah.'
                  : 'Deteksi otomatis: [KROMO] pink • [NGOKO] kuning • [INDO] oranye.'}
              </p>
            </div>
          )}

          {segments.map((seg) => {
            const meta = LANG_META[seg.tag];
            return (
              <div
                key={seg.id}
                className="flex items-start gap-3 rounded-3xl border border-white/10 p-4 transition"
                style={{ backgroundColor: `${meta.color}14` }}
              >
                <InitialBadge name={seg.speaker} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-white">{seg.speaker}</span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-extrabold"
                        style={{ backgroundColor: meta.color, color: meta.textColor }}
                      >
                        [{seg.tag}]
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-white/45">{seg.timestamp}</span>
                  </div>
                  <p className="mt-1 text-[14px] font-semibold leading-relaxed" style={{ color: meta.color }}>
                    {seg.text}
                  </p>
                </div>
              </div>
            );
          })}

          {interimText && (
            <div className="rounded-3xl border border-[#52B788]/40 bg-[#52B788]/10 px-4 py-3 text-sm font-medium italic text-[#A7F3D0]">
              {interimText}...
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={manualLine}
              onChange={(e) => setManualLine(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addManualNote()}
              placeholder="Tambah catatan cepat / uji kalimat..."
              className="flex-1 rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-medium text-white outline-none placeholder:text-white/40 focus:border-[#6BCB77]"
            />
            <button
              type="button"
              onClick={addManualNote}
              className="rounded-full bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/25"
            >
              Tambah
            </button>
          </div>
        </section>

        {/* Controls */}
        <footer className="mt-6 flex items-center gap-3">
          {phase === 'idle' ? (
            <button
              type="button"
              onClick={handleStart}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#6BCB77] py-4 text-base font-extrabold text-[#0C2B14] shadow-lg transition hover:brightness-105 active:scale-[0.98]"
            >
              <Mic className="h-5 w-5" />
              Mulai Rekam
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={phase === 'recording' ? handlePause : handleStart}
                className="flex flex-1 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 py-4 text-sm font-extrabold text-white transition hover:bg-white/20 active:scale-[0.98]"
              >
                {phase === 'recording' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {phase === 'recording' ? 'Pause' : 'Lanjut'}
              </button>

              <button
                type="button"
                onClick={handleStopAndOlah}
                disabled={processing}
                className="flex flex-[1.5] items-center justify-center gap-2 rounded-full bg-[#FF6B9D] py-4 text-sm font-extrabold text-[#2B0D17] shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
              >
                {processing ? (
                  <>
                    <Sparkles className="h-4 w-4 animate-spin" />
                    Mengolah...
                  </>
                ) : (
                  <>
                    <Square className="h-4 w-4 fill-current" />
                    Stop &amp; Crosscheck
                  </>
                )}
              </button>
            </>
          )}
        </footer>
      </div>
    </main>
  );
}
