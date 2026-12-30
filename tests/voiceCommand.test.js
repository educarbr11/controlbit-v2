const test = require('node:test');
const assert = require('node:assert/strict');
const v = require('../src/utils/voiceCommand.ts');

const BASIC = { up: 'F', down: 'T', left: 'E', right: 'D', horn: 'B', stop: 'P' };
const basic = (text, lang = 'pt') => v.parseVoice(text, v.basicVoiceCommands(BASIC, lang), lang);
const step = (command, seconds = 2, hold = true) => ({ kind: 'steps', steps: [{ command, seconds, hold }] });
const button = (label, command) => ({ id: command, icon: 'x', label, command });
const custom = (labels, lang = 'pt') => v.buttonVoiceCommands(labels.map((l, i) => button(l, `C${i}`)), lang);

test('comandos do Básico nos 3 idiomas, com 2 s por padrão', () => {
  const cases = {
    pt: { 'vá para frente': 'F', avança: 'F', 'vá para trás': 'T', ré: 'T', 'marcha ré': 'T', 'vire à esquerda': 'E', 'vá para a direita': 'D' },
    es: { 've hacia adelante': 'F', 'para adelante': 'F', 'para atrás': 'T', 'gira a la izquierda': 'E', derecha: 'D' },
    en: { 'go forward': 'F', 'go backwards': 'T', 'turn left': 'E', 'go to the right': 'D' },
  };
  for (const [lang, list] of Object.entries(cases)) {
    for (const [text, command] of Object.entries(list)) assert.deepEqual(basic(text, lang), step(command), text);
  }
});

test('buzina é enviada uma vez, sem segurar', () => {
  assert.deepEqual(basic('buzina'), step('B', 2, false));
});

test('"para" só é parar quando é a fala inteira', () => {
  assert.deepEqual(basic('para'), { kind: 'stop' });
  assert.deepEqual(basic('para', 'es'), { kind: 'stop' });
  assert.deepEqual(basic('para frente'), step('F'));
  assert.deepEqual(basic('vá para'), { kind: 'unknown' });
});

test('parar vence qualquer outra palavra, inclusive no resultado parcial', () => {
  for (const [text, lang] of [['pare', 'pt'], ['frente pare', 'pt'], ['[unk] parar', 'pt'], ['detente', 'es'], ['alto', 'es'], ['go stop', 'en']]) {
    assert.deepEqual(basic(text, lang), { kind: 'stop' }, text);
    assert.equal(v.hasStop(text, lang), true, text);
  }
  assert.equal(v.hasStop('vá para frente', 'pt'), false);
  assert.equal(v.hasStop('para', 'pt'), false);
});

test('tempo falado: soma, minutos, limite e posição na frase', () => {
  assert.deepEqual(basic('frente por dez segundos'), step('F', 10));
  assert.deepEqual(basic('frente por vinte e cinco segundos'), step('F', 25));
  assert.deepEqual(basic('por três segundos vá para trás'), step('T', 3));
  assert.deepEqual(basic('frente por um minuto'), step('F', 60));
  assert.deepEqual(basic('frente por dois minutos'), step('F', 60));
  assert.deepEqual(basic('adelante por treinta y dos segundos', 'es'), step('F', 32));
  assert.deepEqual(basic('adelante por veinticinco segundos', 'es'), step('F', 25));
  assert.deepEqual(basic('forward for twenty five seconds', 'en'), step('F', 25));
  assert.deepEqual(basic('frente catorze segundos'), step('F', 14));
  assert.deepEqual(basic('direita e oito segundos'), { kind: 'unknown' }, 'dezena engolida');
  assert.deepEqual(basic('frente por segundos'), { kind: 'unknown' });
  assert.deepEqual(basic('frente dez'), { kind: 'unknown' });
});

test('dois comandos diferentes não movem nada; repetir o mesmo vale', () => {
  assert.deepEqual(basic('frente esquerda'), { kind: 'multiple' });
  assert.deepEqual(basic('frente e esquerda'), { kind: 'multiple' });
  assert.deepEqual(basic('frente frente'), step('F'));
});

test('sobrou palavra que não é comando: nada se move', () => {
  for (const [text, lang] of [
    ['vá para todos os lados', 'pt'], ['vá para a sala', 'pt'], ['frente [unk]', 'pt'], ['faça um quadrado', 'pt'],
    ['que hora', 'pt'], ['', 'pt'], ['ve a la mesa', 'es'], ['go to the table', 'en'], ['forward everywhere', 'en'],
  ]) assert.deepEqual(basic(text, lang), { kind: 'unknown' }, text);
});

test('Customizável: abreviações, setas, números e a frase mais longa', () => {
  const commands = custom(['Frente', 'Ré', 'Esq', 'Dir', 'Base →', 'Base ←', 'Luz 1', 'Luz 25', 'Abrir']);
  const says = (text) => v.parseVoice(text, commands, 'pt');
  assert.deepEqual(says('esquerda'), step('C2'));
  assert.deepEqual(says('base direita'), step('C4'));
  assert.deepEqual(says('direita'), step('C3'));
  assert.deepEqual(says('luz um'), step('C6'));
  assert.deepEqual(says('luz um por dez segundos'), step('C6', 10));
  assert.deepEqual(says('luz vinte e cinco'), step('C7'));
  assert.deepEqual(says('abrir'), step('C8'));
  assert.deepEqual(says('vá para trás'), step('C1'), '"Ré" herda os sinônimos');
});

