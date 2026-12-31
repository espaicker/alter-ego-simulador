# Regras a definir

O provisório é o que o motor usa hoje. **Não é regra do jogo** até o autor confirmar.

## Já usadas pelo motor
| Nº | Pergunta | Provisório |
|---|---|---|
| P1 | O oponente vê como você dividiu seus 10 DROPs? | Não |
| P2 | Alter Ego desativado se defende normalmente? | Sim |
| P3 | A Vida pode passar do valor inicial? | Sim |
| P4 | Habilidade lenta pode ser usada no meio do seu combate, depois da declaração? | Sim |
| P5 | Carta cancelada vai para o descarte? (fora Sinal de Alerta, que manda ao topo) | Sim |

## Em espera: multijogador (3 ou 4 jogadores)
**Em espera desde 23/12/2026, por decisão do autor:** o simulador ainda não tem estrutura para mais de 2 jogadores. As perguntas ficam guardadas para depois.

O motor hoje é só de 2 jogadores. Já respondido: o atacante escolhe quem atacar, e o ideal é até 4 jogadores (B5). Falta saber:

| Nº | Pergunta |
|---|---|
| M1 | Ordem dos turnos: em sentido horário a partir de quem começa? O dado é rolado entre todos, e quem tira o maior escolhe quem começa? |
| M2 | Primeiro turno: só quem começa pula a compra e não ataca, ou todos fazem isso na primeira rodada? |
| M3 | Respostas: quando alguém joga uma carta, todos os outros podem responder? Em que ordem recebem a prioridade (a partir do jogador seguinte, em sentido horário)? |
| M4 | Combate: só o jogador atacado pode jogar Reações defensivas, ou os outros também podem ajudar ou atrapalhar? |
| M5 | Quem chega a 0 de Vida sai da partida? A partida segue até sobrar um? O que acontece com as cartas dele em campo e com os efeitos dele que estão na pilha? |
| M6 | Textos que dizem "o oponente" ou "rival" (ex.: Extorção, Punir, Ursa Maior): quem joga escolhe qual oponente? E "cada oponente" / "todos os jogadores" afeta todos? |
| M7 | Existe partida em times (2 contra 2), ou só todos contra todos? |
| M8 | Vida inicial, mulligan e quantidade de DROPs mudam com mais jogadores? |

## Respondidas pelo autor em 19/12/2026
| Nº | Resposta | Como o motor faz |
|---|---|---|
| B1 | Não há limite de anexadas nem de Táticas. | Sem limite. |
| B2 | Tática - Superior: só uma com o mesmo nome sob o seu controle, como permanente lendária no Magic. | Se entrar a segunda, você escolhe qual fica; a outra vai para o descarte. |
| B3 | Fenrir: uma vez por turno, em qualquer turno. | Habilidade rápida, uma vez por turno. |
| B5 | O atacante escolhe quem atacar. Não há máximo de jogadores, mas o ideal é até 4. | Ainda não: o motor é de 2 jogadores. Multijogador fica para depois das partidas online. |
| C1 | O efeito só vale no turno em que a carta foi anexada. O ponto fica na carta até ela sair do campo. Se sair e voltar, é outro objeto: começa do atributo base. | Parasita Voraz, Campo de Força, Receptáculo Amaldiçoado, Manto do Caçador. |
| C2 | Pode escolher a própria carta. | Carga Seletiva, Tensão Alternada. |
| C3 | Quando diz "oponente", é o oponente quem escolhe a carta da própria mão. (resposta enviada na linha C4) | Extorção, Punir Ganância. |
| C5 | Crematório precisa de alvo válido para ser jogada. | Sem Tática - Básica em campo, não aparece como jogada. |
| C6 | Exumar é opcional, vale em qualquer turno e em qualquer momento em que a carta for descartada. A palavra-chave não usa a pilha; a carta jogada usa e pode ser respondida. | A pergunta aparece logo depois do descarte, mesmo no meio de outro efeito. |
| C7 | Fenrir precisa de 3 ou mais cartas no descarte. | Quem usa escolhe as três (REGRAS 11). |
| C8 | Reativar vale para Tática, Alter Ego e DROPs em campo. | Formação da Trincheira, Flecha Alternativa, Serenidade do Predador, Reerguer, Manto do Caçador. |
| C9 | Torre Bélica e Neutralizar o Alvo: a carta reduzida é jogada logo depois da resolução. Otimizar Recursos: vale para a primeira carta que cumprir o requisito. | Ao resolver, você pode jogar na hora uma carta da mão com o custo reduzido; se não jogar, a redução se perde. |
| C10 | Reforço perene desanexa no final do turno mesmo sem atacar. | Igual. |
| C11 | Sexto Sentido: a escolhida que não for jogada volta embaralhada no deck. | Igual. |
| C13 | Ursa Maior: a carta é escolhida depois do descarte; o texto resolve na ordem em que está escrito. | Pode pegar uma das três descartadas. |
| C4 | Espreita Ofídica: "custo 2 ou menor" vale para a Ação - Ofensiva e para a Ação - Defensiva. | Igual. |
| C8b | Ordem do Caçador precisa dos 3 alvos. Os DROPs desativados para pagá-la já podem ser alvos. | Só aparece como jogada se houver 3 desativadas contando os DROPs do custo. Os alvos são escolhidos na resolução, um de cada vez. |
| C12 | Retomar: a carta é escolhida ao jogar Retomar e é jogada na resolução. Usar "exceto por Retomar" por enquanto. | A correção está em `data/correcoes.json`. A carta é jogada de graça na hora, como no Exumar. |

