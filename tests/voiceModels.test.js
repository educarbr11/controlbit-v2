const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');

// expo-file-system, zip e rede falsos, sobre uma pasta temporária de verdade
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'voz-'));
test.after(() => fs.rmSync(root, { recursive: true, force: true }));
const native = {};
class Entry {
  constructor(...parts) { this.path = path.join(...parts.map((p) => p.path ?? p)); }
  get uri() { return `file://${this.path}`; }
  get exists() { return fs.existsSync(this.path); }
  delete() { fs.rmSync(this.path, { recursive: true }); }
}
class Directory extends Entry {
  create() { fs.mkdirSync(this.path, { recursive: true }); }
  get size() {
    if (!this.exists) return null;
    return fs.readdirSync(this.path).reduce((sum, f) => sum + fs.statSync(path.join(this.path, f)).size, 0);
  }
}
class File extends Entry {
  static createDownloadTask(_url, file) { return { downloadAsync: () => native.download(file.path) }; }
  get md5() { return fs.readFileSync(this.path, 'utf8'); }
  textSync() { return fs.readFileSync(this.path, 'utf8'); }
  write(text) { fs.writeFileSync(this.path, text); }
}
const Paths = { cache: new Directory(root, 'cache'), document: new Directory(root, 'doc'), availableDiskSpace: 1e9 };
const fakes = {
  'react-native': { Platform: { OS: 'android' } },
  'expo-file-system': { Directory, File, Paths },
  'react-native-zip-archive': { unzip: (_zip, target) => native.unzip(target.replace('file://', '')) },
};
const load = Module._load;
Module._load = function (request, ...rest) { return fakes[request] ?? load.call(this, request, ...rest); };
const { VOICE_MODELS, downloadVoiceModel, isVoiceModelInstalled, voiceModelPath } = require('../src/services/voiceModels.ts');
Module._load = load;

const { name, md5 } = VOICE_MODELS.pt;
const zip = path.join(root, 'cache', `${name}.zip`);
const download = (signal = new AbortController().signal) => downloadVoiceModel('pt', () => {}, signal);
const assertClean = () => {
  assert.equal(isVoiceModelInstalled('pt'), false);
  assert.equal(fs.existsSync(path.join(root, 'doc', 'voz', 'pt')), false);
  assert.equal(fs.existsSync(zip), false);
};

test.beforeEach(() => {
  fs.rmSync(path.join(root, 'doc'), { recursive: true, force: true });
  fs.mkdirSync(path.join(root, 'cache'), { recursive: true });
  Paths.availableDiskSpace = 1e9;
  native.download = async (file) => fs.writeFileSync(file, md5);
  native.unzip = async (target) => {
    fs.mkdirSync(path.join(target, name));
    fs.writeFileSync(path.join(target, name, 'final.mdl'), 'modelo');
    fs.writeFileSync(path.join(target, name, 'HCLr.fst'), 'grafo');
  };
});

test('modelo baixado fica instalado e o ZIP é apagado', async () => {
  await download();
  assert.equal(isVoiceModelInstalled('pt'), true);
  assert.equal(voiceModelPath('pt'), path.join(root, 'doc', 'voz', 'pt', name));
  assert.equal(fs.existsSync(zip), false);
});

test('modelo que perdeu arquivos não conta como instalado e pode ser baixado de novo', async () => {
  await download();
  fs.rmSync(path.join(voiceModelPath('pt'), 'HCLr.fst'));
  assert.equal(isVoiceModelInstalled('pt'), false);
  fs.rmSync(voiceModelPath('pt'), { recursive: true });
  assert.equal(isVoiceModelInstalled('pt'), false);
  await download();
  assert.equal(isVoiceModelInstalled('pt'), true);
});

test('cancelar rejeita mesmo se o download nativo nunca responder', async () => {
  const controller = new AbortController();
  native.download = (file) => { fs.writeFileSync(file, 'parte'); return new Promise(() => {}); };
  const pending = download(controller.signal);
  controller.abort();
  await assert.rejects(pending);
  assertClean();
});

test('cancelar bem no fim da extração não instala', async () => {
  const controller = new AbortController();
  const unzip = native.unzip;
  native.unzip = async (target) => { await unzip(target); controller.abort(); };
  await assert.rejects(download(controller.signal));
  assertClean();
});

test('ZIP corrompido, rede caindo e extração com erro não deixam sobras', async () => {
  const fail = async () => { throw new Error('falhou'); };
  native.download = async (file) => fs.writeFileSync(file, 'corrompido');
  await assert.rejects(download(), /MD5/);
  assertClean();
  native.download = async (file) => { fs.writeFileSync(file, 'parte'); return fail(); };
  await assert.rejects(download(), /falhou/);
  assertClean();
  native.download = async (file) => fs.writeFileSync(file, md5);
  native.unzip = async (target) => { fs.mkdirSync(path.join(target, name)); return fail(); };
  await assert.rejects(download(), /falhou/);
  assertClean();
});

test('sem espaço avisa antes de baixar', async () => {
  Paths.availableDiskSpace = 50e6;
  await assert.rejects(download(), { name: 'NoSpaceError' });
});
