import test from "node:test";
import assert from "node:assert/strict";
import { jogar } from "../sim/rodar.js";
import { BURNOUT, SPARK } from "../sim/decks.js";
import { repetir } from "../engine/registro.js";
import { criarAprendiz, descrever } from "../bots/aprendiz.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { PESOS_INICIAIS } from "../bots/pesos-iniciais.js";
import { extrairDecisoes, treinar, conferir } from "../sim/aprender.js";
import { criarPartida, jogadasLegais } from "../engine/jogo.js";

const bot = (k, pesos = PESOS_INICIAIS) => criarAprendiz(pesos, { semente: k });
const gravar = (k, pessoas = [true, true]) => jogar(k % 2 ? [BURNOUT, SPARK] : [SPARK, BURNOUT], k, [bot(k), bot(k + 99)], null, pessoas).registro;

test("o registro, salvo como JSON, refaz a mesma partida", () => {
  const r = JSON.parse(JSON.stringify(gravar(1)));
  assert.equal(repetir(r).fim.vencedor, r.vencedor);
  assert.throws(() => repetir({ ...r, acoes: [[0, { tipo: "atacar" }]] }), /ilegal/);
});

test("só aprende com decisões de pessoas", () => {
  assert.equal(extrairDecisoes(gravar(2, [false, false])).length, 0);
  const a = extrairDecisoes(gravar(2, [true, false])).length, b = extrairDecisoes(gravar(2, [false, true])).length;
  assert.ok(a && b);
  assert.equal(a + b, extrairDecisoes(gravar(2)).length);
});

test("o bot não usa informação escondida: trocar mão e deck do rival não muda a avaliação", () => {
  jogar([BURNOUT, SPARK], 3, [0, 1].map((j) => (jogadas, s) => {
    const t = structuredClone(s), r = t.jogadores[1 - j], n = r.mao.length;
    if (s.pendente?.tipo !== "operacao") {
      const todas = [...r.mao, ...r.deck].reverse();
      r.mao = todas.slice(0, n); r.deck = todas.slice(n); t.jogadores[j].deck.reverse();
      assert.deepEqual(descrever(t, j, jogadas), descrever(s, j, jogadas));
    }
    return bot(1)(jogadas, s, j);
  }));
});

test("partindo do zero, aprende com partidas gravadas e passa a vencer o aleatório", () => {
  const partidas = Array.from({ length: 24 }, (_, k) => extrairDecisoes(gravar(100 + k)));
  const prova = partidas.slice(19).flat(), w = treinar(partidas.slice(0, 19).flat(), {});
  assert.ok(conferir(prova, w).perda < conferir(prova, {}).perda * 0.7);
  let v = 0;
  for (let k = 1; k <= 20; k++) if (jogar(k % 2 ? [BURNOUT, SPARK] : [SPARK, BURNOUT], k, [bot(k, w), criarAleatorio(k)]).s.fim.vencedor === 0) v++;
  assert.ok(v >= 17, `venceu ${v} de 20`);
});

test("toda jogada possível no início recebe descrição", () => {
  const s = criarPartida([BURNOUT, SPARK], 1), j = s.pendente.jogador, l = jogadasLegais(s, j);
  assert.equal(descrever(s, j, l).length, l.length);
});
