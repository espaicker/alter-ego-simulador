/** Quando a mesa para e quando passa sozinha: a decisão (com visões falsas) e as partidas de verdade. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ateVale, decidir, deveParar, novoAte } from "../servidor/parada.js";
import { Gerente, vezDe } from "../servidor/partidas.js";
import { jogadasLegais } from "../engine/jogo.js";
import { BURNOUT, NEBULA } from "../sim/decks.js";
import { darDrops, partida, por } from "./ajuda.js";

const PASSAR = [{ tipo: "passar" }], TEM = [{ tipo: "passar" }, { tipo: "jogar", carta: 1 }], ESCOLHA = [{ tipo: "escolher", opcao: 0 }];
const visao = (resto) => ({ turno: 4, ativo: 1, pilha: [], combate: null, fim: null, ...resto });
const dele = { id: "P9", ctrl: 1 }, meu = { id: "P8", ctrl: 0 };

test("modos: automático para com jogada; atento, também na jogada do oponente; total, sempre", () => {
  const para = (modo, v, jogadas = PASSAR) => deveParar(modo, visao(v), 0, jogadas);
  for (const m of ["auto", "atento", "total"]) { assert.equal(para(m, {}, TEM), true); assert.equal(para(m, {}, ESCOLHA), true); }
  assert.deepEqual(["auto", "atento", "total"].map((m) => para(m, { pilha: [dele] })), [false, true, true]);
  assert.deepEqual(["auto", "atento", "total"].map((m) => para(m, { combate: { atacante: 1 } })), [false, true, true]);
  assert.deepEqual(["auto", "atento", "total"].map((m) => para(m, { pilha: [dele, meu] })), [false, false, true], "o topo é meu");
  assert.deepEqual(["auto", "atento", "total"].map((m) => para(m, {})), [false, false, true]);
});

test("passar até haver resposta: ignora o que já viu, para no que é novo e tem resposta", () => {
  const s = visao({ pilha: [dele] }), ate = novoAte("resposta", s, 0, true), d = (v, jogadas, modo = "auto") => decidir({ modo, ate }, visao(v), 0, jogadas);
  assert.equal(d({ pilha: [dele] }, TEM).passa, true, "já estava lá quando pediu");
  const novo = { id: "P10", ctrl: 1 };
  assert.deepEqual(d({ pilha: [novo] }, TEM), { passa: false, ate: null });
  const semResposta = d({ pilha: [novo] }, PASSAR);
  assert.equal(semResposta.passa, true);
  assert.ok(semResposta.ate.vistos.includes("P10"), "continua, e esse já foi visto");
  assert.equal(d({ pilha: [novo] }, PASSAR, "atento").passa, false);
  assert.equal(d({ combate: { atacante: 1 } }, TEM).passa, false, "ataque também pede resposta");
  assert.deepEqual(d({}, ESCOLHA), { passa: false, ate: null });
  assert.deepEqual(novoAte("resposta", s, 0, false).vistos, [], "pedido feito olhando estado antigo: nada foi visto");
});

test("encerrar turno: passa tudo, espera nas escolhas e acaba quando o turno muda", () => {
  const ate = novoAte("turno", visao(), 0, true), d = (v, jogadas) => decidir({ modo: "total", ate }, visao(v), 0, jogadas);
  assert.deepEqual(d({ pilha: [dele] }, TEM), { passa: true, ate });
  assert.deepEqual(d({}, ESCOLHA), { passa: false, ate });
  assert.equal(ateVale(ate, visao(), 0), true);
  assert.equal(ateVale(ate, visao({ turno: 5 }), 0), false);
  assert.equal(ateVale(ate, visao({ fim: {} }), 0), false);
  const r = novoAte("resposta", visao({ ativo: 0 }), 0, true);
  assert.equal(ateVale(r, visao({ ativo: 0 }), 0), true, "pedido no próprio turno atravessa o do oponente");
  assert.equal(ateVale(r, visao({ turno: 5 }), 0), true);
  assert.equal(ateVale(r, visao({ turno: 6, ativo: 0 }), 0), false);
});

let g, pasta;
before(() => { pasta = mkdtempSync(join(tmpdir(), "alterego-parada-")); });
after(() => { g?.fechar(); rmSync(pasta, { recursive: true, force: true }); });
/** Partida no turno 7 do jogador 0, que tem uma Bola de Fogo na mão; o jogador 1 não tem cartas. */
function mesa(modo, opcoes) {
  g?.fechar();
  g = new Gerente({ atrasoBot: 1e6, atrasoPasse: [0, 0], pastaPartidas: pasta, ...opcoes });
  const p = g.criar({ modo, decks: ["BURNOUT", "NEBULA"], semente: 1 }), s = partida({ decks: [BURNOUT, NEBULA], turno: 7 });
  s.jogadores.forEach((x) => { x.mao = []; });
  s.jogadores[1].drops.forEach((d) => { d.ativo = false; });
  p.carta = por(s, 0, "ACE-0001", "mao");
  darDrops(s, 0, "Vermelho", 3);
  p.s = s; p.desfazer = []; p.mudou();
  return p;
}
const bola = (p) => jogadasLegais(p.s, 0).find((a) => a.tipo === "jogar" && a.carta === p.carta && a.alvo === "AE1");