Leituras usadas sem pergunta, por não haver outra possível:
- "Carta em campo" que vai para a mão, o deck ou o descarte (Atração Magnética, Resetar ao Padrão, Explosão Temporal, Planejar Emboscada) só pode ser Tática: DROP e Alter Ego não vão para essas zonas.
- Marcado em Brasa não diz "por efeitos": vale também para a compra da etapa de compra.
- Investida Feroz, Persistência da Carpa e Ruptura anexam direto, sem pilha; "Ao anexar" dessas cartas dispara normalmente. Investida só pode pegar cartas que se anexam (ofensivas e defensivas).
- Carta jogada "logo depois" (Torre Bélica, Neutralizar o Alvo, Sexto Sentido) segue a velocidade do próprio tipo: Ação só no seu turno com a pilha vazia; Reação a qualquer momento.
- Os pontos de C1 (Parasita, Campo de Força, Receptáculo, Manto) entram na hora, sem pilha. O "Fenrir ganhará 1 Ponto de Vida" entra na pilha, como os outros "toda vez que" de Alter Ego (Spark).
- Troca Equivalente faz cada jogador descartar ao resolver; o descarte do oponente não dispara Exumar dele, porque não foi efeito dele.
- Retomar e Ordem do Caçador: a carta jogada por Retomar sai na hora, sem olhar a velocidade do tipo dela (como no Exumar, "vai ser jogada"). Ordem do Caçador escolhe os 3 alvos na resolução, já que os DROPs do custo só ficam desativados depois de pagar; o resultado é o mesmo.

---

# Dúvidas de interações (levantadas em 21/12/2026, respondidas em 23/12/2026)

## Respondidas pelo autor
| Nº | Resposta | Como o motor faz |
|---|---|---|
| E3 | Quando várias cartas com Exumar são descartadas de uma vez (Ursa Maior), quem fez o descarte escolhe a ordem em que elas entram na pilha. | Pergunta qual carta entra agora; a última a entrar resolve primeiro. "Nenhuma" recusa as que sobraram. |
| E10 | Garganta do Diabo: se cair uma carta com Exumar, ela resolve primeiro; depois o efeito da Garganta termina, e os gatilhos acontecem normalmente. Vale para qualquer efeito que descarte do topo no meio do texto. | O efeito interrompido volta para a pilha, por baixo da carta exumada, e continua de onde parou. Ninguém pode mirar no efeito interrompido. |
| A6 | Combate: declaração (vira o Alter Ego) → "Ao atacar" → dano + limpeza. Ninguém responde ao dano nem à limpeza. Um efeito "no final do ataque" entra na pilha com a carta ainda anexada; resolve, e só então a carta desanexa. Nesse meio-tempo, a carta não pode ser alvo (não dá para devolvê-la à mão). | Igual. As habilidades na pilha podem ser respondidas; as cartas que vão desanexar não são alvo válido. |
| M1–M8 | Multijogador em espera. | Só 2 jogadores. |

**Todas as outras perguntas de 21/12 que tinham uma resposta em "Motor hoje" foram confirmadas pelo autor: o motor já faz o certo.** Isso inclui E1, E2, E4 a E9, E11, E12, A1 (o atacante escolhe a ordem), A4, A5, A7, A9, A10, D1 a D4, R1 (Especiais = Ação e Reação - Especial), R4, R5, B1, B2, B3, B4, T1 a T6, H1 a H5 e X1 a X7.

