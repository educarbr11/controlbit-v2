const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');

// React mínimo: um componente só, com efeitos que refazem a limpeza quando uma dependência muda
let hook;
const slot = (init) => (hook.slots[hook.i++] ??= init());
const changed = (a, b) => !a || a.some((x, i) => !Object.is(x, b[i]));
const React = {
  useRef: (current) => slot(() => ({ current })),
  useState: (value) => {
    const h = hook;
    const s = slot(() => ({ value, set: (v) => { s.value = typeof v === 'function' ? v(s.value) : v; h.dirty = true; } }));
    return [s.value, s.set];
  },
  useCallback: (fn, deps) => {
    const s = slot(() => ({}));
    if (changed(s.deps, deps)) Object.assign(s, { fn, deps });
    return s.fn;
  },
  useEffect: (fn, deps) => {
    const s = slot(() => ({}));
    if (!changed(s.deps, deps)) return;
    s.deps = deps;
    hook.effects.push(() => { s.cleanup?.(); s.cleanup = fn(); });
  },
};
/** Como o da navegação: roda em foco e limpa ao perder o foco. */
const useFocusEffect = (fn) => {
  const s = slot(() => { const f = {}; hook.focusEffects.push(f); return f; });
  if (s.fn === fn) return;
  s.fn = fn;
  if (hook.focused) hook.effects.push(() => { s.cleanup?.(); s.cleanup = fn(); });
};

const app = { listeners: new Set() };
const native = {};
const on = (event) => (cb) => {
  native.listeners[event].add(cb);
  return { remove: () => native.listeners[event].delete(cb) };
};
const Vosk = {
  loadModel: (path) => { native.log.push(`load ${path}`); return Promise.resolve(); },
  unload: () => { native.log.push('unload'); },
  start: () => { native.log.push('start'); return native.start(); },
  stop: () => { native.log.push('stop'); },
  onPartialResult: on('partial'), onResult: on('result'), onFinalResult: on('final'), onError: on('error'),
};
const fakes = {
  react: React,
  'react-native': {
    AppState: { addEventListener: (_, cb) => { app.listeners.add(cb); return { remove: () => app.listeners.delete(cb) }; } },
    PermissionsAndroid: { check: async () => native.granted, request: async () => 'denied' },
    Platform: { OS: 'android' },
  },
  '@react-navigation/native': { useFocusEffect },
  'react-native-vosk': Vosk,
  '../context/LanguageContext': { useLanguage: () => ({ language: app.language, t: app.t }) },
  '../services/voiceModels': { isVoiceModelInstalled: () => app.installed, voiceModelPath: (language) => language },
};
const load = Module._load;
Module._load = function (request, ...rest) { return fakes[request] ?? load.call(this, request, ...rest); };
const { useVoiceControl } = require('../src/hooks/useVoiceControl.ts');
const { basicVoiceCommands } = require('../src/utils/voiceCommand.ts');
Module._load = load;

const commands = () => basicVoiceCommands({ up: 'F', down: 'B', left: 'L', right: 'R', horn: 'H', stop: 'S' }, app.language);
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

/** Tela com o hook; `sent` é o que o robô recebeu. */
function mount() {
  const h = { slots: [], effects: [], focusEffects: [], focused: true, sent: [] };
  const render = () => {
    do {
      hook = Object.assign(h, { i: 0, dirty: false });
      h.voice = useVoiceControl({ commands: commands(), connected: app.connected, turnSeconds: 1, onCommand: (c) => h.sent.push(c), onStop: () => h.sent.push('S') });
      h.effects.splice(0).forEach((run) => run());
    } while (h.dirty);
  };
  h.settle = async () => { await flush(); render(); };
  h.press = async () => { h.voice.press(); await h.settle(); };
  h.release = async () => { h.voice.release(); await h.settle(); };
  h.emit = async (event, text) => { [...native.listeners[event]].forEach((cb) => cb(text)); await h.settle(); };
  h.tick = async (ms) => { test.mock.timers.tick(ms); await h.settle(); };
  h.say = async (text) => { await h.press(); await h.release(); await h.tick(100); await h.emit('final', text); };
  h.blur = async () => {
    h.focused = false;
    h.focusEffects.forEach((f) => { f.cleanup?.(); f.cleanup = undefined; });
    await h.settle();
  };
  h.focus = async () => {
    h.focused = true;
    h.focusEffects.forEach((f) => { f.cleanup = f.fn(); });
    await h.settle();
  };
  h.background = async () => { app.listeners.forEach((cb) => cb('background')); await h.settle(); };
  render();
  return h;
}
const count = (entry) => native.log.filter((x) => x === entry).length;