test("online: quem não tem resposta passa sozinho no automático e fica com a vez no controle total", () => {
  let p = mesa("online");
  p.jogar(0, p.versao, bola(p)); // depois de jogar, a prioridade vai para o oponente
  assert.equal(vezDe(p.s), 0, "o jogador 1 passou sozinho");
  p = mesa("online");
  p.parar(1, "atento");
  p.jogar(0, p.versao, bola(p));
  assert.equal(p.s.pilha.length, 1);
  assert.equal(vezDe(p.s), 1);
  assert.equal(p.modos[0], "auto", "online, cada um tem o seu modo");
  p.parar(1, "auto");
  assert.equal(vezDe(p.s), 0, "ao voltar para o automático, segue");
  assert.throws(() => p.parar(0, "nunca"), /desconhecido/);
});

test("online: o passe automático espera um tempo sorteado; decidir antes dispensa a espera", async () => {
  const p = mesa("online", { atrasoPasse: [40, 80] });
  let avisos = 0;
  p.ouvintes.add(() => { avisos++; });
  p.jogar(0, p.versao, bola(p));
  assert.equal(vezDe(p.s), 1, "ainda esperando");
  assert.ok(p.timer);
  await new Promise((ok) => setTimeout(ok, 160));
  assert.equal(vezDe(p.s), 0);
  assert.equal(avisos, 2, "um aviso pela carta, outro pelo passe");
  const q = mesa("online", { atrasoPasse: [1e6, 1e6] });
  q.jogar(0, q.versao, bola(q));
  assert.ok(q.timer);
  q.jogar(1, q.versao, PASSAR[0]);
  assert.equal(vezDe(q.s), 0);
  assert.equal(q.timer, null);
});

test("encerrar turno contra o bot: vai até o turno dele, some o selo e um Desfazer volta tudo", () => {
  const p = mesa("bot"), antes = p.s;
  p.passarAte(0, "turno", p.versao);
  assert.equal(p.s.turno, 8);
  assert.equal(p.resposta(0).passando, null);
  assert.equal(p.desfazer.length, 1);
  p.voltar(0);
  assert.equal(p.s, antes);
});

test("passar até no turno do bot fica valendo, aparece só para quem pediu e se cancela", () => {
  const p = mesa("bot");
  p.passarAte(0, "resposta", p.versao);
  assert.equal(p.s.turno, 8);
  assert.equal(p.resposta(0).passando, "resposta");
  const versao = p.versao, n = p.desfazer.length;
  let avisos = 0;
  p.ouvintes.add(() => { avisos++; });
  p.passarAte(0, null, versao);
  assert.equal(p.resposta(0).passando, null);
  assert.deepEqual([p.versao, p.desfazer.length, avisos], [versao, n, 1], "cancelar não é jogada");
  assert.throws(() => p.passarAte(0, "sempre", versao), /desconhecido/);
});

test("mesmo aparelho: o modo vale para os dois lados e o padrão não pede para passar o aparelho à toa", () => {
  const p = mesa("local");
  p.jogar(0, p.versao, bola(p));
  p.jogar(0, p.versao, PASSAR[0]);
  assert.equal(vezDe(p.s), 0);
  p.parar(0, "total");
  assert.deepEqual(p.modos, ["total", "total"]);
});
