const test = require('node:test');
const assert = require('node:assert/strict');
const { DeviceAliasStorage, MAX_ALIAS_LENGTH } = require('../src/services/deviceAliasStorage.ts');

test.beforeEach(() => { global.fakeStore = {}; });

test('começa vazio', async () => {
  assert.deepEqual(await DeviceAliasStorage.getAliases(), {});
});

test('salva com trim e persiste', async () => {
  await DeviceAliasStorage.setAlias('AA:01', '  Carrinho  ');
  assert.deepEqual(await DeviceAliasStorage.getAliases(), { 'AA:01': 'Carrinho' });
});

test('apelido vazio apaga só aquele dispositivo', async () => {
  await DeviceAliasStorage.setAlias('AA:01', 'Carrinho');
  await DeviceAliasStorage.setAlias('AA:02', 'Braço');
  const after = await DeviceAliasStorage.setAlias('AA:01', '   ');
  assert.deepEqual(after, { 'AA:02': 'Braço' });
});

test('corta no tamanho máximo', async () => {
  await DeviceAliasStorage.setAlias('AA:01', 'x'.repeat(100));
  assert.equal((await DeviceAliasStorage.getAliases())['AA:01'].length, MAX_ALIAS_LENGTH);
});

test('JSON inválido ou de tipo errado vira vazio; valores inválidos são descartados', async () => {
  global.fakeStore['@dogo_maker_device_aliases'] = '{nope';
  assert.deepEqual(await DeviceAliasStorage.getAliases(), {});
  global.fakeStore['@dogo_maker_device_aliases'] = '["a"]';
  assert.deepEqual(await DeviceAliasStorage.getAliases(), {});
  global.fakeStore['@dogo_maker_device_aliases'] = JSON.stringify({ a: 1, b: 'ok' });
  assert.deepEqual(await DeviceAliasStorage.getAliases(), { b: 'ok' });
});
