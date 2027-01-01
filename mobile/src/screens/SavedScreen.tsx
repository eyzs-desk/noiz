import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SEED_FOLDERS } from '@noiz/shared';
import { GridPaperBg } from '../components/GridPaperBg';
import { MOBILE_ASSETS } from '../assetsMap';
import type { MobileRoute } from '../components/MobileFloatingNav';

export function SavedScreen({ onNavigate }: { onNavigate: (route: MobileRoute) => void }) {
  const [search, setSearch] = useState('');

  const folders = SEED_FOLDERS.filter((f) =>
    f.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <GridPaperBg>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Saved</Text>
          <View style={styles.rightHeader}>
            <Text style={styles.count}>{SEED_FOLDERS.length} folders</Text>
            <TouchableOpacity style={styles.addBtn} onPress={() => onNavigate('record')}>
              <Text style={styles.addText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Cari folder, kerja, kuliah, Kromo, Ngoko..."
          placeholderTextColor="rgba(10,10,10,0.4)"
          style={styles.search}
        />

        <View style={styles.grid}>
          {folders.slice(0, 6).map((f) => (
            <TouchableOpacity
              key={f.id}
              style={styles.folderSlot}
              onPress={() => onNavigate('result')}
              activeOpacity={0.88}
            >
              <View style={[styles.tab, { backgroundColor: f.tabColor }]} />
              <View style={[styles.back, { backgroundColor: f.tabColor }]} />
              {f.hasFrogOverlay && (
                <Image source={MOBILE_ASSETS.frogListening} style={styles.miniFrog} resizeMode="contain" />
              )}
              <View style={[styles.pocket, { backgroundColor: f.color }]}>
                <Text style={[styles.folderName, { color: f.textColor }]} numberOfLines={1}>
                  {f.name}
                </Text>
                <Text style={[styles.folderCount, { color: f.textColor }]}>
                  {f.itemCount} items
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <Image source={MOBILE_ASSETS.frogClimbing} style={styles.climbingFrog} resizeMode="contain" />
      </ScrollView>
    </GridPaperBg>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 52, paddingHorizontal: 18, paddingBottom: 110 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 44, fontWeight: '900', color: '#0A0A0A', letterSpacing: -1.6 },
  rightHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  count: { fontSize: 15, fontWeight: '700', color: '#0A0A0A' },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFEBE1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontSize: 22, fontWeight: '700', color: '#0A0A0A', marginTop: -2 },
  search: {
    marginTop: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '600',
    borderWidth: 1,
    borderColor: 'rgba(10,10,10,0.08)',
  },
  grid: {
    marginTop: 22,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 20,
  },
  folderSlot: { width: '47.5%', paddingTop: 16 },
  tab: { position: 'absolute', top: 0, left: 0, width: '45%', height: 18, borderTopLeftRadius: 12, borderTopRightRadius: 8 },
  back: { position: 'absolute', top: 10, left: 0, right: 0, bottom: 2, borderRadius: 18 },
  pocket: {
    height: 88,
    borderRadius: 18,
    padding: 14,
    justifyContent: 'flex-end',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  folderName: { fontSize: 16, fontWeight: '900' },
  folderCount: { fontSize: 12, fontWeight: '700', opacity: 0.72, marginTop: 2 },
  miniFrog: { position: 'absolute', top: -18, right: 6, width: 48, height: 48, zIndex: 10 },
  climbingFrog: { width: 210, height: 180, alignSelf: 'center', marginTop: 18 },
});
