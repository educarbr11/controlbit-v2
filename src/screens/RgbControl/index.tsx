import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StatusBar, TextInput, Keyboard, Alert, AppState } from 'react-native';
import Slider from '@react-native-community/slider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, Activity, Plus, Power } from 'lucide-react-native';
import { Colors, FontFamily, Shadow } from '../../constants/theme';
import { useBluetooth } from '../../context/BluetoothContext';
import { useLanguage } from '../../context/LanguageContext';
import BluetoothStatusButton from '../../components/BluetoothButton';
import { useRgbSender } from '../../hooks/useRgbSender';
import { useRgbEffect } from '../../hooks/useRgbEffect';
import { applyBrightness, formatRgbCommand, swapGreenBlue, hexToRgb, rgbToHex, EffectMode, Rgb } from '../../utils/color';
import { RgbColorStorage, SavedColor } from '../../services/rgbColorStorage';
import RgbSliders from './RgbSliders';
import ColorWheel from './ColorWheel';
import EffectsPanel from './EffectsPanel';
import { Dot, PRESETS } from './Swatches';

type Tab = 'sliders' | 'wheel' | 'effects';
const TABS: { key: Tab; label: 'rgb_tab_sliders' | 'rgb_tab_wheel' | 'rgb_tab_effects' }[] = [
  { key: 'sliders', label: 'rgb_tab_sliders' },
  { key: 'wheel', label: 'rgb_tab_wheel' },
  { key: 'effects', label: 'rgb_tab_effects' },
];

const INITIAL_COLOR: Rgb = { r: 123, g: 63, b: 242 };

const card = {
  backgroundColor: Colors.white,
  borderWidth: 3,
  borderColor: Colors.dark,
  padding: 14,
  ...Shadow.neoSmall,
} as const;

