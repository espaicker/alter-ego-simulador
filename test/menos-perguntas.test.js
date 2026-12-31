/** Perguntas que a mesa responde sozinha: ordem de gatilhos iguais, DROPs repetidos e pagamento automático. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aplicar, jogadasLegais, ordemImporta, pagamentoAutomatico } from "../engine/jogo.js";
import { VERSAO_REGISTRO } from "../engine/registro.js";
import { Gerente, vezDe } from "../servidor/partidas.js";
import { mesmosDrops } from "../servidor/parada.js";
import { SPARK, NEBULA, BURNOUT } from "../sim/decks.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { agir, partida, por, darDrops } from "./ajuda.js";

/** Ataque do jogador 0 com estas cartas anexadas; o Alter Ego (Burnout) não tem gatilho de ataque. */
function atacando(ids, mexer) {
  const s = partida({ decks: [BURNOUT, SPARK], turno: 3 });
  s.jogadores[0].anexos = [];
  const cartas = ids.map((id) => { s.cartas.push({ id, dono: 0, ativo: true, bonus: 0, bonusTurno: 0, dano: 0, turnoAnexo: 1 }); s.jogadores[0].anexos.push(s.cartas.length - 1); return s.cartas.length - 1; });
  mexer?.(s, cartas);
  return { s: agir(s, { tipo: "atacar" }), cartas };
}

test("ordemImporta: cópias iguais, não; cartas diferentes ou cópias em situação diferente, sim", () => {
  const importa = (ids, mexer) => { const { s } = atacando(ids, mexer); assert.equal(s.pendente?.tipo, "ordemGatilhos"); return ordemImporta(s); };
  assert.equal(importa(["ACO-0023", "ACO-0023"]), false, "Cada uma ganha o próprio bônus");
  assert.equal(importa(["ACO-0023", "ACO-0011"]), true);
  assert.equal(importa(["ACO-0023", "ACO-0023", "ACO-0011"]), true);
  assert.equal(importa(["ACO-0023", "ACO-0023"], (s, [a]) => { s.cartas[a].bonus = 2; }), true);
  assert.equal(importa(["ACO-0023", "ACO-0023"], (s, [a]) => { s.cartas[a].turnoAnexo = 3; }), false, "o turno só conta para quem cresce");
  assert.equal(importa(["ACO-0016", "ACO-0016"], (s, [a]) => { s.cartas[a].bonus = 2; }), false, "descartar do topo não olha a carta");
  assert.equal(importa(["ACO-0008", "ACO-0008"], (s, [a]) => { s.cartas[a].bonus = 2; }), true, "ganha Vida igual ao atributo dela");
});

test("ordemImporta: quando diz que não, as duas ordens dão a mesma partida", () => {
  const { s, cartas: [a, b] } = atacando(["ACO-0023", "ACO-0023"], (x) => { x.jogadores[0].descartouTopo = 2; });
  assert.equal(ordemImporta(s), false);
  const fim = (opcao) => {
    let t = aplicar(s, 0, { tipo: "escolher", opcao });
    while (t.combate && !t.pendente) t = agir(t, { tipo: "passar" });
    return { vidas: t.jogadores.map((p) => p.vida), bonus: [t.cartas[a], t.cartas[b]].map((c) => [c.bonus, c.bonusTurno]), pilha: t.pilha.length, desc: t.jogadores.map((p) => p.descarte.length) };
  };
  assert.deepEqual(fim(0), fim(1));
});

let g, pasta;
before(() => { pasta = mkdtempSync(join(tmpdir(), "alterego-menos-")); g = new Gerente({ atrasoBot: 1e6, atrasoPasse: [0, 0], pastaPartidas: pasta }); });
after(() => { g.fechar(); rmSync(pasta, { recursive: true, force: true }); });

test("mesa: gatilhos iguais entram na pilha sem perguntar; diferentes, pergunta", () => {
  for (const [ids, pergunta] of [[["ACO-0023", "ACO-0023"], false], [["ACO-0023", "ACO-0011"], true]]) {
    const p = g.criar({ modo: "local", decks: ["BURNOUT", "SPARK"], semente: 1 });
    p.s = atacando(ids).s; p.modos = ["total", "total"];
    const n = p.registro.acoes.length;
    p.seguir();
    assert.equal(p.s.pendente?.tipo === "ordemGatilhos", pergunta);
    assert.equal(p.registro.acoes.length - n, pergunta ? 0 : 1, "a resposta fica gravada: a partida se repete");
  }
});

