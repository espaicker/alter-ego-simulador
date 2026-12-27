import { test } from "node:test";
import assert from "node:assert/strict";
import { criarPartida, jogadasLegais, aplicar, aplicarNoLugar, visaoDe } from "../engine/jogo.js";
import { criarPrevisor, sortearMundo, avaliar } from "../bots/previsor.js";
import { criarAprendiz } from "../bots/aprendiz.js";
import { PESOS_INICIAIS } from "../bots/pesos-iniciais.js";
import { jogar } from "../sim/rodar.js";
import { levantar, escrever } from "../sim/relatorio.js";
import { KIMERA, NEBULA, SPARK, BURNOUT } from "../sim/decks.js";

/** Leva a partida até o turno pedido com o bot de pesos. */
function ate(turno, semente = 3) {
  let s = criarPartida([KIMERA, NEBULA], semente);
  const bot = criarAprendiz(PESOS_INICIAIS, { semente, variacao: 0 });
  while (!s.fim && s.turno < turno) { const j = s.pendente ? s.pendente.jogador : s.prioridade; s = aplicar(s, j, bot(jogadasLegais(s, j), s, j)); }
  return s;
}

test("aplicarNoLugar dá o mesmo resultado que aplicar, sem copiar", () => {
  const s = ate(3), j = s.pendente ? s.pendente.jogador : s.prioridade;
  for (const a of jogadasLegais(s, j)) {
    const copia = structuredClone(s);
    assert.deepEqual(aplicarNoLugar(copia, j, a), aplicar(s, j, a));
  }
});

test("mundo sorteado: o que o jogador vê fica igual; só muda o que ele não vê", () => {
  const s = ate(4), j = 0;
  let x = 7; const sorteio = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const m = sortearMundo(s, j, sorteio);
  const tirarOcultas = (v) => ({ ...v, rng: undefined, historico: [], eventos: [] });
  assert.deepEqual(tirarOcultas(visaoDe(m, j)), tirarOcultas(visaoDe(s, j)), "a visão do jogador não muda");
  const ids = (st, lista) => lista.map((i) => st.cartas[i].id).sort();
  const ele = (st) => [...st.jogadores[1].mao, ...st.jogadores[1].deck];
  assert.deepEqual(ids(m, ele(m)), ids(s, ele(s)), "as cartas do oponente são as mesmas, misturadas entre mão e deck");
  assert.deepEqual(ids(m, m.jogadores[0].deck), ids(s, s.jogadores[0].deck));
  assert.notDeepEqual(m.jogadores[1].mao.map((i) => m.cartas[i].id), s.jogadores[1].mao.map((i) => s.cartas[i].id), "a mão do oponente foi sorteada");
  assert.notEqual(m.rng, s.rng, "o sorteio futuro não é o da partida");
  assert.deepEqual(ate(4), s, "o estado real não foi tocado");
});

test("avaliação: vitória vale mais que tudo, e mais Vida é melhor", () => {
  const s = ate(3);
  assert.equal(avaliar({ ...s, fim: { vencedor: 0 } }, 0), 1000);
  assert.equal(avaliar({ ...s, fim: { vencedor: 0 } }, 1), -1000);
  const t = structuredClone(s); t.jogadores[1].vida -= 5;
  assert.ok(avaliar(t, 0) > avaliar(s, 0));
});

test("previsor só escolhe jogadas legais e termina partidas", () => {
  const { s } = jogar([SPARK, BURNOUT], 9, [criarPrevisor({ semente: 9, mundos: 2, maxJogadas: 3 }), criarAprendiz(PESOS_INICIAIS, { semente: 10 })]);
  assert.ok(s.fim);
});

test("relatório: confrontos, decks e cartas", () => {
  const dados = levantar({ porConfronto: 2, decks: ["SPARK", "BURNOUT"] });
  assert.equal(dados.confrontos.length, 1);
  const c = dados.confrontos[0];
  assert.equal(c.vitoriasA + c.vitoriasB + c.empates + c.interrompidas, 2);
  assert.equal(dados.porDeck.SPARK.partidas + dados.porDeck.BURNOUT.partidas, 4);
  assert.ok(Object.keys(dados.porCarta).length > 5);
  const texto = escrever(dados);
  assert.match(texto, /## Confrontos/);
  assert.match(texto, /\| Spark \| Burnout \|/);
});
