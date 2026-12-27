/**
 * npm run sim -- [partidas] [botDoJ1] [botDoJ2] [deckDoJ1] [deckDoJ2]
 *   bots: aleatorio, inicial, aprendiz, previsor (simula jogadas à frente; mais lento)      decks: os nomes de sim/decks.js (BURNOUT, SPARK, KIMERA...)
 */
import { criarPartida, jogadasLegais, aplicar } from "../engine/jogo.js";
import { novoRegistro, anotar, encerrar } from "../engine/registro.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { criarAprendiz, carregarPesos } from "../bots/aprendiz.js";
import { PESOS_INICIAIS } from "../bots/pesos-iniciais.js";
import { criarPrevisor } from "../bots/previsor.js";
import * as DECKS from "./decks.js";

/**
 * Joga uma partida entre bots. Um turno com jogadas demais é laço (erro). Uma partida que passa de
 * `maxTurnos` turnos não é erro: é interrompida (s.fim fica null). Acontece, por exemplo, entre dois bots
 * aleatórios com Fenrir, que devolve cartas ao deck e ganha Vida todo turno.
 */
export function jogar(decks, semente, bots, aCada, pessoas = [false, false], { maxTurnos = 300, maxPorTurno = 5000 } = {}) {
  let s = criarPartida(decks, semente);
  const registro = novoRegistro(decks, semente, pessoas);
  let turno = -1, noTurno = 0;
  while (!s.fim) {
    if (s.turno !== turno) { turno = s.turno; noTurno = 0; }
    if (++noTurno > maxPorTurno) throw new Error(`Laço: turno ${s.turno} sem fim (semente ${semente})`);
    if (s.turno > maxTurnos) return { s, acoes: registro.acoes, interrompida: true, registro: null };
    const j = s.pendente ? s.pendente.jogador : s.prioridade;
    const a = bots[j](jogadasLegais(s, j), s, j);
    anotar(registro, j, a);
    s = aplicar(s, j, a);
    s.historico = s.historico.slice(-5);
    s.eventos = []; // só a mesa usa
    aCada?.(s);
  }
  return { s, acoes: registro.acoes, registro: encerrar(registro, s) };
}

/** Bots que o simulador conhece, pelo nome. k é a semente do bot. */
export const BOTS = {
  aleatorio: (k) => criarAleatorio(k),
  inicial: (k) => criarAprendiz(PESOS_INICIAIS, { semente: k }),
  aprendiz: (k) => criarAprendiz(carregarPesos(), { semente: k }),
  previsor: (k) => criarPrevisor({ semente: k }),
};

if (process.argv[1]?.endsWith("rodar.js")) {
  const n = Number(process.argv[2] ?? 200), nomes = [process.argv[3] ?? "aprendiz", process.argv[4] ?? "aprendiz"];
  const cria = (nome, k) => {
    const f = BOTS[nome];
    if (!f) throw new Error(`Bot desconhecido: ${nome}. Há: ${Object.keys(BOTS).join(", ")}`);
    return f(k);
  };
  const chaves = [process.argv[5] ?? "BURNOUT", process.argv[6] ?? "SPARK"];
  const decks = chaves.map((k) => { if (!DECKS[k]) throw new Error(`Deck desconhecido: ${k}. Há: ${Object.keys(DECKS).join(", ")}`); return DECKS[k]; });
  const v = [0, 0, 0], motivos = {}, turnos = []; let comecou = 0, interrompidas = 0;
  for (let k = 1; k <= n; k++) {
    let primeiro = null;
    const { s, interrompida } = jogar(decks, k, [cria(nomes[0], k), cria(nomes[1], k + 1e6)], (e) => { if (primeiro === null && e.turno === 1) primeiro = e.ativo; });
    if (interrompida) { interrompidas++; continue; }
    v[s.fim.vencedor ?? 2]++; if (s.fim.vencedor === primeiro) comecou++;
    motivos[s.fim.motivo] = (motivos[s.fim.motivo] ?? 0) + 1;
    turnos.push(s.turno);
  }
  turnos.sort((a, b) => a - b);
  console.log({ partidas: n, bots: nomes, decks: chaves, vitorias: { J1: v[0], J2: v[1], empate: v[2] }, quemComecouVenceu: comecou, motivos, interrompidas, turnosMediana: turnos[turnos.length >> 1], turnosMax: turnos.at(-1) });
  console.log("Estes números dependem do bot e dos decks de teste. Não servem sozinhos para mudar cartas.");
}
