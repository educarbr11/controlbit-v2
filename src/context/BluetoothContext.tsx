import React, {
  createContext, useContext, useState, useEffect,
  useMemo, useCallback, useRef, ReactNode,
} from "react";
import { Platform, PermissionsAndroid, Alert } from "react-native";
import { BleManager, Device as BleDevice } from "react-native-ble-plx";
import RNBluetoothClassic, {
  BluetoothDevice as ClassicDevice,
  BluetoothEventSubscription,
} from "react-native-bluetooth-classic";
import { BluetoothStatus, ScannedDevice } from "../types/control.types";

// Bluetooth Classic (HC-05/HC-06) só no Android: no iOS o módulo nativo nem é linkado (react-native.config.js)
const HAS_CLASSIC = Platform.OS === "android";

// ─── BLE UUIDs ────────────────────────────────────────────────────────────────
const UART_SERVICE_UUID = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const UART_RX_UUID      = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";
const HM10_SERVICE_UUID = "0000ffe0-0000-1000-8000-00805f9b34fb";
const HM10_CHAR_UUID    = "0000ffe1-0000-1000-8000-00805f9b34fb";

// ─── Tipos ────────────────────────────────────────────────────────────────────
interface BluetoothContextData {
  status: BluetoothStatus;
  device: BleDevice | ClassicDevice | null;
  isConnected: boolean;
  isScanning: boolean;
  bluetoothEnabled: boolean;
  scannedDevices: ScannedDevice[];
  startScan: () => Promise<void>;
  stopScan: () => void;
  connectToDevice: (device: ScannedDevice) => Promise<void>;
  disconnect: () => Promise<void>;
  sendCommand: (command: string) => Promise<void>;
  /** Só usado pela versão web (Web Bluetooth API) — sempre null no app nativo. */
  unsupportedReason?: "no-web-bluetooth" | "insecure-context" | null;
  /** Só usado pela versão web — sempre null no app nativo (que usa Alert.alert). */
  lastError?: string | null;
}

export const BluetoothContext = createContext<BluetoothContextData>(
  {} as BluetoothContextData,
);

