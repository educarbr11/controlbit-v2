import type { Language } from '../i18n/translations';
import type { BasicCommands } from '../services/basicCommandStorage';
import type { ControlButton } from '../types/control.types';

export interface VoiceCommand {
  command: string;
  /** Frases aceitas, com acento (o vocabulário do Vosk é acentuado). */
  phrases: string[];
  /** false = envia uma vez e não manda parar depois (buzina do Controle Básico). */
  hold: boolean;
  /** Direção que o comando faz, para montar as figuras. */
  action?: BasicAction;
}

export interface VoiceStep {
  command: string;
  seconds: number;
  hold: boolean;
}

export type VoiceResult =
  | { kind: 'stop' }
  | { kind: 'steps'; steps: VoiceStep[] }
  /** Dois comandos diferentes na mesma fala. */
  | { kind: 'multiple' }
  /** Sequência com passos ou tempo demais. */
  | { kind: 'tooLong' }
  | { kind: 'unknown' };

export const DEFAULT_SECONDS = 2;
export const MAX_SECONDS = 60;
export const MAX_STEPS = 10;
/** Tempo para girar 90°, até o usuário ajustar ao robô dele. */
export const DEFAULT_TURN_SECONDS = 1;

type BasicAction = Exclude<keyof BasicCommands, 'stop'>;
type Figure = 'square' | 'triangle' | 'circle' | 'sides' | 'dance';

interface Words {
  actions: Record<BasicAction, string[]>;
  stop: string[];
  /** Também é preposição ("vá para frente"): só para se for a fala inteira. */
  weakStop: string[];
  /** Palavras que ligam a frase e não mudam o sentido. */
  fillers: string[];
  /** Frases completas de exemplo: ajudam o Vosk a acertar a sequência de palavras. */
  examples: string[];
  numbers: Record<string, number>;
  /** Liga dezena e unidade: "vinte e cinco". */
  and: string;
  /** Liga o comando ao tempo: "frente por dez segundos". */
  per: string;
  /** Plural e singular. */
  second: string[];
  /** Singular e plural. */
  minute: string[];
  /** Abreviações e setas usadas nos nomes de botão. */
  expand: Record<string, string>;
  /** Separa os passos: "frente, depois esquerda". */
  then: string[];
  /** "Todos os lados" sozinho fica de fora: o Vosk o ouvia em "todos os alunos". */
  figures: Record<Figure, string[]>;
  /** Palavras comuns que não são comando: sem elas o Vosk encaixa qualquer fala na lista. */
  decoys: string[];
}

const w = (text: string) => text.split(' ');
const numbers = (from1: string, tens: string) => ({
  ...Object.fromEntries(w(from1).map((n, i) => [n, i + 1])),
  ...Object.fromEntries(w(tens).map((n, i) => [n, (i + 2) * 10])),
});

