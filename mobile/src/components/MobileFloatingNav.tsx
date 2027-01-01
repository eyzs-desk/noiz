import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export type MobileRoute = 'saved' | 'record' | 'result';

interface Props {
  active: MobileRoute;
  onNavigate: (route: MobileRoute) => void;
}

const ITEMS: Array<{ route: MobileRoute; glyph: string; label: string }> = [
  { route: 'saved', glyph: '📁', label: 'Folder' },
  { route: 'record', glyph: '🎙', label: 'Rekam' },
  { route: 'result', glyph: '✓', label: 'Notulen' },
];

export function MobileFloatingNav({ active, onNavigate }: Props) {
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
              <Text style={[styles.label, isOn && styles.labelActive]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    justifyContent: 'center',
  },
  btnActive: {
    backgroundColor: '#0A0A0A',
  },
  glyph: { fontSize: 16, opacity: 0.55 },
  glyphActive: { opacity: 1, color: '#FFE66D' },
  label: { fontSize: 12.5, fontWeight: '800', color: 'rgba(10,10,10,0.55)' },
  labelActive: { color: '#FFFFFF' },
});
