# Planejamento — Apelidos de dispositivos e pareamento dentro do app

Duas melhorias na lista de dispositivos (`DeviceListModal`), no mesmo visual neo‑brutalista.

1. **Apelido interno** para diferenciar vários Arduinos/HC‑05 iguais.
2. **Parear e conectar direto no app**, digitando o PIN (ex.: `1234`) sem ir às configurações do Android.

> **Item 2 (confirmado):** "inserir o código" = **PIN de pareamento** do HC‑05/HC‑06. Hoje o app só lista módulos *já pareados* no Android e, se falha, manda o usuário às configurações (ver `connectToDevice`).

---

## 1. Escopo

| Requisito | v1? | Como |
|---|---|---|
| Renomear/apelidar um dispositivo na lista | Sim | Ícone de lápis **ou** segurar a linha → mini‑modal com `TextInput`; salva por `id` |
| Apelido aparece na lista e no botão Bluetooth do header | Sim | Função única `displayName(id, name)` |
| Voltar ao nome original | Sim | Salvar vazio apaga o apelido |
| Buscar pelo apelido | Sim | Filtro do modal passa a testar apelido **e** nome |
| Descobrir HC‑05/06 **não pareados** (Classic) | Sim | `RNBluetoothClassic.discoverDevices()` no scan |
| Parear dentro do app com PIN | Sim, com ressalva (§4) | Pedir PIN no app + `pairDevice()` |
| Lembrar o PIN por dispositivo | Não | Só pré‑preencher `1234` (ver §6) |
| Renomear o dispositivo **de verdade** (comando AT no HC‑05) | Não | Fora de escopo; apelido é só local |
| iOS / Web | Só apelido | Classic não existe no iOS nem no navegador (§5) |

---

## 2. Arquitetura — o que existe e o que é novo

**Reaproveita sem mexer:** `NeoCard`, `Colors/Shadow/FontFamily`, `useLanguage`, padrão de storage do `rgbColorStorage.ts`, o padrão de testes com fake de AsyncStorage (`tests/register.js`).

**Novo:**

```
src/services/deviceAliasStorage.ts     { [deviceId]: apelido } em AsyncStorage
src/context/DeviceAliasProvider.tsx    carrega 1x, expõe aliases + setAlias + displayName()
src/components/DeviceAliasModal.tsx    mini-modal "Apelido" (TextInput + SALVAR / LIMPAR)
src/components/PairPinModal.tsx        mini-modal "PIN do módulo" (Fase 2)
tests/deviceAlias.test.js              storage: salvar, limpar, trim, limite, JSON inválido
```

**Edições em arquivos existentes:**

| Arquivo | Mudança |
|---|---|
| `src/components/DeviceListModal.tsx` | lápis na linha; mostra apelido (nome original em cinza pequeno); filtro por apelido; ordenação mantida |
| `src/components/BluetoothButton.tsx` e `.web.tsx` | `device?.name` → `displayName(device.id, device.name)` |
| `src/types/control.types.ts` | `ScannedDevice` ganha nada (apelido fica fora do tipo; é visão, não dado do scan) |
| `src/context/BluetoothContext.tsx` | Fase 2: `discoverDevices` no scan, `pairAndConnect(device, pin)` |
| `src/i18n/translations.ts` | chaves `device_alias_*`, `pair_*` em **pt, es e en** (tipo derivado do `pt`; faltar idioma quebra o tsc) |
| `App.tsx` | envolver com `DeviceAliasProvider` |
| `docs/guia-completo.md` | seção "Apelidos e pareamento" |

---

## 3. Fase 1 — Apelido (baixo risco, entregável sozinha)

**Chave do apelido:** `ScannedDevice.id`. É o endereço MAC no Classic (estável) e o `id` do BLE. Atenção: **no iOS o `id` BLE é um UUID por aparelho** (não é o MAC) — o apelido funciona, mas não migra entre celulares. Sem problema para v1.

