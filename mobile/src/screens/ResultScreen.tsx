import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  buildOfflineNotulen,
  DEFAULT_KOP_SURAT,
  getSpeakerColor,
  glossToIndoBaku,
  LANG_META,
  type LangTag,
  type MeetingFolder,
  type MeetingRecord,
  type NotulenTemplate,
} from '@noiz/shared';
import { GridPaperBg } from '../components/GridPaperBg';
import { MobileInitialBadge } from '../components/MobileInitialBadge';
import { exportNotulenPdf, shareToWhatsApp } from '../services/export';
import { DEFAULT_GEMINI_MODEL, summarizeTranscriptWithGemini } from '../services/gemini';
import type { NoizSettings } from '../services/storage';

const TEMPLATE_OPTS: Array<{ key: NotulenTemplate; label: string }> = [
  { key: 'umum', label: 'Umum' },
  { key: 'komunitas', label: 'Komunitas' },
  { key: 'instansi', label: 'Kop Surat' },
];

interface Props {
  meeting: MeetingRecord | null;
  folders: MeetingFolder[];
  settings: NoizSettings;
  onSaveSettings: (next: NoizSettings) => void;
  onUpdateMeeting: (meeting: MeetingRecord) => void;
  onDeleteMeeting: (id: string) => void;
  onStartRecord: () => void;
  onGoFolders: () => void;
}

