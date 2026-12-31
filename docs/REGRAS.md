# Regras do Alter Ego

Compilado das explicações do autor, das cartas impressas, da validação de decks do site e do protótipo "Como jogar".
O que não está aqui não está definido: veja `PERGUNTAS.md`.

## 1. Deck
- 1 Alter Ego, fora do deck, com duas cores, Vida, Ataque e Defesa.
- Deck principal: exatamente 50 cartas, só das cores do Alter Ego.
- Sideboard: até 15 cartas.
- Máximo de 4 cópias por carta, somando deck e sideboard.
- DROPs: o jogador tem 20 disponíveis, 10 de cada cor do Alter Ego. Antes de cada partida, escolhe 10 deles para o baralho de DROPs, na divisão que quiser.
- A divisão limita o que dá para pagar. Burnout com Tributo Vital (vermelha, custo 7) precisa de pelo menos 7 vermelhos, sobrando 3 verdes. Com 8/2, cartas verdes de custo 3 ou mais não podem ser pagas.

| Alter Ego | Cores | Vida | Ataque | Defesa |
|---|---|---|---|---|
| Burnout | Vermelho / Verde | 40 | 5 | 0 |
| Fenrir | Verde / Roxo | 34 | 4 | 1 |
| Spark | Azul / Vermelho | 36 | 3 | 1 |
| Kimera | Amarelo / Azul | 36 | 3 | 1 |
| Dra. Nebula | Roxo / Amarelo | 32 | 2 | 2 |

## 2. Campo
- Alter Ego no centro; DROPs embaixo dele.
- Baralho de DROPs à esquerda; baralho de compra à direita; descarte abaixo do baralho de compra.
- Táticas ficam no campo, ao lado do Alter Ego.
- Cartas anexadas ficam por baixo do Alter Ego, com só a faixa de atributos visível.

## 3. Custos
- Paga-se desativando DROPs da cor da carta.
- Transpor: qualquer cor de DROP serve.
- Habilidades de Alter Ego e de Tática, e gatilhos com custo (como o "Ao atacar" do Spark), se pagam com DROPs de qualquer cor.
- Quando a cor é livre e há mais de um jeito de pagar, o jogador escolhe quais DROPs desativa. (Autor, 24/12/2026.)
- Reduções que valem para a mesma carta se somam (Otimizar Recursos + Neutralizar o Alvo, por exemplo). (Autor, 24/12/2026.)
- O aumento da Dra. Nebula nas Especiais vale também para as jogadas com Improvisar. (Autor, 24/12/2026.)
- Há efeitos que reduzem ou aumentam o custo em DROPs. Um custo reduzido pode chegar a 0, mas nunca fica negativo.

## 4. Tipos de carta
| Tipo | Subtipo | Para onde vai |
|---|---|---|
| Ação | ofensiva | Anexa; soma ataque |
| Ação | defensiva | Anexa; soma defesa (resistência) |
| Ação | auxiliar, especial | Sem atributo; resolve e vai para o descarte |
| Reação | ofensiva, defensiva | Tem atributo. A defensiva pode ser anexada |
| Reação | auxiliar, especial | Sem atributo; resolve e vai para o descarte |
| Tática | básico, superior | Fica no campo |

- Não há limite de cartas anexadas nem de Táticas em campo.
- Tática - Superior: só uma com o mesmo nome sob o seu controle (como permanente lendária no Magic). Se entrar a segunda, o dono escolhe qual fica; a outra vai para o descarte.
- Carta que sai do campo (anexada ou Tática) e volta é outro objeto: começa do atributo base, sem os pontos que tinha ganhado.

## 5. Velocidade e pilha
- A pilha funciona como a do Magic: o último efeito a entrar resolve primeiro.
- Ação: só no seu turno, com a pilha vazia. Pode ser respondida por habilidades e por Reações.
- Reação: em qualquer turno. Responde a qualquer coisa na pilha.
  - Reação - Ofensiva: em qualquer momento em que houver prioridade: durante o ataque (depois da declaração e antes do dano), no turno do oponente, em resposta a outra Reação - Ofensiva. Fica anexada até o fim do seu próximo ataque. (Autor, 24/12/2026.)
  - Reação - Defensiva: em qualquer momento, inclusive fora de combate, para deixar uma defesa pronta. (Autor, 24/12/2026.)
