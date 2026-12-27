# Melhorias de jogabilidade

Pesquisa dos recursos que outros simuladores e jogos digitais oferecem para deixar a partida mais rápida e mais fácil de acompanhar, comparada com o que o simulador do Alter Ego já tem. No fim, as etapas para o Claude Code.

Nenhuma regra do jogo muda aqui. Tudo é interface: o motor continua decidindo o que é legal.

---

## 1. O que o simulador já tem

Revisado no código de `web/src` em 27/12.

| Área | Já existe |
|---|---|
| Mesa | Layout novo, tapetes, animações com fila e "Pular animação", sons com liga/desliga |
| Cartas | Prévia ampliada ao passar o mouse, destaque das cartas com jogada, folha com a carta grande e os botões de jogada |
| Pilha | Painel da pilha com ordem ("Resolve primeiro", "Resolvendo", "Interrompido"), setas da origem ao efeito e ao alvo |
| Ações | Passar prioridade (com o efeito escrito embaixo: "resolve o topo da pilha", "encerra o seu turno"…), Atacar, Habilidade, Desfazer (local e contra o bot) |
| Escolhas | Mulligan, DROPs do turno, limite de mão, pagamento por cores agrupado |
| Registro | Últimas 30 linhas sempre abertas no painel; janela com as últimas 60 |
| Online | Sala por link, relógio de xadrez, reconexão com prazo, tapete do oponente |
| Modos | Contra o bot, duas pessoas no mesmo aparelho (com tela de passar o aparelho), online |
| Outros | Importar deck do site, semente, partidas gravadas |

**O que não existe:** atalhos de teclado, passar automático, "passar até", controle de quando parar, registro recolhível ou filtrado, destaque da jogada do oponente, prévia do dano, revanche, rever partida gravada, comunicação rápida online, menu de configurações.

### De onde vêm os cliques hoje

As fases sem prioridade (Ativação e Compra) já passam sozinhas, então o problema não está nelas. Os cliques sobrando vêm de:

1. **Cada item da pilha** pede que os dois jogadores passem, mesmo quem não tem nenhuma Reação para jogar.
2. **O combate** pede passes na etapa de efeitos.
3. **A escolha de DROPs** aparece todo turno, mesmo quando o jogador sempre escolhe o mesmo.
4. **O pagamento:** se há mais de um jeito de pagar, sempre abre a pergunta das cores.

---

## 2. O que os outros fazem

| Recurso | Onde | Como funciona |
|---|---|---|
| Parar só quando há jogada | MTG Arena | Por padrão, a partida só para quando você tem uma jogada possível. O preço: fica difícil blefar. |
| Controle total | MTG Arena | Ctrl segura a prioridade por um turno; Ctrl+Shift deixa ligado até desligar. Serve para blefar e para responder ao próprio efeito. |
| Passar até haver resposta / passar o turno | MTG Arena, MTGO | Enter passa até o oponente fazer algo; Shift+Enter (o "F6" do MTGO) passa o turno inteiro sem parar. |
| Paradas por fase | MTGO, MTG Arena | Clicar numa fase da barra marca uma parada ali. |
| Ceder a um efeito | MTGO | Clicar com o botão direito num efeito da pilha faz passar sozinho sempre que aquele efeito aparecer, até o fim do turno ou para sempre. |
| Modos de corrente | Yu-Gi-Oh Master Duel e simuladores | Três modos: Automático (pergunta só quando dá para responder), Ligado (pergunta sempre) e Desligado (nunca pergunta). Segurar o botão esquerdo liga e o direito desliga, só enquanto segura. |
| Ordem dos gatilhos | MTG Arena | Opção de ordenar gatilhos simultâneos sozinho ou perguntar. |
| Botão de fim de turno que acende | Hearthstone | Quando não há mais nada a fazer, o botão de encerrar o turno brilha. |
| Pavio do relógio | Hearthstone | O turno tem 75 s; nos últimos ~20 s um pavio queima no meio da mesa. |
| Emotes fixos e silenciar | Hearthstone | Só seis frases prontas, sem chat livre; qualquer um silencia o oponente em dois cliques. |
| Atalhos | MTG Arena | Espaço passa, Z desfaz, botão direito amplia a carta, Tab percorre o chat. |
| Rever partidas | DuelVoyager (One Piece) | Partidas gravadas para rever, além de tapetes personalizados. |
| Estatísticas | Pixelborn (Lorcana) | Acompanhamento de estatísticas, comunicação bem limitada, regras checadas pelo programa. |

---

## 3. Propostas

Em ordem de prioridade. **P1** é o que mais tira cliques; **P2** melhora a leitura da partida; **P3** é para depois.

### P1. Fluxo da prioridade

**1. Passar automático quando não há jogada.** Se a única jogada legal é "passar" e não há escolha pendente, a mesa passa sozinha depois da animação.

