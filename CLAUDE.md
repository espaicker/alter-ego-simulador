# Simulador Alter Ego

Simulador de partidas do card game Alter Ego, no navegador. Referência de experiência: endstep.cc.

## Leia antes de programar
- `docs/REGRAS.md`: regras do jogo. Fonte da verdade.
- `docs/PERGUNTAS.md`: regras ainda não definidas pelo autor, com valores provisórios.
- `docs/CARTAS-REVISAR.md`: cartas com texto ou dados a corrigir.
- `docs/PLANO.md`: arquitetura, etapas e critérios de pronto.
- `data/modelo_cartas.json`: 110 registros (5 Alter Egos, 5 DROPs, 100 cartas de deck).

## Comandos
- `npm test`: todos os testes (cerca de 30 segundos).
- `npm run sim -- 500`: 500 partidas entre bots. Aceita `aleatorio`, `inicial`, `aprendiz` e `previsor` para cada lado e, depois, um deck de `sim/decks.js` para cada lado (ex.: `npm run sim -- 300 inicial inicial KIMERA NEBULA`).
- `npm run relatorio -- 20`: todos os confrontos entre os decks de teste, com vitórias por deck e por carta, em `relatorios/`. O segundo argumento escolhe o bot (`inicial`, `aprendiz` ou `previsor`, o que simula jogadas à frente).
- `npm run aprender`: treina o bot com `partidas/*.json`.
- `npm run cartas`: atualiza as cartas a partir do repositório do site (só leitura). Com `-- --imagens`, baixa as imagens novas ou trocadas para `public/cards/`.
- `npm run mesa`: compila a mesa (`web/`) e abre o servidor em http://localhost:3001 (no celular, o endereço da rede que ele mostra). `PORTA=xxxx` muda a porta.
- Partida online: na tela inicial, "Online (outro aparelho)" cria uma sala; o link `#sala=CODIGO` serve para o oponente entrar. Publicação: `render.yaml`.
- `npm run servidor` + `npm run web`: para mexer na mesa com recarga automática (Vite em :5173, servidor em :3001).

## Regras de trabalho
1. Nunca invente regra do jogo. Se `REGRAS.md` não responde, acrescente a dúvida em `PERGUNTAS.md` e pergunte ao autor.
2. Todo valor provisório fica em `engine/config.js`, com o número da pergunta no comentário. Nada fixo no meio do código.
3. O motor (`engine/`) não conhece tela, rede nem relógio. Recebe estado + ação e devolve novo estado + eventos.
4. A interface não decide regra: só mostra as jogadas legais que o motor devolve.
5. Todo sorteio usa o gerador com semente da partida. Mesma semente + mesmas ações = mesma partida.
6. Cada carta implementada tem pelo menos um teste. Carta não implementada fica fora dos decks, com aviso; nunca entra em jogo sem efeito.
7. Não edite `data/modelo_cartas.json`: ele é cópia do site. Diferença confirmada entre site e imagem vai em `data/correcoes.json`.
8. Este projeto é separado do repositório Deckbuilder--Alter-ego-2. Não mexa naquele repositório.
9. Antes de criar função ou componente, procure se já existe.
10. JavaScript puro (ES modules). Sem TypeScript e sem dependências pesadas.
11. Texto da interface e documentação em português do Brasil.

## Vocabulário
Ativar/Desativar = desvirar/virar. DROP = recurso. Anexar = prender a carta ao Alter Ego. Vida, Dano (ataque) e Resistência (defesa).
