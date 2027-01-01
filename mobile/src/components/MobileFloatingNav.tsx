import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export type MobileRoute = 'home' | 'saved' | 'record' | 'chats' | 'result';

interface Props {
  active: MobileRoute;
  onNavigate: (route: MobileRoute) => void;
}

const ITEMS: Array<{ route: MobileRoute; glyph: string; label: string }> = [
  { route: 'home', glyph: '📅', label: 'Today' },
  { route: 'saved', glyph: '📁', label: 'Saved' },
  { route: 'record', glyph: '🎙', label: 'Rekam' },
  { route: 'chats', glyph: '💬', label: 'Chats' },
];

export function MobileFloatingNav({ active, onNavigate }: Props) {
  const onResult = active === 'result';
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.pill}>
        {ITEMS.map((item) => {
          const isOn = active === item.route;
          return (
            <TouchableOpacity
              key={item.route}
              onPress={() => onNavigate(item.route)}
              activeOpacity={0.85}
              style={[styles.btn, isOn && styles.btnActive]}
              accessibilityLabel={item.label}
            >
              <Text style={[styles.glyph, isOn && styles.glyphActive]}>{item.glyph}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        onPress={() => onNavigate('result')}
        activeOpacity={0.85}
        style={[styles.resultBtn, onResult && styles.resultActive]}
        accessibilityLabel="Hasil dan Crosscheck"
      >
        <Text style={[styles.resultIcon, onResult && styles.resultIconActive]}>✓</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 4,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  btn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnActive: {
    backgroundColor: '#0A0A0A',
  },
  glyph: { fontSize: 17, opacity: 0.45 },
  glyphActive: { opacity: 1 },
  resultBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFE66D',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 9,
  },
  resultActive: {
    backgroundColor: '#0A0A0A',
    borderColor: '#0A0A0A',
  },
  resultIcon: { fontSize: 22, fontWeight: '900', color: '#2B2300' },
  resultIconActive: { color: '#FFE66D' },
});
