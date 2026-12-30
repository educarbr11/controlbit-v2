// BasicControl/index.tsx
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  FlatList,
  Platform,
  Alert,
  AppState,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  StopCircle,
  Activity,
  Terminal,
  Star,
  Settings,
  Smartphone,
  Maximize2,
} from 'lucide-react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useBluetooth } from '../../context/BluetoothContext';
import { useLanguage } from '../../context/LanguageContext';
import ControlPad from '../../components/ControlPad';
import BluetoothStatusButton from '../../components/BluetoothButton';
import { BasicCommandStorage, BasicCommands, DEFAULT_BASIC_COMMANDS } from '../../services/basicCommandStorage';
import BasicCommandSettingsModal from '../../components/BasicCommandSettingsModal';
import AccelerometerFullscreenModal from '../../components/AccelerometerFullscreenModal';
import { useScreenOrientation } from '../../hooks/useScreenOrientation';
import { useAccelerometer } from '../../hooks/useAccelerometer';
import { useVoiceControl } from '../../hooks/useVoiceControl';
import VoiceButton from '../../components/VoiceButton';
import VoiceMessage from '../../components/VoiceMessage';
import { DEFAULT_TURN_SECONDS, basicVoiceCommands } from '../../utils/voiceCommand';
import MicrobitTiltVisual, { TiltDirection } from '../../components/MicrobitTiltVisual';
import { getTiltDirection } from '../../utils/tilt';
import MobileRotateIcon from '../../components/icons/MobileRotateIcon';
import { getCmdColor } from '../../utils/cmdColor';

