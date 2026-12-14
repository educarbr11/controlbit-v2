import React, { useMemo, useRef, useState } from 'react';
import { View, Image, PanResponder, LayoutChangeEvent } from 'react-native';
import { Colors } from '../../constants/theme';
import { useLanguage } from '../../context/LanguageContext';
import {
  Hsv, Rgb, hsvToRgb, hsvToWheelPoint, rgbToHex, rgbToHsv, wheelPointToHsv,
} from '../../utils/color';

const MAX_SIZE = 320;
const THUMB = 30;

interface Props {
  value: Rgb;
  onChange: (rgb: Rgb) => void;
  /** Dedo solto: envia o valor final sem esperar o throttle. */
  onComplete: () => void;
  /** true enquanto o dedo arrasta — a tela usa para travar a rolagem. */
  onDragState?: (dragging: boolean) => void;
}

export default function ColorWheel({ value, onChange, onComplete, onDragState }: Props) {
  const { t } = useLanguage();
  const [size, setSize] = useState(0); // 0 até o 1º layout: evita um frame maior que o card
  const radius = size / 2;

  // O matiz/saturação vivem aqui para o thumb não pular (RGB perde o matiz em branco/preto
  // e arredonda). Só ressincroniza quando a cor muda por fora (sliders, presets…).
  const hsvRef = useRef<Hsv>(rgbToHsv(value));
  const cur = hsvRef.current;
  if (rgbToHex(hsvToRgb(cur.h, cur.s, cur.v)) !== rgbToHex(value)) {
    const n = rgbToHsv(value);
    hsvRef.current = { h: n.s === 0 || n.v === 0 ? cur.h : n.h, s: n.s, v: n.v };
  }

  // O PanResponder é criado uma vez; lê tudo o que muda por ref.
  const live = useRef({ radius, onChange, onComplete, onDragState });
  live.current = { radius, onChange, onComplete, onDragState };

  const pick = (x: number, y: number) => {
    const { radius: r, onChange: change } = live.current;
    const hsv = wheelPointToHsv(x - r, y - r, r);
    hsvRef.current = hsv;
    change(hsvToRgb(hsv.h, hsv.s, hsv.v));
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          live.current.onDragState?.(true);
          pick(e.nativeEvent.locationX, e.nativeEvent.locationY);
        },
        onPanResponderMove: (e) => pick(e.nativeEvent.locationX, e.nativeEvent.locationY),
        onPanResponderRelease: () => { live.current.onDragState?.(false); live.current.onComplete(); },
        onPanResponderTerminate: () => { live.current.onDragState?.(false); live.current.onComplete(); },
      }),
    [],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(Math.min(MAX_SIZE, e.nativeEvent.layout.width));
    if (w > 0 && w !== size) setSize(w);
  };

  const p = hsvToWheelPoint(hsvRef.current.h, hsvRef.current.s, radius);

  return (
    <View onLayout={onLayout} style={{ alignItems: 'center' }}>
      {size > 0 && (
      <View {...pan.panHandlers} style={{ width: size, height: size }} accessibilityLabel={t('rgb_wheel_a11y')}>
        {/* pointerEvents none: o toque precisa chegar no container, para locationX/Y valerem para a roda toda */}
        <View pointerEvents="none">
          <Image source={require('../../../assets/color-wheel.png')} style={{ width: size, height: size }} />
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: THUMB,
            height: THUMB,
            borderRadius: THUMB / 2,
            left: radius + p.x - THUMB / 2,
            top: radius + p.y - THUMB / 2,
            backgroundColor: `rgb(${value.r},${value.g},${value.b})`,
            borderWidth: 4,
            borderColor: Colors.white,
            shadowColor: Colors.dark,
            shadowOpacity: 1,
            shadowRadius: 0,
            shadowOffset: { width: 2, height: 2 },
            elevation: 6,
          }}
        />
      </View>
      )}
    </View>
  );
}
