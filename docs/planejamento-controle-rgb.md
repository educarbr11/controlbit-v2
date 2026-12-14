# Planejamento — Controle RGB (Arduino / ESP32)

Tela dedicada para controlar uma fita/LED RGB via Bluetooth, no mesmo visual neo‑brutalista do ControlBit.
Referência funcional: os dois prints enviados (abas **Sliders** e **Color Wheel**). A UI deles é escura/Material; aqui tudo é adaptado ao tema atual (`src/constants/theme.ts`).

---

## 1. Escopo

| Requisito | Entra na v1? | Como |
|---|---|---|
| Faders R/G/B de 0 a 255 | Sim | `@react-native-community/slider` (já usado em `ButtonFormPanel`) + caixinha numérica |
| Roda de cores interativa | Sim | Imagem PNG da roda + `PanResponder`; cor calculada por matemática (ângulo = matiz, raio = saturação) |
| Modos dinâmicos (arco‑íris, fade, pulso) | Sim | Gerados **pelo app** (ver §4) |
| Predefinições rápidas | Sim | 8 bolinhas fixas |
| Brilho global (pedido adicional) | Sim | Slider 0–100% comum a todas as abas; escala o que é enviado (§3) |
| Salvar cores personalizadas | Sim | AsyncStorage, mesmo padrão de `basicCommandStorage.ts` |
| Interface simples e moderna | Sim | `NeoCard`/bordas 3px/sombra dura; header azul como `BasicControl` |
| Funcionar com Arduino e ESP32 | Sim | Protocolo de texto (§3) + sketches de exemplo (§8) |

**Fora do escopo (v1):** botão copiar HEX (exigiria `expo-clipboard`; no lugar o HEX é um campo editável), seletor de dispositivo dentro da tela (já existe o `BluetoothStatusButton` do header), modo paisagem, LED de ânodo comum configurável no app (fica no sketch), efeitos rodando no firmware.

---

## 2. Arquitetura — o que já existe e o que é novo

**Reaproveita sem mexer:**
- `useBluetooth().sendCommand(str)` — já manda `str + "\n"` por Classic (HC‑05/06, ESP32 SPP), BLE HM‑10 e BLE Nordic UART (ESP32/micro:bit), nativo e web.
- `BluetoothStatusButton`, `ScreenTransition`, `NeoCard`, `useLanguage`, `Colors/Shadow/FontFamily`.
- Padrão de parar tudo ao sair da aba / ir para segundo plano (`stopTilt` em `BasicControl`): as abas não desmontam (`lazy:false`), então o efeito precisa se desligar sozinho.

**Novo:**

```
src/screens/RgbControl/index.tsx        tela (header, preview, segmentos, presets, salvas)
src/screens/RgbControl/ColorWheel.tsx   roda + thumb (PanResponder)
src/screens/RgbControl/RgbSliders.tsx   3 sliders + campos numéricos
src/screens/RgbControl/EffectsPanel.tsx escolha de modo + velocidade
src/hooks/useRgbEffect.ts               loop de efeito (setInterval) com stop automático
src/utils/color.ts                      funções puras (hsv↔rgb, hex, frames de efeito)
src/utils/throttle.ts                   throttle leading+trailing
src/hooks/useRgbSender.ts               envio `RGB:r,g,b` com throttle
src/screens/RgbControl/Swatches.tsx     bolinhas de predefinições e cores salvas
src/services/rgbColorStorage.ts         cores salvas
assets/color-wheel.png                  roda HSV (V=1), gerada uma vez por script
tests/color.test.js                     testes das funções puras
tests/rgbStorage.test.js                testes do storage (usa o fake do tests/register.js)
docs/arduino-esp32-rgb/*.ino            sketches de exemplo
```