let h;
test.beforeEach(async () => {
  test.mock.timers.enable({ apis: ['setTimeout'] });
  test.mock.method(console, 'warn', () => {});
  app.listeners.clear();
  Object.assign(app, { language: 'pt', installed: true, connected: true, t: (key) => key });
  Object.assign(native, {
    log: [], granted: true, start: () => Promise.resolve(),
    listeners: { partial: new Set(), result: new Set(), final: new Set(), error: new Set() },
  });
  h = mount();
  await h.settle();
});
test.afterEach(() => { test.mock.timers.reset(); test.mock.restoreAll(); });

test('comando com tempo para sozinho, uma vez', async () => {
  await h.say('frente dez segundos');
  await h.tick(9999);
  assert.deepEqual(h.sent, ['F']);
  await h.tick(60000);
  assert.deepEqual(h.sent, ['F', 'S']);
});

test('renderizar, ouvir e mandar comandos não recarrega o modelo nem para o robô', async () => {
  await h.say('frente dez segundos');
  await h.say('buzina');
  await h.settle();
  assert.deepEqual(h.sent, ['F', 'H']);
  assert.equal(count('load pt'), 1);
  assert.equal(count('unload'), 0);
  await h.tick(10000);
  assert.deepEqual(h.sent, ['F', 'H', 'S']);
});

test('pare age durante a fala, e o resto da fala não move o robô', async () => {
  await h.say('frente dez segundos');
  await h.press();
  await h.emit('partial', 'pare');
  assert.deepEqual(h.sent, ['F', 'S']);
  await h.release();
  await h.tick(100);
  await h.emit('final', 'pare frente');
  await h.tick(60000);
  assert.deepEqual(h.sent, ['F', 'S']);
});

test('o tempo expira durante uma nova escuta e para o robô', async () => {
  await h.say('frente');
  await h.press();
  await h.tick(2000);
  assert.deepEqual(h.sent, ['F', 'S']);
  assert.equal(h.voice.listening, true);
});

test('pare que chega depois do fim da escuta ainda para', async () => {
  await h.say('frente dez segundos');
  await h.press();
  await h.release();
  await h.tick(100);
  await h.tick(1000);
  await h.emit('final', 'pare');
  assert.deepEqual(h.sent, ['F', 'S']);
});

test('toque manual descarta a fala em análise e o tempo em curso', async () => {
  await h.press();
  await h.release();
  await h.tick(100);
  h.voice.cancel();
  await h.emit('final', 'frente');
  await h.emit('partial', 'pare');
  await h.tick(60000);
  assert.deepEqual(h.sent, []);
  await h.say('frente dez segundos');
  h.voice.cancel();
  await h.tick(60000);
  assert.deepEqual(h.sent, ['F']);
  assert.equal(h.voice.message, '');
});

for (const leave of ['blur', 'background']) {
  test(`${leave}: para o robô, fecha o microfone e nada se move depois`, async () => {
    await h.say('frente dez segundos');
    await h.press();
    native.log = [];
    await h[leave]();
    assert.deepEqual(h.sent, ['F', 'S']);
    assert.equal(native.log[0], 'stop');
    assert.equal(h.voice.listening, false);
    assert.equal(h.voice.message, '');
    await h.emit('final', 'frente');
    await h.tick(60000);
    assert.deepEqual(h.sent, ['F', 'S']);
  });
}

test('sair antes de a escuta iniciar fecha o microfone quando ela responder', async () => {
  let resolve;
  native.start = () => new Promise((r) => { resolve = r; });
  await h.press();
  await h.blur();
  native.log = [];
  resolve();
  await h.settle();
  assert.deepEqual(native.log, ['stop']);
  assert.equal(h.voice.listening, false);
});

test('voltar à tela recarrega o modelo; sem o idioma, pede o download', async () => {
  await h.blur();
  await h.focus();
  assert.deepEqual(native.log, ['load pt', 'unload', 'load pt']);
  assert.equal(h.voice.status, 'ready');
  await h.blur();
  app.installed = false;
  await h.focus();
  assert.equal(h.voice.status, 'missing');
  await h.press();
  assert.equal(count('start'), 0);
});

test('toques rápidos: o prazo de um toque não encerra a escuta seguinte', async () => {
  let resolve;
  native.start = () => new Promise((r) => { resolve = r; });
  await h.press();
  await h.release();
  await h.press();
  await h.release();
  await h.press();
  resolve();
  await h.settle();
  assert.equal(h.voice.listening, true);
  await h.tick(5000);
  assert.equal(h.voice.listening, true);
  await h.emit('partial', 'pare');
  assert.deepEqual(h.sent, ['S']);
});