test("DROPs: a última escolha volta como sugestão; só repete sozinha se a pessoa quis e se dá", () => {
  const ops = [{ cores: [] }, { cores: ["Verde"] }, { cores: ["Verde", "Vermelho"] }];
  assert.deepEqual([mesmosDrops(ops, ["Verde", "Vermelho"]), mesmosDrops(ops, ["Vermelho"]), mesmosDrops(ops, []), mesmosDrops(ops, null)], [2, -1, -1, -1]);

  const p = g.criar({ modo: "local", decks: ["BURNOUT", "NEBULA"], semente: 1 });
  const bot = criarAleatorio(5);
  const ateDrops = (j) => { // passa tudo e troca zero cartas, até j ter que escolher DROPs
    for (let k = 0; k < 400; k++) {
      const q = vezDe(p.s), pend = p.s.pendente, js = jogadasLegais(p.s, q);
      if (pend?.tipo === "drops" && q === j) return;
      p.jogar(q, p.versao, js.find((a) => a.tipo === "passar") ?? (pend.tipo === "drops" ? js[0] : pend.tipo === "mulligan" ? js[pend.opcoes.findIndex((o) => !o.trocar.length)] : bot(js, p.s, q)));
    }
    assert.fail("não chegou aos DROPs");
  };
  const j = 0;
  ateDrops(j);
  assert.equal(p.resposta(j).ultimosDrops, null);
  const par = (o) => o.cores.length === 2 && o.cores[0] !== o.cores[1];
  const opcao = p.s.pendente.opcoes.findIndex(par), cores = p.s.pendente.opcoes[opcao].cores;
  p.jogar(j, p.versao, { tipo: "escolher", opcao });
  ateDrops(j);
  assert.deepEqual(p.resposta(j).ultimosDrops, cores);
  assert.equal(p.s.jogadores[j].drops.length, 2, "sem a opção ligada, pergunta");
  p.repetirDrops(j, true);
  assert.equal(p.s.pendente.tipo, "drops", "ligar no meio da escolha não responde por quem está nela");
  p.jogar(j, p.versao, { tipo: "escolher", opcao: p.s.pendente.opcoes.findIndex(par) });
  const antes = p.s.turno;
  while (p.s.turno < antes + 2) { const q = vezDe(p.s), js = jogadasLegais(p.s, q); p.jogar(q, p.versao, js.find((a) => a.tipo === "passar") ?? js[0]); }
  assert.equal(p.s.jogadores[j].drops.length, 6, "repetiu sozinha");
  assert.equal(p.s.fase, "principal");
  for (const q of [0, 1]) p.s.jogadores[q].monteDrops[cores[0]] = 0;
  ateDrops(j); // não dá mais para repetir: pergunta
});

test("DROPs sozinho e Desfazer: voltar à escolha pergunta de novo, com a sugestão de antes", () => {
  const p = g.criar({ modo: "bot", decks: ["BURNOUT", "NEBULA"], semente: 1 });
  const s = partida({ decks: [BURNOUT, NEBULA], turno: 2 });
  let t = s;
  while (t.pendente?.tipo !== "drops") { const j = vezDe(t); t = aplicar(t, j, jogadasLegais(t, j)[0]); }
  assert.equal(vezDe(t), 0);
  p.s = t; p.desfazer = []; p.ultimosDrops = [["Verde", "Vermelho"], null]; p.dropsSozinho = [true, false];
  p.jogar(0, p.versao, { tipo: "escolher", opcao: t.pendente.opcoes.findIndex((o) => o.cores.join() === "Verde") });
  assert.deepEqual(p.ultimosDrops[0], ["Verde"]);
  p.voltar(0);
  assert.equal(p.s.pendente.tipo, "drops");
  assert.deepEqual(p.ultimosDrops[0], ["Verde", "Vermelho"]);
});

test("pagamento automático: a mesa mostra exatamente o que o motor vai usar", () => {
  const p = g.criar({ modo: "local", decks: ["SPARK", "BURNOUT"], semente: 1 }), s = partida({ turno: 3 });
  s.jogadores.forEach((x) => { x.drops = []; });
  darDrops(s, 0, "Vermelho", 1); darDrops(s, 0, "Azul", 2);
  const hostil = por(s, 0, "TAS-0001", "campo");
  p.s = s;
  assert.deepEqual(p.resposta(0).pagarSozinho[1], { Azul: 1 });
  assert.deepEqual(pagamentoAutomatico(s, 0, 3), { Azul: 2, Vermelho: 1 });
  p.jogar(0, p.versao, { tipo: "habilidade", fonte: hostil, n: 0 });
  assert.deepEqual(p.s.jogadores[0].drops.filter((d) => !d.ativo).map((d) => d.cor), ["Azul"]);
  assert.deepEqual(p.resposta(1).pagarSozinho, {});
});

test("o registro está na versão 5: os textos de 28/12/2026 mudaram as jogadas", () => {
  assert.equal(VERSAO_REGISTRO, 5);
});
