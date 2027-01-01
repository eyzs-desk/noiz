import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MOBILE_ASSETS } from '../assetsMap';
import type { MobileRoute } from '../components/MobileFloatingNav';

const PREVIEW_ROWS = [
  {
    id: 'p1',
    sender: 'Mbah Roo sent:',
    avatar: MOBILE_ASSETS.avatars['mbah-roo'],
    prefix: '...kulo nyuwun ',
    bold: 'review proposal klien',
    suffix: ' dinten niki.',
    sticker: MOBILE_ASSETS.stickerMic,
    badge: { label: 'KROMO', bg: '#FF6B9D', fg: '#2B0D17' },
  },
  {
    id: 'p2',
    sender: 'Jordan sent:',
    avatar: MOBILE_ASSETS.avatars.jordan,
    prefix: 'Rek, tim desain ',
    bold: 'wes siap revisi',
    suffix: ' meetup sore.',
    sticker: MOBILE_ASSETS.stickerScooter,
    badge: { label: 'NGOKO', bg: '#FFE66D', fg: '#2B2300' },
  },
  {
    id: 'p3',
    sender: 'Molly sent:',
    avatar: MOBILE_ASSETS.avatars.molly,
    prefix: '...rekap notulen & ',
    bold: 'ngopi bareng',
    suffix: ' terus export PDF!',
    sticker: MOBILE_ASSETS.stickerEsteh,
    badge: { label: 'INDO', bg: '#FF8C42', fg: '#2E1300' },
  },
];

export function HomeScreen({ onNavigate }: { onNavigate: (route: MobileRoute) => void }) {
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header Today • NOIZ */}
        <View style={styles.header}>
          <Text style={styles.title}>Today</Text>
          <View style={styles.meta}>
            <View style={styles.dotRow}>
              <View style={styles.orangeDot} />
              <Text style={styles.metaTop}>NOIZ</Text>
            </View>
            <Text style={styles.metaSub}>Jumat, 1 Jan</Text>
          </View>
        </View>

        {/* Big expressive hero text with inline die-cut sticker images */}
        <View style={styles.heroWrap}>
          <Text style={styles.heroText}>
            Hi! Dinten iki ono <Text style={styles.heroBold}>meeting proyek </Text>
            <Image source={MOBILE_ASSETS.stickerNotebook} style={styles.inlineSticker} />
            , rekam <Image source={MOBILE_ASSETS.stickerMic} style={styles.inlineStickerTall} />{' '}
            <Text style={styles.heroBold}>diskusi santai</Text>, lanjut{' '}
            <Text style={styles.heroBold}>meetup tim </Text>
            <Image source={MOBILE_ASSETS.stickerScooter} style={styles.inlineStickerWide} /> lan{' '}
            <Image source={MOBILE_ASSETS.stickerEsteh} style={styles.inlineStickerTall} />{' '}
            <Text style={styles.heroBold}>notulen rapi</Text> siap share.
          </Text>

          <View style={styles.basedRow}>
            <Text style={styles.basedText}>Based on 3 chats</Text>
            <View style={styles.avatarStack}>
              <Image source={MOBILE_ASSETS.avatars['mbah-roo']} style={styles.miniAvatar} />
              <Image source={MOBILE_ASSETS.avatars.jordan} style={[styles.miniAvatar, styles.overlap]} />
              <Image source={MOBILE_ASSETS.avatars.molly} style={[styles.miniAvatar, styles.overlap]} />
            </View>
          </View>
        </View>

        {/* Rounded-top cream bottom sheet: From your chats: */}
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>From your chats:</Text>
            <TouchableOpacity style={styles.chip} onPress={() => onNavigate('chats')}>
              <Text style={styles.chipText}>3 chats</Text>
            </TouchableOpacity>
          </View>

          {PREVIEW_ROWS.map((row) => (
            <TouchableOpacity
              key={row.id}
              style={styles.row}
              onPress={() => onNavigate('chats')}
              activeOpacity={0.85}
            >
              <Image source={row.avatar} style={styles.rowAvatar} />
              <View style={styles.rowBody}>
                <View style={styles.senderRow}>
                  <Text style={styles.sender}>{row.sender}</Text>
                  <View style={[styles.langPill, { backgroundColor: row.badge.bg }]}>
                    <Text style={[styles.langText, { color: row.badge.fg }]}>{row.badge.label}</Text>
                  </View>
                </View>
                <Text style={styles.rowMsg} numberOfLines={2}>
                  {row.prefix}
                  <Text style={styles.rowBold}>{row.bold}</Text>
                  {row.suffix}
                </Text>
              </View>
              <Image source={row.sticker} style={styles.rowSticker} resizeMode="contain" />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0A0A' },
  scroll: { flexGrow: 1, justifyContent: 'space-between', paddingTop: 52 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 22,
  },
  title: { fontSize: 48, fontWeight: '900', color: '#FFFFFF', letterSpacing: -1.8 },
  meta: { alignItems: 'flex-end', paddingTop: 8 },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  orangeDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#FF8C42' },
  metaTop: { color: '#FF8C42', fontWeight: '800', fontSize: 15 },
  metaSub: { color: 'rgba(255,255,255,0.52)', fontWeight: '600', fontSize: 13, marginTop: 2 },
  heroWrap: { paddingHorizontal: 22, paddingVertical: 28 },
  heroText: { fontSize: 27, lineHeight: 39, color: 'rgba(255,255,255,0.5)', fontWeight: '500' },
  heroBold: { color: '#FFFFFF', fontWeight: '800' },
  inlineSticker: { width: 34, height: 28 },
  inlineStickerTall: { width: 28, height: 34 },
  inlineStickerWide: { width: 40, height: 28 },
  basedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20 },
  basedText: { color: 'rgba(255,255,255,0.52)', fontSize: 13, fontWeight: '600' },
  avatarStack: { flexDirection: 'row' },
  miniAvatar: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#0A0A0A' },
  overlap: { marginLeft: -8 },
  sheet: {
    backgroundColor: '#FAF8F2',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 110,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sheetTitle: { fontSize: 20, fontWeight: '900', color: '#0A0A0A' },
  chip: { backgroundColor: '#EFEBE1', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '800', color: '#0A0A0A' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowAvatar: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: '#FFFFFF' },
  rowBody: { flex: 1 },
  senderRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sender: { fontSize: 13, fontWeight: '800', color: '#0A0A0A' },
  langPill: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  langText: { fontSize: 9, fontWeight: '900' },
  rowMsg: { fontSize: 13, color: 'rgba(10,10,10,0.62)', marginTop: 2, lineHeight: 18 },
  rowBold: { color: '#0A0A0A', fontWeight: '800' },
  rowSticker: { width: 46, height: 46 },
});
