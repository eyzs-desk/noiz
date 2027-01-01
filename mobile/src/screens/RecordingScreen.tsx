import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  type MeetingRecord,
  type TranscriptSegment,
} from '@noiz/shared';
import { syncAndProcessMeeting } from '../services/transcribe';
import { MobileInitialBadge } from '../components/MobileInitialBadge';

type RecordPhase = 'idle' | 'recording' | 'paused';

function fmt(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function RecordingScreen({
  onProcessed,
}: {
  onProcessed: (meeting: MeetingRecord) => void;
}) {
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [phase, setPhase] = useState<RecordPhase>('idle');
  const [processing, setProcessing] = useState(false);
  const [seconds, setSeconds] = useState(0); // Always starts clean at 00:00:00!
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [bars, setBars] = useState<number[]>(Array.from({ length: 24 }, () => 12));
  const [speakers, setSpeakers] = useState([
    { id: 'speaker-1', label: 'Pembicara 1' },
    { id: 'speaker-2', label: 'Pembicara 2' },
  ]);
  const [activeSpeakerId, setActiveSpeakerId] = useState('speaker-1');
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [manualText, setManualText] = useState('');
  const [statusNote, setStatusNote] = useState(
    'Tekan Mulai Rekam untuk merekam audio asli dari mikrofon.'
  );

  // Timer counts ONLY during active recording
  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // Real audio metering drives waveform bars when recording
  useEffect(() => {
    if (phase !== 'recording') {
      setBars(Array.from({ length: 24 }, () => 12));
      return;
    }
    const wave = setInterval(async () => {
      let level = 0.25;
      if (recording) {
        try {
          const st = await recording.getStatusAsync();
          if (st.isRecording && typeof st.metering === 'number') {
            // Metering is typically -60 dB (quiet) to 0 dB (loud)
            level = Math.max(0.08, Math.min(1, (st.metering + 55) / 55));
          }
        } catch {
          level = 0.22;
        }
      }
      setBars(
        Array.from({ length: 24 }, (_, i) => {
          const center = 1 - Math.abs(i - 12) / 13;
          const jitter = 0.65 + Math.random() * 0.55;
          return Math.max(10, Math.min(92, Math.round(12 + center * level * jitter * 78)));
        })
      );
    }, 120);
    return () => clearInterval(wave);
  }, [phase, recording]);

  const handleStartOrResume = async () => {
    if (phase === 'paused' && recording) {
      await recording.startAsync().catch(() => {});
      setPhase('recording');
      setStatusNote('Merekam audio asli — tekan Stop & Crosscheck setelah selesai.');
      return;
    }

    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        setStatusNote('Izin mikrofon belum diberikan. Aktifkan izin mic di Pengaturan HP.');
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording: rec } = await Audio.Recording.createAsync({
        ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
        isMeteringEnabled: true,
      });
      setRecording(rec);
      setPhase('recording');
      setStatusNote(
        'Audio asli sedang direkam. Transkrip otomatis diproses saat tekan Stop & Crosscheck (atau tambah catatan cepat di bawah).'
      );
    } catch {
      setStatusNote('Gagal membuka mikrofon di perangkat ini.');
    }
  };

  const handlePause = async () => {
    setPhase('paused');
    if (recording) {
      await recording.pauseAsync().catch(() => {});
    }
    setStatusNote('Rekaman dijeda. Tekan Lanjut atau Stop & Crosscheck.');
  };

  const handleAddSpeaker = () => {
    const nextNum = speakers.length + 1;
    const next = { id: `speaker-${nextNum}`, label: `Pembicara ${nextNum}` };
    setSpeakers((prev) => [...prev, next]);
    setActiveSpeakerId(next.id);
  };

  const handleAddNote = () => {
    const clean = manualText.trim();
    if (!clean) return;
    const sp = speakers.find((s) => s.id === activeSpeakerId) ?? speakers[0];
    const cls = classifySentence(clean);
    setSegments((prev) => [
      ...prev,
      {
        id: `note-${Date.now()}`,
        speakerId: sp.id,
        speaker: sp.label,
        timestamp: fmt(seconds),
        text: clean,
        tag: cls.tag,
        matchedWords: cls.matchedWords,
        translationIndo: glossToIndoBaku(clean),
        verified: false,
      },
    ]);
    setManualText('');
  };

  const handleStopAndOlah = async () => {
    setProcessing(true);
    let audioUri: string | null = null;
    try {
      if (recording) {
        await recording.stopAndUnloadAsync();
        audioUri = recording.getURI();
      }
    } catch {
      // ignore stop error
    }
    setRecording(null);

    const result = await syncAndProcessMeeting({
      title: title.trim() || 'Notulen Rapat Baru',
      location: location.trim() || 'Offline / Tatap Muka',
      duration: fmt(seconds),
      audioUri,
      liveSegments: segments,
    });
    setProcessing(false);
    setPhase('idle');
    onProcessed(result.meeting);
  };

  return (
    <View style={styles.root}>
      <Text style={styles.kicker}>
        {phase === 'idle' ? 'SIAP REKAM' : phase === 'recording' ? 'MEREKAM AUDIO' : 'DIJEDA'}
      </Text>
      <Text style={styles.timer}>{fmt(seconds)}</Text>

      {/* Metadata inputs */}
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

      {/* Real metering green waveform */}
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

      {/* Speaker switcher with initials */}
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

      <ScrollView style={styles.feed} contentContainerStyle={{ gap: 10 }}>
        {segments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Belum ada baris transkrip.</Text>
            <Text style={styles.emptySub}>
              Tambah catatan cepat di bawah atau tekan Stop &amp; Crosscheck setelah selesai merekam.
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
                  <MobileInitialBadge name={seg.speaker} size={26} />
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
      </ScrollView>

      <View style={styles.inputRow}>
        <TextInput
          value={manualText}
          onChangeText={setManualText}
          placeholder="Tambah catatan cepat (Kromo/Ngoko/Indo)..."
          placeholderTextColor="rgba(255,255,255,0.4)"
          style={styles.quickInput}
        />
        <TouchableOpacity style={styles.addBtn} onPress={handleAddNote}>
          <Text style={styles.addBtnText}>+</Text>
        </TouchableOpacity>
      </View>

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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0A0A', paddingTop: 48, paddingHorizontal: 18, paddingBottom: 98 },
  kicker: { color: '#52B788', fontSize: 11, fontWeight: '800', letterSpacing: 2, textAlign: 'center' },
  timer: { color: '#FFFFFF', fontSize: 48, fontWeight: '900', textAlign: 'center', marginTop: 4, fontVariant: ['tabular-nums'] },
  metaRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  metaInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  waveBox: {
    height: 82,
    marginTop: 12,
    backgroundColor: '#101A15',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(45,106,79,0.5)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
  },
  bar: { width: 5, borderRadius: 99 },
  speakerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 10 },
  speakerLabel: { color: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: '700' },
  spChip: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 },
  spActive: { borderWidth: 2, borderColor: '#FFFFFF' },
  spChipText: { fontSize: 11, fontWeight: '900' },
  spAdd: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spAddText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', marginTop: -1 },
  noteBanner: { color: '#FFE66D', fontSize: 11, textAlign: 'center', marginTop: 8, fontWeight: '600' },
  feed: { flex: 1, marginTop: 10 },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
    padding: 20,
    alignItems: 'center',
  },
  emptyTitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '800' },
  emptySub: { color: 'rgba(255,255,255,0.45)', fontSize: 11.5, textAlign: 'center', marginTop: 4 },
  card: { borderRadius: 20, padding: 12, borderWidth: 1 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 5 },
  speaker: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  tagPill: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontSize: 9, fontWeight: '900' },
  ts: { color: 'rgba(255,255,255,0.45)', fontSize: 10, marginLeft: 'auto' },
  lineText: { fontSize: 13.5, fontWeight: '700', lineHeight: 19 },
  inputRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  quickInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 12.5,
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: -2 },
  controls: { flexDirection: 'row', gap: 10, marginTop: 10 },
  startBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: 'center',
    backgroundColor: '#6BCB77',
  },
  startText: { color: '#0C2B14', fontWeight: '900', fontSize: 16 },
  pauseBtn: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    paddingVertical: 15,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  pauseText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  stopBtn: {
    flex: 1.5,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: 'center',
    backgroundColor: '#FF6B9D',
  },
  stopText: { color: '#2B0D17', fontWeight: '900', fontSize: 14 },
});