**Storage** (`deviceAliasStorage.ts`, mesmo molde do `rgbColorStorage.ts`):
- chave `@dogo_maker_device_aliases`; valor `Record<string,string>`;
- `getAliases()` valida o JSON (descarta tipos errados, como o storage de cores); `setAlias(id, text)` faz `trim`, corta em ~24 caracteres, e **apaga a chave se vazio**.

**UI:**
1. Dois jeitos de abrir o mini‑modal, ambos chamando o mesmo `openAlias(device)`:
   - **Lápis** (`Pencil` do lucide) à direita do nome, com `onPress` próprio e área de toque ≥ 36 px.
   - **Segurar a linha** (`onLongPress` do `TouchableOpacity` da linha, ~400 ms) — dar um feedback tátil curto com `Vibration.vibrate(15)` (já vem no React Native, sem dependência nova).
   O toque simples na linha continua conectando.
2. Linha mostra: **apelido** (título) + `nome original · id` na linha pequena. Sem apelido, fica igual a hoje.
3. `DeviceAliasModal` — `TextInput` pré‑preenchido, placeholder = nome original, botões SALVAR e LIMPAR. Como o `DeviceListModal` já é um `Modal`, o mini‑modal deve ser renderizado **dentro da mesma árvore** como `View` absoluta (evita Modal sobre Modal, que no Android às vezes perde o teclado).
4. Header: `BluetoothButton` mostra o apelido quando conectado.

**Ordem de trabalho:** storage + teste → provider → modal → lápis na lista → header → i18n.

**Aceite:** o lápis e o toque longo abrem o mesmo mini‑modal; o toque longo **não** dispara a conexão ao soltar; dois HC‑05 iguais podem ser chamados "Carrinho" e "Braço"; o apelido sobrevive a fechar o app; buscar "carr" encontra o certo; salvar vazio volta ao nome original.

---

## 4. Fase 2 — Parear com PIN dentro do app (risco médio, tem *spike*)

### Situação atual
`startScan` só chama `getBondedDevices()` para Classic. HC‑05 **não pareado nunca aparece**; usuário precisa parear nas configurações do Android (PIN 1234/0000) antes. É isso que queremos eliminar.

### O que a biblioteca permite
`react-native-bluetooth-classic` expõe `discoverDevices()` e `pairDevice(address)`. **Não expõe `setPin`.** Ao chamar `pairDevice`, o Android abre o **diálogo de PIN do sistema**.

### Limite técnico importante
Inserir o PIN por código exige `BluetoothDevice.setPin()` com um `BroadcastReceiver` de `ACTION_PAIRING_REQUEST`. Em Android moderno isso é restrito (apps normais só conseguem em parte, e varia por fabricante/versão). Por isso **o plano não promete "sem nenhum diálogo do Android"**. O alvo realista:

- **Meta A (garantida):** tudo acontece a partir da lista do app — escanear, tocar no HC‑05 novo, ver nossa tela "Digite o PIN do módulo (padrão 1234)" e, no diálogo do sistema que aparece, só confirmar. Sem sair do app, sem ir às configurações.
- **Meta B (se o spike provar):** PIN digitado no app e aplicado automaticamente, **sem** diálogo do sistema.

### Spike (primeiro passo, ~meio dia)
Num aparelho Android 9, 12 e 14 com HC‑05 real:
1. `discoverDevices()` lista o HC‑05 não pareado? (confirmar permissões `BLUETOOTH_SCAN` + localização — já estão no `app.json`).
2. `pairDevice()` com o PIN correto/errado: que erro volta (`PAIRING_FAILED`)?
3. Dá para escrever um **config plugin Expo** (já existe `plugins/`) com um módulo nativo Kotlin pequeno que registra o receiver e chama `setPin`? Funciona em quais versões?

**Decisão após o spike:** se (3) funcionar em Android ≥ 12 → Meta B. Se não → Meta A, sem módulo nativo próprio (mantém o build simples).

