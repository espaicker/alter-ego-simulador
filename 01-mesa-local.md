# Etapa 2: mesa jogável no navegador (pessoa contra bot e duas pessoas no mesmo computador)

Leia CLAUDE.md e docs/. Antes de criar qualquer coisa, veja o que já existe na pasta e me diga.

## O que construir
1. **Servidor** em `servidor/` (Node + Express, sem banco de dados). Ele guarda as partidas em memória e é o único que chama o motor.
   - `POST /partidas` cria uma partida: `{ modo: "bot" | "local", decks: [...], semente? }`.
   - `GET /partidas/:id?jogador=0` devolve `{ versao, visao: visaoDe(s, j), jogadas: jogadasLegais(s, j) }`.
   - `POST /partidas/:id/jogada` recebe `{ jogador, versao, jogada }`. Recusa se a versão for antiga ou a jogada não estiver em `jogadasLegais`.
   - O cliente nunca recebe o estado completo, só `visaoDe`.
2. **Bot**: no modo "bot", quando for a vez dele, o servidor joga com `bots/aprendiz.js` (variação 0.3), esperando cerca de 0,8 s entre jogadas para a pessoa acompanhar.
3. **Mesa** em `web/` (React + Vite, sem biblioteca de interface). Seguir o layout de REGRAS.md, seção 2: Alter Ego no centro, DROPs embaixo, baralho de DROPs à esquerda, baralho de compra à direita com o descarte abaixo, anexadas por baixo do Alter Ego mostrando só a faixa de atributos, oponente espelhado em cima.
   - Pilha à direita, com seta da carta de origem até o texto do efeito, como no Endstep.
   - Só as jogadas legais ficam clicáveis. Escolhas pendentes (`pendente`) aparecem num painel com as opções.
   - Botão "Passar" grande; passar sozinho quando a única jogada for passar.
   - Histórico das últimas jogadas, Vida, DROPs ativos e fase atual sempre visíveis.
   - Imagens: `npm run cartas -- --imagens` e servir `public/cards/`.
   - Funciona no celular (cartas da mão em leque com rolagem horizontal).
4. **Duas pessoas no mesmo computador**: entre um turno e outro (e quando a prioridade troca), uma tela "Passe para o Jogador 2" esconde a mão antes de mostrar a do outro.
5. **Desfazer**: só contra o bot, voltando até a última decisão da pessoa.
6. **Gravação**: toda partida terminada vai para `partidas/AAAA-MM-DD-hhmmss.json` com `engine/registro.js`, marcando `pessoas` corretamente. Na tela inicial, um aviso curto: "As partidas ajudam o bot a aprender. Nenhum nome é gravado."
7. **Decks**: escolher entre os decks de `sim/decks.js`. Cartas ainda não implementadas não aparecem.

## Pronto quando
- Dá para jogar uma partida inteira contra o bot e uma entre duas pessoas, no computador e no celular.
- Teste automático do servidor: uma partida bot contra bot pela API até o fim, e uma jogada com versão antiga recusada.
- `npm test` continua passando.

Não mexa em `engine/` para resolver problema de tela. Se o motor precisar de algo, me pergunte.
Me mostre a mesa funcionando antes de seguir.