test('Customizável: repetidos, vazios, reservados e números altos ficam sem voz', () => {
  assert.deepEqual(custom(['Luz', 'luz', '', '★', 'Parar', 'Luz 100']), []);
  // Dois botões do mesmo grupo: cada um só com o próprio nome
  assert.deepEqual(custom(['Frente', 'Avança']).map((c) => c.phrases), [['frente'], ['avança']]);
});

test('lista do Vosk: com acento e sem caractere que quebre o JSON', () => {
  for (const lang of ['pt', 'es', 'en']) {
    const list = v.buildGrammar([...v.basicVoiceCommands(BASIC, lang), ...custom(['Diz "oi"\\', 'Luz 1'], lang)], lang);
    assert.ok(list.includes('[unk]'));
    for (const p of list) assert.match(p, /^(\[unk\]|\p{L}+( \p{L}+)*)$/u);
  }
  const pt = v.buildGrammar(v.basicVoiceCommands(BASIC, 'pt'), 'pt');
  for (const p of ['vá para trás', 'frente por doze segundos', 'esquerda por vinte e cinco segundos', 'um minuto']) assert.ok(pt.includes(p), p);
  for (const p of ['doze', 'doze segundos', 'buzina por doze segundos']) assert.ok(!pt.includes(p), p);
  assert.ok(pt.filter((p) => p === 'pare').length > 1, 'comandos simples têm mais peso');
  assert.ok(v.buildGrammar(custom(['Luz 1']), 'pt').includes('luz um por dez segundos'));
  assert.ok(v.buildGrammar([], 'es').includes('un minuto'));
});

const says = (labels, text, lang = 'pt') => v.parseVoice(text, custom(labels, lang), lang);
const UNKNOWN = { kind: 'unknown' };

test('"para para" é parar; "para" no fim da fala não move', () => {
  assert.deepEqual(basic('para para'), { kind: 'stop' });
  assert.deepEqual(basic('para para para', 'es'), { kind: 'stop' });
  assert.deepEqual(basic('frente para'), UNKNOWN);
  assert.deepEqual(basic('adelante por diez segundos para', 'es'), UNKNOWN);
});

test('números que não formam um só não são somados', () => {
  for (const text of ['frente um dois segundos', 'um dez segundos frente', 'frente vinte trinta segundos', 'frente cinco e dois segundos']) {
    assert.deepEqual(basic(text), UNKNOWN, text);
  }
  assert.deepEqual(basic('forward five ten seconds', 'en'), UNKNOWN);
  // O "e" engolido e o "un" do espanhol continuam valendo
  assert.deepEqual(basic('frente vinte cinco segundos'), step('F', 25));
  assert.deepEqual(basic('adelante treinta y un segundos', 'es'), step('F', 31));
});

test('número do nome do botão não entra no tempo', () => {
  assert.deepEqual(says(['Luz', 'Luz 1'], 'luz um dez segundos'), step('C1', 10));
  assert.deepEqual(says(['Luz', 'Luz 20'], 'luz vinte vinte e cinco segundos'), step('C1', 25));
  // 5 s na "Light 20" ou 25 s na "Light"?
  assert.deepEqual(says(['Light', 'Light 20'], 'light twenty five seconds', 'en'), UNKNOWN);
  assert.deepEqual(says(['Light', 'Light 20'], 'light twenty for five seconds', 'en'), step('C1', 5));
});

test('nome de botão com tempo vence o tempo falado', () => {
  assert.deepEqual(says(['Luz', 'Luz 5 segundos'], 'luz cinco segundos'), step('C1'));
  assert.deepEqual(says(['Segundo motor'], 'segundo motor'), step('C0'));
});

test('tirar o tempo não junta as palavras dos dois lados', () => {
  assert.deepEqual(says(['Base', 'Direita', 'Base direita'], 'base dez segundos direita'), { kind: 'multiple' });
  assert.deepEqual(says(['Luz', 'Luz 1'], 'luz dez segundos um'), UNKNOWN);
});

test('botão com nome de palavra de ligação só vale sozinho', () => {
  assert.deepEqual(says(['A'], 'vá para a'), UNKNOWN);
  assert.deepEqual(says(['Go'], 'go to the', 'en'), UNKNOWN);
  assert.deepEqual(says(['A'], 'a'), step('C0'));
  assert.deepEqual(says(['A'], 'a por dez segundos'), step('C0', 10));
  assert.deepEqual(says(['Go'], 'go for ten seconds', 'en'), step('C0', 10));
});

test('botão "UNK" não é acionado por fala desconhecida', () => {
  assert.deepEqual(says(['UNK'], '[unk]'), UNKNOWN);
  assert.deepEqual(says(['UNK'], 'unk'), step('C0'));
});

test('nome com acento decomposto ou igual a propriedade de objeto', () => {
  assert.deepEqual(says(['Tra\u0301s'], 'vá para trás'), step('C0'));
  assert.deepEqual(custom(['Constructor']).map((c) => c.phrases), [['constructor']]);
});