export default function BasicControl() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { isConnected, sendCommand } = useBluetooth();
  const { t, language } = useLanguage();
  const [commandLog, setCommandLog] = useState<string[]>([]);
  const [activeCmd, setActiveCmd] = useState('');
  const [commands, setCommands] = useState<BasicCommands>(DEFAULT_BASIC_COMMANDS);
  const [turnSeconds, setTurnSeconds] = useState(DEFAULT_TURN_SECONDS);
  const [showSettings, setShowSettings] = useState(false);
  const { orientation, toggle, set: setOrientation, isLandscape } = useScreenOrientation('portrait');
  const [tiltEnabled, setTiltEnabled] = useState(false);
  const [tiltFullscreen, setTiltFullscreen] = useState(false);
  const [invertVertical, setInvertVertical] = useState(false);
  const [invertHorizontal, setInvertHorizontal] = useState(false);

  // Ocultar tabs no landscape
  useEffect(() => {
    if (isLandscape) {
      navigation.setOptions({ tabBarStyle: { display: 'none' } } as any);
    } else {
      navigation.setOptions({
        tabBarStyle: {
          borderTopWidth: 3,
          borderTopColor: '#1A1A1A',
          backgroundColor: '#F5F0E8',
          display: 'flex',
        },
      } as any);
    }
  }, [isLandscape, navigation]);

  // ── Ocultar navigation bar do Android (botões sistema) no landscape ──────────
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let cleanup: (() => void) | undefined;
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const NavBar = require('expo-navigation-bar');
        if (isLandscape) {
          await NavBar.setVisibilityAsync('hidden');
          cleanup = async () => { await NavBar.setVisibilityAsync('visible'); };
        } else {
          await NavBar.setVisibilityAsync('visible');
        }
      } catch (_) {
        // expo-navigation-bar não instalado — silencioso
      }
    })();
    return () => { cleanup?.(); };
  }, [isLandscape]);

  useEffect(() => {
    const loadCmds = async () => {
      const stored = await BasicCommandStorage.getCommands();
      setCommands(stored);
      setTurnSeconds(await BasicCommandStorage.getTurnSeconds());
    };
    loadCmds();
  }, []);

  const handleSaveCommands = async (newCmds: BasicCommands, newTurnSeconds: number) => {
    // O robô em movimento (voz ou teste do giro) só conhece o comando de parar antigo
    if (newCmds.stop !== commands.stop) handleStop();
    setTurnSeconds(newTurnSeconds);
    await BasicCommandStorage.saveTurnSeconds(newTurnSeconds);
    await BasicCommandStorage.saveCommands(newCmds);
    setCommands(newCmds);
  };

  const transmit = useCallback(
    (cmd: string) => {
      setActiveCmd(cmd);
      sendCommand(cmd);
      setCommandLog(prev => [
        `[${new Date().toLocaleTimeString()}] TX: "${cmd}"`,
        ...prev.slice(0, 49),
      ]);
    },
    [sendCommand],
  );

  const transmitStop = () => {
    setActiveCmd(commands.stop);
    sendCommand(commands.stop);
    setCommandLog(prev => [
      `[${new Date().toLocaleTimeString()}] TX: "${commands.stop}"`,
      ...prev.slice(0, 49),
    ]);
    setTimeout(() => setActiveCmd(''), 200);
  };

  // ── Comando por voz ───────────────────────────────────────────────────────
  const voiceCommands = useMemo(() => basicVoiceCommands(commands, language), [commands, language]);
  const voice = useVoiceControl({
    commands: voiceCommands,
    connected: isConnected,
    turnSeconds,
    onCommand: transmit,
    onStop: transmitStop,
    onListen: () => stopTilt(),
  });
  const { cancel: cancelVoice } = voice;

  // D-pad, PARAR e inclinação assumem o controle do tempo iniciado pela voz
  const handleCommand = useCallback(
    (cmd: string) => {
      transmit(cmd);
      // A buzina não para o robô: sem o tempo da voz, ele seguiria andando
      if (cmd !== commands.horn) cancelVoice();
    },
    [cancelVoice, transmit, commands.horn],
  );
  const handleStop = () => {
    transmitStop();
    cancelVoice();
  };

  // ── Controle por inclinação (acelerômetro) ────────────────────────────────
  const { x: tiltX, y: tiltY } = useAccelerometer(tiltEnabled);
  const [tiltDirection, setTiltDirection] = useState<TiltDirection>(null);

  useEffect(() => {
    if (!tiltEnabled) return;
    const nextDirection = getTiltDirection(
      tiltX, tiltY, isLandscape, tiltDirection, invertVertical, invertHorizontal,
    );
    if (nextDirection === tiltDirection) return;
    setTiltDirection(nextDirection);
    if (nextDirection) {
      handleCommand(commands[nextDirection]);
    } else {
      handleStop();
    }
  }, [tiltX, tiltY, tiltEnabled, isLandscape, tiltDirection, invertVertical, invertHorizontal, commands, handleCommand]);

  const toggleTilt = useCallback(() => {
    if (!tiltEnabled && !isConnected) {
      // Sem conexão Bluetooth os comandos não teriam para onde ir — avisa
      // o usuário em vez de deixar o tilt "rodando" sem efeito nenhum.
      Alert.alert(t('basic_tilt_bt_required_title'), t('basic_tilt_bt_required_msg'));
      return;
    }
    if (tiltEnabled && tiltDirection) {
      setTiltDirection(null);
      handleStop();
    }
    setTiltEnabled(!tiltEnabled);
  }, [handleStop, tiltEnabled, tiltDirection, isConnected, t]);

  // As abas não desmontam: sem isto o tilt seguiria mandando comandos em outra
  // aba, e o robô ficaria no último comando se o app fosse para o fundo.
  const tiltOnRef = useRef(false);
  tiltOnRef.current = tiltEnabled;
  const stopCmdRef = useRef(commands.stop);
  stopCmdRef.current = commands.stop;
  const stopTilt = useCallback(() => {
    if (!tiltOnRef.current) return;
    setTiltEnabled(false);
    setTiltDirection(null);
    setActiveCmd('');
    sendCommand(stopCmdRef.current);
  }, [sendCommand]);

  useFocusEffect(useCallback(() => stopTilt, [stopTilt]));

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') stopTilt();
    });
    return () => sub.remove();
  }, [stopTilt]);

  // Ao abrir a tela cheia do acelerômetro, força a orientação paisagem —
  // é assim que o simulador do micro:bit fica visível por inteiro e do
  // tamanho certo, independente da orientação em que a tela já estava.
  const openTiltFullscreen = useCallback(() => {
    setOrientation('landscape');
    setTiltFullscreen(true);
  }, [setOrientation]);

  const txBgColor = activeCmd ? getCmdColor(activeCmd) : '#E5E0D5';

  // Com a tela cheia do acelerômetro aberta, o Modal cobre tudo (é opaco) —
  // não há motivo pra manter o header/D-pad/FABs por trás re-renderizando a
  // cada leitura do sensor. Os hooks (useAccelerometer, o efeito de direção,
  // sendCommand) continuam rodando normalmente; só a árvore visual encolhe.
  if (tiltFullscreen) {
    return (
      <View className="flex-1 bg-[#F5F0E8]">
        <AccelerometerFullscreenModal
          visible={tiltFullscreen}
          onClose={() => setTiltFullscreen(false)}
          x={tiltX}
          y={tiltY}
          direction={tiltDirection}
          isLandscape={isLandscape}
          onToggleOrientation={toggle}
          activeCmd={activeCmd}
          invertVertical={invertVertical}
          invertHorizontal={invertHorizontal}
          onToggleInvertVertical={() => setInvertVertical(v => !v)}
          onToggleInvertHorizontal={() => setInvertHorizontal(v => !v)}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#F5F0E8]">
      <StatusBar barStyle="light-content" hidden={isLandscape} />

      {/* ── Header ─────────────────────────────────────────────────── */}
      {!isLandscape && (
        <View
          className="flex-row items-center px-4 py-4 mt-11 bg-[#1C37B5] border-b-4 border-[#1A1A1A]"
          style={{ gap: 10 }}
        >
          {/* Back button */}
          <TouchableOpacity
            className="w-10 h-10 bg-[#FFD82D] border-[3px] border-[#1A1A1A] items-center justify-center"
            style={{
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 3, height: 3 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 6,
            }}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <ArrowLeft size={18} color="#1A1A1A" strokeWidth={3} />
          </TouchableOpacity>

          {/* Titles */}
          <View className="flex-1">
            <Text className="font-[SpaceGrotesk-Bold] text-white text-sm leading-5 tracking-widest">
              {t('basic_header_title')}
            </Text>
            <Text className="font-[SpaceMono-Regular] text-[#BFC8E8] text-[10px] tracking-wider">
              {t('basic_header_sub')}
            </Text>
          </View>

          {/* Tilt (acelerômetro) button — indisponível na web (sem sensor de inclinação) */}
          {Platform.OS !== 'web' && (
            <TouchableOpacity
              className="w-10 h-10 border-[3px] border-[#1A1A1A] items-center justify-center"
              style={{
                backgroundColor: tiltEnabled ? '#FFD82D' : '#fff',
                shadowColor: '#1A1A1A',
                shadowOffset: { width: 3, height: 3 },
                shadowOpacity: 1,
                shadowRadius: 0,
                elevation: 6,
              }}
              onPress={toggleTilt}
              activeOpacity={0.8}
            >
              <Smartphone size={18} color="#1A1A1A" strokeWidth={2.5} />
            </TouchableOpacity>
          )}

          {/* Settings button */}
          <TouchableOpacity
            className="w-10 h-10 bg-white border-[3px] border-[#1A1A1A] items-center justify-center"
            style={{
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 3, height: 3 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 6,
            }}
            onPress={() => setShowSettings(true)}
            activeOpacity={0.8}
          >
            <Settings size={18} color="#1A1A1A" strokeWidth={2.5} />
          </TouchableOpacity>

          {/* Bluetooth button */}
          <BluetoothStatusButton />
        </View>
      )}

      {/* ── TX Indicator ───────────────────────────────────────────── */}
      {!isLandscape && (
        <View
          className="flex-row items-center px-4 py-2 border-b-2 border-[#1A1A1A]"
          style={{ backgroundColor: txBgColor, gap: 8 }}
        >
          <Activity
            size={14}
            color={activeCmd ? '#1A1A1A' : '#888'}
            strokeWidth={2.5}
          />
          <Text
            className="font-[SpaceMono-Bold] text-[11px] flex-1"
            style={{ color: activeCmd ? '#1A1A1A' : '#888' }}
          >
            {activeCmd ? activeCmd.toUpperCase() : 'UP'}
          </Text>
          {!isConnected && (
            <Text className="font-[SpaceMono-Bold] text-[9px] text-red-400">
              {t('basic_simulating')}
            </Text>
          )}
        </View>
      )}

      {/* ── Main Content ────────────────────────────────────────────── */}
      {isLandscape ? (
        <View className="flex-1 flex-row p-4 pl-[72px]" style={{ gap: 16 }}>
          {/* Esquerda: Direção */}
          <View
            className="flex-1 bg-white border-[3px] border-[#1A1A1A]"
            style={{
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 4, height: 4 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 8,
            }}
          >
            <View className="flex-row items-center justify-between px-4 py-2 bg-[#1C37B5] border-b-[3px] border-[#1A1A1A]">
              <Text className="font-[SpaceMono-Bold] text-white text-[12px] tracking-widest">
                {t('basic_direction')}
              </Text>
              <View className="flex-row" style={{ gap: 4 }}>
                {[commands.up, commands.down, commands.left, commands.right].map((cmd, idx) => (
                  <View
                    key={idx}
                    className="w-[10px] h-[10px] border border-[#1A1A1A]"
                    style={{ backgroundColor: activeCmd === cmd ? '#FFD82D' : '#4A6ACC' }}
                  />
                ))}
              </View>
            </View>
            <View className="flex-1 items-center justify-center bg-[#F0EBE0]">
              {tiltEnabled ? (
                <View style={{ position: 'relative' }}>
                  <MicrobitTiltVisual
                    x={tiltX}
                    y={tiltY}
                    direction={tiltDirection}
                    isLandscape={isLandscape}
                    invertVertical={invertVertical}
                    invertHorizontal={invertHorizontal}
                    size={150}
                  />
                  <TouchableOpacity
                    onPress={openTiltFullscreen}
                    className="absolute w-8 h-8 bg-white border-[3px] border-[#1A1A1A] items-center justify-center"
                    style={{
                      bottom: 4,
                      right: 4,
                      shadowColor: '#1A1A1A',
                      shadowOffset: { width: 3, height: 3 },
                      shadowOpacity: 1,
                      shadowRadius: 0,
                      elevation: 6,
                    }}
                    activeOpacity={0.8}
                  >
                    <Maximize2 size={14} color="#1A1A1A" strokeWidth={2.5} />
                  </TouchableOpacity>
                </View>
              ) : (
                <ControlPad commands={commands} onCommand={handleCommand} onStop={handleStop} buttonSize={90} />
              )}
            </View>
          </View>

          {/* Direita: Parar */}
          <TouchableOpacity
            className="flex-1 items-center justify-center bg-[#E81C1C] border-[3px] border-[#1A1A1A]"
            style={{
              gap: 12,
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 4, height: 4 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 8,
            }}
            onPressIn={() => handleCommand(commands.stop)}
            activeOpacity={0.85}
          >
            <StopCircle size={64} color="#fff" strokeWidth={2} />
            <Text className="font-[SpaceGrotesk-Bold] text-white text-2xl tracking-widest">
              {t('basic_stop')}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 110 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Seção DIREÇÃO */}
          <View
            className="bg-white border-[3px] border-[#1A1A1A]"
            style={{
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 4, height: 4 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 8,
            }}
          >
            <View className="flex-row items-center justify-between px-4 py-2 bg-[#1C37B5] border-b-[3px] border-[#1A1A1A]">
              <Text className="font-[SpaceMono-Bold] text-white text-[12px] tracking-widest">
                {t('basic_direction')}
              </Text>
              <View className="flex-row" style={{ gap: 4 }}>
                {[commands.up, commands.down, commands.left, commands.right].map((cmd, idx) => (
                  <View
                    key={idx}
                    className="w-[10px] h-[10px] border border-[#1A1A1A]"
                    style={{ backgroundColor: activeCmd === cmd ? '#FFD82D' : '#4A6ACC' }}
                  />
                ))}
              </View>
            </View>
            <View className="items-center justify-center bg-[#F0EBE0]" style={{ paddingVertical: tiltEnabled ? 20 : 0 }}>
              {tiltEnabled ? (
                <View style={{ position: 'relative' }}>
                  <MicrobitTiltVisual
                    x={tiltX}
                    y={tiltY}
                    direction={tiltDirection}
                    isLandscape={isLandscape}
                    invertVertical={invertVertical}
                    invertHorizontal={invertHorizontal}
                  />
                  <TouchableOpacity
                    onPress={openTiltFullscreen}
                    className="absolute w-9 h-9 bg-white border-[3px] border-[#1A1A1A] items-center justify-center"
                    style={{
                      bottom: 8,
                      right: 8,
                      shadowColor: '#1A1A1A',
                      shadowOffset: { width: 3, height: 3 },
                      shadowOpacity: 1,
                      shadowRadius: 0,
                      elevation: 6,
                    }}
                    activeOpacity={0.8}
                  >
                    <Maximize2 size={16} color="#1A1A1A" strokeWidth={2.5} />
                  </TouchableOpacity>
                </View>
              ) : (
                <ControlPad commands={commands} onCommand={handleCommand} onStop={handleStop} />
              )}
            </View>
          </View>

          {/* Botão PARAR */}
          <TouchableOpacity
            className="flex-row items-center justify-center py-4 bg-[#E81C1C] border-[3px] border-[#1A1A1A]"
            style={{
              gap: 10,
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 4, height: 4 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 8,
            }}
            onPressIn={() => handleCommand(commands.stop)}
            activeOpacity={0.85}
          >
            <StopCircle size={22} color="#fff" strokeWidth={2.5} />
            <Text className="font-[SpaceGrotesk-Bold] text-white text-base tracking-widest">
              {t('basic_stop')}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* FABs no Landscape */}
      {isLandscape && (
        <View className="absolute" style={{ top: 16, left: insets.left + 12, zIndex: 100, gap: 10 }}>
          <TouchableOpacity
            onPress={toggle}
            className="w-12 h-12 border-[3px] border-[#1A1A1A] items-center justify-center bg-[#1C37B5]"
            style={{
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 4, height: 4 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 8,
            }}
          >
            <MobileRotateIcon color="#fff" width={28} height={28} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="w-12 h-12 border-[3px] border-[#1A1A1A] items-center justify-center bg-[#FFD82D]"
            style={{
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 4, height: 4 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 8,
            }}
          >
            <ArrowLeft size={20} color="#1A1A1A" strokeWidth={3} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowSettings(true)}
            className="w-12 h-12 border-[3px] border-[#1A1A1A] items-center justify-center bg-white"
            style={{
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 4, height: 4 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 8,
            }}
          >
            <Settings size={20} color="#1A1A1A" strokeWidth={2.5} />
          </TouchableOpacity>
          {Platform.OS !== 'web' && (
            <TouchableOpacity
              onPress={toggleTilt}
              className="w-12 h-12 border-[3px] border-[#1A1A1A] items-center justify-center"
              style={{
                backgroundColor: tiltEnabled ? '#FFD82D' : '#fff',
                shadowColor: '#1A1A1A',
                shadowOffset: { width: 4, height: 4 },
                shadowOpacity: 1,
                shadowRadius: 0,
                elevation: 8,
              }}
            >
              <Smartphone size={20} color="#1A1A1A" strokeWidth={2.5} />
            </TouchableOpacity>
          )}
          <VoiceButton voice={voice} />
        </View>
      )}

      {/* FAB em Portrait Mode */}
      {!isLandscape && (
        <View style={{ position: 'absolute', bottom: 24, right: 24, zIndex: 100 }}>
          <TouchableOpacity
            onPress={toggle}
            className="w-[52px] h-[52px] rounded-full border-[3px] border-[#1A1A1A] items-center justify-center bg-[#1C37B5]"
            style={{
              shadowColor: '#1A1A1A',
              shadowOffset: { width: 4, height: 4 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 8,
            }}
          >
            <MobileRotateIcon color="#fff" width={28} height={28} />
          </TouchableOpacity>
        </View>
      )}

      {!isLandscape && (
        <View style={{ position: 'absolute', bottom: 24, left: 24, zIndex: 100 }}>
          <VoiceButton voice={voice} size={64} />
        </View>
      )}
      <VoiceMessage
        message={voice.message}
        style={isLandscape ? { top: 16, right: 16, maxWidth: '45%' } : { bottom: 24, left: 104, right: 92 }}
      />

      {/* TX mini badge no landscape */}
      {isLandscape && activeCmd !== '' && (
        <View
          className="absolute border-2 border-[#FFD82D] bg-[#1A1A1A] px-3 py-1"
          style={{ bottom: 16, right: 16, zIndex: 100 }}
        >
          <Text className="font-[SpaceMono-Bold] text-[11px] text-[#FFD82D]">
            {activeCmd.toUpperCase()}
          </Text>
        </View>
      )}

      {/* Settings Modal */}
      <BasicCommandSettingsModal
        visible={showSettings}
        commands={commands}
        turnSeconds={turnSeconds}
        onSave={handleSaveCommands}
        onTestTurn={(seconds) => {
          stopTilt();
          voice.run([{ command: commands.right, seconds, hold: true }]);
        }}
        onClose={() => setShowSettings(false)}
      />
    </View>
  );
}