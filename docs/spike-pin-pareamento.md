# Spike — PIN de pareamento dentro do app

Resultado da parte do spike que dá para fazer **sem aparelho** (nenhum Android estava conectado via `adb`; nenhum HC‑05 foi testado). Os passos que exigem hardware estão no fim, com o roteiro.

## O que a leitura do código da biblioteca mostrou

`react-native-bluetooth-classic` 1.73 (Android):

| Ponto | Achado | Impacto |
|---|---|---|
| Descoberta | `discoverDevices()` (`startDiscovery`) lista também não pareados; devolve `bonded` por dispositivo e emite o evento `DEVICE_DISCOVERED` durante a busca. Só uma descoberta por vez (`BLUETOOTH_IN_DISCOVERY`). | Dá para mostrar HC‑05 novos na lista em tempo real, como o BLE já faz. |
| Pareamento | `pairDevice()` chama `createBond()` por reflexão e resolve quando o estado de bond muda. **Não há `setPin`** nem receiver de `ACTION_PAIRING_REQUEST`. | O Android mostra o diálogo de PIN dele. |
| **Bug relevante** | O `PairingReceiver` trata `BOND_NONE` como **sucesso** (`onPairingSuccess`). PIN errado ou diálogo cancelado resolvem a promise com `bonded:false`. | Depois do `pairDevice`, é obrigatório checar `device.bonded === true` antes de conectar; senão o app diz que pareou e a conexão falha. |
| Sem timeout | Se o usuário ignora o diálogo, a promise fica pendente e o receiver registrado. | O app deve ter timeout próprio (~60 s) e tratar como falha. |
| Conexão | O socket padrão é seguro (`createRfcommSocketToServiceRecord`); a opção `SECURE_SOCKET` existe, mas o HC‑05 de fábrica exige pareamento de qualquer forma. | Conectar sem parear não é caminho viável. |
| Permissões | `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT` e localização já estão no `app.json` e são pedidas em `requestPermissions`. | Nada novo para a loja. |

## PIN automático (Meta B) — o que se sabe

Aplicar o PIN sem o diálogo exige `BluetoothDevice.setPin()` + receiver de `ACTION_PAIRING_REQUEST`. Uma busca na web encontrou:

- relatos de que `BLUETOOTH_PRIVILEGED` não é concedível a apps de terceiros e causa `SecurityException` ([b4x](https://b4x.com/android/forum/threads/bluetooth-silent-pairing-in-a-kiosk-app.147415/));
- commits do AOSP que mudaram `setPin`/`setPairingConfirmation`/intent de pareamento entre `BLUETOOTH_PRIVILEGED` e `BLUETOOTH_ADMIN` ao longo das versões ([exemplo](https://android.googlesource.com/platform/frameworks/base/+/ac2c6c3%5E%21/)).

**Não encontrei fonte confiável sobre Android 12–14**, então a viabilidade nessas versões segue **não confirmada**. Minha leitura é que é improvável sem privilégio de sistema, mas isso é inferência, não teste.

**Recomendação:** seguir com a **Meta A** (fluxo todo a partir do app; usuário só confirma o diálogo do sistema) e tratar a Meta B como opcional, só se o teste em aparelho abaixo provar que funciona.

## Roteiro do teste em aparelho (pendente)

Material: 1 HC‑05 nunca pareado com o celular + Androids 9, 12 e 14. Antes de cada teste, esquecer o HC‑05 nas configurações do Android.

1. `discoverDevices()` — o HC‑05 aparece? Em quanto tempo? Funciona sem localização ligada no Android 12+?
2. `pairDevice(addr)` com PIN **correto**: diálogo aparece? Resolve com `bonded:true`?
3. `pairDevice(addr)` com PIN **errado** e **cancelando**: confirmar que resolve com `bonded:false` (bug acima) e quanto tempo leva.
4. `connectToDevice(addr)` logo após parear: conecta de primeira?
5. (Opcional, Meta B) módulo nativo mínimo registrando `ACTION_PAIRING_REQUEST` + `setPin`: funciona em quais versões? Se falhar com `SecurityException` em 12+, encerrar a Meta B.

Um botão de teste temporário (uma tela de debug com 3 botões: descobrir, parear, conectar) basta; não precisa da UI final.

## Decisão pendente

Sem aparelho não dá para fechar o spike. Quando houver um Android + HC‑05, rodar o roteiro (1–4 levam ~1 hora) e então seguir para a implementação da Meta A.
