import React, { useState } from 'react';
import { ActivityIndicator, Pressable } from 'react-native';
import { Mic, MicOff } from 'lucide-react-native';
import { Colors, Shadow } from '../constants/theme';
import { useLanguage } from '../context/LanguageContext';
import type { VoiceControl } from '../hooks/useVoiceControl';
import VoiceModelsModal from './VoiceModelsModal';

interface Props {
  voice: VoiceControl;
  size?: number;
}

/** Segurar para falar. Sem o idioma baixado, o toque abre a tela de download. */
export default function VoiceButton({ voice, size = 48 }: Props) {
  const { t } = useLanguage();
  const [showModels, setShowModels] = useState(false);
  const missing = voice.status === 'missing';
  const Icon = missing ? MicOff : Mic;

  return (
    <>
      <Pressable
        onPressIn={voice.press}
        onPressOut={voice.release}
        onPress={() => missing && setShowModels(true)}
        // O dedo pode escorregar enquanto a pessoa fala
        pressRetentionOffset={200}
        accessibilityRole="button"
        accessibilityLabel={t(missing ? 'voice_button_missing' : 'voice_button')}
        accessibilityState={{ busy: voice.status === 'loading' }}
        style={{
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 3,
          borderColor: Colors.dark,
          backgroundColor: voice.listening ? Colors.danger : missing ? Colors.grayMid : Colors.green,
          ...Shadow.neo,
        }}
      >
        {voice.status === 'loading'
          ? <ActivityIndicator color={Colors.dark} />
          : <Icon size={size * 0.45} color={voice.listening ? Colors.white : Colors.dark} strokeWidth={2.5} />}
      </Pressable>
      <VoiceModelsModal
        visible={showModels}
        onClose={() => {
          setShowModels(false);
          voice.reload();
        }}
      />
    </>
  );
}
