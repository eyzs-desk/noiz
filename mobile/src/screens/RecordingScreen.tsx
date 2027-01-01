import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  PermissionsAndroid,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import {
  classifySentence,
  getInitials,
  getSpeakerColor,
  glossToIndoBaku,
  LANG_META,
  type MeetingFolder,
  type MeetingRecord,
  type TranscriptSegment,
} from '@noiz/shared';
import { NoizSpeech } from '../services/nativeSpeech';
import { processRecordedMeeting } from '../services/transcribe';
import type { NoizSettings } from '../services/storage';
import { MobileInitialBadge } from '../components/MobileInitialBadge';

type RecordPhase = 'idle' | 'recording' | 'paused';
type EngineMode = 'live-stt' | 'groq-audio';

function fmt(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

interface Props {
  folders: MeetingFolder[];
  defaultFolderId: string;
  settings: NoizSettings;
  onSaveSettings: (next: NoizSettings) => void;
  onProcessed: (meeting: MeetingRecord) => void;
}

export function RecordingScreen({
  folders,
  defaultFolderId,
  settings,
  onSaveSettings,
  onProcessed,
}: Props) {
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [folderId, setFolderId] = useState(defaultFolderId || folders[0]?.id || 'kerja-kantor');
  const [engine, setEngine] = useState<EngineMode>('live-stt');
  const [lang, setLang] = useState<'id-ID' | 'jv-ID'>(settings.defaultLang || 'id-ID');
  const [phase, setPhase] = useState<RecordPhase>('idle');
  const [processing, setProcessing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [bars, setBars] = useState<number[]>(Array.from({ length: 24 }, () => 12));
  const [speakers, setSpeakers] = useState([
    { id: 'speaker-1', label: 'Pembicara 1' },
    { id: 'speaker-2', label: 'Pembicara 2' },
  ]);
  const [activeSpeakerId, setActiveSpeakerId] = useState('speaker-1');
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [partialText, setPartialText] = useState('');
  const [statusNote, setStatusNote] = useState(
    'Mode Live STT aktif — tekan Mulai Rekam lalu langsung bicara.'
  );
  const [showSettings, setShowSettings] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(settings.groqApiKey || '');
  const [apiUrlDraft, setApiUrlDraft] = useState(settings.apiBaseUrl || '');

  const secondsRef = useRef(0);
  const activeSpeakerRef = useRef(activeSpeakerId);
  const speakersRef = useRef(speakers);
  const autoSwitchRef = useRef(settings.autoSpeakerSwitch);
  const liveRmsRef = useRef(0);
  secondsRef.current = seconds;
  activeSpeakerRef.current = activeSpeakerId;
  speakersRef.current = speakers;
  autoSwitchRef.current = settings.autoSpeakerSwitch;

  useEffect(() => {
    setFolderId(defaultFolderId || folders[0]?.id || 'kerja-kantor');
  }, [defaultFolderId, folders]);

  // Subscribe to native Android SpeechRecognizer events
  useEffect(() => {
    if (!NoizSpeech.isSupported()) return;

    const subPartial = NoizSpeech.onPartial(({ text }) => {
      setPartialText(text);
    });

    const subFinal = NoizSpeech.onFinal(({ text, pauseMs }) => {
      setPartialText('');
      const clean = (text || '').trim();
      if (!clean) return;

      let targetId = activeSpeakerRef.current;
      // Gentle pause-based speaker change hint (user can fix anytime in Crosscheck)
      if (
        autoSwitchRef.current &&
        typeof pauseMs === 'number' &&
        pauseMs > 3200 &&
        speakersRef.current.length >= 2
      ) {
        const curIdx = speakersRef.current.findIndex((s) => s.id === targetId);
        const nextIdx = (curIdx + 1) % speakersRef.current.length;
        targetId = speakersRef.current[nextIdx].id;
        setActiveSpeakerId(targetId);
      }

      const sp =
        speakersRef.current.find((s) => s.id === targetId) ?? speakersRef.current[0];
      const cls = classifySentence(clean);
      setSegments((prev) => [
        ...prev,
        {
          id: `stt-${Date.now()}-${prev.length + 1}`,
          speakerId: sp.id,
          speaker: sp.label,
          timestamp: fmt(secondsRef.current),
          text: clean,
          tag: cls.tag,
          matchedWords: cls.matchedWords,
          translationIndo: glossToIndoBaku(clean),
          verified: false,
        },
      ]);
    });

    const subRms = NoizSpeech.onRms(({ rms }) => {
      // Android rmsdB is roughly -2 to 10
      liveRmsRef.current = Math.max(0.08, Math.min(1, (rms + 2) / 12));
    });

    const subStatus = NoizSpeech.onStatus(({ status }) => {
      if (status === 'listening') {
        setStatusNote('Mendengarkan... langsung bicara dalam Indo / Ngoko / Kromo.');
      }
    });

    const subError = NoizSpeech.onError(({ message }) => {
      if (message && !message.includes('reset')) {
        setStatusNote(message);
      }
    });

    return () => {
      subPartial.remove();
      subFinal.remove();
      subRms.remove();
      subStatus.remove();
      subError.remove();
      NoizSpeech.stop().catch(() => {});
    };
  }, []);

  // Timer counts ONLY while recording
  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // Real waveform animation from SpeechRecognizer RMS OR expo-av metering
  useEffect(() => {
    if (phase !== 'recording') {
      setBars(Array.from({ length: 24 }, () => 12));
      return;
    }
    const wave = setInterval(async () => {
      let level = liveRmsRef.current;
      if (engine === 'groq-audio' && recording) {
        try {
          const st = await recording.getStatusAsync();
          if (st.isRecording && typeof st.metering === 'number') {
            level = Math.max(0.08, Math.min(1, (st.metering + 55) / 55));
          }
        } catch {
          level = 0.2;
        }
      }
      setBars(
        Array.from({ length: 24 }, (_, i) => {
          const center = 1 - Math.abs(i - 12) / 13;
          const jitter = 0.65 + Math.random() * 0.55;
          return Math.max(10, Math.min(92, Math.round(12 + center * level * jitter * 78)));
        })
      );
    }, 110);
    return () => clearInterval(wave);
  }, [phase, engine, recording]);

  const ensureMicPermission = async (): Promise<boolean> => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'Izin Mikrofon NOIZ',
          message: 'NOIZ memerlukan akses mikrofon untuk mentranskrip rapat secara langsung.',
          buttonPositive: 'Izinkan',
        }
      );
      if (granted === PermissionsAndroid.RESULTS.GRANTED) return true;
    }
    const perm = await Audio.requestPermissionsAsync();
    return perm.granted;
  };

  const handleStartOrResume = async () => {
    const ok = await ensureMicPermission();
    if (!ok) {
      setStatusNote('Izin mikrofon ditolak. Aktifkan izin mic di Pengaturan HP.');
      return;
    }

    if (engine === 'live-stt') {
      const avail = await NoizSpeech.isAvailable();
      if (!avail) {
        setStatusNote(
          'Layanan Google Speech tidak aktif di HP ini. Beralihlah ke mode Groq Audio (ikon ⚙️).'
        );
        return;
      }
      try {
        await NoizSpeech.start(lang);
        setPhase('recording');
        setStatusNote('Mendengarkan... langsung bicara, transkrip muncul otomatis!');
      } catch (e) {
        setStatusNote(e instanceof Error ? e.message : 'Gagal memulai SpeechRecognizer.');
      }
      return;
    }

    // Groq Whisper Audio Mode (records real .m4a file)
    if (phase === 'paused' && recording) {
      await recording.startAsync().catch(() => {});
      setPhase('recording');
      setStatusNote('Melanjutkan rekaman audio untuk Groq Whisper...');
      return;
    }
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: rec } = await Audio.Recording.createAsync({
        ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
        isMeteringEnabled: true,
      });
      setRecording(rec);
      setPhase('recording');
      setStatusNote(
        settings.groqApiKey
          ? 'Merekam audio — dikirim langsung ke Groq Whisper saat Stop.'
          : 'Merekam audio — isi Groq API Key di ikon ⚙️ agar otomatis ditranskrip saat Stop.'
      );
    } catch {
      setStatusNote('Gagal membuka mikrofon untuk rekaman audio.');
    }
  };

  const handlePause = async () => {
    setPhase('paused');
    setPartialText('');
    if (engine === 'live-stt') {
      await NoizSpeech.stop().catch(() => {});
    } else if (recording) {
      await recording.pauseAsync().catch(() => {});
    }
    setStatusNote('Dijeda. Tekan Lanjut untuk menyambung atau Stop & Crosscheck.');
  };

  const handleAddSpeaker = () => {
    const nextNum = speakers.length + 1;
    const next = { id: `speaker-${nextNum}`, label: `Pembicara ${nextNum}` };
    setSpeakers((prev) => [...prev, next]);
    setActiveSpeakerId(next.id);
  };

  const handleStopAndOlah = async () => {
    setProcessing(true);
    setPartialText('');
    let audioUri: string | null = null;

    if (engine === 'live-stt') {
      await NoizSpeech.stop().catch(() => {});
    } else if (recording) {
      try {
        await recording.stopAndUnloadAsync();
        audioUri = recording.getURI();
      } catch {
        // ignore stop error
      }
      setRecording(null);
    }

    const result = await processRecordedMeeting({
      folderId,
      title: title.trim() || `Notulen ${new Date().toLocaleDateString('id-ID')}`,
      location: location.trim() || 'Tatap Muka',
      duration: fmt(seconds),
      audioUri,
      liveSegments: segments,
      lang,
      groqApiKey: settings.groqApiKey,
      apiBaseUrl: settings.apiBaseUrl,
    });

    setProcessing(false);
    setPhase('idle');

    if (result.segments.length === 0) {
      setStatusNote(
        result.notice ||
          (engine === 'groq-audio' && !settings.groqApiKey
            ? 'Masukkan Groq API Key gratis di ikon ⚙️ (atas kanan) atau gunakan mode Live STT untuk transkrip otomatis.'
            : 'Belum ada ucapan yang tertangkap. Pastikan suara terdengar jelas lalu coba lagi.')
      );
      return;
    }

    // Reset recording screen cleanly for the next session
    setSeconds(0);
    setSegments([]);
    onProcessed(result.meeting);
  };

  const saveSettings = () => {
    onSaveSettings({
      ...settings,
      groqApiKey: apiKeyDraft.trim(),
      apiBaseUrl: apiUrlDraft.trim(),
      defaultLang: lang,
    });
    setShowSettings(false);
    setStatusNote(
      apiKeyDraft.trim()
        ? 'Groq API Key tersimpan di HP! Mode Groq Audio siap dipakai.'
        : 'Pengaturan disimpan.'
    );
  };

  return (
    <View style={styles.root}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Text style={styles.kicker}>
          {phase === 'idle' ? 'SIAP REKAM' : phase === 'recording' ? 'MEREKAM LIVE' : 'DIJEDA'}
        </Text>
        <TouchableOpacity
          style={styles.gearBtn}
          onPress={() => {
            setApiKeyDraft(settings.groqApiKey || '');
            setApiUrlDraft(settings.apiBaseUrl || '');
            setShowSettings(true);
          }}
        >
          <Text style={styles.gearText}>⚙️</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.timer}>{fmt(seconds)}</Text>

      {/* Engine & Language Switcher */}
      <View style={styles.chipBar}>
        <TouchableOpacity
          disabled={phase !== 'idle'}
          style={[styles.modeChip, engine === 'live-stt' && styles.modeChipOn]}
          onPress={() => {
            setEngine('live-stt');
            setStatusNote('Mode Live STT aktif — tekan Mulai Rekam lalu langsung bicara.');
          }}
        >
          <Text style={[styles.modeChipText, engine === 'live-stt' && styles.modeChipTextOn]}>
            Live STT
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={phase !== 'idle'}
          style={[styles.modeChip, engine === 'groq-audio' && styles.modeChipOn]}
          onPress={() => {
            setEngine('groq-audio');
            setStatusNote(
              settings.groqApiKey
                ? 'Mode Groq Whisper siap — akurasi tinggi untuk campur Jawa & Indo.'
                : 'Mode Groq Audio butuh API Key gratis (tap ⚙️ di kanan atas).'
            );
          }}
        >
          <Text style={[styles.modeChipText, engine === 'groq-audio' && styles.modeChipTextOn]}>
            Groq Whisper
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={phase !== 'idle'}
          style={styles.langToggle}
          onPress={() => setLang((l) => (l === 'id-ID' ? 'jv-ID' : 'id-ID'))}
        >
          <Text style={styles.langToggleText}>{lang === 'id-ID' ? 'ID+JV' : 'JAWA'}</Text>
        </TouchableOpacity>
      </View>

      {/* Metadata + Folder Picker */}
      <View style={styles.metaRow}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Judul rapat (opsional)"
          placeholderTextColor="rgba(255,255,255,0.38)"
          style={styles.metaInput}
        />
        <TextInput
          value={location}
          onChangeText={setLocation}
          placeholder="Lokasi / link"
          placeholderTextColor="rgba(255,255,255,0.38)"
          style={styles.metaInput}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.folderScroll}
        contentContainerStyle={{ gap: 6 }}
      >
        {folders.map((f) => {
          const active = f.id === folderId;
          return (
            <TouchableOpacity
              key={f.id}
              onPress={() => setFolderId(f.id)}
              style={[
                styles.folderPill,
                active && { backgroundColor: f.color, borderColor: '#FFFFFF' },
              ]}
            >
              <Text
                style={[styles.folderPillText, active && { color: f.textColor, fontWeight: '900' }]}
              >
                {f.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Real-time Waveform */}
      <View style={styles.waveBox}>
        {bars.map((h, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              {
                height: phase === 'recording' ? h : 10,
                backgroundColor: i % 3 === 0 ? '#52B788' : '#2D6A4F',
              },
            ]}
          />
        ))}
      </View>

      {/* Speaker Initial Switcher */}
      <View style={styles.speakerRow}>
        <Text style={styles.speakerLabel}>Pembicara:</Text>
        {speakers.map((sp) => {
          const isOn = sp.id === activeSpeakerId;
          const col = getSpeakerColor(sp.id);
          return (
            <TouchableOpacity
              key={sp.id}
              onPress={() => setActiveSpeakerId(sp.id)}
              style={[
                styles.spChip,
                { backgroundColor: col.bg, opacity: isOn ? 1 : 0.55 },
                isOn && styles.spActive,
              ]}
            >
              <Text style={[styles.spChipText, { color: col.text }]}>{getInitials(sp.label)}</Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity style={styles.spAdd} onPress={handleAddSpeaker}>
          <Text style={styles.spAddText}>+</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.noteBanner}>{statusNote}</Text>

      {/* Live Transcript Stream */}
      <ScrollView style={styles.feed} contentContainerStyle={{ gap: 9 }}>
        {segments.length === 0 && !partialText ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {phase === 'recording' ? 'Menunggu ucapanmu...' : 'Transkrip masih kosong.'}
            </Text>
            <Text style={styles.emptySub}>
              {engine === 'live-stt'
                ? 'Ucapkan kalimat Indonesia, Jawa Ngoko, atau Jawa Kromo — teks otomatis muncul & ditag warna.'
                : 'Audio sedang direkam dan akan ditranskrip otomatis oleh Groq Whisper saat Stop.'}
            </Text>
          </View>
        ) : (
          segments.map((seg) => {
            const meta = LANG_META[seg.tag];
            return (
              <View
                key={seg.id}
                style={[styles.card, { borderColor: `${meta.color}44`, backgroundColor: `${meta.color}18` }]}
              >
                <View style={styles.cardTop}>
                  <MobileInitialBadge name={seg.speaker} size={24} />
                  <Text style={styles.speaker}>{seg.speaker}</Text>
                  <View style={[styles.tagPill, { backgroundColor: meta.color }]}>
                    <Text style={[styles.tagText, { color: meta.textColor }]}>[{seg.tag}]</Text>
                  </View>
                  <Text style={styles.ts}>{seg.timestamp}</Text>
                </View>
                <Text style={[styles.lineText, { color: meta.color }]}>{seg.text}</Text>
              </View>
            );
          })
        )}

        {partialText ? (
          <View style={styles.partialCard}>
            <Text style={styles.partialText}>{partialText}...</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Controls */}
      <View style={styles.controls}>
        {phase === 'idle' ? (
          <TouchableOpacity style={styles.startBtn} onPress={handleStartOrResume}>
            <Text style={styles.startText}>Mulai Rekam</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity
              style={styles.pauseBtn}
              onPress={phase === 'recording' ? handlePause : handleStartOrResume}
            >
              <Text style={styles.pauseText}>{phase === 'recording' ? 'Pause' : 'Lanjut'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.stopBtn}
              onPress={handleStopAndOlah}
              disabled={processing}
            >
              {processing ? (
                <ActivityIndicator color="#2B0D17" />
              ) : (
                <Text style={styles.stopText}>Stop &amp; Crosscheck</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Groq Whisper Settings Modal */}
      <Modal transparent visible={showSettings} animationType="fade" onRequestClose={() => setShowSettings(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Pengaturan Transkrip AI</Text>
            <Text style={styles.modalSub}>
              Mode Live STT bawaan Android sudah gratis &amp; langsung jalan tanpa key. Untuk akurasi Whisper tinggi (campuran Jawa Ngoko + Kromo + Indo), tempel Groq API Key gratismu di bawah (disimpan lokal di HP).
            </Text>
            <Text style={styles.fieldLabel}>Groq API Key (opsional)</Text>
            <TextInput
              value={apiKeyDraft}
              onChangeText={setApiKeyDraft}
              placeholder="gsk_..."
              autoCapitalize="none"
              style={styles.modalInput}
            />
            <Text style={styles.fieldLabel}>URL Server Backend (opsional)</Text>
            <TextInput
              value={apiUrlDraft}
              onChangeText={setApiUrlDraft}
              placeholder="https://noiz.vercel.app"
              autoCapitalize="none"
              style={styles.modalInput}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowSettings(false)}>
                <Text style={styles.cancelText}>Tutup</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={saveSettings}>
                <Text style={styles.saveText}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0A0A', paddingTop: 46, paddingHorizontal: 18, paddingBottom: 96 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { color: '#52B788', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  gearBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  gearText: { fontSize: 16 },
  timer: { color: '#FFFFFF', fontSize: 46, fontWeight: '900', textAlign: 'center', fontVariant: ['tabular-nums'] },
  chipBar: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 6 },
  modeChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  modeChipOn: { backgroundColor: '#6BCB77' },
  modeChipText: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800' },
  modeChipTextOn: { color: '#0C2B14', fontWeight: '900' },
  langToggle: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: '#FFE66D' },
  langToggleText: { color: '#2B2300', fontSize: 11, fontWeight: '900' },
  metaRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  metaInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  folderScroll: { marginTop: 8, maxHeight: 32 },
  folderPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  folderPillText: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '700' },
  waveBox: {
    height: 68,
    marginTop: 10,
    backgroundColor: '#101A15',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(45,106,79,0.5)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
  },
  bar: { width: 5, borderRadius: 99 },
  speakerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 8 },
  speakerLabel: { color: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: '700' },
  spChip: { paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999 },
  spActive: { borderWidth: 2, borderColor: '#FFFFFF' },
  spChipText: { fontSize: 11, fontWeight: '900' },
  spAdd: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  spAddText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginTop: -1 },
  noteBanner: { color: '#FFE66D', fontSize: 11, textAlign: 'center', marginTop: 6, fontWeight: '600' },
  feed: { flex: 1, marginTop: 8 },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
    padding: 18,
    alignItems: 'center',
  },
  emptyTitle: { color: 'rgba(255,255,255,0.82)', fontSize: 13, fontWeight: '800' },
  emptySub: { color: 'rgba(255,255,255,0.48)', fontSize: 11.5, textAlign: 'center', marginTop: 4, lineHeight: 16 },
  card: { borderRadius: 18, padding: 11, borderWidth: 1 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
  speaker: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  tagPill: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontSize: 9, fontWeight: '900' },
  ts: { color: 'rgba(255,255,255,0.45)', fontSize: 10, marginLeft: 'auto' },
  lineText: { fontSize: 13.5, fontWeight: '700', lineHeight: 19 },
  partialCard: { borderRadius: 18, padding: 12, borderWidth: 1, borderColor: 'rgba(82,183,136,0.5)', backgroundColor: 'rgba(82,183,136,0.12)' },
  partialText: { color: '#A7F3D0', fontSize: 13.5, fontStyle: 'italic', fontWeight: '600' },
  controls: { flexDirection: 'row', gap: 10, marginTop: 10 },
  startBtn: { flex: 1, borderRadius: 999, paddingVertical: 15, alignItems: 'center', backgroundColor: '#6BCB77' },
  startText: { color: '#0C2B14', fontWeight: '900', fontSize: 16 },
  pauseBtn: { flex: 1, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', paddingVertical: 15, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  pauseText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  stopBtn: { flex: 1.5, borderRadius: 999, paddingVertical: 15, alignItems: 'center', backgroundColor: '#FF6B9D' },
  stopText: { color: '#2B0D17', fontWeight: '900', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FEFAE0', borderRadius: 26, padding: 20 },
  modalTitle: { fontSize: 19, fontWeight: '900', color: '#0A0A0A' },
  modalSub: { fontSize: 11.5, color: 'rgba(10,10,10,0.65)', marginTop: 4, lineHeight: 16 },
  fieldLabel: { fontSize: 11, fontWeight: '800', color: '#0A0A0A', marginTop: 12, marginBottom: 4 },
  modalInput: { backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, borderWidth: 1, borderColor: 'rgba(10,10,10,0.12)' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn: { flex: 1, backgroundColor: '#EFEBE1', borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  cancelText: { fontWeight: '800', color: '#0A0A0A' },
  saveBtn: { flex: 1, backgroundColor: '#0A0A0A', borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  saveText: { fontWeight: '900', color: '#FFE66D' },
});