const WORDS: Record<Language, Words> = {
  pt: {
    actions: {
      up: w('frente avança avançar siga'),
      down: ['trás', 'ré', 'marcha ré', 'volta', 'volte', 'voltar', 'recua', 'recuar'],
      left: ['esquerda'],
      right: ['direita'],
      horn: w('buzina buzinar'),
    },
    stop: w('pare parar parado stop'),
    weakStop: ['para'],
    fillers: w('vá vai vire virar para a o à por durante'),
    examples: [
      'vá para frente', 'vá para trás', 'vá para a esquerda', 'vá para a direita',
      'vire à esquerda', 'vire à direita', 'vire para a esquerda', 'vire para a direita',
    ],
    numbers: {
      ...numbers(
        'um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove',
        'vinte trinta quarenta cinquenta sessenta',
      ),
      catorze: 14,
    },
    and: 'e',
    per: 'por',
    second: w('segundos segundo'),
    minute: w('minuto minutos'),
    expand: { esq: 'esquerda', dir: 'direita', '←': 'esquerda', '→': 'direita', '↑': 'cima', '↓': 'baixo' },
    then: w('depois então'),
    figures: {
      square: ['quadrado', 'faça um quadrado', 'faz um quadrado', 'faça um quadrado com os movimentos'],
      triangle: ['triângulo', 'faça um triângulo', 'faz um triângulo', 'faça um triângulo com os movimentos'],
      circle: ['círculo', 'faça um círculo', 'faz um círculo', 'faça um círculo com os movimentos'],
      sides: ['vá para todos os lados', 'vai para todos os lados'],
      dance: ['dance', 'dança', 'dançar', 'faça uma dança'],
    },
    decoys: w('todos lados lado faça casa que não você isso aqui mais muito dia hora meu nome sala mesa cadeira quadrado círculo robô carro quero pode gente tudo como onde'),
  },
  es: {
    actions: {
      up: w('adelante avanza avanzar sigue'),
      down: w('atrás retrocede retroceder reversa'),
      left: ['izquierda'],
      right: ['derecha'],
      horn: w('bocina claxon'),
    },
    stop: w('pare parar alto detente stop'),
    weakStop: ['para'],
    fillers: w('ve vaya gira girar para hacia a la el por durante'),
    examples: [
      've hacia adelante', 've hacia atrás', 've a la izquierda', 've a la derecha',
      'gira a la izquierda', 'gira a la derecha', 'para adelante', 'para atrás',
    ],
    numbers: {
      ...numbers(
        'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve',
        'veinte treinta cuarenta cincuenta sesenta',
      ),
      un: 1, una: 1,
      veintiuno: 21, veintiún: 21, veintidós: 22, veintitrés: 23, veinticuatro: 24, veinticinco: 25,
      veintiséis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
    },
    and: 'y',
    per: 'por',
    second: w('segundos segundo'),
    minute: w('minuto minutos'),
    expand: { izq: 'izquierda', der: 'derecha', '←': 'izquierda', '→': 'derecha', '↑': 'arriba', '↓': 'abajo' },
    then: w('luego después entonces'),
    figures: {
      square: ['cuadrado', 'haz un cuadrado', 'haz un cuadrado con los movimientos'],
      triangle: ['triángulo', 'haz un triángulo', 'haz un triángulo con los movimientos'],
      circle: ['círculo', 'haz un círculo', 'haz un círculo con los movimientos'],
      sides: ['ve a todos los lados', 've para todos los lados', 've hacia todos los lados'],
      dance: ['baila', 'bailar', 'haz un baile'],
    },
    decoys: w('todos lados lado haz con casa que no usted eso aquí más muy día hora mi nombre sala mesa silla cuadrado círculo robot coche quiero puede gente todo como donde'),
  },
  en: {
    actions: {
      up: w('forward ahead'),
      down: w('back backward backwards reverse'),
      left: ['left'],
      right: ['right'],
      horn: w('horn honk'),
    },
    stop: w('stop halt'),
    weakStop: [],
    fillers: w('go move turn to the for and'),
    examples: ['go forward', 'move forward', 'go back', 'go backwards', 'turn left', 'turn right', 'go to the left', 'go to the right'],
    numbers: numbers(
      'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen',
      'twenty thirty forty fifty sixty',
    ),
    and: '',
    per: 'for',
    second: w('seconds second'),
    minute: w('minute minutes'),
    expand: { '←': 'left', '→': 'right', '↑': 'up', '↓': 'down' },
    then: ['then'],
    figures: {
      square: ['square', 'make a square', 'draw a square', 'do a square'],
      triangle: ['triangle', 'make a triangle', 'draw a triangle', 'do a triangle'],
      circle: ['circle', 'make a circle', 'draw a circle', 'do a circle'],
      sides: ['go to all sides', 'go everywhere'],
      dance: ['dance', 'do a dance'],
    },
    decoys: w('everywhere all sides side make with house what not you this here more very day time my name room table chair square circle robot car want can people everything how where'),
  },
};

/** Minúsculas e sem acento, para comparar; "[unk]" mantém os colchetes, que nenhum nome de botão tem. */
const tokens = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9[\]]+/).filter(Boolean);

