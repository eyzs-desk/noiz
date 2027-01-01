import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

export function GridPaperBg({
  bg = '#FAF7EE',
  lineColor = 'rgba(30,25,18,0.06)',
  cell = 36,
  children,
}: {
  bg?: string;
  lineColor?: string;
  cell?: number;
  children: React.ReactNode;
}) {
  const vLines = Array.from({ length: 16 }, (_, i) => i * cell);
  const hLines = Array.from({ length: 34 }, (_, i) => i * cell);

  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        {vLines.map((x) => (
          <Line key={`v-${x}`} x1={x} y1={0} x2={x} y2={1200} stroke={lineColor} strokeWidth={1} />
        ))}
        {hLines.map((y) => (
          <Line key={`h-${y}`} x1={0} y1={y} x2={600} y2={y} stroke={lineColor} strokeWidth={1} />
        ))}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
