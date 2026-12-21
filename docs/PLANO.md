# Plano do simulador

## Duas partes, como no Endstep
1. **Motor:** roda no servidor e conhece todas as regras.
2. **Mesa:** roda no navegador. Mostra o que o motor diz e devolve o clique. Não decide regra.

O Endstep usa o Forge, que só conhece Magic. O motor do Alter Ego é próprio, em `engine/`.

Decisões anteriores do autor que continuam valendo: JavaScript puro (sem TypeScript), React na mesa, Node/Express no servidor, sem dependências pesadas, partida remota por código de sala e decks vindos do site.
A versão "Nível 3" de outubro, com efeito de carta manual, foi substituída: agora o motor executa os efeitos.

## Arquivos
```
engine/config.js      regras numéricas, com as provisórias marcadas
engine/cartas.js      comportamento de cada carta, em dados
engine/operacoes.js   peças de efeito
engine/nucleo.js      consultas e mudanças de estado
engine/jogo.js        turno, pilha, prioridade, combate
engine/registro.js    grava e refaz partidas
engine/importar.js    lê o texto do botão Exportar do site
bots/                 aleatório e aprendiz
servidor/             API da mesa; único lugar que chama o motor
web/                  mesa no navegador (React + Vite)
public/cards/         imagens das cartas (npm run cartas -- --imagens)
sim/                  partidas em massa e treino
partidas/             partidas gravadas para o treino
```

## Como incluir uma carta
1. Acrescentar a entrada em `engine/cartas.js`, reaproveitando as operações.
2. Se faltar uma peça, criá-la em `engine/operacoes.js`.
3. Escrever o teste em `test/`.
4. Rodar `npm test`.

## Etapas
### 1. Motor mínimo: feita
Burnout e Spark, 32 das 100 cartas de deck, 43 testes, 1.000 partidas aleatórias sem erro.

### 2. Mesa jogável no mesmo computador: feita, aguardando o autor testar
`servidor/` (Express, partidas em memória, bot com 0,8 s entre jogadas, desfazer, gravação em `partidas/`) e `web/` (React + Vite).
Passar sozinho é feito no servidor, para que a troca de jogador no mesmo aparelho não mostre a mão sem necessidade.
Servidor local que guarda a partida e entrega `visaoDe` e `jogadasLegais`. Campo conforme REGRAS.md, pilha à direita com seta da carta ao efeito, jogadas legais destacadas, histórico, desfazer e botão de passar.
Gravar toda partida terminada em `partidas/` e permitir jogar contra o bot.
Passar sozinho quando a única jogada legal for passar.
Os decks de `sim/decks.js` servem para começar.
**Pronto quando:** dá para jogar uma partida inteira pela tela, no computador e no celular.

### 3. Todas as cartas: feita, aguardando o autor testar
Situação em 19/12/2026: as 100 cartas e os 5 Alter Egos têm código e teste. Retomar usa "exceto por Retomar" (`data/correcoes.json`) até o site ser corrigido.
Feito: decks de teste para os cinco Alter Egos (`BURNOUT_2`, `SPARK_2`, `KIMERA`, `KIMERA_2`, `NEBULA`, `FENRIR` em `sim/decks.js`), importação do texto do site (mesa: "Importar deck do site"; servidor: `POST /decks/importar`), 1.000 partidas aleatórias com todos os decks no `npm test`. Partida que passa de 300 turnos é interrompida e contada à parte (acontece entre bots aleatórios com Fenrir); turno sem fim continua sendo erro.
Ordem sugerida: terminar Vermelho, Azul e Verde (Burnout e Spark completos), depois Roxo com Exumar (Fenrir) e Amarelo com Reativar (Kimera e Dra. Nebula).
Importar o texto exportado pelo site (`createExportText`, em `referencia/deckRules.js`). O deck do site vem sem divisão de DROPs: o motor pede essa escolha antes do dado.
**Pronto quando:** toda carta tem teste e qualquer deck válido roda.

### 4. Bot que aprende com os jogadores: base feita
`bots/aprendiz.js` pontua cada jogada possível. Vê só o que um jogador veria. `npm run aprender` ajusta essas notas para ficarem parecidas com as escolhas das pessoas, dando mais valor às de quem venceu.

