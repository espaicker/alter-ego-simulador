/**
 * npm run relatorio -- [partidas por confronto] [bot]
 *   Joga todos os confrontos entre os decks de sim/decks.js (cada deck dos dois lados, metade das partidas
 *   em cada lado) e escreve relatorios/relatorio-<data>-<bot>.md com:
 *   - vitórias por confronto e por deck;
 *   - para cada carta: em quantas partidas foi jogada e quanto venceu quem a jogou.
 *   bot: inicial (padrão, rápido), aprendiz ou previsor (mais forte e mais lento).
 * Os números dependem do bot e dos decks de teste: servem para achar suspeitas, não para decidir sozinhos.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { jogar, BOTS } from "./rodar.js";
import { CARTAS } from "../engine/cartas.js";
import * as DECKS from "./decks.js";

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "–");
const dia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Joga os confrontos e devolve os números. aoAndar(feitas, total) para mostrar o progresso. */
export function levantar({ porConfronto = 20, bot = "inicial", decks = Object.keys(DECKS), aoAndar } = {}) {
  if (!BOTS[bot]) throw new Error(`Bot desconhecido: ${bot}. Há: ${Object.keys(BOTS).join(", ")}`);
  const pares = [];
  for (let a = 0; a < decks.length; a++) for (let b = a + 1; b < decks.length; b++) pares.push([decks[a], decks[b]]);
  const confrontos = {}, porDeck = {}, porCarta = {};
  const total = pares.length * porConfronto;
  let feitas = 0, semente = 1;
  for (const [a, b] of pares) {
    const c = (confrontos[`${a}|${b}`] = { a, b, vitoriasA: 0, vitoriasB: 0, empates: 0, interrompidas: 0, turnos: [] });
    for (let k = 0; k < porConfronto; k++, semente++) {
      const lados = k % 2 ? [b, a] : [a, b]; // metade das partidas com cada deck no lugar do jogador 1
      const { s, acoes, interrompida } = jogar(lados.map((x) => DECKS[x]), semente, [BOTS[bot](semente), BOTS[bot](semente + 1e6)]);
      aoAndar?.(++feitas, total);
      if (interrompida) { c.interrompidas++; continue; }
      const v = s.fim.vencedor;
      if (v === null) c.empates++;
      else if (lados[v] === a) c.vitoriasA++;
      else c.vitoriasB++;
      c.turnos.push(s.turno);
      for (const [j, nome] of lados.entries()) {
        const d = (porDeck[nome] ??= { partidas: 0, vitorias: 0 });
        d.partidas++; if (v === j) d.vitorias++;
      }
      // Cartas jogadas por cada lado nesta partida (uma vez por partida, mesmo jogando várias cópias).
      const jogadas = [new Set(), new Set()];
      for (const [j, acao] of acoes) if (acao.tipo === "jogar") jogadas[j].add(s.cartas[acao.carta].id);
      for (const j of [0, 1]) for (const id of jogadas[j]) {
        const x = (porCarta[id] ??= { partidas: 0, vitorias: 0, decks: new Set() });
        x.partidas++; if (v === j) x.vitorias++; x.decks.add(lados[j]);
      }
    }
  }
  return { bot, porConfronto, confrontos: Object.values(confrontos), porDeck, porCarta };
}

/** Texto do relatório, em Markdown. */
export function escrever({ bot, porConfronto, confrontos, porDeck, porCarta }, data = new Date()) {
  const nome = (k) => DECKS[k].nome ?? CARTAS.get(DECKS[k].alterEgoId)?.name ?? k;
  const linhas = [
    `# Relatório de partidas entre bots (${dia(data)})`,
    "",
    `Bot: **${bot}** nos dois lados. ${porConfronto} partidas por confronto, metade com cada deck começando como jogador 1.`,
    "Os números dependem do bot e dos decks de teste de `sim/decks.js`. Servem para levantar suspeitas, não para mudar carta sozinhos.",
    "",
    "## Decks",
    "",
    "| Deck | Partidas | Vitórias |",
    "|---|---:|---:|",
    ...Object.entries(porDeck).sort((x, y) => y[1].vitorias / y[1].partidas - x[1].vitorias / x[1].partidas)
      .map(([k, d]) => `| ${nome(k)} | ${d.partidas} | ${pct(d.vitorias, d.partidas)} |`),
    "",
    "## Confrontos",
    "",
    "| Deck A | Deck B | Vitórias de A | Empates | Interrompidas | Turnos (mediana) |",
    "|---|---|---:|---:|---:|---:|",
    ...confrontos.map((c) => {
      const t = [...c.turnos].sort((x, y) => x - y), jogadas = c.vitoriasA + c.vitoriasB + c.empates;
      return `| ${nome(c.a)} | ${nome(c.b)} | ${pct(c.vitoriasA, jogadas)} | ${c.empates} | ${c.interrompidas} | ${t[t.length >> 1] ?? "–"} |`;
    }),
    "",
    "## Cartas",
    "",
    "Partidas em que a carta foi jogada ao menos uma vez, e quanto venceu quem a jogou. Carta que nenhum deck de teste usa não aparece.",
    "",
    "| Carta | Nome | Decks | Partidas | Vitórias de quem jogou |",
    "|---|---|---|---:|---:|",
    ...Object.entries(porCarta).sort((x, y) => y[1].vitorias / y[1].partidas - x[1].vitorias / x[1].partidas || y[1].partidas - x[1].partidas)
      .map(([id, x]) => `| ${id} | ${CARTAS.get(id)?.name ?? "?"} | ${[...x.decks].map(nome).join(", ")} | ${x.partidas} | ${pct(x.vitorias, x.partidas)} |`),
    "",
  ];
  const fora = [...CARTAS.values()].filter((c) => !["Drop", "Alter Ego"].includes(c.type) && !porCarta[c.id]).map((c) => `${c.id} ${c.name}`);
  if (fora.length) linhas.push("## Cartas que não foram jogadas", "", `Nenhum deck de teste usou (ou o bot nunca jogou): ${fora.join("; ")}.`, "");
  return linhas.join("\n");
}

if (process.argv[1]?.endsWith("relatorio.js")) {
  const porConfronto = Number(process.argv[2] ?? 20), bot = process.argv[3] ?? "inicial";
  const inicio = Date.now();
  const dados = levantar({
    porConfronto, bot,
    aoAndar: (f, t) => { if (f % 20 === 0 || f === t) process.stdout.write(`\r${f}/${t} partidas`); },
  });
  const pasta = fileURLToPath(new URL("../relatorios/", import.meta.url));
  mkdirSync(pasta, { recursive: true });
  const arquivo = `${pasta}relatorio-${dia()}-${bot}.md`;
  writeFileSync(arquivo, escrever(dados));
  console.log(`\nRelatório em ${arquivo} (${Math.round((Date.now() - inicio) / 1000)} s).`);
}
