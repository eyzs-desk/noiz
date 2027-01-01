import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import { classifySentence, LANG_META, type MeetingRecord, type TranscriptSegment } from '@noiz/shared';
import { syncAndProcessMeeting } from '../services/transcribe';

const LIVE_SAMPLE = [
  { speaker: 'Mbah Roo', avatarKey: 'mbah-roo' as const, text: 'Kulo nyuwun tulung panjenengan sami ngecek draf proposal klien dinten niki, matur nuwun.' },
  { speaker: 'Jordan', avatarKey: 'jordan' as const, text: 'Rek, tim desain wes siap revisi landing page. Piye aset fotone, durung di-upload ta?' },
  { speaker: 'Dennis', avatarKey: 'dennis' as const, text: 'Berdasarkan timeline Q1 2027, uji coba beta dimulai hari Sabtu pukul 09.00 WIB.' },
];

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
  const [paused, setPaused] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [seconds, setSeconds] = useState(754); // 00:12:34
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [bars, setBars] = useState<number[]>(Array.from({ length: 24 }, () => 30));

  const segments: TranscriptSegment[] = LIVE_SAMPLE.map((item, i) => {
    const cls = classifySentence(item.text);
    return {
      id: `mob-live-${i}`,
      speaker: item.speaker,
      avatarKey: item.avatarKey,
      timestamp: `00:0${i * 4 + 1}:12`,
      text: item.text,
      tag: cls.tag,
      matchedWords: cls.matchedWords,
    };
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const perm = await Audio.requestPermissionsAsync();
        if (!perm.granted || !active) return;
        await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
        const { recording: rec } = await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY
        );
        if (active) setRecording(rec);
      } catch {
        // Simulator or denied mic still renders animated demo monitor
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    const wave = setInterval(() => {
      setBars(
        Array.from({ length: 24 }, (_, i) => {
          const center = 1 - Math.abs(i - 12) / 13;
          return Math.round(16 + center * (Math.random() * 68 + 16));
        })
      );
    }, 120);
    return () => {
      clearInterval(timer);
      clearInterval(wave);
    };
  }, [paused]);

  const handlePauseToggle = async () => {
    setPaused((p) => !p);
    if (recording) {
      if (!paused) await recording.pauseAsync().catch(() => {});
      else await recording.startAsync().catch(() => {});
    }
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
      // ignore if simulator
    }
    const result = await syncAndProcessMeeting({
      title: 'Kickoff Proyek & Jadwal Rilis Q1 2027',
      duration: fmt(seconds),
      audioUri,
      liveSegments: segments,
    });
    setProcessing(false);
    onProcessed(result.meeting);
  };

  return (
    <View style={styles.root}>
      <Text style={styles.kicker}>NOIZ • REKAM RAPAT</Text>
      <Text style={styles.timer}>{fmt(seconds)}</Text>

      {/* Animated emerald green #2D6A4F waveform */}
      <View style={styles.waveBox}>
        {bars.map((h, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              {
                height: paused ? 10 : h,
                backgroundColor: i % 3 === 0 ? '#52B788' : '#2D6A4F',
              },
            ]}
          />
        ))}
      </View>

      <ScrollView style={styles.feed} contentContainerStyle={{ gap: 10 }}>
        {segments.map((seg) => {
          const meta = LANG_META[seg.tag];
          return (
            <View
              key={seg.id}
              style={[styles.card, { borderColor: `${meta.color}44`, backgroundColor: `${meta.color}18` }]}
            >
              <View style={styles.cardTop}>
                <Text style={styles.speaker}>{seg.speaker}</Text>
                <View style={[styles.tagPill, { backgroundColor: meta.color }]}>
                  <Text style={[styles.tagText, { color: meta.textColor }]}>[{seg.tag}]</Text>
                </View>
              </View>
              <Text style={[styles.lineText, { color: meta.color }]}>{seg.text}</Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.controls}>
        <TouchableOpacity style={styles.pauseBtn} onPress={handlePauseToggle}>
          <Text style={styles.pauseText}>{paused ? 'Lanjut' : 'Pause'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.stopBtn}
          onPress={handleStopAndOlah}
          disabled={processing}
        >
          {processing ? (
            <ActivityIndicator color="#2B0D17" />
          ) : (
            <Text style={styles.stopText}>Stop & Olah</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0A0A', paddingTop: 58, paddingHorizontal: 20, paddingBottom: 106 },
  kicker: { color: '#52B788', fontSize: 12, fontWeight: '800', letterSpacing: 2, textAlign: 'center' },
  timer: { color: '#FFFFFF', fontSize: 52, fontWeight: '900', textAlign: 'center', marginTop: 6, fontVariant: ['tabular-nums'] },
  waveBox: {
    height: 112,
    marginTop: 18,
    backgroundColor: '#101A15',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(45,106,79,0.5)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
  },
  bar: { width: 5, borderRadius: 99 },
  feed: { flex: 1, marginTop: 20 },
  card: { borderRadius: 22, padding: 14, borderWidth: 1 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  speaker: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  tagPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  tagText: { fontSize: 10, fontWeight: '900' },
  lineText: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
  controls: { flexDirection: 'row', gap: 12, marginTop: 14 },
  pauseBtn: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    paddingVertical: 16,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  pauseText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  stopBtn: {
    flex: 1.4,
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
    backgroundColor: '#FF6B9D',
  },
  stopText: { color: '#2B0D17', fontWeight: '900', fontSize: 15 },
});
