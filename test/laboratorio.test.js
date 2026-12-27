/** Laboratório: partida que começa numa situação montada. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aplicar, jogadasLegais } from "../engine/jogo.js";
import { CARTAS } from "../engine/cartas.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { conferirMontagem, montar, zonaEmJogo } from "../servidor/laboratorio.js";
import { Gerente, decksDisponiveis, vezDe } from "../servidor/partidas.js";
import { ajustar, ladoVazio, servem } from "../web/src/laboratorio.js";
import { PADRAO } from "../web/src/config.js";

let g, pasta;
before(() => { pasta = mkdtempSync(join(tmpdir(), "alterego-lab-")); g = new Gerente({ atrasoPasse: [0, 0], pastaPartidas: pasta }); });
after(() => { g.fechar(); rmSync(pasta, { recursive: true, force: true }); });

const DECKS = decksDisponiveis().map((d) => d.deck), D = [DECKS[0], DECKS[1]], aeDe = (d) => CARTAS.get(d.alterEgoId);
const doDeck = (d, f = () => true) => Object.keys(d.mainDeck).filter((id) => f(CARTAS.get(id)));
const ids = (s, lista) => lista.map((i) => s.cartas[i].id);
const situacao = (decks, ativo = 0) => ({ ativo, lados: decks.map((d) => {
  const jogo = doDeck(d, zonaEmJogo).slice(0, 2), outras = doDeck(d).filter((x) => !jogo.includes(x));
  return { mao: outras.slice(0, 2), topo: outras.slice(2, 5), campo: jogo, descarte: outras.slice(5, 6), completar: 4, vida: 7, drops: { [aeDe(d).colors[0]]: 2 } };
}) });
const faz = (decks, semente, m) => montar(decks, semente, conferirMontagem(m, decks));

test("a situação começa como foi montada, na fase principal do turno 2, com qualquer deck e dos dois lados", () => {
  for (let k = 0; k < DECKS.length; k++) for (const ativo of [0, 1]) {
    const decks = [DECKS[k], DECKS[(k + 1) % DECKS.length]], m = situacao(decks, ativo), s = faz(decks, 9, m);
    assert.deepEqual([s.turno, s.ativo, s.prioridade, s.fase, s.pendente, s.pilha.length], [2, ativo, ativo, "principal", null, 0]);
    assert.ok(jogadasLegais(s, ativo).some((a) => a.tipo === "atacar"));
    s.jogadores.forEach((p, j) => {
      const l = m.lados[j], [cor] = aeDe(decks[j]).colors;
      assert.deepEqual(ids(s, p.mao).slice(0, 2), l.mao); assert.equal(p.mao.length, 4);
      assert.deepEqual(ids(s, p.deck).slice(0, 3), l.topo);
      assert.deepEqual(ids(s, [...p.campo, ...p.anexos]).sort(), [...l.campo].sort());
      assert.deepEqual(ids(s, p.descarte), l.descarte);
      assert.equal(p.vida, 7); assert.deepEqual(p.drops, [{ cor, ativo: true }, { cor, ativo: true }]);
      assert.equal(Object.values(p.monteDrops).reduce((a, b) => a + b, 0), 8);
      const todas = [...p.deck, ...p.mao, ...p.descarte, ...p.campo, ...p.anexos];
      assert.equal(new Set(todas).size, 50); assert.ok(todas.every((i) => s.cartas[i].dono === j));
    });
    assert.deepEqual(faz(decks, 9, m), s, "mesma semente e montagem, mesmo estado");
  }
});

test("a próxima compra é o topo montado, e a partida segue até o fim pelo motor normal", () => {
  let s = faz(D, 3, situacao(D));
  const proxima = situacao(D).lados[1].topo[0], bot = criarAleatorio(4), n = s.jogadores[1].mao.length;
  while (s.turno === 2) s = aplicar(s, vezDe(s), { tipo: s.pendente ? "escolher" : "passar", ...(s.pendente ? { opcao: 0 } : {}) });
  assert.equal(s.cartas[s.jogadores[1].mao[n]].id, proxima);
  for (let k = 0; k < 20000 && !s.fim; k++) { const j = vezDe(s); s = aplicar(s, j, bot(jogadasLegais(s, j), s, j)); }
  assert.ok(s.fim);
});

test("cópias além das do deck são criadas; sem nada escolhido, a mão tem 5 e a Vida é a do Alter Ego", () => {
  const [id] = doDeck(D[0]), s = faz(D, 1, { ativo: 0, lados: [{ mao: Array(6).fill(id) }, {}] });
  assert.deepEqual(ids(s, s.jogadores[0].mao), Array(6).fill(id));
  assert.equal(s.jogadores[1].mao.length, 5); assert.equal(s.jogadores[1].vida, aeDe(D[1]).attributes.vida);
  const semMao = faz(D, 1, { ativo: 0, lados: [{ completar: 0 }, {}] });
  assert.equal(semMao.jogadores[0].mao.length, 0);
});

test("montagem errada é recusada com aviso", () => {
  const cor = aeDe(D[0]).colors, fora = [...CARTAS.values()].find((c) => c.type === "Ação" && !cor.includes(c.colors[0])).id;
  const solta = doDeck(D[0], (c) => !zonaEmJogo(c))[0], superior = [...CARTAS.values()].find((c) => c.subtype === "superior" && cor.includes(c.colors[0]))?.id;
  const ruins = [[{ mao: [fora] }, /identidade/], [{ campo: [solta] }, /não fica em campo/], [{ mao: ["xx"] }, /desconhecida/], [{ mao: [D[0].alterEgoId] }, /desconhecida/],
    [{ mao: "a" }, /inválida/], [{ vida: 0 }, /Vida/], [{ vida: "9" }, /Vida/], [{ completar: 11 }, /mão/], [{ drops: { [cor[0]]: 11 } }, /DROPs/], [{ drops: { Prata: 1 } }, /identidade/]];
  if (superior) ruins.push([{ campo: [superior, superior] }, /só pode haver uma/]);
  for (const [lado, erro] of ruins) assert.throws(() => g.criar({ modo: "local", decks: D, montagem: { ativo: 0, lados: [lado, {}] } }), erro);
  for (const montagem of [{}, { ativo: 2, lados: [{}, {}] }, { ativo: 0, lados: [{}] }]) assert.throws(() => g.criar({ modo: "local", decks: D, montagem }), /inválida/);
  assert.throws(() => g.criar({ modo: "bot", decks: D, montagem: situacao(D) }), /mesmo aparelho/);
  const { dropPile, ...semPilha } = D[0], [a, b] = cor;
  assert.throws(() => faz([semPilha, D[1]], 1, { ativo: 0, lados: [{ drops: { [a]: 6, [b]: 5 } }, {}] }), /DROPs demais/);
  assert.equal(faz([semPilha, D[1]], 1, { ativo: 0, lados: [{ drops: { [a]: 8 } }, {}] }).jogadores[0].monteDrops[a], 0);
});

test("na mesa: mãos abertas, Desfazer, recomeçar igual, e nada gravado", () => {
  const p = g.criar({ modo: "local", decks: D, semente: 5, montagem: situacao(D) }), inicio = p.s, r = p.resposta(0);
  assert.equal(r.laboratorio, true); assert.deepEqual(r.visao.jogadores[1].mao, p.s.jogadores[1].mao);
  assert.ok(p.s.jogadores.every((x) => x.deck.every((i) => r.visao.cartas[i].oculta)), "os decks continuam escondidos");
  p.jogar(0, p.versao, { tipo: "atacar" });
  assert.ok(p.resposta(1).podeDesfazer);
  p.voltar(1);
  assert.deepEqual(p.s, inicio);
  p.jogar(0, p.versao, { tipo: "atacar" });
  const outra = g.revanche(p.id, 0);
  assert.notEqual(outra.id, p.id); assert.deepEqual(outra.s, inicio);
  p.desistir(0);
  assert.ok(p.s.fim); assert.equal(p.resposta(0).gravada, null); assert.deepEqual(readdirSync(pasta), []);
  const normal = g.criar({ modo: "local", decks: D }).resposta(0);
  assert.equal(normal.laboratorio, false); assert.equal(typeof normal.visao.jogadores[1].mao, "number");
});

test("tela: escondido por padrão; trocar de deck tira o que não é da identidade", () => {
  assert.equal(PADRAO.laboratorio, false);
  const cartas = new Map([...CARTAS].map(([id, c]) => [id, { ...c, implementada: true, emJogo: !!zonaEmJogo(c) }])), ae = aeDe(D[0]);
  const lado = { ...ladoVazio(), mao: [...CARTAS.values()].filter((c) => c.type === "Ação").map((c) => c.id) }, a = ajustar(lado, ae, cartas, D[0].dropPile);
  assert.ok(a.mao.length && a.mao.length < lado.mao.length); assert.equal(a.vida, ae.attributes.vida); assert.deepEqual(Object.keys(a.drops), ae.colors);
  // Tudo o que a tela oferece o servidor aceita.
  for (const zona of ["mao", "campo"]) for (const c of servem(cartas, ae, zona)) conferirMontagem({ ativo: 0, lados: [{ [zona]: [c.id] }, {}] }, D);
});