const key = (text: string) => tokens(text).join(' ');
const keys = (list: string[]) => new Set(list.map(key));

function numberToWords(n: number, words: Words): string {
  const exact = Object.keys(words.numbers).find((name) => words.numbers[name] === n);
  if (exact) return exact;
  if (n < 1 || n > MAX_SECONDS) return '';
  return [numberToWords(n - (n % 10), words), words.and, numberToWords(n % 10, words)].filter(Boolean).join(' ');
}

/** Quantas vezes cada comando simples entra na lista: sem o peso, os tempos dominam e ele se perde. */
const COMMAND_WEIGHT = 30;

/**
 * Comando e tempo numa frase só, de 1 a 60 s. Em pedaços, o Vosk engolia o número
 * ("frente por segundos") ou o trocava ("doze" por "dois").
 */
function timedPhrases(commands: VoiceCommand[], words: Words): string[] {
  const { numbers: all, per, second } = words;
  const names = [...new Set([...Array(MAX_SECONDS).keys()].map((i) => numberToWords(i + 1, words)).concat(Object.keys(all)))];
  return commands
    .filter((c) => c.hold)
    .flatMap((c) => names.map((n) => `${c.phrases[0]} ${per} ${n} ${second[0]}`));
}

/** Nome do botão → frase falável. Só letras: o wrapper Android monta o JSON da lista sem escapar. */
function labelToPhrase(label: string, words: Words): string {
  const parts = label.normalize('NFC').toLowerCase().match(/\p{L}+|\d+|[←→↑↓]/gu) ?? [];
  const expand = new Map(Object.entries(words.expand)); // Map: "constructor" existe em qualquer objeto
  const spoken = parts.map((p) => expand.get(p) ?? (/^\d/.test(p) ? numberToWords(Number(p), words) : p));
  // Número que não sabemos falar: melhor ficar sem voz do que confundir "Luz 100" com "Luz"
  return spoken.includes('') ? '' : spoken.join(' ');
}

export function basicVoiceCommands(commands: BasicCommands, language: Language): VoiceCommand[] {
  const { actions } = WORDS[language];
  return (Object.keys(actions) as BasicAction[]).map((action) => ({
    command: commands[action],
    phrases: actions[action],
    hold: action !== 'horn',
    action,
  }));
}

/** O nome do botão é a frase; nome igual a um sinônimo do Básico herda o grupo. Nomes repetidos ficam sem voz. */
export function buttonVoiceCommands(buttons: ControlButton[], language: Language): VoiceCommand[] {
  const words = WORDS[language];
  const reserved = keys([...words.stop, ...words.weakStop]);
  const labels = buttons.map((b) => labelToPhrase(b.label, words));
  const count = (list: string[], phrase: string) => list.filter((p) => key(p) === key(phrase)).length;
  const actions = labels.map((label) =>
    (Object.keys(words.actions) as BasicAction[]).find((a) => label && keys(words.actions[a]).has(key(label))));
  const synonyms = actions.map((a) => (a ? words.actions[a].filter((p) => !count(labels, p)) : []));
  return buttons
    .map((b, i) => ({
      command: b.command,
      phrases: [
        ...(key(labels[i]) && !reserved.has(key(labels[i])) && count(labels, labels[i]) === 1 ? [labels[i]] : []),
        ...synonyms[i].filter((p) => count(synonyms.flat(), p) === 1),
      ],
      hold: true,
      action: actions.filter((a) => a === actions[i]).length === 1 ? actions[i] : undefined,
    }))
    .filter((c) => c.phrases.length > 0);
}