**Edições em arquivos existentes:**
- `src/types/root-param-list.ts` → `rgbcontrol: undefined` só em `RootStackParamList` (não é aba).
- `src/routes/routes.tsx` → novo `StackScreen name="rgbcontrol"` no stack raiz, com `animation: "slide_from_right"` (igual ao `customcontrol` standalone). A tab bar não muda.
- `src/screens/Home/index.tsx` → terceiro `NeoCard` ("CONTROLE RGB", ícone `Palette`) dentro de "MODOS DE CONTROLE".
- `src/i18n/translations.ts` → chaves `rgb_*` + `home_rgb_*` em **pt, es e en** (o tipo de chave é derivado do `pt`; faltar um idioma quebra o tsc).
- `docs/guia-completo.md` → seção "Controle RGB" e linha na estrutura do projeto.

---

## 3. Protocolo (app → placa)

Linhas de texto terminadas em `\n` (é o que `sendCommand` já faz). Cabe nos 20 bytes úteis do HM‑10 (MTU 23):

| Comando | Exemplo | Bytes |
|---|---|---|
| Cor | `RGB:255,128,0` | ≤ 16 com `\n` |

Só existe esse comando na v1. "Desligar" = `RGB:0,0,0`. Os efeitos também são só uma sequência de `RGB:r,g,b` — **nenhum firmware especial é necessário**, qualquer sketch que leia a linha e escreva o PWM funciona.

Decisão a confirmar: prefixo fixo `RGB:` (permite estender depois com `MODE:`/`SPEED:`) vs. só `255,128,0`. Recomendo manter o prefixo.

**Brilho global:** é aplicado no app, só no que vai para a placa: `enviado = round(cor × brilho/100)`. A cor selecionada, o HEX, os sliders e a roda continuam mostrando a cor "cheia"; o preview exibe a cor já escurecida para refletir o LED real. Vale também para os efeitos (multiplica o frame depois de calculado) e para "salvar cor" (salva a cor cheia, sem o brilho). O firmware não sabe que existe brilho. Brilho 0% equivale a desligar. Valor inicial 100%, não persistido na v1.

**Throttle:** sliders e roda disparam dezenas de eventos por segundo. Usar `createThrottle` (`src/utils/throttle.ts`; o `lodash` não tem tipos instalados) a ~50 ms, leading + trailing, para o último valor sempre chegar. Na soltada do dedo, enviar imediatamente o valor final.

---

## 4. Efeitos

Rodam no app, `setInterval` a ~15 Hz (66 ms), cada tick calcula uma cor e chama o mesmo `send` com throttle.

| Modo | Comportamento | Velocidade (slider 1–10) |
|---|---|---|
| **Arco‑íris** | matiz gira 0→360° com S=V=1 | período de ~10 s a ~1 s |
| **Fade** | interpola linearmente entre as cores salvas (ou, se houver menos de 2, entre as 8 predefinições) em loop | tempo por transição |
| **Pulso** | a cor atual "respira": brilho = seno entre ~5% e 100% | período da respiração |

Regras (aprendidas do tilt do `BasicControl`):
- Efeito para ao sair da aba (`useFocusEffect`), ao ir para segundo plano (`AppState`) e ao desconectar.
- Ao parar, volta para a cor estática e envia ela uma vez (a placa não fica presa num frame intermediário).
- Mexer em slider/roda/preset durante um efeito cancela o efeito (cor manual ganha).
- Iniciar efeito sem conexão: mesmo aviso do tilt (`Alert` "conecte o Bluetooth"); os controles de cor continuam usáveis para pré‑visualização.

Tradeoff assumido: se o app fechar/perder sinal no meio, a placa fica na última cor recebida. Efeito no firmware (comandos `MODE:`) fica como evolução, se houver pedido.

---

## 5. Interface (adaptação dos prints ao ControlBit)

Tudo em portrait, fundo `Colors.bg`, `ScrollView`.