// ─── Provider ─────────────────────────────────────────────────────────────────
export const BluetoothProvider = ({ children }: { children: ReactNode }) => {
  const [manager] = useState(() => new BleManager());

  const [bleDevice,     setBleDevice]     = useState<BleDevice | null>(null);
  const [classicDevice, setClassicDevice] = useState<ClassicDevice | null>(null);
  const [isConnected,   setIsConnected]   = useState(false);
  const [isScanning,    setIsScanning]    = useState(false);
  const [isConnecting,  setIsConnecting]  = useState(false);
  const [scannedDevices, setScannedDevices] = useState<ScannedDevice[]>([]);
  const [bluetoothEnabled, setBluetoothEnabled] = useState(false);

  // Refs para sendCommand sem recriar o callback
  const bleRef     = useRef<BleDevice | null>(null);
  const classicRef = useRef<ClassicDevice | null>(null);
  bleRef.current     = bleDevice;
  classicRef.current = classicDevice;

  // Protocolo BLE ativo: 'hm10' | 'uart' | null
  const bleProtocolRef = useRef<"hm10" | "uart" | null>(null);

  // Timer que encerra a busca; guardado para um scan novo não ser cortado pelo antigo
  const scanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Subscription dos módulos Classic achados na descoberta
  const discoverySub = useRef<BluetoothEventSubscription | null>(null);

  // Subscription de desconexão clássica
  const classicDisconnectSub = useRef<BluetoothEventSubscription | null>(null);

  // Status derivado
  const status: BluetoothStatus = isConnected
    ? "connected"
    : isConnecting
    ? "connecting"
    : isScanning
    ? "scanning"
    : "disconnected";

  // ── Monitora estado do adaptador BLE ────────────────────────────────────────
  useEffect(() => {
    const sub = manager.onStateChange((state) => {
      setBluetoothEnabled(state === "PoweredOn");
    }, true);
    return () => sub.remove();
  }, [manager]);

  // ── Monitora estado do adaptador Clássico ───────────────────────────────────
  useEffect(() => {
    if (!HAS_CLASSIC) return;
    RNBluetoothClassic.isBluetoothEnabled()
      .then(setBluetoothEnabled)
      .catch(() => {});

    const en  = RNBluetoothClassic.onBluetoothEnabled(() => setBluetoothEnabled(true));
    const dis = RNBluetoothClassic.onBluetoothDisabled(() => setBluetoothEnabled(false));
    return () => { en.remove(); dis.remove(); };
  }, []);

  // ── Cleanup na desmontagem ───────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      manager.destroy();
      classicDisconnectSub.current?.remove();
    };
  }, [manager]);

  // ── Permissões ───────────────────────────────────────────────────────────────
  const requestPermissions = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== "android") return true;
    const P = PermissionsAndroid.PERMISSIONS;
    if (Platform.Version >= 31) {
      const r = await PermissionsAndroid.requestMultiple([
        P.BLUETOOTH_SCAN, P.BLUETOOTH_CONNECT, P.ACCESS_FINE_LOCATION,
      ]);
      return r[P.BLUETOOTH_SCAN] === "granted" && r[P.BLUETOOTH_CONNECT] === "granted";
    }
    return (await PermissionsAndroid.request(P.ACCESS_FINE_LOCATION)) === "granted";
  }, []);

  // ── Stop Scan ────────────────────────────────────────────────────────────────
  const stopScan = useCallback(() => {
    if (scanTimer.current) clearTimeout(scanTimer.current);
    scanTimer.current = null;
    manager.stopDeviceScan();
    discoverySub.current?.remove();
    discoverySub.current = null;
    if (HAS_CLASSIC) RNBluetoothClassic.cancelDiscovery().catch(() => {});
    setIsScanning(false);
  }, [manager]);

  // ── Start Scan ───────────────────────────────────────────────────────────────
  const startScan = useCallback(async () => {
    if (!(await requestPermissions())) {
      Alert.alert(
        "Permissão necessária",
        "Permita o Bluetooth (e a localização, em aparelhos mais antigos) nas configurações do Android para procurar dispositivos.",
      );
      return;
    }
    if (isScanning) return;

    setScannedDevices([]);
    setIsScanning(true);

    // 1. Dispositivos Clássicos PAREADOS (HC-05/HC-06) — aparecem imediatamente
    if (HAS_CLASSIC) try {
      const bonded = await RNBluetoothClassic.getBondedDevices();
      const classicList: ScannedDevice[] = bonded.map(d => ({
        id:   d.address,
        name: d.name || "HC-05 / HC-06",
        rssi: -50,
        type: "classic" as const,
        bonded: true,
      }));
      if (classicList.length > 0) {
        setScannedDevices(classicList);
      }
    } catch (err) {
      console.warn("[BT] Erro ao buscar dispositivos pareados:", err);
    }

    // 1b. Dispositivos Clássicos NÃO pareados — a descoberta emite um evento por módulo achado
    if (HAS_CLASSIC) {
      discoverySub.current?.remove();
      discoverySub.current = RNBluetoothClassic.onDeviceDiscovered(({ device: d }) => {
        // Sem nome o Android devolve o próprio endereço: são aparelhos aleatórios, não módulos
        if (d.bonded || !d.name || d.name === d.address) return;
        setScannedDevices(prev => prev.some(x => x.id === d.address) ? prev : [...prev, {
          id:   d.address,
          name: d.name,
          rssi: (d as any).extra?.rssi ?? -70,
          type: "classic" as const,
          bonded: false,
        }]);
      });
      // A promise só termina no fim da busca; erro (ex.: já em descoberta) não derruba o scan BLE
      RNBluetoothClassic.startDiscovery().catch(() => {});
    }

    // 2. Scan BLE (HM-10, HC-08, Micro:bit…)
    manager.startDeviceScan(null, null, (error, scanned) => {
      if (error) { setIsScanning(false); return; }
      if (scanned?.name) {
        setScannedDevices(prev => {
          if (prev.some(d => d.id === scanned.id)) return prev;
          return [...prev, {
            id:   scanned.id,
            name: scanned.name!,
            rssi: scanned.rssi ?? -100,
            type: "ble" as const,
            bonded: false,
          }];
        });
      }
    });

    scanTimer.current = setTimeout(stopScan, 12000);
  }, [manager, isScanning, requestPermissions, stopScan]);

  // ── Connect ──────────────────────────────────────────────────────────────────
  const connectToDevice = useCallback(async (deviceInfo: ScannedDevice) => {
    stopScan();
    setIsConnecting(true);

    try {
      // ── Bluetooth Clássico (HC-05 / HC-06) ──────────────────────────────────
      if (deviceInfo.type === "classic") {
        if (!deviceInfo.bonded) {
          // shortcut: se o tempo estoura, o receiver de pareamento da lib fica registrado; aceitável, é limpo ao reiniciar o app
          const paired = await Promise.race([
            RNBluetoothClassic.pairDevice(deviceInfo.id),
            new Promise<never>((_, rej) => setTimeout(() => rej(new Error("PAIRING_TIMEOUT")), 60000)),
          ]);
          // A lib resolve como sucesso mesmo com PIN errado/cancelado (BOND_NONE): conferir
          if (!paired?.bonded) throw new Error("PAIRING_FAILED");
        }
        const connected = await RNBluetoothClassic.connectToDevice(deviceInfo.id);

        // Escuta desconexão inesperada
        classicDisconnectSub.current?.remove();
        classicDisconnectSub.current = RNBluetoothClassic.onDeviceDisconnected(
          ({ device: dev }) => {
            if ((dev as any)?.address === deviceInfo.id) {
              setClassicDevice(null);
              setIsConnected(false);
              bleProtocolRef.current = null;
              classicDisconnectSub.current?.remove();
            }
          },
        );

        setClassicDevice(connected);
        setIsConnected(true);
        setIsConnecting(false);
        return;
      }

      // ── BLE (HM-10 / HC-08 / Micro:bit) ────────────────────────────────────
      const connected = await manager.connectToDevice(deviceInfo.id, {
        requestMTU: 23,
        autoConnect: false,
      });

      if (Platform.OS === "android") {
        try {
          // @ts-ignore
          if (typeof connected.refreshGatt === "function") await connected.refreshGatt();
        } catch (_) {}
      }

      await connected.discoverAllServicesAndCharacteristics();
      const services = await connected.services();

      let protocol: "hm10" | "uart" | null = null;
      for (const svc of services) {
        const id = svc.uuid.toLowerCase();
        if (id.includes("ffe0"))     { protocol = "hm10"; break; }
        if (id.includes("6e400001")) { protocol = "uart"; break; }
      }
      bleProtocolRef.current = protocol;
      if (!protocol) throw new Error("Serviço UART (HM-10 ou micro:bit) não encontrado");

      connected.onDisconnected(() => {
        setBleDevice(null);
        setIsConnected(false);
        bleProtocolRef.current = null;
      });

      setBleDevice(connected);
      setIsConnected(true);
      setIsConnecting(false);
    } catch (e) {
      console.error("[BT] Erro na conexão:", e);
      if (deviceInfo.type !== "classic") {
        manager.cancelDeviceConnection(deviceInfo.id).catch(() => {});
      }
      setIsConnecting(false);
      const pairing = e instanceof Error && e.message.startsWith("PAIRING_");
      Alert.alert(
        pairing ? "Pareamento não concluído" : "Erro de Conexão",
        pairing
          ? "Confira o PIN do módulo (padrão 1234 ou 0000), se ele está ligado e perto do celular, e tente de novo."
          : "Não foi possível conectar ao dispositivo.\n\nPara HC-05/HC-06, confira se o módulo está ligado e perto do celular.",
      );
    }
  }, [manager, stopScan]);

  // ── Disconnect ───────────────────────────────────────────────────────────────
  const disconnect = useCallback(async () => {
    classicDisconnectSub.current?.remove();
    classicDisconnectSub.current = null;
    try {
      if (bleRef.current)     await bleRef.current.cancelConnection();
      if (classicRef.current) await classicRef.current.disconnect();
    } catch (_) {}
    setBleDevice(null);
    setClassicDevice(null);
    setIsConnected(false);
    bleProtocolRef.current = null;
  }, []);

  // ── Send Command ─────────────────────────────────────────────────────────────
  const sendCommand = useCallback(async (command: string) => {
    const cmdNL = command + "\n";

    try {
      // Clássico (HC-05/HC-06) — texto puro via SPP
      if (classicRef.current) {
        await classicRef.current.write(cmdNL);
        return;
      }

      // BLE — base64 via characteristic
      if (!bleRef.current) return;
      const payload = btoa(cmdNL);

      const proto = bleProtocolRef.current;
      if (proto === "hm10") {
        await bleRef.current.writeCharacteristicWithoutResponseForService(
          HM10_SERVICE_UUID, HM10_CHAR_UUID, payload,
        );
      } else {
        await bleRef.current.writeCharacteristicWithoutResponseForService(
          UART_SERVICE_UUID, UART_RX_UUID, payload,
        );
      }
    } catch (e) {
      console.error(`[BT] Erro ao enviar "${command}":`, e);
    }
  }, []);

  // ── Valor do contexto ────────────────────────────────────────────────────────
  const contextValue = useMemo(() => ({
    status,
    device: (bleDevice ?? classicDevice) as BleDevice | ClassicDevice | null,
    isConnected,
    isScanning,
    bluetoothEnabled,
    scannedDevices,
    startScan,
    stopScan,
    connectToDevice,
    disconnect,
    sendCommand,
  }), [
    status, bleDevice, classicDevice, isConnected, isScanning,
    bluetoothEnabled, scannedDevices, startScan, stopScan,
    connectToDevice, disconnect, sendCommand,
  ]);

  return (
    <BluetoothContext.Provider value={contextValue}>
      {children}
    </BluetoothContext.Provider>
  );
};

export const useBluetooth = () => useContext(BluetoothContext);
