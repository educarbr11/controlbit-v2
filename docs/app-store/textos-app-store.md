# ControlBit — textos para a App Store (pt-BR)

Cole cada bloco no campo indicado do App Store Connect. Os limites de caracteres são da Apple.

---

## Nome do app (máx. 30)
```
ControlBit
```

## Subtítulo (máx. 30)
```
Controle o micro:bit via BLE
```

## Texto promocional (máx. 170 — pode ser trocado a qualquer momento, sem nova revisão)
```
Transforme seu iPhone em um controle remoto para o micro:bit. Monte seus próprios botões, dirija inclinando o celular e dê vida aos seus projetos de robótica.
```

## Descrição (máx. 4000)
```
Já sonhou em dirigir o seu carrinho de robótica com o celular? Com o ControlBit, você conecta o iPhone ao micro:bit pelo Bluetooth e controla tudo na palma da mão.

Feito para estudantes, professores e curiosos da robótica educacional, o ControlBit é simples de começar e flexível para crescer junto com o seu projeto.

O QUE VOCÊ PODE FAZER

• Controle básico: um direcional pronto para usar, com comandos que você configura do seu jeito.

• Controles personalizados: crie perfis com os botões que o seu projeto precisa. Escolha o ícone, o comando enviado, o tamanho e a posição de cada botão, e salve quantos perfis quiser.

• Controle por inclinação: use o acelerômetro do iPhone e dirija o seu robô simplesmente inclinando o aparelho.

• Comando por voz: segure o microfone e diga "vá para frente por dez segundos" ou "faça um quadrado". Baixe o idioma e use sem internet.

• Conexão rápida: o app procura os dispositivos por perto e conecta em poucos toques. Um guia dentro do app ajuda a preparar o micro:bit.

• Em português, inglês e espanhol.

COMO FUNCIONA

O ControlBit se comunica por Bluetooth de baixa energia (BLE). Ao tocar em um botão, o app envia o comando escolhido para o micro:bit, e o seu programa decide o que fazer: acelerar, virar, acender uma luz, tocar um som. A criatividade é sua.

Funciona com o micro:bit e também com outros módulos Bluetooth BLE compatíveis com UART, como HM-10 e HC-08.

IMPORTANTE

• Módulos de Bluetooth clássico, como o HC-05 e o HC-06, não são compatíveis com o iPhone por uma limitação do iOS.
• O app precisa de permissão de Bluetooth para encontrar e conectar ao seu dispositivo. O acesso ao movimento do aparelho é usado só no controle por inclinação, e o microfone, só enquanto você segura o botão de voz.
• O comando por voz é opcional e exige baixar o idioma (de 32 a 41 MB). As figuras são aproximadas e dependem do seu robô.

PRIVACIDADE

O ControlBit não pede cadastro, não usa anúncios e não coleta nenhum dado pessoal. Os seus perfis e configurações ficam salvos apenas no seu aparelho. A sua voz é processada no próprio aparelho: o áudio não é gravado nem enviado a ninguém.

Gostou? Conecte, aperte e veja o seu projeto ganhar movimento.
```

## Palavras-chave (máx. 100, separadas por vírgula, sem espaço depois da vírgula)
```
microbit,bluetooth,BLE,robótica,controle remoto,carrinho,educação,STEAM,programação,inclinação
```

## URL de suporte
Use a página do projeto ou um e-mail de contato. Sugestão: uma página simples com o e-mail [e-mail de contato].

## URL de marketing (opcional)
Pode ficar em branco.

---

## Categoria e classificação

- **Categoria principal:** Educação (alternativa: Utilitários).
- **Classificação etária:** no questionário, responda "Nenhum/Não" para todas as perguntas de conteúdo (violência, linguagem, apostas etc.). O resultado esperado é **4+**.
- **Atenção:** o app é educacional e pode atrair crianças, mas ele não foi feito exclusivamente para elas. Não marque a categoria "Crianças" a menos que queira entrar nas regras dela.

## Privacidade do app (questionário "Privacidade do app")

- **Coleta de dados:** "Não coletamos dados deste app."
- Isso só vale enquanto o app não usar anúncios, análise de uso, login ou envio de dados para servidores. Conferi o código: hoje ele não faz nada disso. O comando por voz processa o áudio no aparelho, e a única conexão com a internet é baixar o idioma do GitHub, sem enviar dados do usuário. Se adicionar algo assim no futuro, atualize o questionário.

## Informações para o revisor (campo "Notas")

