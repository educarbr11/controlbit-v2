const test = require('node:test');
const assert = require('node:assert/strict');
const { createThrottle } = require('../src/utils/throttle.ts');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('o primeiro valor sai na hora e os seguintes são fundidos no último', async () => {
  const out = [];
  const th = createThrottle((v) => out.push(v), 30);
  th.push(1); th.push(2); th.push(3);
  assert.deepEqual(out, [1]);
  await wait(60);
  assert.deepEqual(out, [1, 3]);
  th.cancel();
});

test('depois de ocioso volta a enviar na hora', async () => {
  const out = [];
  const th = createThrottle((v) => out.push(v), 20);
  th.push('a');
  await wait(60);
  th.push('b');
  assert.deepEqual(out, ['a', 'b']);
  th.cancel();
});

test('flush envia o pendente imediatamente e não duplica', async () => {
  const out = [];
  const th = createThrottle((v) => out.push(v), 30);
  th.push(1); th.push(2);
  th.flush();
  assert.deepEqual(out, [1, 2]);
  await wait(80);
  assert.deepEqual(out, [1, 2]);
  th.cancel();
});

test('flush sem pendente e cancel não enviam nada', async () => {
  const out = [];
  const th = createThrottle((v) => out.push(v), 20);
  th.flush();
  th.push(1); th.push(2);
  th.cancel();
  await wait(50);
  assert.deepEqual(out, [1]);
});
