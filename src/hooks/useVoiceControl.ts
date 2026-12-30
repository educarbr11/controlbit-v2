import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Vosk from 'react-native-vosk';
import { useLanguage } from '../context/LanguageContext';
import { isVoiceModelInstalled, voiceModelPath } from '../services/voiceModels';
import { VoiceCommand, VoiceStep, buildGrammar, hasStop, parseVoice } from '../utils/voiceCommand';

/** Tempo entre soltar o botão e encerrar, para não cortar a última sílaba. */
const TAIL_MS = 100;
/** No iOS o resultado final pode não vir: depois disto, vale o que foi ouvido até ali. */
const FINAL_TIMEOUT_MS = 1000;
const MESSAGE_MS = 6000;
/** Parada entre os passos de uma sequência, para o motor não inverter de uma vez. */
const GAP_MS = 300;
/** Passo que não tem tempo, como a buzina. */
const ONCE_MS = 500;

export interface VoiceControlOptions {
  commands: VoiceCommand[];
  onCommand: (command: string) => void;
  onStop: () => void;
  /** Se mudar, os passos que faltam são descartados. */
  connected: boolean;
  /** Tempo para girar 90°, usado nas figuras. */
  turnSeconds: number;
  /** Chamado ao começar a ouvir. */
  onListen?: () => void;
}

export interface VoiceControl {
  /** missing = idioma do app não baixado. */
  status: 'missing' | 'loading' | 'ready';
  listening: boolean;
  message: string;
  press: () => void;
  release: () => void;
  /** Um toque manual assume o controle: nem o tempo nem uma fala ainda em análise podem agir depois. */
  cancel: () => void;
  /** Executa os passos em ordem e para no fim. */
  run: (steps: VoiceStep[]) => void;
  /** Confere de novo se o idioma foi baixado. */
  reload: () => void;
}

interface Session {
  started: boolean;
  releasing: boolean;
  stopped: boolean;
  heard: string[];
  partial: string;
  timer?: ReturnType<typeof setTimeout>;
}

/** Tela que carregou o modelo por último: só ela pode descarregá-lo. */
let owner: object | null = null;