export default function RgbControl() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { isConnected, sendCommand } = useBluetooth();

  const [swapGB, setSwapGB] = useState(true);
  const swapRef = useRef(true);
  const sender = useRgbSender(swapRef);

  const [color, setColor] = useState<Rgb>(INITIAL_COLOR);
  const [brightness, setBrightness] = useState(100);
  const [isOff, setIsOff] = useState(false);
  const [tab, setTab] = useState<Tab>('sliders');
  const [dragging, setDragging] = useState(false);
  const [saved, setSaved] = useState<SavedColor[]>([]);
  const [editingHex, setEditingHex] = useState(false);
  const [hexText, setHexText] = useState('');
  const [mode, setMode] = useState<EffectMode | null>(null);
  const [frame, setFrame] = useState<Rgb | null>(null);
  const [speed, setSpeed] = useState(5);

  // Os handlers dos controles são chamados em sequência rápida: leem o valor mais recente por ref.
  const colorRef = useRef(color);
  const brightnessRef = useRef(brightness);
  const modeRef = useRef<EffectMode | null>(null);
  const savedRef = useRef<SavedColor[]>([]);
  savedRef.current = saved;

  useEffect(() => {
    RgbColorStorage.getColors().then(setSaved);
    RgbColorStorage.getSwapGB().then((v) => { swapRef.current = v; setSwapGB(v); });
  }, []);

  // Para o efeito. sendStatic: volta à cor estática (parada manual, segundo plano, etc.);
  // quando outra cor vai ser enviada logo em seguida, não precisa.
  const stopEffect = (sendStatic: boolean) => {
    if (!modeRef.current) return;
    modeRef.current = null;
    setMode(null);
    setFrame(null);
    if (sendStatic) {
      sender.push(applyBrightness(colorRef.current, brightnessRef.current));
      sender.flush();
    }
  };

  const startEffect = (next: EffectMode) => {
    if (modeRef.current === next) return stopEffect(true);
    if (!isConnected) {
      Alert.alert(t('rgb_fx_bt_title'), t('rgb_fx_bt_msg'));
      return;
    }
    modeRef.current = next;
    setMode(next);
    setIsOff(false);
  };

  useRgbEffect({
    mode,
    speed,
    getInputs: () => {
      const list = savedRef.current.length >= 2 ? savedRef.current.map((c) => c.hex) : [...PRESETS];
      return { base: colorRef.current, fadeColors: list.map((h) => hexToRgb(h)!) };
    },
    onFrame: (rgb) => {
      if (!modeRef.current) return; // quadro atrasado depois de parar
      setFrame(rgb);
      sender.push(applyBrightness(rgb, brightnessRef.current));
    },
  });

  // As telas não desmontam em segundo plano: sem isto o efeito seguiria mandando cores.
  const stopRef = useRef(stopEffect);
  stopRef.current = stopEffect;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') stopRef.current(true);
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!isConnected) stopRef.current(false);
  }, [isConnected]);
  // Ao sair da tela com efeito ativo a placa não pode ficar presa num quadro intermediário.
  const sendRef = useRef(sendCommand);
  sendRef.current = sendCommand;
  useEffect(() => () => {
    if (modeRef.current) {
      const rgb = applyBrightness(colorRef.current, brightnessRef.current);
      sendRef.current(formatRgbCommand(swapRef.current ? swapGreenBlue(rgb) : rgb));
    }
  }, []);

  const handleColor = (next: Rgb, fromHexField = false) => {
    if (!fromHexField) Keyboard.dismiss(); // campo HEX focado ficaria com texto velho
    stopEffect(false); // cor manual ganha do efeito
    colorRef.current = next;
    setColor(next);
    setIsOff(false);
    sender.push(applyBrightness(next, brightnessRef.current));
  };

  const handleBrightness = (pct: number) => {
    brightnessRef.current = pct;
    setBrightness(pct);
    setIsOff(false);
    // Com efeito rodando o próximo quadro já usa o brilho novo; enviar a cor estática faria o LED piscar.
    if (!modeRef.current) sender.push(applyBrightness(colorRef.current, pct));
  };

  const toggleOff = () => {
    if (isOff && brightnessRef.current === 0) {
      handleBrightness(100); // LIGAR com brilho 0 não acenderia nada
      sender.flush();
      return;
    }
    const turningOff = !isOff;
    if (turningOff) stopEffect(false);
    setIsOff(turningOff);
    sender.push(turningOff ? { r: 0, g: 0, b: 0 } : applyBrightness(colorRef.current, brightnessRef.current));
    sender.flush();
  };

  const toggleSwap = () => {
    const next = !swapRef.current;
    swapRef.current = next;
    setSwapGB(next);
    RgbColorStorage.setSwapGB(next);
    if (modeRef.current) return; // o efeito reenvia no próximo quadro
    sender.push(isOff ? { r: 0, g: 0, b: 0 } : applyBrightness(colorRef.current, brightnessRef.current));
    sender.flush();
  };

  const handleHexText = (text: string) => {
    setHexText(text);
    const rgb = hexToRgb(text);
    if (rgb) handleColor(rgb, true);
  };

  const saveCurrent = async () => setSaved(await RgbColorStorage.addColor(rgbToHex(color)));
  const removeSaved = async (id: string) => setSaved(await RgbColorStorage.removeColor(id));

  // O swatch mostra o que o LED realmente emite (com brilho); o HEX é a cor cheia.
  const shown = isOff ? { r: 0, g: 0, b: 0 } : applyBrightness(mode && frame ? frame : color, brightness);
  const hexInvalid = editingHex && hexToRgb(hexText) === null;

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 12, paddingBottom: 12, paddingHorizontal: 16,
          flexDirection: 'row', alignItems: 'center', gap: 10,
          backgroundColor: Colors.primary, borderBottomWidth: 4, borderBottomColor: Colors.dark,
        }}
      >
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
          style={{
            width: 40, height: 40, alignItems: 'center', justifyContent: 'center',
            backgroundColor: Colors.yellow, borderWidth: 3, borderColor: Colors.dark, ...Shadow.neoSmall,
          }}
        >
          <ArrowLeft size={18} color={Colors.dark} strokeWidth={3} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: FontFamily.title, color: Colors.white, fontSize: 14, letterSpacing: 2 }}>
            {t('rgb_header_title')}
          </Text>
          <Text style={{ fontFamily: FontFamily.mono, color: '#BFC8E8', fontSize: 10, letterSpacing: 1 }}>
            {t('rgb_header_sub')}
          </Text>
        </View>
        <BluetoothStatusButton />
      </View>

      {!isConnected && (
        <View
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8,
            backgroundColor: Colors.yellow, borderBottomWidth: 2, borderBottomColor: Colors.dark,
          }}
        >
          <Activity size={14} color={Colors.dark} strokeWidth={2.5} />
          <Text style={{ fontFamily: FontFamily.monoBold, fontSize: 11, color: Colors.dark }}>
            {t('rgb_not_connected')}
          </Text>
        </View>
      )}

      <ScrollView
        scrollEnabled={!dragging}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Cor atual */}
        <View style={card}>
          <Text style={{ fontFamily: FontFamily.title, fontSize: 12, letterSpacing: 1, marginBottom: 10 }}>
            {t('rgb_current_color')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View
              style={{
                flex: 1, height: 84, borderWidth: 3, borderColor: Colors.dark,
                backgroundColor: `rgb(${shown.r},${shown.g},${shown.b})`,
              }}
            />
            <View style={{ justifyContent: 'center', alignItems: 'center', minWidth: 110 }}>
              <TextInput
                accessibilityLabel="HEX"
                value={editingHex ? hexText : rgbToHex(color)}
                onChangeText={handleHexText}
                onFocus={() => { setHexText(rgbToHex(color)); setEditingHex(true); }}
                onBlur={() => setEditingHex(false)}
                maxLength={7}
                autoCapitalize="characters"
                autoCorrect={false}
                spellCheck={false}
                style={{
                  width: 104, paddingVertical: 4, textAlign: 'center',
                  fontFamily: FontFamily.monoBold, fontSize: 16, color: Colors.dark,
                  borderWidth: 3, borderColor: hexInvalid ? Colors.danger : Colors.dark,
                  backgroundColor: Colors.white,
                }}
              />
              <Text style={{ fontFamily: FontFamily.mono, fontSize: 10, color: Colors.dark, marginTop: 4 }}>
                {`${color.r} · ${color.g} · ${color.b}`}
              </Text>
            </View>
          </View>
        </View>

        {/* Abas */}
        <View style={{ flexDirection: 'row' }}>
          {TABS.map(({ key, label }, i) => {
            const active = tab === key;
            return (
              <TouchableOpacity
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                activeOpacity={0.85}
                onPress={() => setTab(key)}
                style={{
                  flex: 1, paddingVertical: 12, alignItems: 'center',
                  backgroundColor: active ? Colors.yellow : Colors.white,
                  borderWidth: 3, borderColor: Colors.dark, marginLeft: i === 0 ? 0 : -3,
                }}
              >
                <Text style={{ fontFamily: FontFamily.title, fontSize: 13, letterSpacing: 1, color: Colors.dark }}>
                  {t(label)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={card}>
          {tab === 'sliders' && (
            <RgbSliders
              value={color}
              onChange={(key, v) => handleColor({ ...colorRef.current, [key]: v })}
              onComplete={sender.flush}
            />
          )}
          {tab === 'effects' && (
            <EffectsPanel mode={mode} onSelect={startEffect} speed={speed} onSpeed={setSpeed} />
          )}
          {tab === 'wheel' && (
            <ColorWheel
              value={color}
              onChange={handleColor}
              onComplete={sender.flush}
              onDragState={setDragging}
            />
          )}
        </View>

        {/* Brilho global */}
        <View style={card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontFamily: FontFamily.title, fontSize: 13, letterSpacing: 1, color: Colors.dark }}>
              {t('rgb_brightness')}
            </Text>
            <View style={{ minWidth: 60, paddingVertical: 2, paddingHorizontal: 8, alignItems: 'center', backgroundColor: Colors.white, borderWidth: 3, borderColor: Colors.dark }}>
              <Text style={{ fontFamily: FontFamily.monoBold, fontSize: 13, color: Colors.dark }}>{brightness}%</Text>
            </View>
          </View>
          <Slider
            accessibilityLabel={t('rgb_brightness')}
            minimumValue={0}
            maximumValue={100}
            step={1}
            value={brightness}
            onValueChange={(v) => handleBrightness(Math.round(v))}
            onSlidingComplete={sender.flush}
            minimumTrackTintColor={Colors.dark}
            maximumTrackTintColor={Colors.grayMid}
            thumbTintColor={Colors.dark}
            style={{ height: 40 }}
          />
        </View>

        {/* Predefinições */}
        <View style={card}>
          <Text style={{ fontFamily: FontFamily.title, fontSize: 12, letterSpacing: 1, marginBottom: 10, color: Colors.dark }}>
            {t('rgb_presets')}
          </Text>
          {[PRESETS.slice(0, 4), PRESETS.slice(4)].map((row, i) => (
            <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: i ? 12 : 0 }}>
              {row.map((hex) => (
                <Dot key={hex} hex={hex} selected={rgbToHex(color) === hex} onPress={() => handleColor(hexToRgb(hex)!)} />
              ))}
            </View>
          ))}
        </View>

        {/* Minhas cores */}
        <View style={card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <Text style={{ fontFamily: FontFamily.title, fontSize: 12, letterSpacing: 1, color: Colors.dark }}>
              {t('rgb_saved')}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={saveCurrent}
              activeOpacity={0.85}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 10,
                backgroundColor: Colors.yellow, borderWidth: 3, borderColor: Colors.dark,
              }}
            >
              <Plus size={14} color={Colors.dark} strokeWidth={3} />
              <Text style={{ fontFamily: FontFamily.title, fontSize: 12, color: Colors.dark }}>{t('rgb_save')}</Text>
            </TouchableOpacity>
          </View>
          {saved.length === 0 ? (
            <Text style={{ fontFamily: FontFamily.mono, fontSize: 11, color: Colors.dark }}>{t('rgb_saved_empty')}</Text>
          ) : (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {saved.map((c) => (
                  <Dot
                    key={c.id}
                    hex={c.hex}
                    selected={rgbToHex(color) === c.hex}
                    onPress={() => handleColor(hexToRgb(c.hex)!)}
                    onLongPress={() => removeSaved(c.id)}
                  />
                ))}
              </View>
              <Text style={{ fontFamily: FontFamily.mono, fontSize: 10, color: Colors.dark, marginTop: 10 }}>
                {t('rgb_saved_hint')}
              </Text>
            </>
          )}
        </View>

        {/* Trocar verde/azul */}
        <View style={{ ...card, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FontFamily.title, fontSize: 12, letterSpacing: 1, color: Colors.dark }}>
              {t('rgb_swap_gb')}
            </Text>
            <Text style={{ fontFamily: FontFamily.mono, fontSize: 10, color: Colors.dark, marginTop: 4 }}>
              {t('rgb_swap_gb_hint')}
            </Text>
          </View>
          <TouchableOpacity
            accessibilityRole="switch"
            accessibilityState={{ checked: swapGB }}
            accessibilityLabel={t('rgb_swap_gb')}
            onPress={toggleSwap}
            activeOpacity={0.85}
            style={{
              minWidth: 64, alignItems: 'center', paddingVertical: 6, paddingHorizontal: 10,
              backgroundColor: swapGB ? Colors.green : Colors.white, borderWidth: 3, borderColor: Colors.dark,
            }}
          >
            <Text style={{ fontFamily: FontFamily.title, fontSize: 12, color: Colors.dark }}>
              {t(swapGB ? 'rgb_swap_on' : 'rgb_swap_off')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Desligar / ligar */}
        <TouchableOpacity
          accessibilityRole="button"
          onPress={toggleOff}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14,
            backgroundColor: isOff ? Colors.green : Colors.danger, borderWidth: 3, borderColor: Colors.dark, ...Shadow.neoSmall,
          }}
        >
          <Power size={18} color={isOff ? Colors.dark : Colors.white} strokeWidth={3} />
          <Text style={{ fontFamily: FontFamily.title, fontSize: 14, letterSpacing: 1, color: isOff ? Colors.dark : Colors.white }}>
            {t(isOff ? 'rgb_on' : 'rgb_off')}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
