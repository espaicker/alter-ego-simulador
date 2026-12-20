/** Ajudantes dos testes do motor. Não é um arquivo de testes. */
import assert from "node:assert/strict";
import { criarPartida, aplicar } from "../engine/jogo.js";
import { SPARK, BURNOUT } from "../sim/decks.js";
import { COMPORTAMENTO } from "../engine/cartas.js";

/** Roda f como se a carta não estivesse implementada (todas estão; serve para testar a recusa). */
export async function semCarta(id, f) {
  const guardado = COMPORTAMENTO[id];
  delete COMPORTAMENTO[id];
  try { return await f(); } finally { COMPORTAMENTO[id] = guardado; }
}

export const agir = (s, a) => aplicar(s, s.pendente ? s.pendente.jogador : s.prioridade, a);
export const escolher = (s, f) => { const k = s.pendente.opcoes.findIndex(f); assert.ok(k >= 0, "opção não existe"); return agir(s, { tipo: "escolher", opcao: k }); };
export const passar = (s) => agir(s, { tipo: "passar" });
export const passarDois = (s) => passar(passar(s));
/** Passa até ninguém ter nada na pilha e o combate acabar. */
export const assentar = (s) => { while (!s.fim && !s.pendente && (s.pilha.length || s.combate || s.gatilhos.length)) s = passar(s); return s; };

/** Partida na fase principal do turno `turno`, com o jogador `j` começando. */
export function partida({ decks = [SPARK, BURNOUT], j = 0, turno = 1, regras } = {}) {
  let s = criarPartida(decks, 7, regras);
  s = escolher(s, (o) => o.comeca === j);
  s = escolher(s, (o) => !o.trocar.length);
  s = escolher(s, (o) => !o.trocar.length);
  const nDrops = (o) => o.cores.length === 2 && new Set(o.cores).size === 2;
  s = escolher(s, nDrops);
  while (s.turno < turno) { s = passarDois(s); s = escolher(s, nDrops); }
  return structuredClone(s);
}

/**
 * Põe uma cópia da carta na zona pedida. Usa a do deck ou da mão se houver;
 * senão cria uma cópia nova (só em teste).
 */
export function por(s, j, id, zona, { criar = true } = {}) {
  const p = s.jogadores[j];
  let i = [...p.deck, ...p.mao].find((x) => s.cartas[x].id === id);
  if (i === undefined) {
    assert.ok(criar, `${id} não está no deck de teste`);
    s.cartas.push({ id, dono: j, ativo: true, bonus: 0, bonusTurno: 0, dano: 0 });
    i = s.cartas.length - 1;
  }
  for (const z of ["deck", "mao"]) p[z] = p[z].filter((x) => x !== i);
  p[zona].push(i);
  return i;
}
export const darDrops = (s, j, cor, n) => { for (let k = 0; k < n; k++) s.jogadores[j].drops.push({ cor, ativo: true }); };
/** Joga a carta (da mão) com o primeiro jeito legal que casar com `extra` e resolve tudo. */
export const jogarCarta = (s, carta, extra = {}) => assentar(agir(s, { tipo: "jogar", carta, ...extra }));