- Ação - Ofensiva: anexada na fase principal, antes ou depois do ataque. Se for anexada depois do ataque, desanexa no fim do próximo ataque, que pode ser ainda neste turno (Kimera, Armadilha) ou no seu próximo turno. (Autor, 24/12/2026.)
- Habilidade rápida: a que diz "todos os turnos", "em qualquer turno", "uma vez durante o turno" ou "uma vez no turno" (Fenrir, as duas do Burnout, a 1ª da Dra. Nebula, Garganta do Diabo, Lucro de Ativos, Serenidade do Predador, Expansão Voltaica, Sentido Rapina, Liberdade Condicional). Pode ser usada no turno do oponente e responde também a Reações.
- Habilidade lenta: todas as outras, como "durante o seu turno" (Segundo Sol, Sétima Lua Cheia, Hostilidade Superior, Reerguer, Descarte de Amostras). Só no seu turno.
- "Ao atacar, uma vez durante o seu turno" (Spark, Kimera): só um ataque por turno pode usar o efeito. Se recusar num ataque, pode usar no seguinte.
- "Até o final do próximo Combate" (Hostilidade Superior), usado no meio de um combate, vale para esse combate: a fase de combate ainda não terminou, então o "próximo" ainda é o atual. (Autor, 24/12/2026.)
- "Ao atacar" e gatilhos parecidos só existem naquela janela.
- Uma carta de anexar pode ser cancelada antes de anexar. Se a carta que cancela permitir, dá para cancelar a própria carta.
- Auxiliares e especiais seguem a velocidade do seu tipo.
- Efeitos disparados também entram na pilha e podem ser respondidos.
- Vários efeitos do mesmo jogador disparados ao mesmo tempo (ex.: "Ao atacar" da Kimera e do Disparo Sequenciado): quem os controla escolhe a ordem em que resolvem. Os do jogador do turno entram na pilha antes dos do oponente. (Correção de 21/12/2026; antes, o último anexado resolvia primeiro.)
- Silêncio anula apenas habilidade de Alter Ego que está na pilha. Não desliga o Alter Ego.

| Gatilho | Quando entra na pilha |
|---|---|
| Ao anexar | Quando a carta é anexada |
| Ao atacar | Quando o combate é declarado, não ao anexar |
| No final do combate/ataque | Na limpeza, depois do dano, com a carta ainda anexada. Ela só desanexa depois que o efeito resolve |
| Ao ser destruído | Quando a carta é destruída |
| Toda vez que... | Quando a condição acontece |

## 6. Combate
1. O atacante desativa (vira) o Alter Ego. Isso declara o combate.
2. Efeitos "Ao atacar" entram na pilha e resolvem, com respostas.
3. Ataque total = ataque do Alter Ego + ataque das ofensivas anexadas.
4. As defensivas anexadas recebem o dano primeiro. A última jogada é a primeira a sofrer, e o excedente passa para a anterior. A ordem não pode ser alterada.
5. Só o que sobrar das defensivas é reduzido pela defesa do Alter Ego.
6. Defensiva com resistência zero é destruída e vai para o descarte do dono.
7. O que ainda restar tira Vida do Alter Ego defensor.
8. No fim do combate, as ofensivas são desanexadas e vão para o descarte. Antes disso, os efeitos "no final do ataque" delas entram na pilha e resolvem com a carta ainda anexada.

Complementos:
- Se o Alter Ego não atacou, as ofensivas continuam anexadas até ele atacar.
- Defensivas ficam anexadas até a resistência acabar.
- O dano em defensivas é permanente: não regenera. Só sobe com efeitos de aumento.
- "Perder Pontos de Vida" por efeito não é dano de combate e não passa pelas defesas (leitura do protótipo: Arame Farpado e Ponto de Ignição tiram Vida direto).

### Exemplos para virar teste
- **Combate simples.** Spark (3) + Feixe Rápido (1) ataca Burnout (defesa 0) com Arame Farpado (resistência 1). Total 4: a Arame absorve 1 e é destruída; Burnout perde 3. Depois o efeito da Arame tira 2 de Vida do Spark ("de um oponente"). Feixe Rápido vai para o descarte.
- **Excedente.** Spark (3) ataca Burnout com Vitalidade Feroz (1, mais abaixo) e Olhos de Tigre (3). A Vitalidade absorve 1 e é destruída; a Olhos absorve 2 e fica com 1. Burnout não perde Vida.
- **Pilha.** Feixe Rápido anexado: "compre uma carta" entra na pilha. Burnout responde com Ponto de Ignição: Spark perde 1 primeiro. Depois a compra resolve e dispara a habilidade do Spark: o alvo perde 1.

## 7. Palavras-chave
- **Reativar:** ative uma carta desativada no seu campo: Tática, Alter Ego ou DROP.
- **Exumar:** se a carta foi descartada do topo do seu deck por efeito ou habilidade seus, você pode jogá-la sem pagar o custo. É opcional e vale em qualquer turno, no momento do descarte. A palavra-chave não usa a pilha; a carta jogada usa e pode ser respondida.
  - Várias cartas com Exumar descartadas de uma vez (Ursa Maior): quem fez o descarte escolhe a ordem em que entram na pilha. A última a entrar resolve primeiro.
  - Se a carta cair no meio de um efeito (Garganta do Diabo), a carta exumada resolve primeiro. Depois o efeito termina de onde parou, e os gatilhos acontecem normalmente.
