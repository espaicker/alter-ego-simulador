# Nova mesa: visual, animações e sons

Este documento é o plano para levar a proposta visual aprovada (tela "Mesa Alter Ego — nova interface") para o `web/` do simulador. Ele vale como especificação: onde ele e o código atual discordarem sobre a aparência, vale ele. As regras do jogo não mudam em nada aqui.

Faça em etapas, nesta ordem, com `npm test` passando ao fim de cada uma. Ao terminar cada etapa, pare e mostre o resultado antes de seguir.

---

## Etapa 1 — Eventos no motor

Hoje o motor só registra texto em `s.historico`. As animações precisam saber **o que** aconteceu, então o motor passa a registrar também eventos estruturados.

- Adicione `s.eventos = []` ao criar a partida e uma função `evento(s, tipo, dados)` em `engine/nucleo.js`, ao lado de `registrar`. Cada evento recebe um número crescente `n`.
- Emita eventos nos pontos onde as coisas já acontecem (não duplique lógica):

| tipo | quando | dados |
|---|---|---|
| `embaralhar` | deck embaralhado | `jogador`, `zona` (`deck` ou `deckDrops`) |
| `comprar` | carta vai do deck para a mão | `jogador`, `carta` |
| `jogar` | carta sai da mão para a pilha | `jogador`, `carta` |
| `anexar` | carta é anexada ao Alter Ego | `jogador`, `carta` |
| `desanexar` | carta sai dos anexos | `jogador`, `carta`, `para` |
| `tatica` | Tática entra em campo | `jogador`, `carta` |
| `drop` | DROP entra em campo | `jogador`, `carta` |
| `ataque` | ataque declarado (AE vira) | `jogador`, `alvo` |
| `dano` | Vida perdida | `jogador`, `valor`, `fonte` |
| `desativar` / `reativar` | carta vira ou desvira | `jogador`, `carta` |
| `descartar` | carta vai para o descarte | `jogador`, `carta`, `de` |
| `exumar` | carta volta do descarte | `jogador`, `carta` |
| `fim` | partida termina | `vencedor` |

- **Informação escondida:** em `visaoDe`, inclua os eventos, mas troque `carta` por `null` quando o jogador que olha não pode ver aquela carta (por exemplo, a compra do oponente). O evento continua existindo, para a animação da carta virada acontecer.
- Os eventos derivam das mesmas jogadas, então a reprodução de partidas continua igual: **não** suba a versão do registro.
- Testes novos: comprar gera `comprar`; anexar gera `anexar`; a visão do oponente esconde a carta comprada; os números `n` são crescentes.

## Etapa 2 — Nova mesa (layout e estilo)

### Estrutura (computador, base 1440×960)

- **Painel lateral à esquerda**, 220px de largura: turno e relógio, barra de fases, Pilha, botões "Passar prioridade", "Atacar" e o de habilidade, Registro, e no rodapé os botões de som, tapete e Desistir.
- **Mesa** ocupa o resto. De cima para baixo: faixa da mão do oponente (40px), metade do oponente, faixa central com a fase atual (36px), sua metade, sua mão (124px).
- **Sua metade:**
  - Alter Ego no centro.
  - Cartas anexadas **por baixo** do Alter Ego, deslocadas para baixo, mostrando só a faixa de atributos, com um selo do bônus ao lado.
  - Vida, ATQ e DEF à direita do Alter Ego.
  - **Táticas ao lado do Alter Ego**, como os encantamentos do Arena ou os eventos do One Piece.
  - DROPs numa fileira abaixo do Alter Ego.
  - Deck de DROPs embaixo, à esquerda.
  - Deck em cima, à direita, com o Descarte logo abaixo.
- **Metade do oponente:** espelhada. Anexos girados 180°, DROPs em cima, deck de DROPs em cima à direita, deck e descarte à esquerda.
- Tática ou carta desativada aparece girada 90°.

### Estilo

- **Fontes:** Bebas Neue para títulos e números grandes, Barlow para o resto.
- **Cores:**
  - fundo `#0b0c10`, mesa `#111015`, painel `#111219`, bordas `#262938`
  - texto `#eceae4`, texto apagado `#a4a6b3`, destaque dourado `#f5b841`
- Cada Alter Ego tem uma cor de destaque usada na borda e no brilho do seu lado da mesa (Burnout `#ff5a36`, Dra. Nebula `#9b5cff`; defina as outras no mesmo estilo).
- Fundo de cada metade: gradiente radial suave com a cor do Alter Ego, até a etapa 6 trocar por tapetes.

### Ícones

Use o pacote **Kenney Board Game Icons** (CC0). Copie para `web/public/icones/` só estes:

| uso | arquivo |
|---|---|
| Vida | `suit_hearts.png` |
| Ataque | `sword.png` |
| Defesa | `shield.png` |
| DROP | `hexagon.png` |
| Deck | `cards_stack.png` |
| Descarte | `cards_skull.png` |
| Pilha | `cards_order.png` |
| Exumar | `cards_return.png` |
| Embaralhar | `cards_shuffle.png` |
| Mão | `hand_card.png` |
| Turno / tempo | `hourglass.png` |
| Desativar | `card_tap.png` |
| Comprar | `cards_take.png` |
| Anexar | `card_place.png` |
| Rolagem D6 | `d6.png` |

Se algum PNG vier em modo paleta, converta para RGBA; os de paleta não apareceram em alguns navegadores.

## Etapa 3 — Animações

### Como funcionam

- A mesa guarda o último `n` de evento que já mostrou. Quando chega uma visão nova, os eventos com `n` maior entram numa **fila**, tocada um de cada vez.
- A mesa mostra o estado novo **depois** que a animação daquele evento termina. Enquanto a fila toca, os cliques ficam bloqueados.
- Botão "pular": termina a fila na hora.
- Fila com mais de 6 eventos (por exemplo, um efeito que compra várias cartas): acelere as animações para metade do tempo.
- Ao entrar numa partida em andamento ou recarregar a página, não toque nada: comece do estado atual.
- Use CSS (keyframes e transições). Só considere adicionar Motion (`motion` no npm) se o movimento de uma carta de uma zona a outra ficar difícil em CSS puro; nesse caso, `layoutId` resolve.
- `@media (prefers-reduced-motion: reduce)`: animações vão direto para o fim.

### As animações aprovadas

Os valores abaixo são os do protótipo aprovado; mantenha durações e curvas.

**Embaralhar** (0,9s, repete 2 vezes): o deck se divide em duas metades, uma para cada lado, que voltam intercaladas. **Sem** partícula nem brilho no final.

```css
@keyframes splitL{0%{transform:translate(0,0)}25%,50%{transform:translate(-80px,-6px) rotate(-8deg)}100%{transform:translate(0,0)}}
@keyframes splitR{0%{transform:translate(0,0)}25%,50%{transform:translate(80px,-6px) rotate(8deg)}100%{transform:translate(0,0)}}
/* cartas pares splitL, ímpares splitR; atraso de 0,05s por carta;
   .9s cubic-bezier(.4,0,.2,1) 2 vezes */
```

**Comprar** (0,8s): a carta sai do deck em arco até a mão e vira no caminho (`rotateY` de 180° para 0°, com `backface-visibility: hidden`). A compra do oponente vai virada para a mão dele, sem mostrar a frente. Sem partículas.

```css
@keyframes voa{0%{transform:translate(0,0) rotate(0)}50%{transform:translate(-150px,30px) rotate(-10deg) scale(1.1)}100%{transform:translate(DESTINO) rotate(6deg)}}
@keyframes vira{0%,45%{transform:rotateY(180deg)}100%{transform:rotateY(0deg)}}
```

**Anexar** (0,9s): a carta entra pela **direita**, desliza para a esquerda e encaixa **por baixo** do Alter Ego (`z-index` menor), deixando só a faixa de atributos à mostra. O Alter Ego dá um pulso leve de 1,04 no momento do encaixe. Sem partículas.

```css
@keyframes anexa{0%{transform:translateX(0) rotate(8deg) scale(1.06);opacity:0}12%{opacity:1}72%{transform:translateX(DESTINO) rotate(-2deg) scale(1.03)}100%{transform:translateX(DESTINO) rotate(0) scale(1);opacity:1}}
@keyframes recebe{0%,62%{transform:none}76%{transform:scale(1.04)}100%{transform:none}}
```

**Jogar Tática** (0,85s): a carta sai da mão, sobe, desce no espaço ao lado do Alter Ego e assenta com um pequeno quique de escala.

```css
@keyframes tatica{0%{transform:translate(0,0) rotate(6deg)}40%{transform:translate(dx*0.55,-300px) scale(1.3) rotate(0)}74%{transform:translate(DESTINO_ACIMA) scale(1.24)}88%{transform:translate(DESTINO) scale(1.06)}100%{transform:translate(DESTINO) scale(1)}}
```

**Atacar** (1s): o Alter Ego levanta de leve (−26px, escala 1,07, sombra crescendo) e depois vira 90° (desativado). Em seguida, o alvo treme com um clarão rápido e o número de dano sobe e some. Sem corte nem faíscas.

