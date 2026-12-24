/** Respostas do autor em 24/12/2026: momento das cartas, custos e pagamento com DROPs. */
import test from "node:test";
import assert from "node:assert/strict";
import { jogadasLegais, custoDe } from "../engine/jogo.js";
import { SPARK, BURNOUT, NEBULA } from "../sim/decks.js";
import { agir, escolher, passar, passarDois, assentar, partida, por, darDrops } from "./ajuda.js";

const semDrops = (s) => { s.jogadores.forEach((p) => { p.drops = []; }); return s; };
/** Avança até o começo da fase principal do turno pedido. */
function ateTurno(s, turno) {
  while (s.turno < turno) {
    s = passarDois(s);
    while (s.pendente) s = escolher(s, (o) => (o.cores ? !o.cores.length : true));
  }
  return s;
}
const ativosDe = (s, j, cor) => s.jogadores[j].drops.filter((d) => d.ativo && d.cor === cor).length;

test("A2: ofensiva anexada depois do ataque fica até o fim do próximo ataque", () => {
  let s = semDrops(partida({ turno: 3 }));
  s = assentar(agir(s, { tipo: "atacar" }));
  darDrops(s, 0, "Azul", 2);
  const feixe = por(s, 0, "ACO-0003", "mao");
  s = assentar(agir(s, { tipo: "jogar", carta: feixe }));
  while (s.pendente) s = assentar(escolher(s, (o) => o.alvo === "AE1" || o.alvo === undefined)); // compra: dano do Spark
  assert.ok(s.jogadores[0].anexos.includes(feixe));
  s = ateTurno(s, 5);
  assert.ok(s.jogadores[0].anexos.includes(feixe), "passou o turno do oponente anexada");
  s = agir(s, { tipo: "atacar" });
  while (s.pendente) s = escolher(s, (o) => o.usar === false || o.alvo === "AE1"); // "Ao atacar" do Spark: não usar
  s = assentar(s);
  assert.ok(s.jogadores[0].descarte.includes(feixe), "desanexou depois do próximo ataque");
});

test("A3: Reação - Ofensiva pode ser jogada no turno do oponente e fica até o seu próximo ataque", () => {
  let s = semDrops(partida({ turno: 4 })); // turno do Burnout (J2)
  darDrops(s, 0, "Vermelho", 1);
  const golpe = por(s, 0, "REO-0001", "mao");
  s = passar(s);
  assert.ok(jogadasLegais(s, 0).some((a) => a.carta === golpe));
  s = assentar(agir(s, { tipo: "jogar", carta: golpe }));
  assert.ok(s.jogadores[0].anexos.includes(golpe));
  s = ateTurno(s, 5);
  const vida = s.jogadores[1].vida;
  s = assentar(agir(s, { tipo: "atacar" }));
  assert.equal(vida - s.jogadores[1].vida, 3 + 2, "Spark 3 + Golpe Surpresa 2 (Burnout tem defesa 0)");
});

test("A8: Hostilidade Superior usada no meio do combate vale para o combate atual", () => {
  const dano = (usar) => {
    let s = semDrops(partida({ turno: 3 }));
    darDrops(s, 0, "Vermelho", 1);
    const hostil = por(s, 0, "TAS-0001", "campo");
    s = agir(s, { tipo: "atacar" });
    while (s.pendente) s = escolher(s, () => true);
    if (usar) s = agir(s, { tipo: "habilidade", fonte: hostil, n: 0 });
    const vida = s.jogadores[1].vida;
    s = assentar(s);
    return vida - s.jogadores[1].vida;
  };
  assert.equal(dano(true), dano(false) + 1);
});

test("D5: Reação - Defensiva pode ser jogada fora de combate, para deixar a defesa pronta", () => {
  let s = semDrops(partida({ turno: 4 }));
  darDrops(s, 0, "Vermelho", 1);
  const zona = por(s, 0, "RED-0001", "mao");
  s = passar(s);
  s = assentar(agir(s, { tipo: "jogar", carta: zona }));
  while (s.pendente) s = assentar(escolher(s, (o) => o.alvo === "AE1"));
  assert.ok(s.jogadores[0].anexos.includes(zona));
  assert.equal(s.combate, null);
});

test("R1b: o aumento da Dra. Nebula vale para Especiais jogadas com Improvisar", () => {
  let s = semDrops(partida({ decks: [SPARK, NEBULA], turno: 3 }));
  const neb = s.jogadores[1];
  neb.descarte.push(...neb.deck.splice(0, 12));
  const ign = por(s, 0, "REE-0001", "descarte");
  assert.equal(custoDe(s, ign), 2);
  darDrops(s, 0, "Vermelho", 1);
  assert.ok(!jogadasLegais(s, 0).some((a) => a.carta === ign));
  darDrops(s, 0, "Vermelho", 1);
  assert.ok(jogadasLegais(s, 0).some((a) => a.carta === ign));
});

test("R2: duas reduções que valem para a mesma carta se somam", () => {
  const s = semDrops(partida({ turno: 3 }));
  const torre = por(s, 0, "ACD-0018", "mao"); // Ação - Defensiva Amarela, custo 4
  s.jogadores[0].reducoes.push({ tipo: "Ação", cor: "Amarelo", valor: 2, ate: "turno" }, { cor: "Amarelo", valor: 2 });
  assert.equal(custoDe(s, torre), 0);
});