/** Passos de cada figura, ou null se faltar uma direção. Sem sensor, o ângulo depende do tempo de giro. */
function figureSteps(figure: Figure, commands: VoiceCommand[], turn: number): VoiceStep[] | null {
  const repeat = (times: number, ...moves: [BasicAction, number][]) => Array(times).fill(moves).flat() as typeof moves;
  const moves = {
    square: repeat(4, ['up', 2], ['right', turn]),
    triangle: repeat(3, ['up', 2], ['right', (turn * 4) / 3]),
    circle: repeat(8, ['up', 0.5], ['right', turn / 2]),
    sides: repeat(1, ['up', 1], ['down', 1], ['left', turn], ['right', turn]),
    dance: repeat(2, ['left', turn / 2], ['right', turn], ['left', turn / 2]),
  }[figure];
  const steps = moves.flatMap(([action, seconds]) => {
    const c = commands.find((x) => x.action === action);
    return c ? [{ command: c.command, seconds, hold: true }] : [];
  });
  return steps.length === moves.length ? steps : null;
}

const figureNames = (words: Words) => Object.keys(words.figures) as Figure[];

/** A fala inteira precisa ser a figura; em volta dela, só palavras das próprias frases. */
function matchFigure(rest: string[], commands: VoiceCommand[], words: Words, turn: number): VoiceStep[] | null {
  const said = ` ${rest.join(' ')} `;
  const figure = figureNames(words).find((f) => {
    const allowed = new Set(words.figures[f].flatMap(tokens));
    return rest.every((x) => allowed.has(x)) && words.figures[f].some((p) => said.includes(` ${key(p)} `));
  });
  return figure ? figureSteps(figure, commands, turn) : null;
}

/** Lista fechada enviada ao Vosk. As repetições são de propósito: aumentam a chance da frase. */
export function buildGrammar(commands: VoiceCommand[], language: Language): string[] {
  const words = WORDS[language];
  const phrases = commands.flatMap((c) => c.phrases);
  const known = new Set(phrases.flatMap(tokens));
  const simple = [
    ...phrases,
    ...words.stop,
    ...words.weakStop,
    ...words.examples.filter((e) => tokens(e).some((x) => known.has(x))),
  ];
  const figures = figureNames(words).filter((f) => figureSteps(f, commands, 1)).flatMap((f) => words.figures[f]);
  const names = commands.map((c) => c.phrases[0]);
  const ones = Object.keys(words.numbers).filter((n) => words.numbers[n] === 1);
  return [
    ...Array(COMMAND_WEIGHT).fill(simple).flat(),
    ...figures,
    ...timedPhrases(commands, words),
    ...words.then.flatMap((x) => names.flatMap((b) => [`${words.second[0]} ${x} ${b}`, ...names.map((a) => `${a} ${x} ${b}`)])),
    ...ones.flatMap((n) => [`${n} ${words.second[1]}`, `${n} ${words.minute[0]}`]),
    `${numberToWords(2, words)} ${words.minute[1]}`,
    ...words.fillers,
    ...words.decoys,
    '[unk]',
  ];
}

/** Para agir ainda durante a fala, no resultado parcial. */
export function hasStop(text: string, language: Language): boolean {
  const stop = keys(WORDS[language].stop);
  return tokens(text).some((x) => stop.has(x));
}

/** Uma fala sem tempo; '' marca de onde o tempo saiu, para não juntar as palavras dos dois lados. */
function matchCommand(rest: string[], seconds: number, commands: VoiceCommand[], words: Words): VoiceResult {
  const fillers = keys([...words.fillers, words.and]).add('');
  // A frase mais longa vence
  const options = commands
    .flatMap((c) => c.phrases.map((p) => ({ c, words: tokens(p) })))
    .sort((a, b) => b.words.length - a.words.length);
  // Botão chamado "A": "vá para a" é frase incompleta, só "a" sozinho é o botão
  const said = rest.filter(Boolean).join(' ');
  if (rest.every((x) => fillers.has(x)) && !options.some((o) => o.words.join(' ') === said)) return { kind: 'unknown' };

  const found = new Set<VoiceCommand>();
  for (let i = 0; i < rest.length; ) {
    const hit = options.find((o) => o.words.every((x, j) => rest[i + j] === x));
    if (hit) {
      found.add(hit.c);
      i += hit.words.length;
    } else if (fillers.has(rest[i])) {
      i++;
    } else {
      return { kind: 'unknown' };
    }
  }

  if (found.size === 0) return { kind: 'unknown' };
  if (found.size > 1) return { kind: 'multiple' };
  const [{ command, hold }] = found;
  return { kind: 'steps', steps: [{ command, seconds, hold }] };
}

