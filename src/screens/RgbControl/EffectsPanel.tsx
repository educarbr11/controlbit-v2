import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import Slider from '@react-native-community/slider';
import { Rainbow, Blend, HeartPulse } from 'lucide-react-native';
import { Colors, FontFamily } from '../../constants/theme';
import { useLanguage } from '../../context/LanguageContext';
import { EffectMode } from '../../utils/color';
import { TranslationKey } from '../../i18n/translations';

interface Props {
  mode: EffectMode | null;
  /** Tocar no modo ativo para ele. */
  onSelect: (mode: EffectMode) => void;
  speed: number;
  onSpeed: (speed: number) => void;
}

const MODES: { key: EffectMode; label: TranslationKey; hint: TranslationKey | null; Icon: typeof Rainbow }[] = [
  { key: 'rainbow', label: 'rgb_fx_rainbow', hint: null, Icon: Rainbow },
  { key: 'fade', label: 'rgb_fx_fade', hint: 'rgb_fx_fade_hint', Icon: Blend },
  { key: 'pulse', label: 'rgb_fx_pulse', hint: 'rgb_fx_pulse_hint', Icon: HeartPulse },
];

export default function EffectsPanel({ mode, onSelect, speed, onSpeed }: Props) {
  const { t } = useLanguage();
  const hint = MODES.find((m) => m.key === mode)?.hint;
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {MODES.map(({ key, label, Icon }) => {
          const active = mode === key;
          return (
            <TouchableOpacity
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              activeOpacity={0.85}
              onPress={() => onSelect(key)}
              style={{
                flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12,
                backgroundColor: active ? Colors.yellow : Colors.white,
                borderWidth: 3, borderColor: Colors.dark,
              }}
            >
              <Icon size={24} color={Colors.dark} strokeWidth={2.5} />
              <Text style={{ fontFamily: FontFamily.title, fontSize: 11, letterSpacing: 0.5, color: Colors.dark }}>
                {t(label)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontFamily: FontFamily.title, fontSize: 13, letterSpacing: 1, color: Colors.dark }}>
            {t('rgb_fx_speed')}
          </Text>
          <View style={{ minWidth: 52, paddingVertical: 2, paddingHorizontal: 8, alignItems: 'center', backgroundColor: Colors.white, borderWidth: 3, borderColor: Colors.dark }}>
            <Text style={{ fontFamily: FontFamily.monoBold, fontSize: 13, color: Colors.dark }}>{speed}</Text>
          </View>
        </View>
        <Slider
          accessibilityLabel={t('rgb_fx_speed')}
          minimumValue={1}
          maximumValue={10}
          step={1}
          value={speed}
          onValueChange={(v) => onSpeed(Math.round(v))}
          minimumTrackTintColor={Colors.dark}
          maximumTrackTintColor={Colors.grayMid}
          thumbTintColor={Colors.dark}
          style={{ height: 40 }}
        />
      </View>

      {hint && (
        <Text style={{ fontFamily: FontFamily.mono, fontSize: 10, color: Colors.dark }}>{t(hint)}</Text>
      )}
    </View>
  );
}