```
┌────────────────────────────────────┐
│ [←]  CONTROLE RGB        [BT status]│  header azul, borda 4px (igual BasicControl)
├────────────────────────────────────┤
│ ┌──────────────┐ ┌───────────────┐ │
│ │  swatch cor  │ │ HEX [#7B3FF2] │ │  NeoCard branco; HEX editável
│ │   atual      │ │ RGB 123·63·242│ │
│ └──────────────┘ └───────────────┘ │
│ [ SLIDERS ][ RODA ][ EFEITOS ]     │  segmentado neo (amarelo = ativo)
│ ┌────────────────────────────────┐ │
│ │ conteúdo da aba selecionada     │ │
│ └────────────────────────────────┘ │
│ BRILHO  ━━━━━━━━●━━━  80%          │  slider comum às 3 abas
│ PREDEFINIÇÕES  ●●●●●●●●            │  bolinhas com borda 3px
│ MINHAS CORES   ●●● [+ SALVAR]      │  toque aplica; segurar apaga
│ [ DESLIGAR ]                       │  botão perigo (RGB:0,0,0)
└────────────────────────────────────┘
```

Mapeamento dos prints:

| Print | ControlBit |
|---|---|
| "Select Device" + Connect/Disconnect | `BluetoothStatusButton` no header (já existente) |
| "Current/Selected Color" + HEX + copiar | card de preview; HEX editável (sem copiar na v1) |
| Abas Sliders / Color Wheel | segmentado de 3 (acrescenta Efeitos) — é `useState`, não navegador |
| Sliders com trilho colorido | trilho `Colors.danger` / `Colors.green` / `Colors.primary`, caixa numérica com borda neo |
| Quick Presets | 8 bolinhas: vermelho, laranja, amarelo, verde, ciano, azul, roxo, branco |
| Roda + R/G/B embaixo | roda centralizada, linha R·G·B abaixo; thumb = círculo branco com borda `Colors.dark` |

Estados: sem conexão → faixa discreta "Conecte para enviar" acima do preview (sem `Alert` a cada toque).
Acessibilidade: sliders com `accessibilityLabel` ("Vermelho", …), alvos de toque ≥ 40 px, HEX com `keyboardType="default"` e validação `^#?[0-9a-f]{6}$`.

---

## 6. Dados

```ts
// src/services/rgbColorStorage.ts   chave: '@dogo_maker_rgb_colors'
interface SavedColor { id: string; hex: string }   // "#RRGGBB" maiúsculo
RgbColorStorage.getColors(): Promise<SavedColor[]>
RgbColorStorage.addColor(hex): Promise<SavedColor[]>   // ignora duplicata; teto de 24 (descarta a mais antiga)
RgbColorStorage.removeColor(id): Promise<SavedColor[]>
```

Mesmo estilo de `basicCommandStorage.ts` (try/catch com `console.error`, retorno com default). A cor atual **não** é persistida na v1.

`src/utils/color.ts` (puras, testáveis): `hsvToRgb`, `rgbToHsv`, `rgbToHex`, `hexToRgb` (retorna `null` se inválido), `wheelPointToHsv(x, y, radius)`, `hsvToWheelPoint(h, s, radius)`, `rainbowFrame(t, period)`, `pulseFrame(rgb, t, period)`, `fadeFrame(colors, t, period)`, `clamp255`, `applyBrightness(rgb, pct)`.

---

## 7. Fases e critérios de pronto

| # | Fase | Entrega | Pronto quando |
|---|---|---|---|
| 1 | Base | `color.ts` + `rgbColorStorage.ts` + testes | `npm test` passa: conversões (ida e volta), hex inválido, wheel↔hsv, `applyBrightness` (0%, 100%, arredondamento), teto/dedupe do storage |
| 2 | Esqueleto | rota de stack, card na Home, i18n pt/es/en, header + preview + aba Sliders enviando `RGB:r,g,b` com throttle | tela abre pelo card da Home e o botão voltar retorna à Home; mexer num slider muda o LED no hardware |
| 3 | Roda | `assets/color-wheel.png` + `ColorWheel.tsx` | arrastar na roda atualiza preview, sliders e envio; funciona também no web (`react-native-web`) |
| 4 | Cores e brilho | predefinições + salvar/apagar + campo HEX + slider de brilho global | salvar persiste após fechar o app; HEX inválido não altera a cor |
| 5 | Efeitos | `useRgbEffect` + `EffectsPanel` | 3 modos rodam; param ao trocar de aba, ir pro fundo e desconectar |
| 6 | Docs/firmware | sketches `.ino` + seção no `guia-completo.md` (+ opcional: modal de guia na Home, como o do micro:bit) | aluno consegue montar o circuito só com o guia |
| 7 | QA em dispositivo | matriz abaixo | todos os itens verdes |

