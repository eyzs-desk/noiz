import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SEED_CHATS } from '@noiz/shared';
import { GridPaperBg } from '../components/GridPaperBg';
import { MOBILE_ASSETS } from '../assetsMap';
import { MobileInitialBadge } from '../components/MobileInitialBadge';
import type { MobileRoute } from '../components/MobileFloatingNav';

export function ChatsScreen({ onNavigate }: { onNavigate: (route: MobileRoute) => void }) {
  return (
    <GridPaperBg>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Chats</Text>
          <Text style={styles.count}>{SEED_CHATS.length} chats</Text>
        </View>
        <Text style={styles.hint}>
          Profil memakai inisial otomatis (P1, P2, P3, AI). Ganti ke nama asli di Mode Crosscheck.
        </Text>

        <View style={styles.list}>
          {SEED_CHATS.map((chat) => (
            <TouchableOpacity
              key={chat.id}
              activeOpacity={0.9}
              onPress={() => onNavigate('result')}
              style={[styles.bubble, { backgroundColor: chat.color }]}
            >
              <MobileInitialBadge
                name={chat.sender}
                initials={chat.initials}
                bg={chat.avatarBg}
                textColor={chat.avatarText}
                size={52}
              />
              <View style={styles.body}>
                <View style={styles.topRow}>
                  <Text style={[styles.sender, { color: chat.textColor }]}>{chat.sender}</Text>
                  <View style={styles.badge}>
                    <Text style={[styles.badgeText, { color: chat.textColor }]}>{chat.langBadge}</Text>
                  </View>
                  <Text style={[styles.time, { color: chat.textColor }]}>{chat.time}</Text>
                </View>
                <Text style={[styles.msg, { color: chat.textColor }]}>{chat.message}</Text>
              </View>
              {chat.unread ? (
                <View style={styles.unread}>
                  <Text style={styles.unreadText}>{chat.unread}</Text>
                </View>
              ) : null}
              {chat.sticker === 'cassette' && (
                <Image source={MOBILE_ASSETS.stickerCassette} style={styles.sticker} resizeMode="contain" />
              )}
              {chat.sticker === 'frog' && (
                <Image source={MOBILE_ASSETS.frogListening} style={styles.sticker} resizeMode="contain" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </GridPaperBg>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 52, paddingHorizontal: 18, paddingBottom: 112 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 44, fontWeight: '900', color: '#0A0A0A', letterSpacing: -1.6 },
  count: { fontSize: 15, fontWeight: '700', color: '#0A0A0A' },
  hint: { fontSize: 12, fontWeight: '600', color: 'rgba(10,10,10,0.55)', marginTop: 4 },
  list: { marginTop: 18, gap: 14 },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  body: { flex: 1 },
  topRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  sender: { fontSize: 16, fontWeight: '900' },
  badge: { backgroundColor: 'rgba(0,0,0,0.1)', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { fontSize: 9, fontWeight: '900' },
  time: { fontSize: 11, opacity: 0.65, fontWeight: '700' },
  msg: { fontSize: 12.5, lineHeight: 17, fontWeight: '600', marginTop: 3 },
  unread: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#0A0A0A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  sticker: { width: 44, height: 44 },
});