test('apertar enquanto a fala anterior é analisada volta a ouvir em seguida', async () => {
  await h.press();
  await h.release();
  await h.press();
  await h.tick(100);
  await h.emit('final', 'frente dez segundos');
  assert.deepEqual(h.sent, ['F']);
  assert.equal(h.voice.listening, true);
  await h.emit('partial', 'pare');
  assert.deepEqual(h.sent, ['F', 'S']);
});

test('sobra da escuta anterior não vira comando na seguinte', async () => {
  await h.say('');
  native.start = () => { [...native.listeners.partial].forEach((cb) => cb('frente')); return Promise.resolve(); };
  await h.press();
  await h.release();
  await h.tick(1100);
  assert.deepEqual(h.sent, []);
});

test('sem resultado final (iOS), vale o que foi ouvido; final vazio não move', async () => {
  for (const final of [undefined, null, '']) {
    await h.press();
    await h.emit('partial', 'frente');
    await h.release();
    await h.tick(100);
    if (final === undefined) await h.tick(1000);
    else await h.emit('final', final);
    await h.tick(2000);
  }
  assert.deepEqual(h.sent, ['F', 'S', 'F', 'S']);
});

test('permissão negada explica o motivo, também quando o iOS avisa por evento', async () => {
  native.granted = false;
  await h.press();
  assert.equal(h.voice.message, 'voice_error_permission');
  assert.equal(count('start'), 0);
  native.granted = true;
  native.start = () => new Promise(() => {});
  await h.press();
  await h.emit('error', 'Microphone permission denied');
  assert.equal(h.voice.message, 'voice_error_permission');
});

test('sequência: um passo após o outro, com parada entre eles e no fim', async () => {
  await h.say('frente por cinco segundos depois esquerda');
  assert.deepEqual(h.sent, ['F']);
  await h.tick(5000);
  assert.deepEqual(h.sent, ['F', 'S']);
  await h.tick(300);
  assert.deepEqual(h.sent, ['F', 'S', 'L']);
  assert.equal(h.voice.message, '2/2 · esquerda');
  await h.tick(2000);
  await h.tick(60000);
  assert.deepEqual(h.sent, ['F', 'S', 'L', 'S']);
});

test('nada continua a sequência depois de parar, tocar, sair ou minimizar', async () => {
  const ways = {
    pare: async () => { await h.press(); await h.emit('partial', 'pare'); await h.release(); await h.tick(100); await h.emit('final', 'pare'); },
    toque: async () => h.voice.cancel(),
    sair: async () => { await h.blur(); await h.focus(); },
    minimizar: async () => h.background(),
  };
  for (const at of [500, 2100]) { // durante o passo e na parada entre passos
    for (const [name, act] of Object.entries(ways)) {
      await h.say('faça um quadrado');
      await h.tick(at);
      await act();
      const sent = h.sent.length;
      await h.tick(60000);
      assert.equal(h.sent.length, sent, `${name} em ${at}`);
      if (name !== 'toque') assert.equal(h.sent.at(-1), 'S', `${name} em ${at}`);
    }
  }
});

test('um comando novo substitui a sequência', async () => {
  await h.say('faça um quadrado');
  await h.say('para trás');
  await h.tick(60000);
  assert.deepEqual(h.sent, ['F', 'B', 'S']);
});

test('perder o Bluetooth descarta os passos que faltam e ainda para', async () => {
  await h.say('faça um quadrado');
  app.connected = false;
  h.voice.reload(); // força uma renderização
  await h.settle();
  app.connected = true;
  await h.tick(60000);
  assert.deepEqual(h.sent, ['F', 'S']);
});

test('buzina numa sequência não muda as paradas', async () => {
  await h.say('buzina depois frente depois buzina');
  for (let i = 0; i < 10; i++) await h.tick(1000);
  assert.deepEqual(h.sent, ['H', 'F', 'S', 'H']);
});

test('sequência que começa com buzina para o movimento em curso antes', async () => {
  await h.say('frente por dez segundos');
  await h.say('buzina depois buzina');
  await h.tick(60000);
  await h.tick(60000);
  assert.deepEqual(h.sent, ['F', 'S', 'H', 'H']);
});

test('conectar no meio de uma sequência não move o robô de surpresa', async () => {
  for (const at of [500, 2100]) { // durante o passo e na parada entre passos
    h.sent.length = 0;
    app.connected = false;
    h.voice.reload(); // força uma renderização
    await h.settle();
    await h.settle(); // o modelo recarrega junto
    await h.say('faça um quadrado');
    await h.tick(at);
    app.connected = true;
    h.voice.reload();
    await h.settle();
    for (let i = 0; i < 20; i++) await h.tick(1000);
    assert.ok(!h.sent.includes('R'), `em ${at}`);
    assert.equal(h.sent.at(-1), 'S', `em ${at}`);
  }
});
