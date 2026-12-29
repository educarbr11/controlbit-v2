// Prova da Fase 0 (docs do comando por voz): mede acerto e latência do Vosk no aparelho.
// Só entra no app com EXPO_PUBLIC_VOICE_SPIKE=1; será removida quando a tela real existir.
import React, { useEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import * as Vosk from 'react-native-vosk';

const GROUPS: Record<string, string[]> = {
  frente: ['frente', 'avança', 'avançar', 'siga'],
  trás: ['trás', 'ré', 'volta', 'volte', 'voltar', 'recua'],
  esquerda: ['esquerda'],
  direita: ['direita'],
  buzina: ['buzina', 'buzinar'],
  pare: ['pare', 'parar', 'parado', 'stop'],
};
const NUMBERS: Record<string, number> = { dois: 2, três: 3, quatro: 4, cinco: 5, dez: 10, quinze: 15, vinte: 20 };
const GRAMMAR = [
  ...Object.values(GROUPS).flat(),
  'vá para frente', 'vá para trás', 'vá para a esquerda', 'vá para a direita',
  'vire à esquerda', 'vire à direita', 'para', 'vinte e cinco',
  ...['frente', 'trás', 'esquerda', 'direita'].flatMap((d) =>
    Object.keys(NUMBERS).map((n) => `${d} por ${n} segundos`)),
  '[unk]',
];
// [frase pedida, grupo esperado, segundos esperados (0 = sem tempo)]
const PROMPTS: [string, string, number][] = [
  ['Vá para frente', 'frente', 0], ['Pare', 'pare', 0], ['Esquerda', 'esquerda', 0],
  ['Vá para trás', 'trás', 0], ['Direita', 'direita', 0], ['Frente por dez segundos', 'frente', 10],
  ['Pare', 'pare', 0], ['Ré', 'trás', 0], ['Buzina', 'buzina', 0], ['Vire à esquerda', 'esquerda', 0],
  ['Frente', 'frente', 0], ['Parar', 'pare', 0], ['Vire à direita', 'direita', 0],
  ['Vá para trás por três segundos', 'trás', 3], ['Pare', 'pare', 0], ['Avança', 'frente', 0],
  ['Volta', 'trás', 0], ['Direita por cinco segundos', 'direita', 5],
  ['Frente por vinte e cinco segundos', 'frente', 25], ['Pare', 'pare', 0],
];

function interpret(text: string): [string, number] {
  const words = text.split(' ');
  const hits = Object.keys(GROUPS).filter((g) => GROUPS[g].some((w) => words.includes(w)));
  const secs = words.some((w) => w.startsWith('segundo')) ? words.reduce((s, w) => s + (NUMBERS[w] ?? 0), 0) : 0;
  if (hits.includes('pare') || (!hits.length && words.includes('para'))) return ['pare', 0];
  return [hits.length === 1 ? hits[0] : '', secs];
}

type Row = { asked: string; heard: string; ok: boolean; ms: number; stop: boolean };

export default function VoiceSpike() {
  const [status, setStatus] = useState('Carregando modelo…');
  const [ready, setReady] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [listening, setListening] = useState(false);
  const run = useRef({ pressed: false, active: false, started: false, ending: false, results: [] as string[], partial: '', releasedAt: 0, last: '', timer: undefined as ReturnType<typeof setTimeout> | undefined });
  const finishRef = useRef<() => void>(() => {});
  const step = rows.length;
  const done = step >= PROMPTS.length;

  useEffect(() => {
    SplashScreen.hideAsync(); // o App.tsx, importado pelo index.ts, segura a splash
    const r = run.current;
    const t0 = Date.now();
    Vosk.loadModel('model-pt')
      .then(() => { setReady(true); setStatus(`Modelo pronto em ${Date.now() - t0} ms`); })
      .catch((e) => setStatus(`Erro ao carregar: ${e}`));
    const subs = [
      Vosk.onPartialResult((t) => { r.partial = t; }),
      Vosk.onResult((t) => { r.results.push(t); r.partial = ''; }),
      Vosk.onFinalResult((t) => { r.last = t ?? ''; finishRef.current(); }),
      Vosk.onError((e) => { Vosk.stop(); r.active = false; setListening(false); setStatus(`Erro: ${e}`); }),
    ];
    return () => { subs.forEach((s) => s.remove()); Vosk.unload(); };
  }, []);

  finishRef.current = () => {
    const r = run.current;
    if (!r.active || !r.ending) return; // resultado atrasado de um toque cancelado
    clearTimeout(r.timer); // senão o prazo desta escuta encerraria a próxima, deixando o microfone aberto
    r.active = false;
    Vosk.stop(); // não faz nada se já parou
    setListening(false);
    const heard = [...r.results, r.last || r.partial].join(' ').replace(/\[unk\]/g, '').replace(/\s+/g, ' ').trim();
    const [asked, group, secs] = PROMPTS[step];
    const [g, s] = interpret(heard);
    const ok = g === group && s === secs;
    setRows([...rows, { asked, heard, ok, ms: Date.now() - r.releasedAt, stop: group === 'pare' }]);
    setStatus(`${ok ? 'ACERTOU' : 'ERROU'}: ouvi "${heard || 'nada'}"`);
  };

  const pressIn = async () => {
    const r = run.current;
    if (!ready || done || r.active) return;
    r.pressed = true;
    if (Platform.OS === 'android' && !(await PermissionsAndroid.check('android.permission.RECORD_AUDIO'))) {
      await PermissionsAndroid.request('android.permission.RECORD_AUDIO');
      return;
    }
    if (!r.pressed || r.active) return; // soltou (ou reapertou) durante a checagem da permissão
    Object.assign(r, { active: true, started: false, ending: false, results: [], partial: '', last: '' });
    try {
      await Vosk.start({ grammar: GRAMMAR });
      r.started = true;
      setListening(true);
      setStatus('Ouvindo… fale agora');
      if (!r.pressed) { r.active = false; setListening(false); Vosk.stop(); setStatus('Segure até terminar de falar'); }
    } catch (e) {
      r.active = false;
      Vosk.stop();
      setStatus(`Erro ao ouvir: ${e}`);
    }
  };

  const pressOut = () => {
    const r = run.current;
    r.pressed = false;
    if (!r.active || !r.started) return;
    r.started = false; // um encerramento por escuta
    r.ending = true;
    r.releasedAt = Date.now();
    r.timer = setTimeout(() => { Vosk.stop(); r.timer = setTimeout(() => finishRef.current(), 1000); }, 100);
  };

  const hits = rows.filter((x) => x.ok).length;
  const stops = rows.filter((x) => x.stop);
  const ms = rows.map((x) => x.ms).sort((a, b) => a - b);
  const summary = `${hits}/${rows.length} certos | "pare" ${stops.filter((x) => x.ok).length}/${stops.length} | tempo mediano ${ms[ms.length >> 1] ?? 0} ms, pior ${ms[ms.length - 1] ?? 0} ms`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F5F0E8', padding: 16 }}>
      <Text style={{ fontSize: 13 }}>Teste de voz · {Math.min(step + 1, PROMPTS.length)} de {PROMPTS.length}</Text>
      <Text style={{ fontSize: 30, fontWeight: 'bold', marginVertical: 16 }}>
        {done ? 'Terminou!' : `Diga: "${PROMPTS[step][0]}"`}
      </Text>
      <Text style={{ fontSize: 16, minHeight: 44 }}>{status}</Text>
      {!done && (
        <Pressable onPressIn={pressIn} onPressOut={pressOut}
          style={{ backgroundColor: listening ? '#E81C1C' : ready ? '#1C37B5' : '#999', borderWidth: 3, padding: 36, alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: 'bold' }}>{listening ? 'OUVINDO' : 'SEGURE PARA FALAR'}</Text>
        </Pressable>
      )}
      <Text style={{ fontSize: 15, fontWeight: 'bold', marginVertical: 12 }}>{summary}</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Pressable onPress={() => Share.share({ message: `${summary}\n${rows.map((x) => `${x.ok ? 'ok' : 'ERRO'} | ${x.asked} -> ${x.heard || '(nada)'} | ${x.ms} ms`).join('\n')}` })}
          style={{ borderWidth: 3, padding: 12, backgroundColor: '#FFD82D' }}><Text>ENVIAR RESULTADO</Text></Pressable>
        <Pressable onPress={() => { setRows([]); setStatus('Nova pessoa'); }}
          style={{ borderWidth: 3, padding: 12, backgroundColor: '#fff' }}><Text>RECOMEÇAR</Text></Pressable>
      </View>
      <ScrollView style={{ marginTop: 12 }}>
        {rows.map((x, i) => <Text key={i}>{x.ok ? '✔' : '✖'} {x.asked} → {x.heard || '(nada)'} · {x.ms} ms</Text>).reverse()}
      </ScrollView>
    </SafeAreaView>
  );
}
