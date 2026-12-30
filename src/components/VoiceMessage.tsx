import React from 'react';
import { Text, View, ViewStyle } from 'react-native';
import { Colors, FontFamily } from '../constants/theme';

/** O que o app ouviu e fez, sobre a tela de controle. */
export default function VoiceMessage({ message, style }: { message: string; style: ViewStyle }) {
  if (!message) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        zIndex: 101,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderWidth: 3,
        borderColor: Colors.dark,
        backgroundColor: Colors.yellow,
        ...style,
      }}
    >
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: FontFamily.monoBold, fontSize: 12, color: Colors.dark }}>
        {message}
      </Text>
    </View>
  );
}
