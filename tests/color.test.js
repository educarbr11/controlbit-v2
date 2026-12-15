const test = require('node:test');
const assert = require('node:assert/strict');
const c = require('../src/utils/color.ts');

test('hsvToRgb nas cores primárias e secundárias', () => {
  assert.deepEqual(c.hsvToRgb(0, 1, 1), { r: 255, g: 0, b: 0 });
  assert.deepEqual(c.hsvToRgb(120, 1, 1), { r: 0, g: 255, b: 0 });
  assert.deepEqual(c.hsvToRgb(240, 1, 1), { r: 0, g: 0, b: 255 });
  assert.deepEqual(c.hsvToRgb(60, 1, 1), { r: 255, g: 255, b: 0 });
  assert.deepEqual(c.hsvToRgb(0, 0, 1), { r: 255, g: 255, b: 255 });
  assert.deepEqual(c.hsvToRgb(360, 1, 1), { r: 255, g: 0, b: 0 });
  assert.deepEqual(c.hsvToRgb(-120, 1, 1), { r: 0, g: 0, b: 255 });
});

test('rgb → hsv → rgb volta ao mesmo valor', () => {
  for (const rgb of [
    { r: 123, g: 63, b: 242 }, { r: 255, g: 104, b: 113 },
    { r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }, { r: 10, g: 200, b: 90 },
  ]) {
    const { h, s, v } = c.rgbToHsv(rgb);
    assert.deepEqual(c.hsvToRgb(h, s, v), rgb);
  }
});

test('hex: ida, volta, com e sem #, e inválidos', () => {
  assert.equal(c.rgbToHex({ r: 123, g: 63, b: 242 }), '#7B3FF2');
  assert.equal(c.rgbToHex({ r: 0, g: 0, b: 0 }), '#000000');
  assert.deepEqual(c.hexToRgb('#7b3ff2'), { r: 123, g: 63, b: 242 });
  assert.deepEqual(c.hexToRgb('7B3FF2'), { r: 123, g: 63, b: 242 });
  for (const bad of ['', '#123', '#GGGGGG', '#7B3FF2F', 'xyz']) assert.equal(c.hexToRgb(bad), null);
});

test('clamp255 limita, arredonda e trata NaN', () => {
  assert.equal(c.clamp255(300), 255);
  assert.equal(c.clamp255(-5), 0);
  assert.equal(c.clamp255(12.6), 13);
  assert.equal(c.clamp255(NaN), 0);
});

test('applyBrightness: 0%, 100%, meio e fora da faixa', () => {
  const rgb = { r: 255, g: 128, b: 0 };
  assert.deepEqual(c.applyBrightness(rgb, 100), rgb);
  assert.deepEqual(c.applyBrightness(rgb, 0), { r: 0, g: 0, b: 0 });
  assert.deepEqual(c.applyBrightness(rgb, 50), { r: 128, g: 64, b: 0 });
  assert.deepEqual(c.applyBrightness(rgb, 150), rgb);
  assert.deepEqual(c.applyBrightness(rgb, -10), { r: 0, g: 0, b: 0 });
});

test('formatRgbCommand usa o prefixo RGB: e cabe em 20 bytes com \\n', () => {
  assert.equal(c.formatRgbCommand({ r: 255, g: 128, b: 0 }), 'RGB:255,128,0');
  const worst = c.formatRgbCommand({ r: 255, g: 255, b: 255 }) + '\n';
  assert.ok(worst.length <= 16);
  assert.equal(c.formatRgbCommand({ r: 999, g: -1, b: NaN }), 'RGB:255,0,0');
});

test('roda: vermelho à direita, centro branco, borda limita saturação', () => {
  const R = 100;
  assert.deepEqual(c.wheelPointToHsv(R, 0, R), { h: 0, s: 1, v: 1 });
  assert.equal(c.wheelPointToHsv(0, 0, R).s, 0);
  assert.equal(c.wheelPointToHsv(0, -R, R).h, 90); // topo
  assert.equal(c.wheelPointToHsv(-R, 0, R).h, 180); // esquerda
  assert.equal(c.wheelPointToHsv(0, R, R).h, 270); // base
  assert.equal(c.wheelPointToHsv(500, 0, R).s, 1); // fora da roda
  assert.equal(c.wheelPointToHsv(1, 1, 0).s, 0); // raio 0 não explode
});

test('hsvToWheelPoint é inversa de wheelPointToHsv', () => {
  const R = 120;
  for (const [h, s] of [[30, 0.5], [200, 1], [310, 0.25]]) {
    const p = c.hsvToWheelPoint(h, s, R);
    const back = c.wheelPointToHsv(p.x, p.y, R);
    assert.ok(Math.abs(back.h - h) < 1e-6 && Math.abs(back.s - s) < 1e-6);
  }
});