Fases 1 e 6 não dependem das demais e podem ser feitas em paralelo.

**Matriz de QA:**

| Hardware | Transporte | Plataforma |
|---|---|---|
| Arduino Uno + HC‑05/06 | Classic SPP | Android |
| Arduino Uno + HM‑10 | BLE (limite 20 bytes) | Android e iOS |
| ESP32 (DevKit) | Classic `BluetoothSerial` | Android |
| ESP32 (qualquer, inclusive C3/S3) | BLE Nordic UART | Android, iOS, web |

---

## 8. Firmware de exemplo (parte da entrega)

Dois sketches em `docs/arduino-esp32-rgb/`:
1. `rgb_hc05_hm10.ino` — Arduino Uno, `SoftwareSerial`, lê linha, `sscanf("RGB:%d,%d,%d")`, `analogWrite` nos pinos PWM (~3/5/6), constante `COMMON_ANODE` para inverter.
2. `rgb_esp32_ble.ino` — ESP32 com Nordic UART (`6e400001…`, o app já detecta), `ledcWrite` nos 3 canais. Comentário indicando a variante `BluetoothSerial` para Android.

Avisos no guia: ESP32‑C3/S3 **não têm Bluetooth Classic** (só BLE); iOS **só enxerga BLE** (HC‑05 não aparece); LEDs precisam de resistor por canal.

---

## 9. Riscos

| Risco | Mitigação |
|---|---|
| Inundar o link BLE (HM‑10 trava com muito tráfego) | throttle 50 ms + efeitos a 15 Hz; valor final sempre enviado |
| `locationX/Y` instável em toque sobre filho (roda) | `pointerEvents="none"` na imagem; usar `onLayout` do container e coordenadas relativas |
| Roda PNG pixelada em telas grandes | gerar 1024×1024 |
| Efeito ativo com app em segundo plano | `AppState` + `useFocusEffect` (padrão do tilt) |
| Chave faltando num idioma quebra o tipo | adicionar pt/es/en no mesmo commit |
| Prefixo `RGB:` incompatível com firmware que o aluno já tem | documentar; configurável só se houver pedido |

---

## 10. Decisões em aberto

Decididas pelo usuário:
1. **Tela de stack aberta pela Home** (não é aba).
2. **Prefixo `RGB:` mantido.**
3. **Sem botão copiar HEX** (sem `expo-clipboard`); o HEX fica editável.

4. **Efeitos gerados pelo app** (o celular manda uma cor nova ~15×/s). Alternativa descartada: a placa rodar o efeito sozinha, o que exigiria comandos extras e um sketch mais complexo.
5. **Slider de brilho global na v1**, aplicado no app (§3), sem mudar o protocolo nem o firmware.


---

## 11. Status

Fases 1–6 implementadas, cada uma revisada por um subagente. Diferenças em relação ao plano: sketch do Arduino é `rgb_arduino_hc05_hm10.ino`; o ESP32 usa `analogWrite` (core 3.x) e há um terceiro sketch (`rgb_esp32_classic.ino`); a caixa numérica dos sliders é só de leitura; o modal de guia na Home não foi feito. Pendente: QA em hardware real (§7) — nada foi testado com Bluetooth de verdade nem os sketches foram compilados.