## Respondidas em 24/12/2026
| Nº | Resposta | Como o motor faz |
|---|---|---|
| A2 | Ações - Ofensivas são anexadas na fase principal, antes ou depois do ataque. Anexada depois do ataque, desanexa no fim do próximo ataque (ainda neste turno ou no próximo). | Já fazia assim. Teste novo. |
| A3 | Reação - Ofensiva: em qualquer momento com prioridade (durante o ataque, no turno do oponente, depois da declaração e antes do dano, em resposta a outra Reação - Ofensiva). | Já fazia assim. Teste novo. |
| A8 | Hostilidade Superior usada no meio do combate vale para o combate atual: a fase de combate não terminou, então o "próximo" ainda é este. | Já fazia assim. Teste novo. |
| D5 | Reação - Defensiva pode ser usada a qualquer momento, inclusive fora de combate. | Já fazia assim. Teste novo. |
| R1b | O aumento da Nebula vale para cartas com Improvisar. | Já fazia assim. Teste novo. |
| R2 | Reduções que valem para a mesma carta se somam. | Já fazia assim. Teste novo. |
| R3 | Carta com Improvisar cancelada volta para o descarte. | Já fazia assim. Teste novo. |
| H1 (correção) | "Uma vez durante o turno" / "uma vez no turno" é habilidade rápida (vale nos dois turnos). "Uma vez durante o seu turno" é lenta. | **Mudou:** a 1ª habilidade do Burnout e a da Dra. Nebula agora são rápidas. A 2ª do Burnout continua lenta. |
| Pagamento | Habilidades de Alter Ego e de Tática se pagam com DROPs de qualquer cor, e o jogador escolhe quais. | **Mudou:** quando há mais de um jeito de pagar (habilidade, Transpor, gatilho com custo), a jogada vem com a escolha das cores ("pagando 1 Azul"). Sem escolha, o motor paga com a cor que tem mais DROPs ativos. O bot evita pagar com a cor que trava uma carta da mão. |
| K1 | Ainda não existem decks iniciais oficiais. | — |
| K2 | Pode sugerir um deck por Alter Ego, pela estratégia de cada um. | Propostas em `sim/decks-iniciais.js` e `docs/DECKS-INICIAIS.md`. |

## Respondidas em 28/12/2026
Decisão do autor: a palavra "alvo" sai do texto das cartas, para facilitar a leitura, e isso conta como mudança de jogo.

| Nº | Resposta | Como o motor faz |
|---|---|---|
| V1 | A carta precisa de um alvo para ser jogada; sem a palavra, isso fica implícito. Tudo pode ser alvo (carta anexada, jogador, Alter Ego, DROP, Tática, carta no descarte ou no deck, habilidade na pilha): o que limita é o texto da carta. Silêncio, "a habilidade de um Alter Ego", mira uma habilidade que está na pilha, do seu Alter Ego ou do de um oponente. | Já faz assim: o alvo é escolhido ao jogar, e sem alvo válido a carta não pode ser jogada. Silêncio já aceita os dois lados. |
| V2 | O alvo muda com a frase. "O seu Alter Ego" é só o que você controla; "de um jogador" é qualquer jogador; "de um oponente" é só de um oponente. | **Mudou em 29/12/2026:** Spark, Arame Farpado, Bola de Fogo, Corrosão, Crematório, Reação em Cadeia, Senda da Navalha, Sinal de Alerta e Veneno Carmesim miram só o oponente. Senda da Navalha escolhe a carta anexada já ao ser jogada. |
| V3 | Resetar ao Padrão ("uma carta em campo ou anexada ao Alter Ego de um oponente"): a carta em campo pode ser sua ou de um oponente. O "de um oponente" vale só para a carta anexada. | **Mudou em 29/12/2026:** Tática dos dois lados; carta anexada, só do oponente. |

## Em aberto desde 29/12/2026
Dúvidas dos textos novos. O provisório é o que o motor usa hoje.

| Nº | Pergunta | Provisório |
|---|---|---|
| V4 | Burnout: "jogar uma das cartas descartadas pagando o seu custo **até o final do turno**". A carta pode ser jogada a qualquer momento até o turno acabar? No turno do oponente, uma Ação descartada pode ser jogada? | Fica liberada no descarte até o fim do turno, e só uma das duas. Segue o tempo do tipo dela: Ação só no seu turno com a pilha vazia; Reação a qualquer momento. |
| V5 | Otimizar Recursos perdeu o "durante este turno". A redução espera até a próxima Ação Amarela, mesmo em outro turno? | Sim, espera. |
| V6 | Ordem do Caçador ("Ative 3 cartas que estejam no seu campo") e Reativar perderam a palavra "desativadas". Ordem do Caçador ainda precisa de 3 cartas desativadas para ser jogada? | Sim, como na C8b. |
| V7 | Planejar Emboscada, Imprevisto, Descarte de Amostras e Liberdade Condicional escolhem a carta só na resolução. Pela V1 toda carta precisa de um alvo: elas devem escolher já ao serem jogadas, e não poder ser jogadas sem ter o que escolher? | Continuam escolhendo na resolução. |
