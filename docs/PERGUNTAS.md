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

## Em aberto: multijogador (3 ou 4 jogadores)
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
