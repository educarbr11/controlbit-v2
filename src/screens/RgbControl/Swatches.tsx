import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Colors } from '../../constants/theme';

export const PRESETS = [
  '#FF0000', '#FF7F00', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#B400FF', '#FFFFFF',
] as const;

interface DotProps {
  hex: string;
  onPress: () => void;
  onLongPress?: () => void;
  selected?: boolean;
}

/** Bolinha de cor (predefinição ou cor salva). */
export function Dot({ hex, onPress, onLongPress, selected }: DotProps) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={hex}
      activeOpacity={0.8}
      onPress={onPress}
      onLongPress={onLongPress}
      style={{
        width: 38, height: 38, borderRadius: 19, backgroundColor: hex,
        borderWidth: selected ? 5 : 3, borderColor: Colors.dark,
      }}
    />
  );
}
