import React from 'react';
import { View, Text } from 'react-native';
import Slider from '@react-native-community/slider';
import { Colors, FontFamily } from '../../constants/theme';
import { useLanguage } from '../../context/LanguageContext';
import { Rgb } from '../../utils/color';
import { TranslationKey } from '../../i18n/translations';

interface Props {
  value: Rgb;
  onChange: (key: keyof Rgb, v: number) => void;
  /** Dedo solto: envia o valor final sem esperar o throttle. */
  onComplete: () => void;
}

const CHANNELS: { key: keyof Rgb; label: TranslationKey; color: string }[] = [
  { key: 'r', label: 'rgb_red', color: Colors.danger },
  { key: 'g', label: 'rgb_green', color: Colors.green },
  { key: 'b', label: 'rgb_blue', color: Colors.primary },
];

export default function RgbSliders({ value, onChange, onComplete }: Props) {
  const { t } = useLanguage();
  return (
    <View style={{ gap: 14 }}>
      {CHANNELS.map(({ key, label, color }) => (
        <View key={key}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontFamily: FontFamily.title, fontSize: 13, color: Colors.dark, letterSpacing: 1 }}>
              {t(label)}
            </Text>
            <View
              style={{
                minWidth: 52, paddingVertical: 2, paddingHorizontal: 8, alignItems: 'center',
                backgroundColor: Colors.white, borderWidth: 3, borderColor: Colors.dark,
              }}
            >
              <Text style={{ fontFamily: FontFamily.monoBold, fontSize: 13, color: Colors.dark }}>
                {value[key]}
              </Text>
            </View>
          </View>
          <Slider
            accessibilityLabel={t(label)}
            minimumValue={0}
            maximumValue={255}
            step={1}
            value={value[key]}
            onValueChange={(v) => onChange(key, Math.round(v))}
            onSlidingComplete={onComplete}
            minimumTrackTintColor={color}
            maximumTrackTintColor={Colors.grayMid}
            thumbTintColor={color}
            style={{ height: 40 }}
          />
        </View>
      ))}
    </View>
  );
}
