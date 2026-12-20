# Etapa 3: todas as cartas

Leia CLAUDE.md, docs/REGRAS.md (inclusive a seção 11) e docs/PLANO.md, "Como incluir uma carta".

1. Rode `npm run cartas` para garantir que os dados estão iguais ao site.
2. Implemente as cartas que faltam em `engine/cartas.js`, nesta ordem: terminar Vermelho, Azul e Verde (Burnout e Spark completos), depois Roxo (Fenrir, com Exumar), depois Amarelo (Kimera e Dra. Nebula, com Reativar).
3. Cada carta tem ao menos um teste em `test/`, usando o texto exato da carta. Se o texto deixar dúvida, pare e me pergunte; não invente.
4. Toda escolha da carta é de quem a jogou. Divisões arredondam para baixo. Custo nunca fica abaixo de 0 (`custoDe`).
5. Ao terminar cada cor, rode `npm run sim -- 300` com decks dessa cor e confirme que nenhuma partida trava.
6. Crie um deck de teste para cada um dos 5 Alter Egos em `sim/decks.js` e deixe-os escolhíveis na mesa.
7. Importar deck do site: aceitar o texto exportado (`createExportText`, em `referencia/deckRules.js`). Sem divisão de DROPs, o motor já pede a escolha antes do dado.

Pronto quando: as 100 cartas e os 5 Alter Egos têm código e teste, e 1.000 partidas aleatórias com decks das 5 cores terminam sem erro.