/** Um comando, com ou sem tempo. */
function parseStep(rest: string[], commands: VoiceCommand[], words: Words): VoiceResult {
  const weakStop = keys(words.weakStop);
  // "frente para": pode ser parar ou frase incompleta; nos dois casos, não mover
  if (weakStop.has(rest[rest.length - 1])) return { kind: 'unknown' };

  const seconds = keys(words.second);
  const minutes = keys(words.minute);
  const unit = rest.findIndex((x) => seconds.has(x) || minutes.has(x));
  // Primeiro sem tirar o tempo: "Luz 5 segundos" pode ser o nome do botão
  const whole = matchCommand(rest, DEFAULT_SECONDS, commands, words);
  if (unit < 0 || whole.kind === 'steps') return whole;

  // Tempo: um número só antes de "segundos"/"minuto". Em "luz um dez segundos", o "um" é do botão
  const numberOf = new Map(Object.entries(words.numbers).map(([name, n]) => [key(name), n]));
  const at = (i: number) => numberOf.get(rest[i]) ?? 0;
  const one = at(unit - 1);
  if (!one) return { kind: 'unknown' };
  const without = (start: number, total: number) => {
    const before = /^(por|durante|for)$/.test(rest[start - 1]) ? start - 1 : start;
    const time = Math.min(MAX_SECONDS, total * (minutes.has(rest[unit]) ? 60 : 1));
    return matchCommand([...rest.slice(0, before), '', ...rest.slice(unit + 1)], time, commands, words);
  };

  const joined = rest[unit - 2] === words.and;
  const tensAt = unit - (joined ? 3 : 2);
  const tens = at(tensAt);
  // "direita e oito segundos": o Vosk engoliu a dezena de "trinta e oito"
  if (joined && !tens && one < 10) return { kind: 'unknown' };
  const single = without(unit - 1, one);
  if (tens < 20 || tens % 10 || one > 9) return single;
  // "light twenty five seconds" com um botão "Light 20": 5 s ou 25 s? Não dá para saber
  if (!joined && single.kind === 'steps') return { kind: 'unknown' };
  return without(tensAt, tens + one);
}

/**
 * Tudo que foi ouvido precisa fazer parte de um comando; se sobrar uma palavra, nada se move.
 * A exceção é parar, que vale sempre.
 */
export function parseVoice(
  text: string,
  commands: VoiceCommand[],
  language: Language,
  turnSeconds = DEFAULT_TURN_SECONDS,
): VoiceResult {
  const words = WORDS[language];
  const rest = tokens(text);
  const weakStop = keys(words.weakStop);
  if (hasStop(text, language) || (rest.length > 0 && rest.every((x) => weakStop.has(x)))) return { kind: 'stop' };

  // Primeiro a fala inteira: um botão pode se chamar "Dança" ou "Luz depois"
  const whole = parseStep(rest, commands, words);
  if (whole.kind === 'steps') return whole;
  const figure = matchFigure(rest, commands, words, turnSeconds);
  if (figure) return { kind: 'steps', steps: figure };

  const then = keys(words.then);
  if (!rest.some((x) => then.has(x))) return whole;
  const parts: string[][] = [[]];
  rest.forEach((x) => (then.has(x) ? parts.push([]) : parts[parts.length - 1].push(x)));
  const steps: VoiceStep[] = [];
  for (const part of parts) {
    const result = parseStep(part, commands, words);
    if (result.kind !== 'steps') return result; // um passo não entendido: nada se move
    steps.push(...result.steps);
  }
  const total = steps.reduce((sum, s) => sum + (s.hold ? s.seconds : 0), 0);
  return steps.length > MAX_STEPS || total > MAX_SECONDS ? { kind: 'tooLong' } : { kind: 'steps', steps };
}
