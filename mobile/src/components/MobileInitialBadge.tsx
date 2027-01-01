import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getInitials, getSpeakerColor } from '@noiz/shared';

interface Props {
  name?: string;
  initials?: string;
  bg?: string;
  textColor?: string;
  size?: number;
}

export function MobileInitialBadge({ name = 'P1', initials, bg, textColor, size = 44 }: Props) {
  const label = (initials || getInitials(name)).slice(0, 3);
  const auto = getSpeakerColor(name);
  const fontSize = size >= 50 ? 18 : size >= 40 ? 14 : size >= 30 ? 11 : 10;

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg ?? auto.bg,
        },
      ]}
    >
      <Text style={[styles.label, { color: textColor ?? auto.text, fontSize }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  label: {
    fontWeight: '900',
    letterSpacing: -0.3,
  },
});
