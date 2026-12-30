# Planejamento: Comando por voz offline

> **Situação (30/12/2026):** Fases 0 a 6 feitas na branch `feat/comando-voz`. As fases 3 a 5 foram confirmadas com robô num Galaxy A16. **Antes de publicar:**
> - testar com crianças, outras pessoas e motor ligado;
> - compilar e testar no iPhone, onde o patch do Vosk nunca rodou;
> - medir o acerto da fala em espanhol e inglês;
> - alinhar a versão do `app.json` (1.0.1, código 2) com a de `android/` (1.2.3, código 13) e só então regenerar `android/`, que hoje está sem a regra de backup e as regras do R8 para o Vosk.
>
> O arquivo guarda o plano como foi aprovado, com os resultados anotados. Onde o código difere (por exemplo, `useTimedStop` virou parte de `useVoiceControl`), vale o código. Uso e manutenção: [guia completo](guia-completo.md#comando-por-voz-1).

## Context

A versão antiga mandava o áudio e os comandos em JSON para uma IA externa. Isso exigia internet, custava caro por uso, falhava às vezes e era lento. Neste repositório não há código dessa feature, então ela é criada do zero.

**Resultado esperado:** segurar o microfone, dizer "vá para frente por 10 segundos", soltar, e o robô obedecer. Sem internet (depois de baixar o idioma), sem chave de API e sem custo por uso.

**Ideia central:** o app não precisa entender qualquer frase, só achar um entre ~10 a 30 comandos. Um reconhecedor local restrito a essas palavras resolve isso, sem IA generativa.

| Problema antigo | Como some |
|---|---|
| Internet e custo de API | Reconhecimento no aparelho. Internet só para baixar o idioma, uma vez |
| Falhas de envio | Não há requisição. Se não entender, o app avisa na hora |
| Lentidão | O áudio é processado enquanto a pessoa fala. Meta: menos de 0,5 s entre soltar e enviar |
| Vários idiomas | Um modelo por idioma (pt, es, en), seguindo o idioma do app |

**O que se perde:** a IA aceitava qualquer idioma e frases livres. Agora são 3 idiomas, um por vez, e palavras conhecidas.

## Decisões do responsável

- Telas: Controle Básico e modo Jogar do Customizável. RGB fica fora.
- Microfone: segurar para falar.
- Movimento: para sozinho após **2 s**, ou após o tempo falado ("por 10 segundos").
- Modelos: nenhum vem no app. O usuário baixa cada idioma se quiser.

## Tecnologia: Vosk (`react-native-vosk` 2.2.0, MIT)

Escolhido porque funciona igual em qualquer Android (mínimo 24) e iOS, e aceita lista fechada de palavras. O reconhecimento nativo do sistema foi descartado: offline, ele depende da versão do Android e do pacote de idioma instalado, o que é incerto em tablets escolares.

Já conferido:
- Compatível com a New Architecture (é TurboModule) e exige RN 0.80+; o app usa 0.85.
- `libvosk.so` e `libjnidispatch.so` de arm64 e x86_64 alinhadas em 16 KB (exigência do Google Play).
- Os 3 modelos aceitam lista fechada em tempo de execução.
- Todas as palavras de comando testadas existem nos 3 vocabulários. Só faltam "esq" e "dir", que serão expandidas.

| Idioma | Modelo (Apache 2.0) | Download |
|---|---|---|
| Português | `vosk-model-small-pt-0.3` | 32 MB |
| Espanhol | `vosk-model-small-es-0.42` | 40 MB |
| Inglês | `vosk-model-small-en-us-0.15` | 41 MB |

**Principal risco:** o modelo português é o mais fraco dos três (erro de 32% em fala livre, segundo o autor). A lista fechada deve melhorar muito isso, mas só um teste em aparelho confirma. Por isso a Fase 0 decide se seguimos.

## Regras de interpretação

Função pura, sem IA: `parseVoice(texto, comandos, idioma)` devolve uma lista de passos (comando + segundos), parar, ou nada. Até a Fase 4 a lista tem no máximo um passo; a Fase 5 só acrescenta passos, sem refazer a função.

1. Comparar sem acento e em minúsculas. Vence a frase mais longa.
2. **"para" é ambíguo** em pt e es ("vá *para* frente" × "para!"). `pare`, `parar`, `stop`, `alto` e `detente` sempre param. `para` só para quando é a fala inteira. Em "vá para…" seguido de algo desconhecido, a fala é recusada.
3. Parar tem prioridade e é enviado **ainda durante a fala**, no resultado parcial. Os demais comandos saem ao soltar o botão.
4. Tempo: número + segundo(s)/minuto, de 1 a 60 s. Somar as palavras resolve os 3 idiomas ("vinte e cinco" = 20 + 5). Sem tempo, 2 s. Acima de 60 s, limita a 60.
5. Dois comandos diferentes na mesma fala, sem "depois" entre eles: não envia nada e pede um por vez.
   - **Recusar o que não conhece:** a lista enviada ao Vosk inclui palavras comuns que não são comando ("todos", "lados", "faça", "com", "casa"…). Se o texto tiver uma delas ou `[unk]`, nada se move e aparece "Não entendi". Motivo: no teste, "vá para todos os lados" foi ouvido como "vá para trás" pela lista antiga. A exceção é parar, que vale sempre.
   - Medir na Fase 1, com as gravações reais, quanto essas palavras extras custam em acerto dos comandos normais, e manter só o conjunto que não piora.
6. Buzina do Básico é enviada uma vez, sem parar depois, como no D-pad.

**Básico:** tabela fixa de sinônimos por idioma (frente/avança/siga, trás/ré/volta/recua, esquerda, direita, buzina…), ligada aos comandos que o usuário configurou.

**Customizável:** o **nome do botão** é a frase; nada muda nos perfis salvos.
- "Esq", "Dir", "→" e "←" são expandidos, e dígitos viram palavras ("Luz 1" → "luz um").
- Nome igual a um sinônimo do Básico herda o grupo todo ("Ré" também aceita "para trás").
- Nomes repetidos são ignorados pela voz.

## Arquivos

**Novos**
- `src/utils/voiceCommand.ts`: sinônimos, lista de palavras para o Vosk (com `[unk]`) e `parseVoice`. A lista mantém os acentos e remove aspas e símbolos, porque o wrapper Android não escapa o JSON.
- `src/services/voiceModels.ts`: URL, tamanho e MD5 de cada idioma; `isInstalled`, `download` (com progresso), `remove`, `path`.
- `src/components/VoiceButton.tsx`: botão, permissão, escuta e texto de retorno.
- `src/components/VoiceModelsModal.tsx`: os 3 idiomas com baixar, progresso, cancelar e apagar.
- `VoiceButton.web.tsx` e `VoiceModelsModal.web.tsx`: retornam `null`. A voz não existe na web, como já ocorre com a inclinação.
- `src/hooks/useTimedStop.ts`: timer único com `start(segundos)` e `cancel()`.
- `plugins/withVoiceBackupRules.js`: tira os modelos do backup do Android. Sem isso, o limite de 25 MB seria estourado e o backup dos perfis pararia.
- `tests/voiceCommand.test.js`.

**Alterados**
- `src/screens/BasicControl/index.tsx`: usa `handleCommand` e `handleStop` existentes. Apertar o microfone chama `stopTilt`.
- `src/screens/CustomPlay/index.tsx`: usa `handlePress` e `handleRelease` existentes. Botão na coluna de FABs.
- `src/screens/Home/index.tsx`: `NeoCard` "COMANDO POR VOZ" que abre o modal de idiomas (oculto na web).
- `src/i18n/translations.ts`: chaves `voice_*` em pt, es e en.
- `app.json`: plugin do Vosk com o texto do microfone (iOS), `RECORD_AUDIO`, plugin de backup e `extraProguardRules` para `com.sun.jna.**` e `org.vosk.**` (o R8 está ligado).
- `package.json`: `react-native-vosk`, `react-native-zip-archive` e `expo-file-system` (este já vem com o Expo).
- `docs/guia-completo.md` e `docs/app-store/textos-app-store.md`.

## Pontos que exigem cuidado

- **Download:** ZIP no cache → conferir MD5 → extrair → gravar um arquivo-marca por último. Assim um download interrompido nunca parece instalado (renomear a pasta não serve: no Android 7 a função do Expo cria só uma pasta vazia). Local final: documentos no Android, cache no iOS (Apple não quer conteúdo rebaixável no backup).
- **Hospedagem:** Release do próprio repositório no GitHub, que é público e gratuito. Publicada em 29/12/2026 com a tag `voz-modelos-1`. **Atenção:** ela também casa com o filtro `v*` do workflow e disparou o envio para a App Store; a execução foi cancelada antes de qualquer passo. Próximas versões dos modelos devem usar uma tag que não comece com "v" (ex.: `modelos-voz-2`).
- **Carregar o modelo** ao entrar na tela, não ao apertar o botão, e manter só um em memória.
- **Soltar o botão:** esperar ~100 ms antes de encerrar. Com o patch, o Android sempre devolve o resultado final. No iOS ele pode não vir: usar o texto acumulado após 1 s.
- **Toques rápidos (visto na Fase 0):** o prazo de uma escuta não pode encerrar a seguinte, ou o microfone fica aberto e tudo falha com "already in use". Cancelar o prazo ao encerrar, ignorar resultados atrasados e sempre desligar o microfone. Repetir no `VoiceButton` o teste de toques rápidos em aparelho.
- **Volume (visto na Fase 0):** a biblioteca grava sem ganho e trata fala baixa como silêncio. `patches/react-native-vosk+2.2.0.patch` grava com ganho automático no Android. Falta o equivalente no iOS (Fase 3), a validar em iPhone.
- **Primeiro uso:** o primeiro toque só pede a permissão. Se o dedo sair antes de a escuta iniciar, encerrar em seguida.
- **Segurança:** sair da tela ou minimizar cancela o timer e envia parar. Um toque manual ou outro comando de voz cancela o timer anterior.
- **Retorno na tela:** "Ouvindo…", depois `"frente por dez segundos" → F · 10 s`, ou "Não entendi. Diga: Frente, Ré…".

## Forma de trabalho

- **Branch nova:** tudo em `feat/comando-voz`, criada a partir de `master`. `docs/app-store/`, que ainda não está versionada, entra só com a edição da Fase 6.
- **Agente ao fim de cada fase concluída:** um subagente recebe o diff da fase e os critérios deste plano, roda as checagens e corrige o que falhar.
  - Checagens rápidas em paralelo: `npm test`, `npx tsc --noEmit` e `npm run build:web`. Nas fases que mexem em código nativo (0, 2, 3, 4 e 5), também o build Android.
  - Ele corrige só o que é da fase. Não remove nem afrouxa testes para passar, e relata problemas antigos em vez de mexer neles.
  - Eu confiro o diff das correções e rodo as checagens de novo antes de avançar.
- **Um commit por fase**, depois das correções do agente. Sem push nem PR até você pedir.
- A fase seguinte só começa com a anterior passando. O agente não substitui os testes de fala, Bluetooth e iPhone: esses dependem de você com o aparelho.

## Fases

0. **Prova em aparelho (decide se seguimos).** Build de teste com o modelo pt e a lista do Básico. Testar com 3 ou mais pessoas, incluindo criança, em sala silenciosa e com motor ligado, 20 comandos cada.
   - Segue se: 90% ou mais de acerto, menos de 0,5 s e nenhum "pare" perdido em sala silenciosa.
   - Se falhar: paro e trago os números, com teste de outro modelo offline (Whisper ou sherpa-onnx).
   - **Resultado (29/12/2026, Galaxy A16, 1 adulto, em silêncio):** 1ª rodada 17/20, "pare" 4/5, 517 ms. Com ganho automático: 18/20, "pare" 5/5, ~190 ms. "Ré" e "vire à esquerda" falharam nas duas.
   - **Risco aceito por você:** seguir sem testar criança, outras pessoas e motor ligado. Fazer esses testes na Fase 3, com o robô real, antes de publicar.
1. **Interpretação e testes**, sem depender de aparelho.
   - **Medido (lista que o app gera, gravações reais em português):** 94/126 palavras isoladas certas, nenhuma trocada por outro comando; 0 de 42 frases desconhecidas moveriam o robô; 43 de 48 frases com tempo certas (voz sintética), e as outras viram "não entendi". Espanhol e inglês: todas as palavras existem no vocabulário, mas o acerto não foi medido.
   - A lista nunca leva números soltos: com eles o Vosk ouvia "doze" como "dois" (forma final na Fase 3).
2. **Modelos:** Release no GitHub (publicação aprovada em 29/12/2026), download, modal e card na Home.
3. **Controle Básico**, com timer e paradas de segurança.
   - **Confirmado com o robô (30/12/2026, Galaxy A16):** tempos falados com "por" e "pro", buzina no meio, "pare" no meio, D-pad e minimizar.
   - A lista leva comando + tempo na mesma frase, com peso 15 nos comandos simples. Em pedaços, o Vosk engolia o número.
   - **Pendentes:** criança, outras pessoas e motor ligado; compilar e testar o iOS; reenviar parar quando o Bluetooth reconecta (decisão sua, muda todas as telas).
4. **Customizável.**
   - **Confirmado com o robô (30/12/2026).** Microfone no canto inferior esquerdo, para não cobrir o perfil padrão.
   - **Falhas antigas, adiadas por você ou a decidir:** sair da tela com um botão pressionado não envia parar (adiada em 30/12/2026); o perfil padrão fica com os nomes do idioma em que foi salvo, e a voz em outro idioma não os reconhece.
5. **Figuras e sequências.** Detalhes na seção seguinte.
   - **Confirmado com o robô (30/12/2026).** Medido em português: sequências 45/48, figuras 32/36, tempos 90/96 (voz sintética), comandos simples 83/126 (gravações reais, igual à versão sem figuras) e 0 de 84 frases desconhecidas moveriam o robô.
   - "Todos os lados" sozinho não vale, porque o Vosk o ouvia em "todos os alunos"; é preciso dizer "vá para todos os lados". Peso dos comandos simples na lista: 30.
6. **Documentação e lojas:** copiar este plano para `docs/planejamento-comando-voz.md`, como os demais. Nos textos da loja, incluir a permissão de microfone e trocar "não envia informações para nenhum servidor" por um texto que cite o download opcional. O áudio nunca sai do aparelho.

## Fase 5: figuras e sequências

- **Sequências:** "frente por 2 segundos, depois esquerda". Separadores: "depois" e "então" (e equivalentes em es e en). Até 10 passos e 60 s no total; acima disso, recusa. Se um passo não for entendido, nada é executado.
- **Figuras prontas**, nos 3 idiomas: quadrado, triângulo, círculo, "todos os lados" e dança. São sequências fixas em `src/utils/voiceCommand.ts`, com parada curta entre os passos. O círculo é aproximado por passos curtos de andar e girar.
- **Execução:** `useTimedStop` passa a percorrer a lista de passos. PARAR (voz ou botão), toque manual, novo comando, sair da tela, minimizar ou perder o Bluetooth interrompem tudo e enviam parar.
- **Ajuste de giro:** "tempo para girar 90°" nas configurações do Controle Básico, com botão de testar. Padrão 1 s, de 0,2 a 3 s, salvo em `basicCommandStorage.ts`. Sem sensor, a figura é sempre aproximada, e a tela diz isso.
- **Customizável:** sequências funcionam com qualquer botão. Figuras, só se o perfil tiver frente, esquerda e direita ("todos os lados" exige também ré).
- **Retorno na tela:** mostrar o passo atual, como "2/8 · Direita".

## Verificação

- Frases desconhecidas nos 3 idiomas não movem nada: "vá para todos os lados" (antes da Fase 5), "vá para a sala", "que horas são".
- Fase 5: sequência de 2 passos, passo desconhecido no meio = nada, mais de 10 passos = nada, "pare" no meio do quadrado, figura em perfil sem direções. Em aparelho: quadrado com um carrinho real, antes e depois do ajuste de giro.

- `npm test`, com casos nos 3 idiomas: "vá para frente" ≠ parar; "para" sozinho = parar; "frente por vinte e cinco segundos" = 25; sem tempo = 2; "dois minutos" = 60; dois comandos = nada; "Esq", "Base →" e "Luz 1"; nomes repetidos.
- `npx tsc --noEmit` e `npm run build:web` (a web não pode importar o Vosk).
- `npm run device:release` em Android real: baixar o idioma, **ligar o modo avião** e controlar um micro:bit e um HC-05. O release é obrigatório, porque é nele que o R8 pode quebrar o Vosk.
- Casos: cancelar o download no meio, pouco espaço, permissão negada, minimizar durante "10 segundos", tocar no D-pad com o timer ativo, trocar o idioma do app.
- iOS: build pelo workflow existente e teste em iPhone via TestFlight.

## Fora do escopo

Escuta contínua, voz no RGB e na web, pedidos livres ("desvie da cadeira e volte"), figuras criadas pelo usuário, detecção automática de idioma e campo de frase própria por botão. No Customizável, nomes fora do vocabulário (marcas, siglas) não serão reconhecidos; o usuário renomeia o botão.