export function ResultScreen({
  meeting: incoming,
  folders,
  settings,
  onSaveSettings,
  onUpdateMeeting,
  onDeleteMeeting,
  onStartRecord,
  onGoFolders,
}: Props) {
  const [meeting, setMeeting] = useState<MeetingRecord | null>(incoming);
  const [tab, setTab] = useState<'crosscheck' | 'transkrip' | 'notulen'>(
    incoming?.notulen.crosschecked === false ? 'crosscheck' : 'notulen'
  );
  const [summarizing, setSummarizing] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [keyDraft, setKeyDraft] = useState(settings.geminiApiKey || '');
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setMeeting(incoming);
    setJustSaved(false);
    if (incoming) {
      setTab(incoming.notulen.crosschecked === false ? 'crosscheck' : 'notulen');
    }
  }, [incoming?.id]);

  const speakerSlots = useMemo(() => {
    if (!meeting) return [];
    const map = new Map<string, string>();
    for (const seg of meeting.segments) {
      const key = seg.speakerId || seg.speaker;
      if (!map.has(key)) map.set(key, seg.speaker);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [meeting?.segments]);

  if (!meeting) {
    return (
      <GridPaperBg>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyBig}>Belum ada notulen</Text>
          <Text style={styles.emptyDesc}>
            Rekam rapat pertamamu atau buka salah satu rekaman dari tab Folder.
          </Text>
          <TouchableOpacity style={styles.goRecordBtn} onPress={onStartRecord}>
            <Text style={styles.goRecordText}>🎙 Buat Notulen Baru</Text>
          </TouchableOpacity>
        </View>
      </GridPaperBg>
    );
  }

  const kop = meeting.notulen.kopSurat ?? DEFAULT_KOP_SURAT;
  const template: NotulenTemplate = meeting.notulen.template ?? 'umum';
  const finalDecision =
    meeting.notulen.keputusan.find((k) => /^keputusan akhir:/i.test(k)) ??
    meeting.notulen.keputusan[0];

  const commit = (next: MeetingRecord) => {
    setMeeting(next);
    onUpdateMeeting(next);
  };

  const renameSpeaker = (slotId: string, oldName: string, newName: string) => {
    const nextSegments = meeting.segments.map((seg) =>
      (seg.speakerId || seg.speaker) === slotId ? { ...seg, speaker: newName } : seg
    );
    commit({
      ...meeting,
      segments: nextSegments,
      notulen: {
        ...meeting.notulen,
        peserta: Array.from(new Set(nextSegments.map((s) => s.speaker.trim() || 'Pembicara'))),
        todoList: meeting.notulen.todoList.map((t) =>
          t.owner === oldName ? { ...t, owner: newName } : t
        ),
        crosschecked: false,
      },
    });
  };

  const updateSegmentText = (id: string, text: string) => {
    commit({
      ...meeting,
      segments: meeting.segments.map((s) =>
        s.id === id ? { ...s, text, translationIndo: glossToIndoBaku(text), verified: true } : s
      ),
    });
  };

  const updateSegmentTag = (id: string, tag: LangTag) => {
    const nextSegments = meeting.segments.map((s) =>
      s.id === id ? { ...s, tag, verified: true } : s
    );
    commit({
      ...meeting,
      segments: nextSegments,
      notulen: {
        ...meeting.notulen,
        statistikBahasa: {
          KROMO: nextSegments.filter((s) => s.tag === 'KROMO').length,
          NGOKO: nextSegments.filter((s) => s.tag === 'NGOKO').length,
          INDO: nextSegments.filter((s) => s.tag === 'INDO').length,
        },
      },
    });
  };

  const runGeminiSummary = async (overrideKey?: string, markFinal = true) => {
    const apiKey = (overrideKey ?? settings.geminiApiKey ?? '').trim();
    if (!apiKey) {
      setKeyDraft('');
      setShowKeyModal(true);
      return;
    }

    setSummarizing(true);
    try {
      const cleanSegments = meeting.segments.map((s) => ({
        ...s,
        speaker: s.speaker.trim() || 'Pembicara',
        verified: markFinal ? true : s.verified,
      }));
      const gem = await summarizeTranscriptWithGemini({
        title: meeting.notulen.judul,
        segments: cleanSegments,
        apiKey,
        model: settings.geminiModel || DEFAULT_GEMINI_MODEL,
        location: meeting.notulen.lokasi,
        template,
        kopSurat: kop,
      });
      commit({
        ...meeting,
        title: gem.notulen.judul,
        source: 'online-groq',
        segments: gem.segments,
        notulen: {
          ...gem.notulen,
          crosschecked: markFinal,
        },
      });
      setTab('notulen');
      if (markFinal) setJustSaved(true);
    } catch (e) {
      Alert.alert(
        'Gagal Menghubungi Gemini',
        e instanceof Error ? e.message : 'Periksa API key dan koneksi internet.'
      );
    } finally {
      setSummarizing(false);
    }
  };

  const finalizeCrosscheck = async () => {
    if (settings.geminiApiKey?.trim()) {
      await runGeminiSummary(settings.geminiApiKey, true);
      return;
    }
    const cleanSegments = meeting.segments.map((s) => ({
      ...s,
      speaker: s.speaker.trim() || 'Pembicara',
      verified: true,
    }));
    const rebuilt = buildOfflineNotulen(meeting.notulen.judul, cleanSegments, {
      date: meeting.notulen.tanggal,
      location: meeting.notulen.lokasi,
      template,
      kopSurat: kop,
    });
    commit({
      ...meeting,
      segments: cleanSegments,
      notulen: { ...rebuilt, crosschecked: true },
    });
    setTab('notulen');
    setJustSaved(true);
  };

  const toggleTodo = (id: string) => {
    commit({
      ...meeting,
      notulen: {
        ...meeting.notulen,
        todoList: meeting.notulen.todoList.map((t) =>
          t.id === id ? { ...t, done: !t.done } : t
        ),
      },
    });
  };

  const moveFolder = (targetFolderId: string) => {
    commit({ ...meeting, folderId: targetFolderId });
  };

  const confirmDelete = () => {
    Alert.alert('Hapus Notulen?', `Hapus "${meeting.title}" secara permanen?`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => onDeleteMeeting(meeting.id) },
    ]);
  };

  return (
    <GridPaperBg>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Hasil Notulen</Text>
            <Text style={styles.sub}>
              {meeting.date} • {meeting.duration}
            </Text>
          </View>
          <TouchableOpacity style={styles.newNoteBtn} onPress={onStartRecord}>
            <Text style={styles.newNoteText}>+ Baru</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.trashBtn} onPress={confirmDelete}>
            <Text style={styles.trashText}>🗑</Text>
          </TouchableOpacity>
        </View>

        {justSaved && (
          <View style={styles.savedBanner}>
            <Text style={styles.savedBannerTitle}>✓ Notulen berhasil disimpan!</Text>
            <View style={styles.savedBannerRow}>
              <TouchableOpacity style={styles.savedNewBtn} onPress={onStartRecord}>
                <Text style={styles.savedNewText}>🎙 Buat Notulen Baru</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.savedFolderBtn} onPress={onGoFolders}>
                <Text style={styles.savedFolderText}>📁 Lihat Folder</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }} contentContainerStyle={{ gap: 6 }}>
          <TouchableOpacity
            onPress={() => moveFolder('')}
            style={[styles.folderChip, !meeting.folderId && { backgroundColor: '#FFE66D', borderColor: '#0A0A0A' }]}
          >
            <Text style={[styles.folderChipText, !meeting.folderId && { fontWeight: '900' }]}>
              Tanpa Folder
            </Text>
          </TouchableOpacity>
          {folders.map((f) => {
            const on = meeting.folderId === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => moveFolder(f.id)}
                style={[styles.folderChip, on && { backgroundColor: f.color, borderColor: '#0A0A0A' }]}
              >
                <Text style={[styles.folderChipText, on && { color: f.textColor, fontWeight: '900' }]}>
                  {f.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.pdfBtn} onPress={() => exportNotulenPdf(meeting)}>
            <Text style={styles.pdfText}>
              {template === 'instansi' ? 'PDF Kop Surat' : 'Export PDF'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.waBtn} onPress={() => shareToWhatsApp(meeting)}>
            <Text style={styles.waText}>Share WA</Text>
          </TouchableOpacity>
        </View>

        {/* Primary Gemini Summarize & Final Decision CTA */}
        <TouchableOpacity
          style={styles.geminiBtn}
          disabled={summarizing}
          onPress={() => runGeminiSummary(undefined, meeting.notulen.crosschecked ?? true)}
        >
          {summarizing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.geminiBtnText}>
              ✨ Rangkum &amp; Ambil Keputusan dgn Gemini
            </Text>
          )}
        </TouchableOpacity>

        {/* 3 Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'crosscheck' && styles.tabCrosscheck]}
            onPress={() => setTab('crosscheck')}
          >
            <Text style={[styles.tabText, tab === 'crosscheck' && styles.tabTextDark]}>Crosscheck</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'transkrip' && styles.tabActive]}
            onPress={() => setTab('transkrip')}
          >
            <Text style={[styles.tabText, tab === 'transkrip' && styles.tabTextActive]}>Transkrip</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'notulen' && styles.tabActive]}
            onPress={() => setTab('notulen')}
          >
            <Text style={[styles.tabText, tab === 'notulen' && styles.tabTextActive]}>Notulen</Text>
          </TouchableOpacity>
        </View>

        {tab === 'crosscheck' && (
          <View style={styles.stack}>
            <View style={styles.mapCard}>
              <Text style={styles.mapTitle}>Ganti Inisial → Nama Asli</Text>
              <Text style={styles.mapSub}>
                Perubahan otomatis tersimpan &amp; ikut memperbarui semua dialog, peserta, dan To-Do.
              </Text>
              {speakerSlots.map((slot) => {
                const col = getSpeakerColor(slot.id);
                return (
                  <View key={slot.id} style={styles.mapRow}>
                    <MobileInitialBadge name={slot.name} bg={col.bg} textColor={col.text} size={36} />
                    <TextInput
                      value={slot.name}
                      onChangeText={(txt) => renameSpeaker(slot.id, slot.name, txt)}
                      placeholder="Ketik nama asli..."
                      style={styles.mapInput}
                    />
                  </View>
                );
              })}
            </View>

            {meeting.segments.map((seg) => {
              const col = getSpeakerColor(seg.speakerId || seg.speaker);
              return (
                <View key={seg.id} style={styles.card}>
                  <View style={styles.rowTop}>
                    <View style={styles.rowSpeaker}>
                      <MobileInitialBadge name={seg.speaker} bg={col.bg} textColor={col.text} size={30} />
                      <Text style={styles.speaker}>{seg.speaker}</Text>
                    </View>
                    <View style={styles.tagSwitch}>
                      {(['KROMO', 'NGOKO', 'INDO'] as const).map((t) => (
                        <TouchableOpacity
                          key={t}
                          onPress={() => updateSegmentTag(seg.id, t)}
                          style={[
                            styles.miniTag,
                            { backgroundColor: LANG_META[t].color, opacity: seg.tag === t ? 1 : 0.35 },
                          ]}
                        >
                          <Text style={[styles.miniTagText, { color: LANG_META[t].textColor }]}>
                            {t[0]}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                  <TextInput
                    multiline
                    value={seg.text}
                    onChangeText={(txt) => updateSegmentText(seg.id, txt)}
                    style={styles.editBox}
                  />
                </View>
              );
            })}

            <TouchableOpacity style={styles.finalBtn} onPress={finalizeCrosscheck} disabled={summarizing}>
              {summarizing ? (
                <ActivityIndicator color="#FFE66D" />
              ) : (
                <Text style={styles.finalBtnText}>
                  {settings.geminiApiKey?.trim()
                    ? '✨ Fix & Rangkum dengan Gemini'
                    : '✓ Fix & Finalkan Notulen'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {tab === 'transkrip' && (
          <View style={styles.stack}>
            {meeting.segments.map((seg) => {
              const meta = LANG_META[seg.tag];
              const col = getSpeakerColor(seg.speakerId || seg.speaker);
              return (
                <View key={seg.id} style={styles.card}>
                  <View style={styles.rowTop}>
                    <View style={styles.rowSpeaker}>
                      <MobileInitialBadge name={seg.speaker} bg={col.bg} textColor={col.text} size={34} />
                      <Text style={styles.speaker}>{seg.speaker}</Text>
                    </View>
                    <View style={[styles.tagPill, { backgroundColor: meta.color }]}>
                      <Text style={[styles.tagText, { color: meta.textColor }]}>[{seg.tag}]</Text>
                    </View>
                  </View>
                  <Text style={styles.bodyText}>{seg.text}</Text>
                  {seg.translationIndo && seg.tag !== 'INDO' ? (
                    <Text style={styles.gloss}>Baku: {seg.translationIndo}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}

        {tab === 'notulen' && (
          <>
            <View style={styles.tplRow}>
              {TEMPLATE_OPTS.map((opt) => {
                const active = template === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.tplBtn, active && styles.tplActive]}
                    onPress={() =>
                      commit({
                        ...meeting,
                        notulen: { ...meeting.notulen, template: opt.key },
                      })
                    }
                  >
                    <Text style={[styles.tplText, active && styles.tplTextActive]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.card}>
              {template === 'instansi' && (
                <View style={styles.kop}>
                  <Text style={styles.kopSmall}>{kop.subJudul}</Text>
                  <Text style={styles.kopBig}>{kop.namaOrganisasi}</Text>
                  <Text style={styles.kopAddr}>{kop.alamat}</Text>
                </View>
              )}
              <Text style={styles.notulenTitle}>{meeting.notulen.judul}</Text>

              {finalDecision ? (
                <View style={styles.decisionBox}>
                  <Text style={styles.decisionLabel}>🎯 KEPUTUSAN AKHIR</Text>
                  <Text style={styles.decisionText}>
                    {finalDecision.replace(/^keputusan akhir:\s*/i, '')}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.sectionTitle}>Ringkasan</Text>
              <Text style={styles.bodyText}>{meeting.notulen.ringkasan}</Text>

              <Text style={styles.sectionTitle}>Peserta</Text>
              <View style={styles.pesertaWrap}>
                {meeting.notulen.peserta.map((p) => (
                  <View key={p} style={styles.pesertaPill}>
                    <MobileInitialBadge name={p} size={22} />
                    <Text style={styles.pesertaText}>{p}</Text>
                  </View>
                ))}
              </View>

              <Text style={styles.sectionTitle}>Poin Keputusan</Text>
              {meeting.notulen.keputusan.map((k, idx) => (
                <Text key={idx} style={styles.bullet}>
                  {idx + 1}. {k}
                </Text>
              ))}

              <Text style={styles.sectionTitle}>To-Do List</Text>
              {meeting.notulen.todoList.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.todo, t.done && styles.todoDone]}
                  onPress={() => toggleTodo(t.id)}
                >
                  <Text style={styles.todoMark}>{t.done ? '☑' : '☐'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.todoTask, t.done && styles.strike]}>{t.task}</Text>
                    <Text style={styles.todoMeta}>
                      {t.owner} • {t.due}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* Inline Gemini Key Prompt Modal */}
      <Modal transparent visible={showKeyModal} animationType="fade" onRequestClose={() => setShowKeyModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Hubungkan Google Gemini</Text>
            <Text style={styles.modalSub}>
              Tempel API Key gratis dari aistudio.google.com/apikey supaya NOIZ bisa merangkum 3 bahasa &amp; mengambil Keputusan Akhir secara akurat!
            </Text>
            <TextInput
              value={keyDraft}
              onChangeText={setKeyDraft}
              placeholder="AIza..."
              autoCapitalize="none"
              style={styles.modalInput}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowKeyModal(false)}>
                <Text style={styles.cancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={() => {
                  const k = keyDraft.trim();
                  if (!k) return;
                  onSaveSettings({ ...settings, geminiApiKey: k });
                  setShowKeyModal(false);
                  runGeminiSummary(k, true);
                }}
              >
                <Text style={styles.saveText}>Simpan &amp; Rangkum</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </GridPaperBg>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 50, paddingHorizontal: 18, paddingBottom: 112 },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 },
  emptyBig: { fontSize: 24, fontWeight: '900', color: '#0A0A0A' },
  emptyDesc: { fontSize: 13, color: 'rgba(10,10,10,0.6)', textAlign: 'center', marginTop: 6 },
  goRecordBtn: { marginTop: 18, backgroundColor: '#0A0A0A', borderRadius: 999, paddingHorizontal: 24, paddingVertical: 14 },
  goRecordText: { color: '#FFE66D', fontSize: 14, fontWeight: '900' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 32, fontWeight: '900', color: '#0A0A0A' },
  sub: { fontSize: 12, fontWeight: '700', color: 'rgba(10,10,10,0.55)', marginTop: 2 },
  trashBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  trashText: { fontSize: 17 },
  newNoteBtn: { backgroundColor: '#0A0A0A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 },
  newNoteText: { color: '#FFE66D', fontSize: 12, fontWeight: '900' },
  savedBanner: { marginTop: 12, backgroundColor: '#E5F8E8', borderRadius: 22, padding: 14, borderWidth: 1.5, borderColor: '#6BCB77' },
  savedBannerTitle: { fontSize: 13.5, fontWeight: '900', color: '#0C2B14', marginBottom: 10 },
  savedBannerRow: { flexDirection: 'row', gap: 8 },
  savedNewBtn: { flex: 1.15, backgroundColor: '#0A0A0A', borderRadius: 999, paddingVertical: 11, alignItems: 'center' },
  savedNewText: { color: '#FFE66D', fontSize: 12, fontWeight: '900' },
  savedFolderBtn: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 999, paddingVertical: 11, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(10,10,10,0.14)' },
  savedFolderText: { color: '#0A0A0A', fontSize: 12, fontWeight: '900' },
  folderChip: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(10,10,10,0.12)' },
  folderChipText: { fontSize: 11, fontWeight: '700', color: '#0A0A0A' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  pdfBtn: { flex: 1, backgroundColor: '#0A0A0A', borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  pdfText: { color: '#FFE66D', fontSize: 12, fontWeight: '900' },
  waBtn: { flex: 1, backgroundColor: '#6BCB77', borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  waText: { color: '#0C2B14', fontSize: 12, fontWeight: '900' },
  geminiBtn: { marginTop: 10, backgroundColor: '#4D96FF', borderRadius: 999, paddingVertical: 12, alignItems: 'center', shadowColor: '#4D96FF', shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  geminiBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  tabs: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 999, padding: 5, marginTop: 12 },
  tabBtn: { flex: 1, borderRadius: 999, paddingVertical: 10, alignItems: 'center' },
  tabCrosscheck: { backgroundColor: '#FF6B9D' },
  tabActive: { backgroundColor: '#0A0A0A' },
  tabText: { fontSize: 12, fontWeight: '800', color: 'rgba(10,10,10,0.55)' },
  tabTextDark: { color: '#2B0D17', fontWeight: '900' },
  tabTextActive: { color: '#FFFFFF' },
  tplRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  tplBtn: { flex: 1, borderRadius: 999, paddingVertical: 8, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.85)', borderWidth: 1, borderColor: 'rgba(10,10,10,0.1)' },
  tplActive: { backgroundColor: '#FFE66D', borderColor: '#0A0A0A' },
  tplText: { fontSize: 11, fontWeight: '800', color: 'rgba(10,10,10,0.6)' },
  tplTextActive: { color: '#2B2300' },
  stack: { gap: 12, marginTop: 14 },
  mapCard: { backgroundColor: '#FEFAE0', borderRadius: 24, padding: 16, borderWidth: 1, borderColor: 'rgba(10,10,10,0.1)' },
  mapTitle: { fontSize: 16, fontWeight: '900', color: '#0A0A0A' },
  mapSub: { fontSize: 11.5, color: 'rgba(10,10,10,0.6)', marginTop: 2, marginBottom: 10 },
  mapRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 8, marginTop: 7 },
  mapInput: { flex: 1, fontSize: 14, fontWeight: '800', color: '#0A0A0A' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 16, marginTop: 8, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  rowSpeaker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  speaker: { fontSize: 14, fontWeight: '900', color: '#0A0A0A' },
  tagSwitch: { flexDirection: 'row', gap: 4 },
  miniTag: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  miniTagText: { fontSize: 10, fontWeight: '900' },
  editBox: { backgroundColor: '#FAF8F2', borderRadius: 14, padding: 10, fontSize: 13.5, fontWeight: '600', color: '#0A0A0A', minHeight: 54 },
  finalBtn: { marginTop: 6, backgroundColor: '#0A0A0A', borderRadius: 999, paddingVertical: 15, alignItems: 'center' },
  finalBtnText: { color: '#FFE66D', fontSize: 14, fontWeight: '900' },
  tagPill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  tagText: { fontSize: 10, fontWeight: '900' },
  bodyText: { fontSize: 13.5, lineHeight: 20, color: '#1F1F1F', fontWeight: '600' },
  gloss: { fontSize: 12, marginTop: 8, backgroundColor: '#FAF8F2', padding: 9, borderRadius: 12, color: '#444' },
  kop: { borderBottomWidth: 2, borderColor: '#0A0A0A', paddingBottom: 10, alignItems: 'center', marginBottom: 14 },
  kopSmall: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, color: '#555' },
  kopBig: { fontSize: 14, fontWeight: '900', color: '#0A0A0A', marginTop: 2 },
  kopAddr: { fontSize: 10, color: '#666', marginTop: 2 },
  notulenTitle: { fontSize: 18, fontWeight: '900', color: '#0A0A0A', marginBottom: 10 },
  decisionBox: { backgroundColor: '#E8F3FF', borderRadius: 18, padding: 13, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(77,150,255,0.4)' },
  decisionLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1.2, color: '#1B59B0' },
  decisionText: { fontSize: 13.5, fontWeight: '800', color: '#0A1E3D', marginTop: 3, lineHeight: 19 },
  sectionTitle: { fontSize: 14, fontWeight: '900', color: '#0A0A0A', marginTop: 14, marginBottom: 6 },
  pesertaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pesertaPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FAF8F2', borderRadius: 999, paddingVertical: 4, paddingLeft: 4, paddingRight: 10 },
  pesertaText: { fontSize: 12, fontWeight: '700', color: '#0A0A0A' },
  bullet: { fontSize: 13, lineHeight: 19, color: '#222', marginBottom: 4 },
  todo: { flexDirection: 'row', gap: 10, backgroundColor: '#FAF8F2', padding: 12, borderRadius: 16, marginTop: 8 },
  todoDone: { backgroundColor: '#E5F8E8' },
  todoMark: { fontSize: 16 },
  todoTask: { fontSize: 13, fontWeight: '800', color: '#0A0A0A' },
  strike: { textDecorationLine: 'line-through', color: '#666' },
  todoMeta: { fontSize: 11, color: '#666', marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FEFAE0', borderRadius: 26, padding: 20 },
  modalTitle: { fontSize: 19, fontWeight: '900', color: '#0A0A0A' },
  modalSub: { fontSize: 12, color: 'rgba(10,10,10,0.68)', marginTop: 5, lineHeight: 17 },
  modalInput: { marginTop: 12, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 11, fontSize: 13, borderWidth: 1, borderColor: 'rgba(10,10,10,0.12)' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn: { flex: 1, backgroundColor: '#EFEBE1', borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  cancelText: { fontWeight: '800', color: '#0A0A0A' },
  saveBtn: { flex: 1.3, backgroundColor: '#4D96FF', borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  saveText: { fontWeight: '900', color: '#FFFFFF' },
});
