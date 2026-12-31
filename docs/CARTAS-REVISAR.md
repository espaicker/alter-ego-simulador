# Cartas a revisar

## Como funciona
- `data/modelo_cartas.json` é cópia fiel do site. Atualize com `npm run cartas`.
- `data/correcoes.json` guarda o que está diferente nas imagens. O motor usa a imagem quando as duas versões discordam.
- O ideal é corrigir no site. Quando isso acontecer, `npm run cartas` avisa quais correções podem sair.

## Situação em 29/12/2026
Textos, números e imagens novos trazidos do site (95 cartas mudaram; 87 imagens). Falta no site e na carta impressa:
- **Retomar (REA-0009):** está escrito "exeto"; o certo é "exceto". O simulador já mostra a grafia certa (`data/correcoes.json`).
- **Reforçar** falta no campo `keywords` de Trilha de Expedição (ACD-0008) e Vitalidade Feroz (ACD-0012). O simulador completa.
- **Reforço perene (ACO-0020):** o texto diz "Reforço Perene anexada", e o nome da carta é "Reforço perene".

`npm run cartas -- --imagens` agora baixa também as imagens que mudaram, não só as que faltam.

## Situação em 18/12/2026
O site foi corrigido e virou a referência do simulador. Só sobrou uma coisa nos dados:
- Palavras-chave faltando no campo `keywords`: Premeditar em Expansão Voltaica (TAS-0003) e Reforçar em Trilha de Expedição (ACD-0008) e Vitalidade Feroz (ACD-0012). O texto está certo; o simulador completa o campo.
- Detalhes de grafia sem efeito no jogo: "Reforço perene" e "Sétima Lua Cheia".

## Imagens
Corrigidas para a impressão pelo autor em 18/12/2026.

## Combinação infinita
**Serenidade do Predador: resolvido.** O efeito novo não deixa ativar outra Serenidade do Predador, então ela não reativa a si mesma nem forma laço com outra cópia.

**Retomar (REA-0009): resolvido; o site já diz "exceto por Retomar" desde 29/12/2026 (com erro de grafia).** Texto antigo: "Escolha uma carta alvo de custo 2 ou menor em seu descarte e jogue-a sem pagar o seu custo."
Com duas cópias: a primeira resolve e joga a segunda do descarte; depois vai para o descarte; a segunda resolve e joga a primeira de volta, e assim por diante, sem custo.
Hoje o laço não dá vantagem, mas qualquer carta futura que dispare "toda vez que você jogar uma carta" o torna infinito. Correção sugerida, no mesmo modelo de Segunda Chance: "exceto por Retomar".

## Efeitos: decididos
Todos estão em REGRAS.md, seção 11: escolhas são de quem joga a carta, divisões arredondam para baixo, custo mínimo 0, Investida Feroz soma tudo e "Permanência" era um nome antigo, já retirado.

## Etapa 3 (19/12/2026)
- `npm run cartas`: nenhuma diferença entre o site e a cópia local.
- 28 cartas e o Alter Ego Fenrir esperam as perguntas C1 a C13 de `PERGUNTAS.md`. Enquanto isso, ficam fora dos decks e a importação recusa deck que as use.
- Golpe Baixo (ACO-0002) mirava qualquer Ação - Defensiva; agora só a "anexada ao Alter Ego de um oponente", como diz o texto.
- 19/12/2026, depois das respostas: só Espreita Ofídica, Ordem do Caçador e Retomar continuam fora (ver `PERGUNTAS.md`, C4, C8b e C12b).
- Retomar (REA-0009): o autor aprovou "exceto por Retomar" (C12). Está em `data/correcoes.json` até ser levado ao site; depois disso, `npm run cartas` avisa que a correção pode sair.
