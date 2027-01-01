import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GridPaperBg } from '../components/GridPaperBg';
import { MOBILE_ASSETS } from '../assetsMap';

export function SplashScreen({ onEnter }: { onEnter: () => void }) {
  return (
    <GridPaperBg bg="#FEFAE0">
      <View style={styles.container}>
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>"Noiz sek, ngrungokne..."</Text>
        </View>

        <Image source={MOBILE_ASSETS.frogListening} style={styles.frog} resizeMode="contain" />

        <Text style={styles.wordmark}>NOIZ</Text>
        <Text style={styles.sub}>
          Notulensi rapat 3 bahasa (Indonesia, Jawa Ngoko, Jawa Kromo Alus) — untuk kerja, kuliah, komunitas, maupun instansi.
        </Text>

        <TouchableOpacity style={styles.cta} onPress={onEnter} activeOpacity={0.9}>
          <Text style={styles.ctaText}>Mulai Rapat Sekarang</Text>
        </TouchableOpacity>
      </View>
    </GridPaperBg>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  bubble: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: 'rgba(10,10,10,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  bubbleText: { fontSize: 15, fontWeight: '800', color: '#0A0A0A' },
  frog: { width: 190, height: 190 },
  wordmark: {
    marginTop: 8,
    fontSize: 72,
    fontWeight: '900',
    letterSpacing: -3,
    color: '#0A0A0A',
  },
  sub: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(10,10,10,0.62)',
    textAlign: 'center',
    lineHeight: 20,
  },
  cta: {
    marginTop: 28,
    backgroundColor: '#0A0A0A',
    borderRadius: 999,
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  ctaText: { color: '#FFE66D', fontSize: 15, fontWeight: '800' },
});