test('rainbowFrame dá a volta completa no período', () => {
  assert.deepEqual(c.rainbowFrame(0, 1000), { r: 255, g: 0, b: 0 });
  assert.deepEqual(c.rainbowFrame(1000, 1000), { r: 255, g: 0, b: 0 });
  assert.deepEqual(c.rainbowFrame(333.333333, 1000), c.hsvToRgb(120, 1, 1));
});

test('pulseFrame: mínimo no início, máximo na metade, nunca apaga', () => {
  const rgb = { r: 200, g: 100, b: 50 };
  const lo = c.pulseFrame(rgb, 0, 1000);
  assert.ok(lo.r > 0 && lo.r <= 12);
  assert.deepEqual(c.pulseFrame(rgb, 500, 1000), rgb);
  assert.deepEqual(c.pulseFrame(rgb, 1000, 1000), lo);
});

test('fadeFrame: interpola, dá a volta e trata listas pequenas', () => {
  const red = { r: 255, g: 0, b: 0 }, blue = { r: 0, g: 0, b: 255 };
  assert.deepEqual(c.fadeFrame([red, blue], 0, 1000), red);
  assert.deepEqual(c.fadeFrame([red, blue], 500, 1000), { r: 128, g: 0, b: 128 });
  assert.deepEqual(c.fadeFrame([red, blue], 1000, 1000), blue);
  assert.deepEqual(c.fadeFrame([red, blue], 2000, 1000), red); // volta ao início
  assert.deepEqual(c.fadeFrame([red], 12345, 1000), red);
  assert.deepEqual(c.fadeFrame([], 0, 1000), { r: 0, g: 0, b: 0 });
});

test('efeitos nunca lançam nem devolvem NaN com período/t inválidos', () => {
  const red = { r: 255, g: 0, b: 0 }, blue = { r: 0, g: 0, b: 255 };
  const ok = (v) => ['r', 'g', 'b'].every((k) => Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= 255);
  for (const [t, p] of [[0, 0], [100, -1000], [-500, 1000], [NaN, 1000], [Infinity, 1000], [1000, NaN]]) {
    assert.ok(ok(c.fadeFrame([red, blue], t, p)), `fade ${t},${p}`);
    assert.ok(ok(c.rainbowFrame(t, p)), `rainbow ${t},${p}`);
    assert.ok(ok(c.pulseFrame(red, t, p)), `pulse ${t},${p}`);
  }
  assert.deepEqual(c.fadeFrame([red, blue], -500, 1000), c.fadeFrame([red, blue], 1500, 1000));
});

test('hexToRgb aceita espaços nas pontas e rejeita não-string', () => {
  assert.deepEqual(c.hexToRgb(' #FF0000\n'), { r: 255, g: 0, b: 0 });
  assert.equal(c.hexToRgb(null), null);
  assert.equal(c.hexToRgb(undefined), null);
});

test('effectCycleMs: speed 1 é lento, 10 é 10x mais rápido; clampa e trata NaN', () => {
  assert.equal(c.effectCycleMs('rainbow', 1), 10000);
  assert.ok(Math.abs(c.effectCycleMs('rainbow', 10) - 1000) < 1e-6);
  assert.equal(c.effectCycleMs('rainbow', 0), c.effectCycleMs('rainbow', 1));
  assert.equal(c.effectCycleMs('rainbow', 99), c.effectCycleMs('rainbow', 10));
  assert.ok(c.effectCycleMs('pulse', NaN) > 0);
  assert.equal(c.effectCycleMs('fade', 1), 4000); // 4 s por transição, independe do nº de cores
});

test('effectFrame: cada modo usa a função certa e fecha o ciclo', () => {
  const red = { r: 255, g: 0, b: 0 }, blue = { r: 0, g: 0, b: 255 };
  assert.deepEqual(c.effectFrame('rainbow', red, [], 0), { r: 255, g: 0, b: 0 });
  assert.deepEqual(c.effectFrame('rainbow', red, [], 1), c.effectFrame('rainbow', red, [], 0));
  assert.deepEqual(c.effectFrame('pulse', red, [], 0.5), red);
  assert.deepEqual(c.effectFrame('fade', red, [red, blue], 0), red);
  assert.deepEqual(c.effectFrame('fade', red, [red, blue], 0.5), { r: 128, g: 0, b: 128 });
  assert.deepEqual(c.effectFrame('fade', red, [red, blue], 1), blue); // 1 ciclo = 1 transição
  assert.deepEqual(c.effectFrame('fade', red, [red, blue], 2), red);
});

test('swapGreenBlue troca G e B e mantém R', () => {
  assert.deepEqual(c.swapGreenBlue({ r: 255, g: 128, b: 0 }), { r: 255, g: 0, b: 128 });
});
