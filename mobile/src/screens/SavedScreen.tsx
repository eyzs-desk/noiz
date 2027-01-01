import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { MeetingFolder, MeetingRecord } from '@noiz/shared';
import { GridPaperBg } from '../components/GridPaperBg';
import { MOBILE_ASSETS } from '../assetsMap';

const FOLDER_COLORS = [
  { color: '#FF6B9D', tab: '#E04D80', text: '#2B0D17' },
  { color: '#FFE66D', tab: '#F2C500', text: '#2B2300' },
  { color: '#FF8C42', tab: '#E56B1F', text: '#2E1300' },
  { color: '#4D96FF', tab: '#266ED6', text: '#0A1E3D' },
  { color: '#C5B3E6', tab: '#A089CC', text: '#241838' },
  { color: '#6BCB77', tab: '#3FA84E', text: '#0C2B14' },
];

interface Props {
  folders: MeetingFolder[];
  meetings: MeetingRecord[];
  onCreateFolder: (folder: Omit<MeetingFolder, 'itemCount'>) => void;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onOpenMeeting: (meeting: MeetingRecord) => void;
  onDeleteMeeting: (id: string) => void;
  onRecordIntoFolder: (folderId: string) => void;
}

export function SavedScreen({
  folders,
  meetings,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onOpenMeeting,
  onDeleteMeeting,
  onRecordIntoFolder,
}: Props) {
  const [search, setSearch] = useState('');
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingFolder, setEditingFolder] = useState<MeetingFolder | null>(null);
  const [folderName, setFolderName] = useState('');
  const [colorIdx, setColorIdx] = useState(0);

  const openFolder = useMemo(
    () => folders.find((f) => f.id === openFolderId) ?? null,
    [folders, openFolderId]
  );

  const filteredFolders = useMemo(
    () =>
      folders.filter((f) =>
        f.name.toLowerCase().includes(search.trim().toLowerCase())
      ),
    [folders, search]
  );

  const unfiledMeetings = useMemo(
    () =>
      meetings.filter(
        (m) =>
          (!m.folderId || !folders.some((f) => f.id === m.folderId)) &&
          m.title.toLowerCase().includes(search.trim().toLowerCase())
      ),
    [meetings, folders, search]
  );

  const folderMeetings = useMemo(
    () => (openFolderId ? meetings.filter((m) => m.folderId === openFolderId) : []),
    [meetings, openFolderId]
  );

  const openCreateModal = () => {
    setEditingFolder(null);
    setFolderName('');
    setColorIdx(folders.length % FOLDER_COLORS.length);
    setModalVisible(true);
  };

  const openRenameModal = (f: MeetingFolder) => {
    setEditingFolder(f);
    setFolderName(f.name);
    setModalVisible(true);
  };

  const handleSaveFolder = () => {
    const clean = folderName.trim();
    if (!clean) return;
    if (editingFolder) {
      onRenameFolder(editingFolder.id, clean);
    } else {
      const pick = FOLDER_COLORS[colorIdx % FOLDER_COLORS.length];
      const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'folder';
      onCreateFolder({
        id: `${slug}-${Date.now()}`,
        name: clean,
        slug,
        color: pick.color,
        tabColor: pick.tab,
        textColor: pick.text,
        badgeInitials: clean.slice(0, 2).toUpperCase(),
        badgeBg: pick.text,
        badgeText: pick.color,
        filterTag: 'ALL',
        peekingCards: [{ title: clean, subtitle: 'Folder baru', bg: '#FFFFFF' }],
      });
    }
    setModalVisible(false);
    setFolderName('');
    setEditingFolder(null);
  };

  const confirmDeleteFolder = (f: MeetingFolder) => {
    Alert.alert(
      'Hapus Folder?',
      `Folder "${f.name}" akan dihapus. Notulen di dalamnya tetap aman di bagian "Belum Difolder".`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            onDeleteFolder(f.id);
            if (openFolderId === f.id) setOpenFolderId(null);
          },
        },
      ]
    );
  };

  const confirmDeleteMeeting = (m: MeetingRecord) => {
    Alert.alert('Hapus Notulen?', `Hapus "${m.title}" secara permanen dari HP?`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => onDeleteMeeting(m.id) },
    ]);
  };

  if (openFolder) {
    return (
      <GridPaperBg>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.detailHeader}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setOpenFolderId(null)}>
              <Text style={styles.backText}>←</Text>
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailTitle} numberOfLines={1}>
                {openFolder.name}
              </Text>
              <Text style={styles.detailSub}>{folderMeetings.length} notulen tersimpan</Text>
            </View>
            <TouchableOpacity style={styles.editIconBtn} onPress={() => openRenameModal(openFolder)}>
              <Text style={styles.editIconText}>✎</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.recordHereBtn, { backgroundColor: openFolder.color }]}
            onPress={() => onRecordIntoFolder(openFolder.id)}
          >
            <Text style={[styles.recordHereText, { color: openFolder.textColor }]}>
              🎙 Rekam ke Folder Ini
            </Text>
          </TouchableOpacity>

          {folderMeetings.length === 0 ? (
            <View style={styles.emptyBox}>
              <Image source={MOBILE_ASSETS.frogListening} style={styles.emptyFrog} resizeMode="contain" />
              <Text style={styles.emptyTitle}>Folder ini masih kosong</Text>
              <Text style={styles.emptySub}>
                Tekan tombol di atas untuk mulai merekam ke "{openFolder.name}".
              </Text>
            </View>
          ) : (
            <View style={styles.meetingList}>
              {folderMeetings.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={styles.meetingCard}
                  activeOpacity={0.88}
                  onPress={() => onOpenMeeting(m)}
                >
                  <View style={styles.meetingTop}>
                    <Text style={styles.meetingTitle} numberOfLines={1}>
                      {m.title}
                    </Text>
                    <TouchableOpacity onPress={() => confirmDeleteMeeting(m)} hitSlop={8}>
                      <Text style={styles.deleteMini}>✕</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.meetingMeta}>
                    {m.date} • {m.duration} • {m.segments.length} segmen
                  </Text>
                  <View style={styles.pillRow}>
                    <View
                      style={[
                        styles.statusChip,
                        { backgroundColor: m.notulen.crosschecked ? '#6BCB77' : '#FFE66D' },
                      ]}
                    >
                      <Text style={styles.statusChipText}>
                        {m.notulen.crosschecked ? '✓ Final' : 'Perlu Crosscheck'}
                      </Text>
                    </View>
                    <View style={styles.langCountChip}>
                      <Text style={styles.langCountText}>
                        K:{m.notulen.statistikBahasa.KROMO} N:{m.notulen.statistikBahasa.NGOKO} I:
                        {m.notulen.statistikBahasa.INDO}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>

        <Modal transparent visible={modalVisible} animationType="fade" onRequestClose={() => setModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Ganti Nama Folder</Text>
              <TextInput
                value={folderName}
                onChangeText={setFolderName}
                placeholder="Nama folder"
                style={styles.modalInput}
                autoFocus
              />
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                  <Text style={styles.cancelText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveFolder}>
                  <Text style={styles.saveText}>Simpan</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </GridPaperBg>
    );
  }

  return (
    <GridPaperBg>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>NOIZ</Text>
          <View style={styles.rightHeader}>
            <Text style={styles.count}>{folders.length} folder</Text>
            <TouchableOpacity style={styles.addBtn} onPress={openCreateModal} accessibilityLabel="Tambah folder baru">
              <Text style={styles.addText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {(folders.length > 0 || meetings.length > 0) && (
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Cari folder atau judul notulen..."
            placeholderTextColor="rgba(10,10,10,0.4)"
            style={styles.search}
          />
        )}

        {/* Clean Empty State when user hasn't created any folders yet */}
        {folders.length === 0 && meetings.length === 0 && (
          <View style={styles.emptyBox}>
            <Image source={MOBILE_ASSETS.frogListening} style={styles.emptyFrog} resizeMode="contain" />
            <Text style={styles.emptyTitle}>Mulai dengan bersih!</Text>
            <Text style={styles.emptySub}>
              Belum ada folder atau notulen. Kamu bisa langsung rekam rapat, atau buat folder pertamamu sesuai kebutuhan.
            </Text>
            <View style={styles.emptyCtas}>
              <TouchableOpacity style={styles.ctaDark} onPress={() => onRecordIntoFolder('')}>
                <Text style={styles.ctaDarkText}>🎙 Langsung Rekam</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.ctaLight} onPress={openCreateModal}>
                <Text style={styles.ctaLightText}>+ Buat Folder</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {folders.length > 0 && (
          <>
            <Text style={styles.hint}>Tap folder untuk membuka • Tahan folder untuk ubah nama / hapus.</Text>
            <View style={styles.grid}>
              {filteredFolders.map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={styles.folderSlot}
                  onPress={() => setOpenFolderId(f.id)}
                  onLongPress={() =>
                    Alert.alert(f.name, 'Pilih aksi untuk folder ini:', [
                      { text: 'Batal', style: 'cancel' },
                      { text: 'Ubah Nama', onPress: () => openRenameModal(f) },
                      { text: 'Hapus', style: 'destructive', onPress: () => confirmDeleteFolder(f) },
                    ])
                  }
                  activeOpacity={0.88}
                >
                  <View style={[styles.tab, { backgroundColor: f.tabColor }]} />
                  <View style={[styles.back, { backgroundColor: f.tabColor }]} />
                  <View style={[styles.pocket, { backgroundColor: f.color }]}>
                    <View style={styles.pocketBottom}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.folderName, { color: f.textColor }]} numberOfLines={1}>
                          {f.name}
                        </Text>
                        <Text style={[styles.folderCount, { color: f.textColor }]}>
                          {f.itemCount} notulen
                        </Text>
                      </View>
                      <View style={[styles.initBadge, { backgroundColor: f.badgeBg }]}>
                        <Text style={[styles.initBadgeText, { color: f.badgeText }]}>
                          {f.badgeInitials}
                        </Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Unfiled recordings (saved without choosing a folder) */}
        {unfiledMeetings.length > 0 && (
          <View style={{ marginTop: 22 }}>
            <Text style={styles.sectionTitle}>
              {folders.length === 0 ? 'Notulen Tersimpan' : 'Belum Difolder'}
            </Text>
            <View style={styles.meetingList}>
              {unfiledMeetings.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={styles.meetingCard}
                  activeOpacity={0.88}
                  onPress={() => onOpenMeeting(m)}
                >
                  <View style={styles.meetingTop}>
                    <Text style={styles.meetingTitle} numberOfLines={1}>
                      {m.title}
                    </Text>
                    <TouchableOpacity onPress={() => confirmDeleteMeeting(m)} hitSlop={8}>
                      <Text style={styles.deleteMini}>✕</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.meetingMeta}>
                    {m.date} • {m.duration} • {m.segments.length} segmen
                  </Text>
                  <View style={styles.pillRow}>
                    <View
                      style={[
                        styles.statusChip,
                        { backgroundColor: m.notulen.crosschecked ? '#6BCB77' : '#FFE66D' },
                      ]}
                    >
                      <Text style={styles.statusChipText}>
                        {m.notulen.crosschecked ? '✓ Final' : 'Perlu Crosscheck'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        <Image source={MOBILE_ASSETS.frogClimbing} style={styles.climbingFrog} resizeMode="contain" />
      </ScrollView>

      {/* Create / Rename Folder Modal */}
      <Modal transparent visible={modalVisible} animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingFolder ? 'Ubah Nama Folder' : 'Folder Baru'}
            </Text>
            <TextInput
              value={folderName}
              onChangeText={setFolderName}
              placeholder="Contoh: Kerja / Kuliah / Komunitas"
              placeholderTextColor="rgba(10,10,10,0.4)"
              style={styles.modalInput}
              autoFocus
            />
            {!editingFolder && (
              <View style={styles.colorRow}>
                {FOLDER_COLORS.map((c, idx) => (
                  <TouchableOpacity
                    key={c.color}
                    onPress={() => setColorIdx(idx)}
                    style={[
                      styles.colorDot,
                      { backgroundColor: c.color },
                      colorIdx === idx && styles.colorDotActive,
                    ]}
                  />
                ))}
              </View>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveFolder}>
                <Text style={styles.saveText}>{editingFolder ? 'Simpan' : 'Buat Folder'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </GridPaperBg>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 52, paddingHorizontal: 18, paddingBottom: 112 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 44, fontWeight: '900', color: '#0A0A0A', letterSpacing: -1.6 },
  rightHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  count: { fontSize: 14, fontWeight: '700', color: 'rgba(10,10,10,0.65)' },
  addBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#EFEBE1', alignItems: 'center', justifyContent: 'center' },
  addText: { fontSize: 24, fontWeight: '800', color: '#0A0A0A', marginTop: -2 },
  search: { marginTop: 14, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, fontSize: 14, fontWeight: '600', borderWidth: 1, borderColor: 'rgba(10,10,10,0.08)' },
  hint: { fontSize: 11, color: 'rgba(10,10,10,0.48)', marginTop: 12, textAlign: 'center', fontWeight: '600' },
  grid: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 },
  folderSlot: { width: '47.5%', paddingTop: 16 },
  tab: { position: 'absolute', top: 0, left: 0, width: '45%', height: 18, borderTopLeftRadius: 12, borderTopRightRadius: 8 },
  back: { position: 'absolute', top: 10, left: 0, right: 0, bottom: 2, borderRadius: 18 },
  pocket: { height: 88, borderRadius: 18, padding: 12, justifyContent: 'flex-end', shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  pocketBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  folderName: { fontSize: 15, fontWeight: '900' },
  folderCount: { fontSize: 11.5, fontWeight: '700', opacity: 0.72, marginTop: 2 },
  initBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  initBadgeText: { fontSize: 10, fontWeight: '900' },
  climbingFrog: { width: 170, height: 145, alignSelf: 'center', marginTop: 22 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EFEBE1', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 20, fontWeight: '900', color: '#0A0A0A' },
  detailTitle: { fontSize: 26, fontWeight: '900', color: '#0A0A0A' },
  detailSub: { fontSize: 12, fontWeight: '700', color: 'rgba(10,10,10,0.55)' },
  editIconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  editIconText: { fontSize: 17, color: '#0A0A0A' },
  recordHereBtn: { marginTop: 18, borderRadius: 999, paddingVertical: 14, alignItems: 'center' },
  recordHereText: { fontSize: 14, fontWeight: '900' },
  emptyBox: { marginTop: 26, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 28, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(10,10,10,0.06)' },
  emptyFrog: { width: 115, height: 115 },
  emptyTitle: { fontSize: 19, fontWeight: '900', color: '#0A0A0A', marginTop: 8 },
  emptySub: { fontSize: 12.5, color: 'rgba(10,10,10,0.62)', textAlign: 'center', marginTop: 5, lineHeight: 18 },
  emptyCtas: { flexDirection: 'row', gap: 10, marginTop: 18, width: '100%' },
  ctaDark: { flex: 1.2, backgroundColor: '#0A0A0A', borderRadius: 999, paddingVertical: 13, alignItems: 'center' },
  ctaDarkText: { color: '#FFE66D', fontSize: 13, fontWeight: '900' },
  ctaLight: { flex: 1, backgroundColor: '#FFE66D', borderRadius: 999, paddingVertical: 13, alignItems: 'center' },
  ctaLightText: { color: '#2B2300', fontSize: 13, fontWeight: '900' },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: '#0A0A0A', marginBottom: 10 },
  meetingList: { gap: 11 },
  meetingCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 15, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  meetingTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  meetingTitle: { flex: 1, fontSize: 15.5, fontWeight: '900', color: '#0A0A0A' },
  deleteMini: { fontSize: 15, fontWeight: '800', color: 'rgba(10,10,10,0.35)' },
  meetingMeta: { fontSize: 11.5, color: 'rgba(10,10,10,0.55)', marginTop: 4, fontWeight: '600' },
  pillRow: { flexDirection: 'row', gap: 8, marginTop: 9 },
  statusChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  statusChipText: { fontSize: 10, fontWeight: '900', color: '#0A0A0A' },
  langCountChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: '#EFEBE1' },
  langCountText: { fontSize: 10, fontWeight: '800', color: '#0A0A0A' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 22 },
  modalCard: { width: '100%', backgroundColor: '#FEFAE0', borderRadius: 28, padding: 22 },
  modalTitle: { fontSize: 21, fontWeight: '900', color: '#0A0A0A' },
  modalInput: { marginTop: 14, backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontWeight: '700', borderWidth: 1, borderColor: 'rgba(10,10,10,0.12)' },
  colorRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  colorDot: { width: 30, height: 30, borderRadius: 15 },
  colorDotActive: { borderWidth: 3, borderColor: '#0A0A0A' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancelBtn: { flex: 1, backgroundColor: '#EFEBE1', borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  cancelText: { fontSize: 13, fontWeight: '800', color: '#0A0A0A' },
  saveBtn: { flex: 1, backgroundColor: '#0A0A0A', borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  saveText: { fontSize: 13, fontWeight: '900', color: '#FFE66D' },
});
