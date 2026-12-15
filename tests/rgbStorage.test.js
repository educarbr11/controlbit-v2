const test = require('node:test');
const assert = require('node:assert/strict');
const { RgbColorStorage, MAX_SAVED_COLORS } = require('../src/services/rgbColorStorage.ts');

test.beforeEach(() => { global.fakeStore = {}; });

test('começa vazio', async () => {
  assert.deepEqual(await RgbColorStorage.getColors(), []);
});

test('adiciona normalizando o hex e persiste', async () => {
  await RgbColorStorage.addColor('7b3ff2');
  const list = await RgbColorStorage.getColors();
  assert.equal(list.length, 1);
  assert.equal(list[0].hex, '#7B3FF2');
});

test('ignora hex inválido e duplicata (mesmo com caixa/# diferentes)', async () => {
  await RgbColorStorage.addColor('#FF0000');
  await RgbColorStorage.addColor('ff0000');
  await RgbColorStorage.addColor('nope');
  assert.equal((await RgbColorStorage.getColors()).length, 1);
});

test('remove só a cor pedida', async () => {
  await RgbColorStorage.addColor('#FF0000');
  const both = await RgbColorStorage.addColor('#00FF00');
  const after = await RgbColorStorage.removeColor(both[0].id);
  assert.deepEqual(after.map((c) => c.hex), ['#00FF00']);
});

test('teto: ao passar do limite descarta a mais antiga', async () => {
  for (let i = 0; i < MAX_SAVED_COLORS + 3; i++) {
    await RgbColorStorage.addColor('#' + i.toString(16).padStart(6, '0'));
  }
  const list = await RgbColorStorage.getColors();
  assert.equal(list.length, MAX_SAVED_COLORS);
  assert.equal(list[0].hex, '#000003');
});

test('JSON corrompido ou itens inválidos não quebram a leitura', async () => {
  global.fakeStore['@dogo_maker_rgb_colors'] = '{lixo';
  assert.deepEqual(await RgbColorStorage.getColors(), []);
  global.fakeStore['@dogo_maker_rgb_colors'] = JSON.stringify([{ id: 'a', hex: '#123456' }, { id: 'b', hex: 'x' }, null]);
  assert.deepEqual((await RgbColorStorage.getColors()).map((c) => c.id), ['a']);
});

test('leitura normaliza hex minúsculo e remove duplicatas já salvas', async () => {
  global.fakeStore['@dogo_maker_rgb_colors'] = JSON.stringify([
    { id: 'a', hex: '#ff0000' }, { id: 'b', hex: '#FF0000' },
  ]);
  assert.deepEqual(await RgbColorStorage.getColors(), [{ id: 'a', hex: '#FF0000' }]);
  assert.equal((await RgbColorStorage.addColor('#ff0000')).length, 1);
});

test('troca verde/azul vem ligada por padrão e persiste', async () => {
  assert.equal(await RgbColorStorage.getSwapGB(), true);
  await RgbColorStorage.setSwapGB(false);
  assert.equal(await RgbColorStorage.getSwapGB(), false);
  await RgbColorStorage.setSwapGB(true);
  assert.equal(await RgbColorStorage.getSwapGB(), true);
});