```css
@keyframes ataque{0%{transform:none;filter:drop-shadow(0 8px 10px rgba(0,0,0,.5))}30%,55%{transform:translateY(-26px) scale(1.07);filter:drop-shadow(0 34px 26px rgba(0,0,0,.75))}100%{transform:rotate(90deg);filter:drop-shadow(0 8px 10px rgba(0,0,0,.5))}}
@keyframes treme{0%,100%{transform:none;filter:none}15%{filter:brightness(1.6) saturate(.6)}20%{transform:translateX(-9px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(3px)}}
@keyframes dano{0%{opacity:0;transform:translateY(10px) scale(.6)}20%{opacity:1;transform:translateY(0) scale(1.2)}100%{opacity:0;transform:translateY(-46px)}}
/* treme e dano começam aos 0,95s do ataque */
```

**Decisão de estilo:** nada de partículas (faíscas, fumaça, clarões). Os testes com partículas não agradaram. Movimento limpo e som fazem o trabalho.

As demais animações (DROP, descartar, exumar, desativar/reativar, fim de partida) seguem o mesmo estilo: movimento curto e limpo, sem partículas. Proponha cada uma e mostre antes de fechar.

## Etapa 4 — Sons

Use o pacote **Kenney Casino Audio** (CC0). Copie para `web/public/sons/`. Os originais são `.ogg`; mantenha `.ogg` e gere também `.mp3` para o Safari (`ffmpeg -i x.ogg -b:a 96k x.mp3`).

| ação | som |
|---|---|
| Rolagem do D6 | `dice-throw-1` |
| Embaralhar | `card-shuffle` |
| Mão inicial / mulligan | `card-fan-2` |
| Comprar | `card-slide-1` |
| Jogar carta | `card-place-1` |
| Anexar | `card-shove-1` |
| Jogar Tática | `card-place-1` |
| DROP | `chip-lay-1` |
| Ataque | `card-shove-3` |
| Dano | `chips-collide-1` (0,9s depois do ataque) |
| Defensiva destruída | `chips-collide-3` |
| Exumar | `card-fan-1` |
| Passar / escolher | `chip-lay-2` |
| Vitória / derrota | `cards-pack-open-1` |

- Ataque, Dano, Defensiva destruída e Vitória são provisórios: o pacote não tem impacto, quebra ou fanfarra. Deixe os nomes num só lugar (`web/src/sons.js`) para trocar depois.
- Um módulo `sons.js` toca cada som com `new Audio()` pré-carregado, volume 0,8.
- Botão de som no painel: liga/desliga, salvo em `localStorage`.
- Navegadores bloqueiam som antes do primeiro clique: não tente tocar antes disso, nem mostre erro.

## Etapa 5 — Destaque e celular

### Passar o mouse (computador), como no Arena

- **Cartas da mão:** sobem e crescem para cerca de 1,9× a partir da base, ficam retas, com contorno dourado e sombra forte, por cima de tudo. Transição de 0,16s.
- **Cartas do campo** (Alter Egos, anexos, Táticas, DROPs): crescem para cerca de 1,45× no lugar, com contorno dourado.
- Mantenha o painel de carta ampliada que já existe (`foco`) para ler o texto.

### Celular

- A mão vira uma **fileira** com cartas de cerca de 92×126px e uma **barrinha** embaixo para arrastar a fileira.
  - Use um `input type="range"` estilizado: trilho escuro de 8px e alça dourada de 84×22px.
  - Botões ‹ e › nos lados, com pelo menos 44×44px, andam duas cartas.
  - Arrastar a própria fileira com o dedo também funciona.
- **Tocar** numa carta abre ela grande no meio da tela, com os botões "Jogar" (quando houver jogada) e "Voltar". Esse é o lugar do hover no celular.
- No celular não tem hover: o destaque só aparece no toque.

## Etapa 6 — Tapete personalizável

- A moldura das zonas é igual para todos; só o **fundo** muda.
- **Galeria:** Brasa, Matilha, Corrente, Quimera, Nebulosa (gradientes por enquanto), mais um botão para enviar uma imagem 16:9.
- **Escurecer o fundo:** Nada, Leve, Médio ou Forte, para as cartas continuarem legíveis com qualquer imagem.
- **Tapete do oponente:** chave para mostrar o dele ou o padrão.
- Guarde a escolha em `localStorage`. Na partida online, envie só o nome do tapete da galeria (imagem enviada fica só no próprio aparelho, por enquanto).

---

## Fora deste plano (próximas etapas)

- Sons definitivos para impacto, quebra e fanfarra (pacote gratuito da GDC da Sonniss).
- Arte própria de tapetes.
- Login, filas ranqueadas e integração com o site: em espera, junto com o multiplayer.
- Rever o equilíbrio dos decks iniciais (Burnout muito forte; Kimera e Nebula fracas) quando os bots melhorarem.