- **Premeditar X:** compre X cartas; depois coloque X cartas da mão no topo ou no fundo do deck, em qualquer ordem.
- **Transpor:** o custo pode ser pago com qualquer cor de DROP.
- **Improvisar:** com a carta no descarte, pague o custo e realize o efeito; depois ela vai para o fundo do deck. Se for cancelada, volta para o descarte. (Autor, 24/12/2026.)
- **Reforçar X:** ao anexar, outra carta anexada ao seu Alter Ego ganha X no respectivo atributo.

## 8. Preparação da partida
1. Cada jogador escolhe seus 10 DROPs.
2. Cada jogador rola um D6. O maior resultado escolhe quem começa: ele mesmo ou o oponente.
3. Cada um compra 5 cartas.
4. Mulligan: escolha as cartas que não quer, coloque-as no fundo do deck, compre a mesma quantidade e embaralhe o deck.

## 9. Turno
1. **Preparação (Fase de Ativação).** DROPs, Alter Ego e Táticas desativados ficam ativos. Sem prioridade.
2. **Compra.** Compre 1 carta. Se o deck estiver vazio nesta etapa, você perde. Sem prioridade.
3. **DROPs.** Escolha até 2 do baralho de DROPs, em qualquer combinação de cores. Sem prioridade.
4. **Principal.** Jogue livremente. O combate acontece aqui dentro, quantas vezes o Alter Ego estiver ativo para atacar.
5. **Etapa Final.** Começa quando o jogador do turno passa. Descarte até ficar com 10 cartas na mão. Efeitos "até o final do turno" acabam.

Primeiro turno: quem começa pula a etapa de compra e não ataca, mas já coloca DROPs. O segundo jogador compra normalmente.

### Combate, passo a passo
1. **Declaração:** vire o Alter Ego.
2. **Ataque:** os efeitos "Ao atacar" entram na pilha.
3. **Resolução:** efeitos e habilidades resolvem, com prioridade passando entre os jogadores.
4. **Dano:** todo o dano é aplicado de uma vez.
5. **Limpeza:** acontece junto com o dano, tudo de uma vez: defensivas com resistência zero são destruídas e a Vida é conferida. Ninguém pode responder ao dano nem à limpeza.
6. Os efeitos "Ao ser destruído" e "no final do ataque" entram na pilha. As cartas com "no final do ataque" ainda estão anexadas: o efeito resolve (e pode ser respondido), e só então elas desanexam. Até desanexar, elas não podem ser alvo (não dá para devolvê-las à mão, por exemplo). (Autor, 23/12/2026.)

Depois, o jogo volta para a fase principal.

## 10. Fim da partida
- Alter Ego com Vida zero ou menos: derrota.
- Deck vazio na sua etapa de compra: derrota. Esvaziar o deck antes disso, ou não ter o que comprar por efeito, não faz perder. Esvaziar o deck do oponente é uma estratégia prevista.

## Multijogador
- Não há máximo de jogadores; o ideal é até 4.
- No combate, o atacante escolhe qual jogador atacar.

## 11. Decisões e contas
- Toda escolha que uma carta pede (alvo, qual carta, qual defensiva) é de quem jogou a carta. Exceção: quando o texto manda o oponente descartar ou pôr no fundo uma carta da própria mão, o oponente escolhe qual.
- O texto da carta resolve na ordem em que está escrito.
- As cartas não usam mais a palavra "alvo": quando o texto pede uma carta, um jogador, um Alter Ego, um DROP ou uma habilidade, o alvo fica implícito. Tudo pode ser alvo; o que limita é a frase. "O seu Alter Ego" é só o que você controla, "de um oponente" é só de um oponente e "de um jogador" ou "um Alter Ego" é qualquer um, inclusive o seu. (Autor, 28/12/2026.)
- Uma carta com alvo só pode ser jogada se houver alvo válido, e precisa de todos os alvos que pede (Ordem do Caçador: 3). Os DROPs desativados para pagar a carta já contam como desativados.
- "Enquanto estiver anexado, até o final desse turno, toda vez que...": só vale no turno em que a carta foi anexada; o ponto ganho fica na carta enquanto ela estiver no campo.
- "A sua próxima carta ... terá o custo reduzido" (Torre Bélica, Neutralizar o Alvo): a carta reduzida é jogada logo depois da resolução. Otimizar Recursos vale para a primeira carta que cumprir o requisito; o prazo está em aberto (V5).
- Divisões sempre arredondam para baixo.
- Carta que não fica anexada nem em campo só vai para o descarte depois de o efeito dela terminar de resolver.
- "Um jogador" (antes "jogador alvo", como em Extorção): quem jogou a carta escolhe o jogador, e esse jogador descarta.
- Reforço perene: não pode ser jogado se você já tem outro anexado.
- Medida Restritiva: mira um DROP ativo de qualquer jogador. O DROP que paga a carta não serve de alvo.
- Investida Feroz: todas as cartas de ataque anexadas somam no ataque, inclusive as que ela anexou.
