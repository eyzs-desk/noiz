import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  DEFAULT_KOP_SURAT,
  LANG_META,
  type MeetingRecord,
  type NotulenTemplate,
} from '@noiz/shared';
import { GridPaperBg } from '../components/GridPaperBg';
import { exportNotulenPdf, shareToWhatsApp } from '../services/export';

const TEMPLATE_OPTS: Array<{ key: NotulenTemplate; label: string }> = [
  { key: 'umum', label: 'Umum' },
  { key: 'komunitas', label: 'Komunitas' },
  { key: 'instansi', label: 'Kop Surat' },
];

export function ResultScreen({ meeting }: { meeting: MeetingRecord }) {
  const [tab, setTab] = useState<'transkrip' | 'notulen'>('notulen');
  const [template, setTemplate] = useState<NotulenTemplate>(meeting.notulen.template ?? 'umum');
  const [todos, setTodos] = useState(meeting.notulen.todoList);
  const kop = meeting.notulen.kopSurat ?? DEFAULT_KOP_SURAT;

  const toggleTodo = (id: string) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const currentMeeting: MeetingRecord = {
    ...meeting,
    notulen: {
      ...meeting.notulen,
      template,
      todoList: todos,
    },
  };

  return (
    <GridPaperBg>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Hasil Notulen</Text>
        <Text style={styles.sub}>{meeting.date} • {meeting.duration}</Text>

        {/* Export actions: Export PDF / Share WA */}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.pdfBtn} onPress={() => exportNotulenPdf(currentMeeting)}>
            <Text style={styles.pdfText}>
              {template === 'instansi' ? 'PDF Kop Surat' : 'Export PDF'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.waBtn} onPress={() => shareToWhatsApp(currentMeeting)}>
            <Text style={styles.waText}>Share WA</Text>
          </TouchableOpacity>
        </View>

        {/* Template Switcher: Umum / Komunitas / Kop Surat */}
        <View style={styles.tplRow}>
          {TEMPLATE_OPTS.map((opt) => {
            const active = template === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.tplBtn, active && styles.tplActive]}
                onPress={() => setTemplate(opt.key)}
              >
                <Text style={[styles.tplText, active && styles.tplTextActive]}>{opt.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 2 Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'transkrip' && styles.tabActive]}
            onPress={() => setTab('transkrip')}
          >
            <Text style={[styles.tabText, tab === 'transkrip' && styles.tabTextActive]}>
              Transkrip Asli
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'notulen' && styles.tabActive]}
            onPress={() => setTab('notulen')}
          >
            <Text style={[styles.tabText, tab === 'notulen' && styles.tabTextActive]}>
              Notulen Rapi
            </Text>
          </TouchableOpacity>
        </View>

        {tab === 'transkrip' ? (
          <View style={styles.stack}>
            {meeting.segments.map((seg) => {
              const meta = LANG_META[seg.tag];
              return (
                <View key={seg.id} style={styles.card}>
                  <View style={styles.rowTop}>
                    <Text style={styles.speaker}>{seg.speaker}</Text>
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
        ) : (
          <View style={styles.card}>
            {template === 'instansi' && (
              <View style={styles.kop}>
                <Text style={styles.kopSmall}>{kop.subJudul}</Text>
                <Text style={styles.kopBig}>{kop.namaOrganisasi}</Text>
                <Text style={styles.kopAddr}>{kop.alamat}</Text>
              </View>
            )}
            <Text style={styles.notulenTitle}>{meeting.notulen.judul}</Text>
            <Text style={styles.sectionTitle}>Peserta</Text>
            <Text style={styles.bodyText}>{meeting.notulen.peserta.join(', ')}</Text>

            <Text style={styles.sectionTitle}>Keputusan &amp; Poin Utama</Text>
            {meeting.notulen.keputusan.map((k, idx) => (
              <Text key={idx} style={styles.bullet}>
                {idx + 1}. {k}
              </Text>
            ))}

            <Text style={styles.sectionTitle}>To-Do List</Text>
            {todos.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.todo, t.done && styles.todoDone]}
                onPress={() => toggleTodo(t.id)}
              >
                <Text style={styles.todoMark}>{t.done ? '☑' : '☐'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.todoTask, t.done && styles.strike]}>{t.task}</Text>
                  <Text style={styles.todoMeta}>{t.owner} • {t.due}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </GridPaperBg>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 52, paddingHorizontal: 18, paddingBottom: 112 },
  title: { fontSize: 34, fontWeight: '900', color: '#0A0A0A' },
  sub: { fontSize: 12, fontWeight: '700', color: 'rgba(10,10,10,0.55)', marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  pdfBtn: { flex: 1, backgroundColor: '#0A0A0A', borderRadius: 999, paddingVertical: 13, alignItems: 'center' },
  pdfText: { color: '#FFE66D', fontSize: 12, fontWeight: '900' },
  waBtn: { flex: 1, backgroundColor: '#6BCB77', borderRadius: 999, paddingVertical: 13, alignItems: 'center' },
  waText: { color: '#0C2B14', fontSize: 12, fontWeight: '900' },
  tplRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  tplBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(10,10,10,0.1)',
  },
  tplActive: { backgroundColor: '#FFE66D', borderColor: '#0A0A0A' },
  tplText: { fontSize: 11, fontWeight: '800', color: 'rgba(10,10,10,0.6)' },
  tplTextActive: { color: '#2B2300' },
  tabs: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 999, padding: 5, marginTop: 14 },
  tabBtn: { flex: 1, borderRadius: 999, paddingVertical: 11, alignItems: 'center' },
  tabActive: { backgroundColor: '#0A0A0A' },
  tabText: { fontSize: 13, fontWeight: '800', color: 'rgba(10,10,10,0.55)' },
  tabTextActive: { color: '#FFFFFF' },
  stack: { gap: 12, marginTop: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 18,
    marginTop: 14,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  speaker: { fontSize: 14, fontWeight: '900', color: '#0A0A0A' },
  tagPill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  tagText: { fontSize: 10, fontWeight: '900' },
  bodyText: { fontSize: 13.5, lineHeight: 20, color: '#1F1F1F', fontWeight: '600' },
  gloss: { fontSize: 12, marginTop: 8, backgroundColor: '#FAF8F2', padding: 9, borderRadius: 12, color: '#444' },
  kop: { borderBottomWidth: 2, borderColor: '#0A0A0A', paddingBottom: 10, alignItems: 'center', marginBottom: 14 },
  kopSmall: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, color: '#555' },
  kopBig: { fontSize: 14, fontWeight: '900', color: '#0A0A0A', marginTop: 2 },
  kopAddr: { fontSize: 10, color: '#666', marginTop: 2 },
  notulenTitle: { fontSize: 18, fontWeight: '900', color: '#0A0A0A', marginBottom: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '900', color: '#0A0A0A', marginTop: 14, marginBottom: 5 },
  bullet: { fontSize: 13, lineHeight: 19, color: '#222', marginBottom: 4 },
  todo: { flexDirection: 'row', gap: 10, backgroundColor: '#FAF8F2', padding: 12, borderRadius: 16, marginTop: 8 },
  todoDone: { backgroundColor: '#E5F8E8' },
  todoMark: { fontSize: 16 },
  todoTask: { fontSize: 13, fontWeight: '800', color: '#0A0A0A' },
  strike: { textDecorationLine: 'line-through', color: '#666' },
  todoMeta: { fontSize: 11, color: '#666', marginTop: 2 },
});
