'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pause, Play, Square, Wifi, WifiOff, Sparkles, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { classifySentence, LANG_META, type NotulenTemplate, type TranscriptSegment } from '@noiz/shared';

const LIVE_DEMO_SCRIPT: Array<{ speaker: string; avatarKey: TranscriptSegment['avatarKey']; text: string }> = [
  {
    speaker: 'Mbah Roo',
    avatarKey: 'mbah-roo',
    text: 'Kulo nyuwun tulung panjenengan sedoyo saged ngecek draf proposal klien dinten niki, matur nuwun.',
  },
  {
    speaker: 'Jordan',
    avatarKey: 'jordan',
    text: 'Rek, arek-arek desain wes siap revisi landing page. Piye aset fotone, durung di-upload ta?',
  },
  {
    speaker: 'Dennis',
    avatarKey: 'dennis',
    text: 'Berdasarkan timeline Q1 2027, uji coba beta dimulai hari Sabtu pukul 09.00 WIB.',
  },
  {
    speaker: 'Molly',
    avatarKey: 'molly',
    text: 'Cak, engko link notulen tak kirim nang grup WA! Kon ojo lali lapo wae checklist rilis.',
  },
];

function formatTimer(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export default function RecordingPage() {
  const router = useRouter();
  const [title, setTitle] = useState('Kickoff Proyek & Jadwal Rilis Q1 2027');
  const [location, setLocation] = useState('Ruang Meeting / Google Meet');
  const [template, setTemplate] = useState<NotulenTemplate>('umum');
  const [isRecording, setIsRecording] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [seconds, setSeconds] = useState(754);
  const [bars, setBars] = useState<number[]>(() =>
    Array.from({ length: 34 }, (_, i) => 18 + Math.round(Math.abs(Math.sin(i * 0.55)) * 68))
  );
  const [segments, setSegments] = useState<TranscriptSegment[]>(() =>
    LIVE_DEMO_SCRIPT.slice(0, 3).map((item, idx) => {
      const cls = classifySentence(item.text);
      return {
        id: `live-${idx + 1}`,
        speaker: item.speaker,
        avatarKey: item.avatarKey,
        timestamp: `00:${String(idx * 4 + 1).padStart(2, '0')}:12`,
        text: item.text,
        tag: cls.tag,
        matchedWords: cls.matchedWords,
      };
    })
  );
  const [customLine, setCustomLine] = useState('');
  const [processing, setProcessing] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const goOn = () => setIsOnline(true);
    const goOff = () => setIsOnline(false);
    window.addEventListener('online', goOn);
    window.addEventListener('offline', goOff);
    return () => {
      window.removeEventListener('online', goOn);
      window.removeEventListener('offline', goOff);
    };
  }, []);

  useEffect(() => {
    let audioCtx: AudioContext | null = null;
    async function tryStartMic() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        audioCtx = new AudioContext();
        const src = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        analyserRef.current = analyser;
        setMicActive(true);
      } catch {
        setMicActive(false);
      }
    }
    tryStartMic();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtx?.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!isRecording || isPaused) return;
    const t = setInterval(() => setSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(t);
  }, [isRecording, isPaused]);

  useEffect(() => {
    if (isPaused || !isRecording) return;
    const id = setInterval(() => {
      if (analyserRef.current) {
        const arr = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(arr);
        setBars(
          Array.from({ length: 34 }, (_, i) => {
            const v = arr[i % arr.length] || 0;
            return Math.max(12, Math.min(96, Math.round((v / 255) * 95) + 12));
          })
        );
      } else {
        const t = Date.now() / 220;
        setBars(
          Array.from({ length: 34 }, (_, i) => {
            const center = 1 - Math.abs(i - 17) / 18;
            const wave = Math.abs(Math.sin(t + i * 0.48)) * 0.7 + Math.abs(Math.cos(t * 0.7 - i * 0.3)) * 0.3;
            return Math.max(10, Math.round(14 + center * wave * 82));
          })
        );
      }
    }, 95);
    return () => clearInterval(id);
  }, [isPaused, isRecording]);

  useEffect(() => {
    const id = setTimeout(() => {
      setSegments((prev) => {
        if (prev.length >= 4) return prev;
        const item = LIVE_DEMO_SCRIPT[3];
        const cls = classifySentence(item.text);
        return [
          ...prev,
          {
            id: 'live-4',
            speaker: item.speaker,
            avatarKey: item.avatarKey,
            timestamp: '00:12:34',
            text: item.text,
            tag: cls.tag,
            matchedWords: cls.matchedWords,
          },
        ];
      });
    }, 2600);
    return () => clearTimeout(id);
  }, []);

  const addLiveSentence = () => {
    const clean = customLine.trim();
    if (!clean) return;
    const cls = classifySentence(clean);
    setSegments((prev) => [
      ...prev,
      {
        id: `live-user-${Date.now()}`,
        speaker: 'Peserta',
        avatarKey: 'jordan',
        timestamp: formatTimer(seconds),
        text: clean,
        tag: cls.tag,
        matchedWords: cls.matchedWords,
      },
    ]);
    setCustomLine('');
  };

  const handleStopAndOlah = async () => {
    setIsRecording(false);
    setProcessing(true);
    try {
      const res = await fetch('/api/notulen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || 'Notulen Rapat NOIZ',
          location: location.trim() || 'Online / Tatap Muka',
          template,
          duration: formatTimer(seconds),
          segments,
        }),
      });
      const data = await res.json();
      if (data?.ok && data?.meeting) {
        sessionStorage.setItem('noiz_last_meeting', JSON.stringify(data.meeting));
      }
    } catch {
      // Offline fallback still navigates to Result
    } finally {
      setProcessing(false);
      router.push('/result?from=recording');
    }
  };

  return (
    <main className="bg-dark-studio flex min-h-screen flex-col text-white">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 pb-10 pt-6 sm:px-8">
        {/* Top Bar */}
        <header className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Kembali"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-bold">
            <span className={`h-2 w-2 rounded-full ${isPaused ? 'bg-[#FFE66D]' : 'animate-pulse bg-[#FF5E78]'}`} />
            {isPaused ? 'Dijeda' : micActive ? 'Mic Aktif' : 'Live Monitor'}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold">
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-[#6BCB77]" />
                Groq
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-[#FFE66D]" />
                Offline
              </>
            )}
          </div>
        </header>

        {/* Editable Meeting Metadata + Mode Selector */}
        <section className="mt-5 rounded-3xl border border-white/10 bg-white/[0.04] p-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul rapat..."
              aria-label="Judul rapat"
              className="rounded-2xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold text-white outline-none placeholder:text-white/35 focus:border-[#52B788]"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Lokasi / link meeting..."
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

        {/* Center Timer & Animated Green #2D6A4F Waveform */}
        <section className="mt-6 flex flex-col items-center text-center">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-[#52B788]">
            NOIZ • LIVE RECORDING
          </p>
          <div className="mt-2 font-mono text-[48px] font-extrabold tracking-tight text-white tabular-nums sm:text-[60px]">
            {formatTimer(seconds)}
          </div>

          <div
            aria-label="Animasi gelombang suara"
            className="mt-5 flex h-28 w-full items-center justify-center gap-1.5 rounded-3xl border border-[#2D6A4F]/40 bg-[#0F1713] px-5 shadow-[0_0_50px_-10px_rgba(45,106,79,0.45)] sm:gap-2"
          >
            {bars.map((height, i) => (
              <div
                key={i}
                className="w-1.5 rounded-full transition-all duration-100 sm:w-2"
                style={{
                  height: `${isPaused ? 12 : height}%`,
                  background:
                    i % 3 === 0 ? '#52B788' : i % 2 === 0 ? '#2D6A4F' : '#40916C',
                }}
              />
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {(['KROMO', 'NGOKO', 'INDO'] as const).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold"
                style={{ backgroundColor: `${LANG_META[tag].color}22`, color: LANG_META[tag].color }}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: LANG_META[tag].color }} />
                {tag} • {LANG_META[tag].shortLabel}
              </span>
            ))}
          </div>
        </section>

        {/* Live Color-Coded Transcript Stream */}
        <section className="mt-6 flex-1 space-y-3 overflow-y-auto">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-lg font-bold text-white/90">Live Transkrip</h2>
            <span className="text-xs font-semibold text-white/45">{segments.length} segmen</span>
          </div>

          {segments.map((seg) => {
            const meta = LANG_META[seg.tag];
            return (
              <div
                key={seg.id}
                className="rounded-3xl border border-white/10 p-4 transition"
                style={{ backgroundColor: `${meta.color}14` }}
              >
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
                <p
                  className="mt-1.5 text-[14px] font-semibold leading-relaxed"
                  style={{ color: meta.color }}
                >
                  {seg.text}
                </p>
                {seg.matchedWords.length > 0 && (
                  <p className="mt-1 text-[10px] font-semibold text-white/45">
                    Kata deteksi: {seg.matchedWords.join(', ')}
                  </p>
                )}
              </div>
            );
          })}

          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={customLine}
              onChange={(e) => setCustomLine(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addLiveSentence()}
              placeholder="Uji kalimat (mis: 'Kulo nyuwun...' / 'Wes rek piye...')"
              className="flex-1 rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-medium text-white outline-none placeholder:text-white/40 focus:border-[#6BCB77]"
            />
            <button
              type="button"
              onClick={addLiveSentence}
              className="rounded-full bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/25"
            >
              Deteksi
            </button>
          </div>
        </section>

        {/* Bottom Controls */}
        <footer className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            className="flex flex-1 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 py-4 text-sm font-extrabold text-white transition hover:bg-white/20 active:scale-[0.98]"
          >
            {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            {isPaused ? 'Lanjut' : 'Pause'}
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
                Mengolah Notulen...
              </>
            ) : (
              <>
                <Square className="h-4 w-4 fill-current" />
                Stop & Olah
              </>
            )}
          </button>
        </footer>
      </div>
    </main>
  );
}