test("R3: carta jogada com Improvisar e cancelada volta para o descarte", () => {
  let s = semDrops(partida({ turno: 3 }));
  darDrops(s, 0, "Vermelho", 1); darDrops(s, 1, "Azul", 2);
  const ign = por(s, 0, "REE-0001", "descarte"), queda = por(s, 1, "REE-0003", "mao");
  s = agir(s, { tipo: "jogar", carta: ign, alvo: "AE1" });
  const alvo = s.pilha.at(-1).id;
  s = assentar(agir(s, { tipo: "jogar", carta: queda, alvo }));
  assert.ok(s.jogadores[0].descarte.includes(ign));
  assert.ok(!s.jogadores[0].deck.includes(ign));
});

test("H1: \"uma vez no turno\" da Dra. Nebula é rápida: vale no turno do oponente", () => {
  let s = semDrops(partida({ decks: [SPARK, NEBULA], turno: 3 }));
  darDrops(s, 1, "Roxo", 1);
  s = passar(s);
  assert.ok(jogadasLegais(s, 1).some((a) => a.tipo === "habilidade" && a.fonte === "AE"));
});

test("Pagamento: habilidade de Tática paga com qualquer cor, e o jogador escolhe qual", () => {
  let s = semDrops(partida({ turno: 3 }));
  darDrops(s, 0, "Vermelho", 1); darDrops(s, 0, "Azul", 1);
  const hostil = por(s, 0, "TAS-0001", "campo");
  const formas = jogadasLegais(s, 0).filter((a) => a.tipo === "habilidade" && a.fonte === hostil);
  assert.deepEqual(formas.map((a) => a.pagamento), [{ Azul: 1 }, { Vermelho: 1 }]);
  s = agir(s, formas.find((a) => a.pagamento.Azul));
  assert.equal(ativosDe(s, 0, "Vermelho"), 1, "o Vermelho fica livre para uma carta Vermelha");
  assert.equal(ativosDe(s, 0, "Azul"), 0);
});

test("Pagamento: sem escolha, o motor paga com a cor que tem mais DROPs ativos", () => {
  let s = semDrops(partida({ turno: 3 }));
  darDrops(s, 0, "Vermelho", 1); darDrops(s, 0, "Azul", 2);
  const hostil = por(s, 0, "TAS-0001", "campo");
  s = agir(s, { tipo: "habilidade", fonte: hostil, n: 0 });
  assert.equal(ativosDe(s, 0, "Vermelho"), 1);
  assert.equal(ativosDe(s, 0, "Azul"), 1);
});

test("Pagamento: Transpor deixa escolher as cores", () => {
  const s = semDrops(partida({ turno: 4 }));
  darDrops(s, 0, "Vermelho", 1); darDrops(s, 0, "Azul", 2);
  const reflexo = por(s, 0, "RED-0002", "mao"); // Amarela, custo 2, Transpor
  const formas = jogadasLegais(passar(s), 0).filter((a) => a.carta === reflexo);
  assert.deepEqual(formas.map((a) => a.pagamento), [{ Azul: 2 }, { Azul: 1, Vermelho: 1 }]);
  // Com um jeito só de pagar, não há escolha.
  s.jogadores[0].drops.pop();
  assert.deepEqual(jogadasLegais(passar(s), 0).filter((a) => a.carta === reflexo).map((a) => a.pagamento), [undefined]);
});

test("Pagamento: gatilho com custo (\"Ao atacar\" do Spark) deixa escolher as cores", () => {
  let s = semDrops(partida({ turno: 3 }));
  darDrops(s, 0, "Vermelho", 1); darDrops(s, 0, "Azul", 2);
  s = agir(s, { tipo: "atacar" });
  assert.equal(s.pendente.tipo, "gatilho");
  assert.deepEqual(s.pendente.opcoes.map((o) => o.pagamento ?? o.usar), [{ Azul: 2 }, { Azul: 1, Vermelho: 1 }, false]);
  s = escolher(s, (o) => o.pagamento?.Vermelho === 1);
  assert.equal(ativosDe(s, 0, "Vermelho"), 0);
  assert.equal(ativosDe(s, 0, "Azul"), 1);
});

test("Bot: escolhe as cores do pagamento sem travar as cartas da mão", async () => {
  const { criarAprendiz } = await import("../bots/aprendiz.js");
  const { PESOS_INICIAIS } = await import("../bots/pesos-iniciais.js");
  const s = semDrops(partida({ turno: 3 }));
  darDrops(s, 0, "Vermelho", 1); darDrops(s, 0, "Azul", 1);
  const hostil = por(s, 0, "TAS-0001", "campo");
  por(s, 0, "REO-0001", "mao"); // Golpe Surpresa, Vermelho 1
  const formas = jogadasLegais(s, 0).filter((a) => a.tipo === "habilidade" && a.fonte === hostil);
  const bot = criarAprendiz(PESOS_INICIAIS, { variacao: 0 });
  assert.deepEqual(bot(formas, s, 0).pagamento, { Azul: 1 });
});