- Fica no cliente (um hook `usePasseAutomatico` em `Mesa.jsx`), não no motor.
- **No online, isso revela que você não tem Reação.** Para esconder, espere um tempo aleatório de 0,6 a 1,8 s antes de passar. Contra o bot e no mesmo aparelho, passe na hora.

**2. Três modos de parada**, escolhidos no menu ⚙ e com um botão rápido no painel:

| Modo | Quando a mesa para para você |
|---|---|
| **Automático** (padrão) | Só quando você tem jogada |
| **Atento** | Também em toda jogada do oponente, mesmo sem resposta (para quem quer acompanhar tudo) |
| **Controle total** | Sempre que você recebe prioridade |

- **Segurar Ctrl:** vira Controle total só enquanto segura.
- **Ctrl+Shift:** liga Controle total até o fim do turno, com um selo visível "Controle total" no painel.

**3. Passar até…** Dois botões novos, abaixo de "Passar prioridade":

- **Passar até haver resposta (Enter):** passa toda prioridade até o oponente colocar algo na pilha, aparecer uma escolha para você ou começar o seu turno.
- **Encerrar turno (Shift+Enter):** passa tudo até o começo do próximo turno do oponente (se é o seu turno) ou do seu (se é o dele). Só para em escolhas obrigatórias (DROPs, limite de mão, alvos). Mostra um selo "Passando até o fim do turno · Esc cancela".

**4. Botão de passar acende** quando você não tem mais nenhuma jogada além de passar: brilho dourado e o texto "Nada mais a fazer".

**5. Repetir escolha de DROPs.** Na escolha do turno, o botão "Mesma escolha do turno passado" vem primeiro. No menu ⚙, a opção "Escolher DROPs sozinho" repete a última escolha sem perguntar enquanto ela for possível; quando não for, pergunta.

**6. Pagamento rápido.** Na folha da carta, o primeiro botão paga do jeito que o motor escolheria ("Jogar · pagar automático"). A escolha das cores aparece num segundo botão, "Escolher DROPs…", ou com Shift+clique. Hoje a escolha das cores sempre abre.

**7. Gatilhos na mesma ordem.** Quando os gatilhos simultâneos são iguais (mesma carta, mesmo efeito), a ordem não muda nada: o motor pode ordenar sem perguntar. Isso precisa de uma função `ordemImporta` no motor, coberta por teste.

### P1. Atalhos de teclado

| Tecla | Ação |
|---|---|
| Espaço | Passar prioridade |
| Enter | Passar até haver resposta |
| Shift+Enter | Encerrar turno |
| Ctrl (segurar) / Ctrl+Shift | Controle total (momentâneo / até o fim do turno) |
| A | Atacar |
| H | Habilidade do Alter Ego |
| Z ou Ctrl+Z | Desfazer |
| 1–9 | Escolher a opção N na escolha pendente ou na folha |
| ← → | Percorrer as cartas da mão; Enter abre a carta selecionada |
| R | Abrir ou recolher o registro |
| M | Som liga/desliga |
| Esc | Fechar folha ou janela; cancelar "passar até" |
| ? | Mostrar a lista de atalhos |

- **Dicas nos botões:** cada botão mostra sua tecla num selo pequeno (`Espaço`, `A`), com opção no ⚙ para esconder.
- Atalhos desligados enquanto o foco está num campo de texto e durante animação. Esc e "Pular animação" sempre funcionam.
- Tudo num só arquivo, `web/src/atalhos.js`, para mudar as teclas depois.

### P1. Registro recolhível e mais legível

- **Recolhido por padrão** no painel: mostra só as 3 últimas linhas, com uma seta para abrir. O estado fica salvo em `localStorage`. R alterna.
- **Separado por turno:** um cabeçalho "Turno 7 · Você" a cada turno, e os turnos antigos ficam fechados.
- **Cor e ícone por jogador e por tipo:** jogada, dano, compra, anexo.
- **Nomes de carta com prévia:** passar o mouse mostra a carta, no celular é tocar. Use os eventos estruturados da Etapa 1 do plano visual, em vez de procurar nomes no texto.
- **Filtro:** Tudo · Jogadas · Dano.
- A janela grande do registro continua, com todos os turnos (sem o corte de 60 linhas) e o mesmo filtro.

### P2. Acompanhar a partida

**8. Mostrar a jogada do oponente.** Quando o oponente joga uma carta ou usa uma habilidade, ela aparece grande do lado dele por cerca de 1,5 s, depois vai para a pilha. Passar o mouse mantém ela aberta. No menu ⚙: Sempre · Só no online · Nunca.

**9. Prévia do dano.** Com o mouse sobre "Atacar", mostra "Ataque 7 − defensivas 3 − DEF 0 = 4 de dano".

- O motor calcula numa cópia do estado (`previaDano(s, j)`), sem mudar nada. Teste comparando com o dano de verdade.
- Usa só o que está na mesa; avisa "o oponente ainda pode responder".