### Implementação (Meta A)
- `startScan`: além de `getBondedDevices()`, chamar `discoverDevices()` (12 s, mesma janela) e acrescentar resultados com `type:'classic', bonded:false` (dedup por `id`, como o BLE faz). Hoje o campo `bonded` já existe e o filtro NOVOS/PAREADOS passa a fazer sentido também para Classic.
- `pairAndConnect(device, pin)` no contexto: `pairDevice(id)` → **checar `bonded === true`** → `connectToDevice(id)`. A biblioteca resolve a promise como sucesso mesmo com PIN errado/cancelado (`BOND_NONE`) e não tem timeout: o app precisa checar o `bonded` e impor ~60 s. Erros mapeados para mensagem clara (PIN errado / módulo longe / já em uso). Detalhes em [spike-pin-pareamento.md](spike-pin-pareamento.md).
- `DeviceListModal`: tocar em Classic **não pareado** abre `PairPinModal` (campo numérico, pré‑preenchido `1234`, atalho para `0000`); pareado ou BLE conecta direto como hoje.
- Trocar o texto do alerta de erro: deixa de mandar às configurações do Android; sugere conferir o PIN.
- `cancelDiscovery()` antes de parear (discovery ativa deixa o pareamento lento/instável) — já é feito em `stopScan`, que `connectToDevice` chama.

**Aceite:** com um HC‑05 nunca pareado ao celular, usuário abre o app → toca em DISPOSITIVOS → toca no módulo → digita o PIN → fica conectado, sem passar pelas configurações do Android.

---

## 5. Plataformas

| Plataforma | Apelido | Pareamento no app |
|---|---|---|
| Android | Sim | Sim (Classic); BLE não precisa de PIN |
| iOS | Sim | N/A — Classic não é linkado no iOS (`react-native.config.js`); BLE (HM‑10/micro:bit) já conecta sem PIN |
| Web | Sim, mas o picker é do navegador, então só vale para o **botão do header** (`BluetoothContext.web.tsx` não expõe `scannedDevices`) | N/A |

`PairPinModal` e `discoverDevices` ficam atrás de `HAS_CLASSIC`, igual ao código atual.

---

## 6. Decisões em aberto

1. **Lembrar o PIN?** Recomendo **não** guardar (PIN de módulo de hobby é quase sempre 1234/0000; guardar pede cuidado extra de segurança sem ganho real). Depois de pareado, o Android lembra.
2. **Quem pode renomear?** Qualquer dispositivo da lista (inclusive BLE novo, ainda não conectado) — mais simples e é o que a lista permite.
3. **Spike antes da Fase 2:** aprovar o tempo do spike, pois ele define se haverá módulo nativo próprio (impacta `prebuild-android.sh` e o build de release).

---

## 7. Ordem e estimativa

| Fase | Entrega | Dependência | Esforço |
|---|---|---|---|
| 1 | Apelido completo (storage, modal, lista, header, i18n, testes, guia) | — | ~1 dia |
| 2a | Spike de pareamento em aparelhos reais | HC‑05 + 2 Androids | ~0,5 dia |
| 2b | Scan Classic + `PairPinModal` + `pairAndConnect` (Meta A) | 2a | ~1 dia |
| 2c | Aplicação automática do PIN (Meta B) | 2a positivo | ~1–2 dias, opcional |

Fase 1 pode ir para a loja separada da Fase 2.

## 8. Riscos

- **`setPin` bloqueado em Androids novos** → mitigado pela Meta A.
- **App Store / Play Store:** nenhuma permissão nova; `BLUETOOTH_SCAN` e `BLUETOOTH_CONNECT` já declaradas. Se for criar módulo nativo (Meta B), reavaliar a política de permissões no review.
- **Apelido órfão:** dispositivo some e o apelido fica guardado — inofensivo (máx. 24 caracteres cada). Não limpar automaticamente na v1.
- **Efeito colateral no filtro/ordenação:** `isRecognized(name)` deve continuar usando o **nome original**, nunca o apelido (senão "Carrinho" perde o selo RECONHECIDO).
