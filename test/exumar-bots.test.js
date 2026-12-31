/** O que vem junto da limpeza e do Exumar múltiplo: bots, visão do jogador e Burnout. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { jogadasLegais, aplicar, visaoDe } from "../engine/jogo.js";
import { criarAprendiz } from "../bots/aprendiz.js";
import { criarPrevisor } from "../bots/previsor.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { PESOS_INICIAIS } from "../bots/pesos-iniciais.js";
import { FENRIR, BURNOUT, SPARK } from "../sim/decks.js";
import { agir, escolher, assentar, partida, por, darDrops } from "./ajuda.js";

const noTopo = (s, j, id) => { const i = por(s, j, id, "deck"); const d = s.jogadores[j].deck; d.unshift(d.pop()); return i; };

/** Ursa Maior descartou duas cartas com Exumar: o jogador escolhe qual entra primeiro. */
function doisExumar() {
  let s = partida({ decks: [FENRIR, SPARK], turno: 3 });
  s.jogadores.forEach((p) => { p.drops = []; });
  darDrops(s, 0, "Verde", 3);
  const ursa = por(s, 0, "ACD-0010", "mao");
  noTopo(s, 0, "ACD-0011");
  const busca = noTopo(s, 0, "ACE-0007"), abissal = noTopo(s, 0, "ACA-0008");
  s = assentar(agir(s, { tipo: "jogar", carta: ursa }));
  s = assentar(escolher(s, (o) => o.usar === true));
  return { s, busca, abissal };
}

test("bots respondem ao Exumar com várias cartas e seguem jogando", () => {
  const { s: inicio } = doisExumar();
  const cartas = new Set(inicio.pendente.opcoes.map((o) => o.carta).filter((x) => x !== undefined));
  assert.equal(inicio.pendente.tipo, "exumar");
  assert.equal(cartas.size, 2);
  const bots = [criarAleatorio(5), criarAprendiz(PESOS_INICIAIS, { semente: 5 }), criarPrevisor({ semente: 5, mundos: 1, maxJogadas: 3 })];
  for (const bot of bots) {
    let s = inicio;
    for (let n = 0; n < 60 && !s.fim; n++) {
      const j = s.pendente ? s.pendente.jogador : s.prioridade, js = jogadasLegais(s, j);
      assert.ok(js.length, "sempre há jogada");
      s = aplicar(s, j, bot(js, s, j));
    }
    assert.ok(s.fim || s.turno > 3 || !s.pilha.some((x) => x.suspensa), "o efeito interrompido terminou");
  }
});

test("a memória do efeito interrompido não vai para nenhum jogador", () => {
  const { s: antes, abissal } = doisExumar();
  const s = escolher(antes, (o) => o.carta === abissal);
  assert.ok(s.pilha.some((x) => x.suspensa && x.mem), "o motor guarda a memória");
  for (const j of [0, 1]) assert.ok(visaoDe(s, j).pilha.every((x) => x.mem === undefined));
});

test("Burnout: a carta já exumada não é oferecida de novo entre as descartadas", () => {
  let s = partida({ decks: [BURNOUT, SPARK], turno: 3 });
  s.jogadores.forEach((p) => { p.drops = []; });
  darDrops(s, 0, "Roxo", 5); darDrops(s, 0, "Vermelho", 5);
  s.jogadores[0].causouPerda = true;
  const outra = noTopo(s, 0, "ACA-0004"), abissal = noTopo(s, 0, "ACA-0008");
  s = assentar(agir(s, { tipo: "habilidade", fonte: "AE", n: 1 }));
  s = assentar(escolher(s, (o) => o.carta === abissal));
  while (s.pendente?.tipo === "exumar") s = assentar(escolher(s, (o) => o.nao));
  assert.ok(s.jogadores[0].descarte.includes(abissal), "resolveu e voltou ao descarte");
  assert.equal(s.pendente, null);
  const livres = jogadasLegais(s, 0).filter((a) => a.liberada).map((a) => a.carta);
  assert.ok(livres.includes(outra));
  assert.ok(!livres.includes(abissal));
});