export function useVoiceControl(options: VoiceControlOptions): VoiceControl {
  const { language, t } = useLanguage();
  const [status, setStatus] = useState<VoiceControl['status']>('missing');
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState('');
  const [reloads, setReloads] = useState(0);

  const opts = useRef(options);
  opts.current = options;
  const pressed = useRef(false);
  const session = useRef<Session | null>(null);
  /** O usuário assumiu o controle: ignora um "pare" atrasado da escuta cancelada. */
  const manual = useRef(false);
  const moveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Passos que ainda faltam. */
  const queue = useRef<VoiceStep[]>([]);
  const messageTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((text: string, ms = MESSAGE_MS) => {
    clearTimeout(messageTimer.current);
    setMessage(text);
    messageTimer.current = setTimeout(() => setMessage(''), ms);
  }, []);

  const clearMove = useCallback(() => {
    clearTimeout(moveTimer.current);
    moveTimer.current = undefined;
    queue.current = [];
  }, []);

  const stopRobot = useCallback(() => {
    clearMove();
    opts.current.onStop();
  }, [clearMove]);

  const run = useCallback((steps: VoiceStep[]) => {
    // A buzina não substitui o movimento em curso: sem o tempo dele, o robô seguiria andando
    if (moveTimer.current && !steps[0].hold) opts.current.onStop();
    clearMove();
    queue.current = [...steps];
    const next = () => {
      const step = queue.current.shift();
      if (!step) return stopRobot();
      const { commands, onCommand } = opts.current;
      onCommand(step.command);
      const ms = step.hold ? step.seconds * 1000 : ONCE_MS;
      if (steps.length > 1 && !session.current) { // não apaga o "Ouvindo…"
        const name = commands.find((c) => c.command === step.command)?.phrases[0] ?? step.command;
        show(`${steps.length - queue.current.length}/${steps.length} · ${name}`, Math.max(MESSAGE_MS, ms));
      }
      moveTimer.current = setTimeout(() => {
        if (!queue.current.length) return step.hold ? stopRobot() : clearMove();
        if (step.hold) opts.current.onStop();
        moveTimer.current = setTimeout(next, GAP_MS);
      }, ms);
    };
    next();
  }, [clearMove, show, stopRobot]);

  // Conectar ou desconectar no meio de uma sequência a encerra; o passo atual ainda termina em parar
  useEffect(() => {
    queue.current = [];
  }, [options.connected]);

  /** Encerra a escuta sem executar nada. */
  const abort = useCallback(() => {
    if (!session.current) return;
    clearTimeout(session.current.timer);
    session.current = null;
    Vosk.stop();
    setListening(false);
  }, []);

  const cancel = useCallback(() => {
    manual.current = true;
    clearMove();
    abort();
    setMessage('');
  }, [abort, clearMove]);

  // No iOS, a permissão negada chega como evento antes de start() rejeitar
  const showError = useCallback((e: unknown) => {
    show(t(/permission/i.test(String(e)) ? 'voice_error_permission' : 'voice_error_listen'));
  }, [show, t]);

  const listen = useCallback(async () => {
    if (Platform.OS === 'android' && !(await PermissionsAndroid.check('android.permission.RECORD_AUDIO'))) {
      const answer = await PermissionsAndroid.request('android.permission.RECORD_AUDIO');
      show(t(answer === 'granted' ? 'voice_hold' : 'voice_error_permission'));
      return;
    }
    if (!pressed.current || session.current) return; // soltou (ou reapertou) durante a checagem

    const s: Session = { started: false, releasing: false, stopped: false, heard: [], partial: '' };
    session.current = s;
    manual.current = false;
    opts.current.onListen?.();
    try {
      await Vosk.start({ grammar: buildGrammar(opts.current.commands, language) });
      if (session.current !== s) {
        if (!session.current) Vosk.stop();
        return;
      }
      s.started = true;
      if (!pressed.current) {
        abort();
        show(t('voice_hold'));
        return;
      }
      setListening(true);
      clearTimeout(messageTimer.current);
      setMessage(t('voice_listening'));
    } catch (e) {
      if (session.current !== s) return;
      console.warn('Falha ao iniciar a escuta', e);
      abort();
      showError(e);
    }
  }, [abort, language, show, showError, t]);

  const finish = useCallback((final?: string | null) => {
    const s = session.current;
    if (!s?.releasing) return; // resultado atrasado de um toque cancelado
    abort();
    if (pressed.current) listen(); // apertou de novo enquanto a fala anterior era analisada
    // Final vazio vale como "nada ouvido"; só sem final (iOS) vale o parcial
    const text = [...s.heard, final ?? s.partial].join(' ').trim();
    if (s.stopped) return;

    const { commands, onCommand, turnSeconds } = opts.current;
    const result = parseVoice(text, commands, language, turnSeconds);
    const said = text.replace(/\[unk\]/g, '…');
    if (result.kind === 'stop') {
      stopRobot();
      show(`"${said}" → ${t('voice_stopped')}`);
    } else if (result.kind === 'steps') {
      const [{ command, seconds, hold }] = result.steps;
      // Buzina sozinha não mexe no tempo: "frente por 10 segundos" ainda precisa parar
      if (result.steps.length === 1 && !hold) onCommand(command);
      else run(result.steps);
      if (result.steps.length === 1) show(`"${said}" → ${command}${hold ? ` · ${seconds} s` : ''}`);
    } else if (result.kind === 'multiple') {
      show(t('voice_multiple'));
    } else if (result.kind === 'tooLong') {
      show(t('voice_too_long'));
    } else {
      const examples = commands.slice(0, 3).map((c) => c.phrases[0]).join(', ');
      show(`${said ? `"${said}": ` : ''}${t('voice_unknown')} ${examples}…`);
    }
  }, [abort, language, listen, run, show, stopRobot, t]);

  /** Parar não espera a pessoa soltar o botão, e vale mesmo se chegar depois do fim da escuta. */
  const checkStop = useCallback((text: string) => {
    const s = session.current;
    if ((s ? s.stopped : manual.current) || !hasStop(text, language)) return;
    if (s?.started) s.stopped = true;
    stopRobot();
    show(`"${text.replace(/\[unk\]/g, '…')}" → ${t('voice_stopped')}`);
  }, [language, show, stopRobot, t]);

  // Sair da tela ou minimizar para o robô. Antes do efeito do modelo: parar não pode esperar o descarregamento
  const halt = useCallback(() => {
    pressed.current = false;
    if (moveTimer.current) stopRobot();
    cancel();
  }, [cancel, stopRobot]);
  useFocusEffect(useCallback(() => halt, [halt]));

  // As abas não desmontam: o modelo (~270 MB de memória) só fica carregado com a tela em foco
  useFocusEffect(useCallback(() => {
    if (!isVoiceModelInstalled(language)) {
      setStatus('missing');
      return;
    }
    const me = {};
    owner = me;
    let active = true;
    setStatus('loading');
    Vosk.loadModel(voiceModelPath(language))
      .then(() => active && setStatus('ready'))
      .catch((e) => {
        if (!active) return;
        console.warn('Falha ao abrir o modelo de voz', e);
        setStatus('missing');
        show(t('voice_error_load'));
      });
    const subs = [
      Vosk.onPartialResult((text) => {
        // Antes de started, é sobra da escuta anterior
        if (session.current?.started) session.current.partial = text;
        checkStop(text);
      }),
      Vosk.onResult((text) => {
        if (session.current?.started) {
          session.current.heard.push(text);
          session.current.partial = '';
        }
        checkStop(text);
      }),
      Vosk.onFinalResult((text: string | null) => {
        if (text) checkStop(text);
        finish(text);
      }),
      Vosk.onError((e) => {
        if (!session.current) return;
        console.warn('Falha na escuta', e);
        abort();
        showError(e);
      }),
    ];
    return () => {
      active = false;
      subs.forEach((s) => s.remove());
      abort();
      if (owner === me) {
        owner = null;
        Vosk.unload();
      }
    };
  }, [language, reloads, abort, checkStop, finish, show, showError, t]));

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state !== 'active' && halt());
    return () => {
      sub.remove();
      clearTimeout(messageTimer.current);
    };
  }, [halt]);

  const press = useCallback(() => {
    if (status !== 'ready') return;
    pressed.current = true;
    const s = session.current;
    if (!s) listen();
    // Ainda iniciando: esta escuta passa a valer para o novo toque
    else if (!s.releasing) clearTimeout(s.timer);
  }, [listen, status]);

  const release = useCallback(() => {
    pressed.current = false;
    const s = session.current;
    if (!s || s.releasing) return;
    if (!s.started) {
      // No iOS, start() pode nunca responder; sem isto o botão ficaria travado
      s.timer = setTimeout(abort, 3000);
      return;
    }
    s.releasing = true;
    s.timer = setTimeout(() => {
      s.timer = setTimeout(() => finish(), FINAL_TIMEOUT_MS);
      Vosk.stop();
    }, TAIL_MS);
  }, [abort, finish]);

  const reload = useCallback(() => setReloads((n) => n + 1), []);

  return { status, listening, message, press, release, cancel, run, reload };
}