```
Olá, equipe de revisão!

O ControlBit é um controle remoto para robótica educacional. Ele se conecta, por Bluetooth de baixa energia (BLE), a uma placa micro:bit (ou módulo BLE UART) e envia comandos de texto quando o usuário toca nos botões, inclina o aparelho ou fala um comando.

COMO TESTAR
1. Abra o app e toque no botão de Bluetooth para procurar dispositivos. O app pede permissão de Bluetooth.
2. Se houver um micro:bit com o serviço BLE UART por perto, ele aparece na lista. Toque para conectar.
3. Depois de conectado, os botões do controle enviam os comandos ao dispositivo.
4. Comando por voz (opcional, funciona sem o micro:bit): deixe o app em português, que é o idioma inicial. Na tela inicial, toque em COMANDO POR VOZ e baixe "Português". No Controle Básico, toque no botão do microfone e permita o acesso. Depois segure o botão, diga "vá para frente" e solte. A tela mostra o comando reconhecido.

O app não exige conta nem login. A internet só é usada para baixar, se o usuário quiser, o idioma do comando por voz; depois disso, a voz funciona offline. Sem um micro:bit, o revisor ainda consegue navegar por todas as telas, criar e editar perfis de botões e ver o controle por inclinação. Anexei um vídeo curto mostrando o fluxo completo com o hardware real.

PERMISSÕES
• Bluetooth: necessário para encontrar e conectar ao dispositivo de robótica.
• Movimento e orientação: usado apenas no modo de controle por inclinação (acelerômetro).
• Microfone: usado apenas enquanto o usuário segura o botão de voz. O reconhecimento é feito no aparelho; o áudio não é gravado nem enviado.

O app não coleta nem transmite dados pessoais. Perfis e configurações ficam salvos localmente no aparelho.

Obrigado!
```

**Anexo:** grave um vídeo de 30 a 60 segundos do iPhone conectando ao micro:bit e os botões funcionando, e anexe no campo de anexo das informações de revisão.

---

## Política de privacidade (para hospedar em uma página pública)

Cole o texto abaixo em uma página do seu site (ou numa página do GitHub Pages) e use a URL no App Store Connect. Troque os trechos entre [colchetes].

```
Política de Privacidade — ControlBit

Última atualização: [data]

O ControlBit é um aplicativo de controle para robótica educacional, desenvolvido por [nome da empresa ou do desenvolvedor].

1. Quais dados coletamos
Nenhum. O ControlBit não pede cadastro, não usa anúncios, não usa ferramentas de análise de uso e não envia seus dados nem a sua voz para nenhum servidor.

O app só acessa a internet se você decidir baixar um idioma para o comando por voz. O arquivo vem do GitHub, que, como qualquer site, recebe o endereço IP do aparelho durante o download e o trata conforme a própria política de privacidade.

2. O que fica no seu aparelho
Os perfis de controle, os comandos, as preferências (como o idioma) e os idiomas de voz baixados são salvos somente no próprio aparelho. Se você apagar o app, esses dados são removidos.

3. Permissões que o app usa
• Bluetooth: para encontrar e conectar ao seu micro:bit ou módulo de robótica. A comunicação acontece diretamente entre o seu aparelho e o dispositivo, sem passar pela internet.
• Movimento e orientação: para o controle por inclinação. Os dados do sensor são usados na hora, dentro do app, e não são guardados nem enviados.
• Microfone: para o comando por voz, somente enquanto você segura o botão do microfone. O áudio é processado no próprio aparelho e não é gravado nem enviado.

4. Compartilhamento com terceiros
Não compartilhamos informações, porque não temos acesso a elas.

5. Crianças
O app não coleta dados de ninguém, incluindo crianças.

6. Mudanças nesta política
Se algo mudar, esta página será atualizada com a nova data.

7. Contato
Dúvidas? Escreva para [e-mail de contato].
```

---

## Checklist final antes de enviar

- [ ] Screenshots de iPhone 6,9" (e de iPad 13", se o app mantiver suporte a iPad)
- [ ] Política de privacidade publicada e URL preenchida
- [ ] URL de suporte preenchida
- [ ] Questionário de privacidade e classificação etária respondidos
- [ ] Status de comerciante (UE) declarado, ou UE fora dos países de distribuição
- [ ] Build selecionado (o que funcionou no seu iPhone)
- [ ] Notas para o revisor coladas e vídeo anexado
- [ ] Contato de revisão preenchido (nome, e-mail, telefone)