**10. Pavio do relógio online.** Faltando 20 s no relógio de quem decide, uma barra queima na faixa do meio. Sem relógio, nada muda.

**11. Fim de partida com resumo.** Turnos, dano causado por cada um, cartas jogadas, a carta que mais causou dano. Botões:

- **Revanche:** mesmos decks; no online, os dois precisam aceitar.
- **Trocar decks e jogar de novo.**
- **Rever a partida.**

**12. Rever partida.** O motor é determinístico, então a partida gravada (semente + jogadas) pode ser reconstruída passo a passo.

- **Controles:** ⏮ ◀ ▶ ⏭, velocidade, escolher a visão de cada jogador ou de todos.
- **Abrir:** pelo fim da partida, ou carregando um arquivo de `partidas/`.
- Útil para você estudar partidas e para ver o que o bot fez.

**13. Laboratório (modo de teste).** Pensado para você, que desenha o jogo:

- montar a mão inicial e o topo do deck;
- pôr cartas direto em campo;
- jogar os dois lados.

Usa o motor normal, só com um estado inicial montado. As partidas do laboratório não entram no treino do bot.

### P2. Online

**14. Frases rápidas, sem chat livre**, no estilo do Hearthstone:

- **Frases:** "Olá!", "Boa jogada", "Obrigado", "Hmm…", "Ops", "Boa partida".
- **Onde aparecem:** um balão perto do Alter Ego de quem mandou, por 2 s.
- **Limites:** no máximo 3 a cada 10 s.
- **Silenciar:** botão "Silenciar oponente" e a opção "Sempre silenciar" no ⚙.

**15. Desfazer online com permissão.** Pedir para desfazer manda um pedido; o oponente aceita ou recusa. Só vale para a última jogada e só se nada foi revelado depois.

### P2. Menu de configurações ⚙

Um lugar só, salvo em `localStorage`:

- Parada: Automático / Atento / Controle total
- Animações: Normal / Rápidas / Desligadas
- Som: volume (0–100) e liga/desliga
- Mostrar jogada do oponente: Sempre / Só online / Nunca
- Escolher DROPs sozinho (sim/não)
- Dicas de atalho nos botões (sim/não)
- Sempre silenciar frases do oponente (sim/não)
- Tapete (abre a escolha que já existe)
- Velocidade do bot: Normal / Rápido

### P3. Depois

- Espectador por link (visão pública, sem mãos).
- Estatísticas por deck e por Alter Ego: vitórias, partidas, duração média.
- Gráfico da Vida ao longo da partida, no resumo.
- Tutorial interativo e dicas na primeira partida ("Você pode responder com uma Reação agora").
- No celular: segurar para ampliar e botões de passar maiores.

---

## 4. Etapas para o Claude Code

Faça nesta ordem. Rode `npm test` ao fim de cada etapa e pare para mostrar antes de seguir.

1. **Configurações e atalhos:** menu ⚙ (`web/src/Config.jsx`, `config.js`), `atalhos.js`, selos de tecla nos botões e a janela "?".
2. **Fluxo da prioridade:** passar automático (com atraso aleatório no online), os três modos de parada, Ctrl / Ctrl+Shift, "Passar até haver resposta", "Encerrar turno" e o botão que acende. Testes do hook com visões falsas.
3. **Menos perguntas:** repetir DROPs, pagamento rápido, ordem automática de gatilhos iguais (motor + teste).
4. **Registro:** recolhível, por turno, com cores, prévia de carta e filtro.
5. **Leitura da mesa:** jogada do oponente em destaque, prévia do dano (motor + teste), pavio do relógio.
6. **Fim de partida:** resumo, revanche e rever partida.
7. **Online:** frases rápidas com silenciar; desfazer com permissão.
8. **Laboratório.**

## 5. Para o autor decidir

1. **Passar automático no online** vem ligado por padrão? (Recomendado: sim, com o atraso aleatório.)
2. **Frases rápidas no online:** quer? Se sim, quais frases?
3. **Laboratório:** só para você (escondido atrás de uma opção) ou para todos?

## Fontes consultadas

- MTG Arena, atalhos e controle total: draftsim.com/mtg-arena-tips-and-trick, draftsim.com/mtg-arena-keyboard-shortcuts, mtgazone.com (guia de atalhos)
- Magic Online, paradas e "yield": mtgo.com/getting-started/getting-started-tips-tricks, mtgo.com/en/mtgo/advanced
- Yu-Gi-Oh, modos de corrente: forum.duelistsunite.org/t/changing-all-chain-by-accident/11761
- Hearthstone, emotes e relógio: hearthstone.wiki.gg/wiki/Squelch, hearthstone.wiki.gg/wiki/Gameplay
- DuelVoyager: alternativeto.net/software/duelvoyager/about
- Pixelborn: goonhammer.com/mikey-mouse-club-4-pixelborn