Como funciona:
1. A mesa grava cada partida em `partidas/*.json` com `engine/registro.js`, marcando quais lados eram pessoas.
2. `npm run aprender` treina com quatro em cada cinco partidas e confere na quinta. Só troca os pesos se melhorar.
3. O bot passa a usar `data/pesos.json`.

Cuidados:
- Ele imita. Se os jogadores errarem sempre igual, ele aprende o erro.
- Cada registro depende das regras e cartas do dia. Se algo mudar, a partida antiga pode ser pulada, com aviso.
- O registro não guarda nome nem conta. Mesmo assim, avise os jogadores de que as partidas ensinam o bot.

Feito em 19/12/2026:
- **Bot previsor** (`bots/previsor.js`, `npm run sim -- 60 previsor inicial FENRIR BURNOUT_2`). Para cada jogada, sorteia 4 mundos possíveis (embaralha o que ele não vê) e deixa o bot de pesos jogar pelos dois lados até o fim do próximo turno do oponente. Escolhe a jogada com a melhor média. Sabe a lista do deck do oponente, não a mão nem a ordem. Leva cerca de 2 s por partida, graças a `aplicarNoLugar` (o motor sem cópia, só para simulação).
- Contra o bot de pesos, 60 partidas por confronto: Burnout 2 × Fenrir foi de 50% para 83% a 90% de vitórias do lado do previsor; Spark 2 × Kimera 2, de 78% para 97%. Kimera × Nebula fica em cerca de 95% para Kimera com qualquer bot: ali quem decide é o deck.
- **Relatório** (`npm run relatorio -- 20 inicial`): todos os confrontos entre os decks de teste, vitórias por deck e por carta (partidas em que foi jogada e quanto venceu quem jogou). Grava em `relatorios/`.

Falta: usar o previsor como professor (gravar as escolhas dele e treinar o aprendiz com elas) e oferecer o previsor como adversário na mesa.

### 5. Partidas online: feita, falta publicar
Situação em 19/12/2026:
- A mesa inteira (bot, local e online) recebe o estado por WebSocket (`servidor/tempo-real.js`, biblioteca `ws`). Cada jogador recebe só a `visaoDe` dele.
- Salas por código (`servidor/salas.js`): quem cria recebe um código de 6 letras e um link `#sala=CODIGO`. Cada jogador recebe um token secreto, guardado no navegador, para reconectar.
- Reconexão: quem cai tem 2 minutos para voltar. O outro vê "Aguardando oponente" com a contagem. Depois disso, quem caiu perde ("abandono").
- Relógio opcional por jogador (5 a 30 minutos), escolhido ao criar a sala. Só corre o tempo de quem tem a vez. Quem zera perde ("tempo").
- Segurança: o servidor valida toda jogada (versão e jogadas legais). Também limita 5 salas abertas por endereço e 20 mensagens por segundo por conexão, e apaga salas paradas há 1 hora.
- Partida gravada em `partidas/` com as duas pessoas marcadas. Abandono e tempo ficam no registro; o aprendizado refaz as jogadas normalmente.
- `test/online.test.js` joga uma partida inteira por WebSocket, com uma recarga no meio, e confere em cada mensagem que nada escondido do jogador foi enviado.
- Os limites ficam em `PADRAO_SALAS` (`servidor/salas.js`): são da mesa, não regras do jogo.

Falta:
- Publicar no Render. O `render.yaml` está pronto; precisa de um repositório no GitHub ligado a uma conta do Render.
- Multijogador (até 4, resposta B5): o motor ainda é de 2 jogadores.
- Ligação com as contas do site.

## Próximas mensagens para o Claude Code
Cada etapa tem um texto pronto em `docs/prompts/`. Cole um por vez, na ordem, e só passe para o próximo depois de testar:
1. `01-mesa-local.md`: jogar contra o bot e entre duas pessoas no mesmo computador.
2. `02-cartas.md`: todas as cartas e os 5 Alter Egos.
3. `03-online.md`: salas por código entre computadores diferentes. Feita; falta publicar no Render.

## Cartas e imagens
`npm run cartas` atualiza o banco a partir do repositório do site. `npm run cartas -- --imagens` baixa as imagens para `public/cards/`.
Novas ou alteradas aparecem na tela, com aviso quando já têm código no motor.
