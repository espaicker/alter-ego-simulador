import test from "node:test";
import assert from "node:assert/strict";
import { criarPartida, jogadasLegais, aplicar, atributo, visaoDe, validarMonteDrops, cartasSemDropSuficiente } from "../engine/jogo.js";
import { CARTAS, COMPORTAMENTO } from "../engine/cartas.js";
import { OPERACOES } from "../engine/operacoes.js";
import * as DECKS from "../sim/decks.js";
const { BURNOUT, SPARK } = DECKS;
import { jogar } from "../sim/rodar.js";
import { criarAleatorio } from "../bots/aleatorio.js";

import { agir, escolher, passar, passarDois, assentar, partida, por as porQualquer, darDrops, semCarta } from "./ajuda.js";
/** Nestes testes a carta precisa estar no deck de teste. */
const por = (s, j, id, zona) => porQualquer(s, j, id, zona, { criar: false });

test("mão inicial de 5; quem começa não compra nem ataca; o segundo compra e ataca", () => {
  let s = partida();
  assert.equal(s.jogadores[0].mao.length, 5);
  assert.ok(!jogadasLegais(s, 0).some((a) => a.tipo === "atacar"));
  s = partida({ turno: 2 });
  assert.equal(s.jogadores[1].mao.length, 6);
  assert.ok(jogadasLegais(s, 1).some((a) => a.tipo === "atacar"));
});

test("quem vence o dado pode escolher que o oponente comece", () => {
  const s = criarPartida([SPARK, BURNOUT], 3), v = s.pendente.jogador;
  assert.equal(escolher(s, (o) => o.comeca !== v).ativo, 1 - v);
});

test("mulligan: troca só as escolhidas e mantém 5 na mão", () => {
  let s = escolher(criarPartida([SPARK, BURNOUT], 5), (o) => o.comeca === 0);
  const antes = s.jogadores[0].mao, trocar = antes.slice(0, 2);
  s = escolher(s, (o) => o.trocar.length === 2 && trocar.every((i) => o.trocar.includes(i)));
  assert.equal(s.jogadores[0].mao.length, 5);
  assert.equal(s.jogadores[0].deck.length, 45);
  antes.slice(2).forEach((i) => assert.ok(s.jogadores[0].mao.includes(i)));
  trocar.forEach((i) => assert.ok(s.jogadores[0].deck.includes(i)));
});

test("DROPs: de 0 a 2 por turno, em qualquer combinação de cores", () => {
  let s = escolher(criarPartida([SPARK, BURNOUT], 5), (o) => o.comeca === 0);
  s = escolher(escolher(s, (o) => !o.trocar.length), (o) => !o.trocar.length);
  assert.deepEqual(s.pendente.opcoes.map((o) => o.cores.length).sort(), [0, 1, 1, 2, 2, 2]);
});

test("preparação reativa Alter Ego, DROPs e Táticas do jogador do turno", () => {
  let s = partida();
  const t = por(s, 0, "TAS-0003", "campo");
  s.jogadores[0].ativo = false; s.cartas[t].ativo = false; s.jogadores[0].drops.forEach((d) => { d.ativo = false; });
  s = escolher(passarDois(s), (o) => !o.cores.length);
  assert.equal(s.cartas[t].ativo, false, "turno do oponente não reativa");
  s = passarDois(s);
  assert.ok(s.jogadores[0].ativo && s.cartas[t].ativo && s.jogadores[0].drops.every((d) => d.ativo));
});

test("etapa final: descarta até 10 cartas", () => {
  let s = partida();
  s.jogadores[0].mao.push(...s.jogadores[0].deck.splice(0, 7));
  s = passarDois(s);
  while (s.pendente.tipo === "limiteMao") s = escolher(s, () => true);
  assert.equal(s.jogadores[0].mao.length, 10);
  assert.equal(s.turno, 2);
});

test("REGRAS exemplo 1: Spark + Feixe Rápido contra Burnout + Arame Farpado", () => {
  let s = partida({ turno: 3 });
  const feixe = por(s, 0, "ACO-0003", "anexos"), arame = por(s, 1, "ACD-0001", "anexos");
  s = agir(s, { tipo: "atacar" });
  s = escolher(s, (o) => o.usar === false);
  s = assentar(s);
  assert.equal(s.jogadores[1].vida, 40 - 3, "4 de ataque, 1 absorvido");
  assert.ok(s.jogadores[1].descarte.includes(arame));
  assert.equal(s.pendente, null, "o alvo é só o oponente: não pergunta");
  assert.ok(s.jogadores[0].descarte.includes(feixe));
  assert.equal(s.jogadores[0].vida, 34, "Arame Farpado tira 2");
  assert.equal(s.fase, "principal");
  assert.ok(!jogadasLegais(s, 0).some((a) => a.tipo === "atacar"), "Alter Ego desativado não ataca");
});

test("REGRAS exemplo 2: a defesa mais abaixo recebe primeiro e o excedente passa", () => {
  let s = partida({ turno: 3 });
  const olhos = por(s, 1, "ACD-0011", "anexos"), vital = por(s, 1, "ACD-0012", "anexos");
  s = assentar(escolher(agir(s, { tipo: "atacar" }), (o) => o.usar === false));
  assert.equal(s.jogadores[1].vida, 40);
  assert.ok(s.jogadores[1].descarte.includes(vital));
  assert.equal(atributo(s, olhos), 1);
  s = escolher(passarDois(s), (o) => !o.cores.length);
  assert.equal(atributo(s, olhos), 1, "não regenera");
});

test("exemplo do autor: defesas 3 e 2 sofrendo 4", () => {
  let s = partida({ turno: 3 });
  const segunda = por(s, 1, "ACD-0012", "anexos"), primeira = por(s, 1, "ACD-0011", "anexos");
  s.cartas[segunda].bonus = 1; // resistência 2
  por(s, 0, "ACO-0003", "anexos"); // ataque total 4
  s = assentar(escolher(agir(s, { tipo: "atacar" }), (o) => o.usar === false));
  assert.ok(s.jogadores[1].descarte.includes(primeira));
  assert.equal(atributo(s, segunda), 1);
  assert.equal(s.jogadores[1].vida, 40);
});

test("REGRAS exemplo 3: resposta resolve primeiro; comprar dispara o Spark", () => {
  let s = partida({ turno: 3 });
  darDrops(s, 0, "Azul", 2); darDrops(s, 1, "Vermelho", 1);
  const feixe = por(s, 0, "ACO-0003", "mao"), ign = por(s, 1, "REE-0001", "mao");
  s = passarDois(agir(s, { tipo: "jogar", carta: feixe }));
  assert.ok(s.jogadores[0].anexos.includes(feixe));
  assert.equal(s.pilha.length, 1, "efeito ao anexar na pilha");
  const mao = s.jogadores[0].mao.length;
  s = passar(s);
  s = agir(s, { tipo: "jogar", carta: ign, alvo: "AE0" });
  s = passarDois(s);
  assert.equal(s.jogadores[0].vida, 35);
  assert.equal(s.jogadores[0].mao.length, mao, "a compra ainda não resolveu");
  assert.ok(s.jogadores[1].descarte.includes(ign));
  s = passarDois(s);
  assert.equal(s.jogadores[0].mao.length, mao + 1);
  s = assentar(s); // Spark: só o oponente pode ser alvo
  assert.equal(s.jogadores[1].vida, 40 - 1);
});

test("a compra normal do turno não dispara o Spark", () => {
  const s = partida({ turno: 3 });
  assert.equal(s.pilha.length, 0);
  assert.equal(s.jogadores[1].vida, 40);
});

test("Ação não pode ser jogada em resposta nem no turno do oponente; Reação pode", () => {
  let s = partida({ turno: 3 });
  darDrops(s, 1, "Vermelho", 4);
  const bola = por(s, 1, "ACE-0001", "mao"), ign = por(s, 1, "REE-0001", "mao");
  s = passar(s);
  const l = jogadasLegais(s, 1);
  assert.ok(!l.some((a) => a.carta === bola) && l.some((a) => a.carta === ign));
});

test("habilidade lenta: só no próprio turno; com pilha, só responde a Ação", () => {
  let s = partida({ turno: 2 });
  darDrops(s, 0, "Vermelho", 1); darDrops(s, 1, "Vermelho", 2);
  const bola = por(s, 1, "ACE-0001", "mao"), ign = por(s, 0, "REE-0001", "mao");
  // Hostilidade Superior: habilidade lenta de Tática. (A primeira do Burnout ficou rápida em 24/12.)
  const tatica = porQualquer(s, 1, "TAS-0001", "campo");
  const usa = (x, j) => jogadasLegais(x, j).some((a) => a.tipo === "habilidade" && a.fonte === tatica);
  assert.ok(usa(s, 1));
  let r = passar(agir(s, { tipo: "jogar", carta: bola, alvo: "AE0" }));
  assert.ok(usa(r, 1), "responde à própria Ação");
  r = agir(passar(s), { tipo: "jogar", carta: ign, alvo: "AE1" });
  assert.ok(!usa(r, 1), "não responde a Reação");
  const t3 = partida({ turno: 3 }); porQualquer(t3, 1, "TAS-0001", "campo");
  assert.ok(!jogadasLegais(passar(t3), 1).some((a) => a.tipo === "habilidade" && a.fonte !== "AE"), "não usa no turno do oponente");
});

test("custo exige a cor; Transpor aceita qualquer uma", () => {
  const s = partida();
  s.jogadores[0].drops = [{ cor: "Vermelho", ativo: true }, { cor: "Vermelho", ativo: true }];
  const feixe = por(s, 0, "ACO-0003", "mao"), conv = por(s, 0, "REA-0004", "mao");
  const l = jogadasLegais(s, 0);
  assert.ok(!l.some((a) => a.carta === feixe) && l.some((a) => a.carta === conv));
});

test("Conversão Automática: uma carta vai para o fundo e compra duas", () => {
  let s = partida();
  const conv = por(s, 0, "REA-0004", "mao"), mao = s.jogadores[0].mao.length;
  s = passarDois(agir(s, { tipo: "jogar", carta: conv }));
  const vai = s.pendente.opcoes[0].carta;
  s = escolher(s, (o) => o.carta === vai);
  assert.equal(s.jogadores[0].mao.length, mao - 1 - 1 + 2);
  assert.equal(s.jogadores[0].deck.at(-1), vai);
});

test("Improvisar: joga do descarte e vai para o fundo do deck", () => {
  let s = partida();
  const ign = por(s, 0, "REE-0001", "descarte");
  s = passarDois(agir(s, { tipo: "jogar", carta: ign, alvo: "AE1" }));
  assert.equal(s.jogadores[1].vida, 40 - 1);
  assert.equal(s.jogadores[0].deck.at(-1), ign);
});

test("Premeditar 2 compra duas e devolve duas na ordem escolhida", () => {
  let s = partida({ turno: 3 });
  darDrops(s, 0, "Azul", 2);
  const c = por(s, 0, "ACO-0004", "mao"), mao = s.jogadores[0].mao.length;
  s = passarDois(passarDois(agir(s, { tipo: "jogar", carta: c })));
  const [a, b] = s.jogadores[0].mao;
  s = escolher(s, (o) => o.carta === a && o.onde === "topo");
  s = escolher(s, (o) => o.carta === b && o.onde === "fundo");
  assert.equal(s.jogadores[0].deck[0], a);
  assert.equal(s.jogadores[0].deck.at(-1), b);
  assert.equal(s.jogadores[0].mao.length, mao - 1);
});

test("Reforçar 2: outra carta anexada ganha 2; sem outra, nada acontece", () => {
  let s = partida({ turno: 2 });
  darDrops(s, 1, "Verde", 2);
  const olhos = por(s, 1, "ACD-0011", "anexos"), v = por(s, 1, "ACD-0012", "mao");
  s = assentar(agir(s, { tipo: "jogar", carta: v }));
  assert.equal(atributo(s, olhos), 5);
  assert.equal(atributo(s, v), 1);
});

test("Olhos de Tigre cobra descarte como custo adicional", () => {
  let s = partida({ turno: 2 });
  const o = por(s, 1, "ACD-0011", "mao"), x = s.jogadores[1].mao.find((i) => i !== o);
  s = agir(s, { tipo: "jogar", carta: o, descarta: x });
  assert.ok(s.jogadores[1].descarte.includes(x), "descarte é pago antes de resolver");
});

test("Frenesi, Beijo do Vampiro e Hostilidade Superior entram na conta do combate", () => {
  let s = partida({ turno: 2 });
  darDrops(s, 1, "Vermelho", 2);
  const f = por(s, 1, "ACO-0017", "mao");
  por(s, 1, "ACO-0008", "anexos");
  s = assentar(agir(s, { tipo: "jogar", carta: f }));
  assert.equal(s.jogadores[1].vida, 40 - 2);
  s = assentar(agir(s, { tipo: "atacar" }));
  assert.equal(s.jogadores[1].vida, 40 - 2 + 1, "Beijo do Vampiro cura 1");
  assert.equal(s.jogadores[0].vida, 36 - (5 + 4 + 1 - 1), "menos a defesa 1 do Spark");

  let h = partida({ turno: 3 });
  por(h, 0, "TAS-0001", "campo");
  h = assentar(agir(h, jogadasLegais(h, 0).find((a) => a.tipo === "habilidade")));
  h = assentar(agir(h, { tipo: "atacar" }));
  if (h.pendente) h = assentar(escolher(h, (o) => o.usar === false));
  assert.equal(h.jogadores[1].vida, 40 - 4);
  assert.equal(h.jogadores[0].danoBaseExtra, 0, "vale só um combate");
});

test("Sobrecarga ganha 4 com cinco ou mais cartas na mão", () => {
  const s = partida(), c = por(s, 0, "ACO-0005", "anexos");
  s.jogadores[0].mao = s.jogadores[0].mao.slice(0, 5);
  while (s.jogadores[0].mao.length < 5) s.jogadores[0].mao.push(s.jogadores[0].deck.shift());
  assert.equal(atributo(s, c), 4);
  s.jogadores[0].mao.pop();
  assert.equal(atributo(s, c), 0);
});

test("Burnout: primeira habilidade uma vez por turno; a segunda exige ter causado perda", () => {
  let s = partida({ turno: 2 });
  const habs = (x) => [...new Set(jogadasLegais(x, 1).filter((a) => a.tipo === "habilidade").map((a) => a.n))]; // sem repetir os jeitos de pagar
  assert.deepEqual(habs(s), [0]);
  s = assentar(agir(s, { tipo: "habilidade", fonte: "AE", n: 0 }));
  assert.equal(s.jogadores[0].vida, 35);
  assert.deepEqual(habs(s), [1]);
  const desc = s.jogadores[1].descarte.length;
  s = passarDois(agir(s, { tipo: "habilidade", fonte: "AE", n: 1 }));
  assert.equal(s.pendente, null);
  assert.equal(s.jogadores[1].descarte.length, desc + 2);
});

test("Táticas: Segundo Sol, Sétima Lua Cheia e Dissipação", () => {
  let s = partida({ turno: 2 });
  darDrops(s, 0, "Azul", 1);
  const sol = por(s, 1, "TAB-0001", "campo"), dis = por(s, 0, "REA-0005", "mao");
  por(s, 1, "TAB-0003", "campo");
  s = assentar(agir(s, { tipo: "habilidade", fonte: sol, n: 0 }));
  assert.equal(s.jogadores[0].vida, 35);
  assert.equal(s.cartas[sol].ativo, false);
  s = assentar(agir(passar(s), { tipo: "jogar", carta: dis, alvo: sol }));
  assert.ok(s.jogadores[1].mao.includes(sol));
  assert.equal(s.jogadores[1].vida, 40 + 1, "Sétima Lua Cheia vê a Tática sair");
});

test("deck vazio só é derrota na própria etapa de compra", () => {
  let s = partida();
  s.jogadores[1].deck = s.jogadores[1].deck.slice(0, 1);
  s = passarDois(s); // turno 2: J2 compra a última carta e continua no jogo
  assert.equal(s.jogadores[1].deck.length, 0);
  assert.equal(s.fim, null);
  s = passarDois(escolher(s, (o) => !o.cores.length));
  assert.equal(s.fim, null, "no turno do oponente também não perde");
  s = passarDois(escolher(s, (o) => !o.cores.length));
  assert.deepEqual(s.fim, { vencedor: 0, motivo: "deck" });
});

test("comprar por efeito com o deck vazio não é derrota", () => {
  let s = partida({ turno: 3 });
  const t = por(s, 0, "TAS-0003", "campo");
  s.jogadores[0].deck = [];
  s = assentar(agir(s, { tipo: "habilidade", fonte: t, n: 0 }));
  assert.equal(s.fim, null);
  assert.equal(s.pilha.length, 0, "não comprou, então o Spark não dispara");
});

test("as defensivas absorvem primeiro; a defesa do Alter Ego reduz só o que sobrou", () => {
  let s = partida({ decks: [BURNOUT, SPARK], turno: 3 });
  const d = por(s, 1, "ACD-0001", "anexos");
  s.cartas[d].bonus = 2; // resistência 3 contra ataque 5: sobram 2, menos 1 do Spark
  s = agir(s, { tipo: "atacar" });
  s = assentar(s);
  assert.equal(s.jogadores[1].vida, 35);
  assert.ok(s.jogadores[1].descarte.includes(d));
});

test("monte de DROPs: 10 no total, nas cores do Alter Ego, e acaba", () => {
  const com = (dropPile) => ({ ...BURNOUT, dropPile });
  assert.deepEqual(validarMonteDrops(com({ Vermelho: 8, Verde: 2 })), []);
  assert.equal(validarMonteDrops(com({ Vermelho: 8, Verde: 3 })).length, 1);
  assert.equal(validarMonteDrops(com({ Vermelho: 8, Azul: 2 })).length, 1);
  assert.throws(() => criarPartida([com({ Vermelho: 9 }), SPARK], 1), /9\/10/);
  let s = partida({ decks: [com({ Vermelho: 2, Verde: 8 }), SPARK] });
  s.jogadores[0].monteDrops = { Vermelho: 1, Verde: 0 };
  s = escolher(passarDois(s), (o) => !o.cores.length);
  s = passarDois(s);
  assert.deepEqual(s.pendente.opcoes.map((o) => o.cores), [[], ["Vermelho"]]);
  s = passarDois(escolher(s, (o) => o.cores.length));
  s = passarDois(escolher(s, (o) => !o.cores.length));
  assert.equal(s.fase, "principal", "sem DROPs no monte, a etapa é pulada");
});

test("aviso de custo maior que os DROPs da cor: Tributo Vital pede 7 vermelhos", () => {
  const deck = (Vermelho) => ({ alterEgoId: "AE-0001", mainDeck: { "ACE-0005": 1, "ACD-0006": 1 }, dropPile: { Vermelho, Verde: 10 - Vermelho } });
  assert.deepEqual(cartasSemDropSuficiente(deck(7)), []);
  assert.deepEqual(cartasSemDropSuficiente(deck(6)).map((c) => c.id), ["ACE-0005"]);
  assert.deepEqual(cartasSemDropSuficiente(deck(8)).map((c) => c.id), ["ACD-0006"], "8/2 não paga verde de custo 3");
});

test("habilidade rápida vale no turno do oponente e responde a Reação", () => {
  let s = partida({ turno: 3 });
  darDrops(s, 0, "Vermelho", 1);
  s = agir(s, { tipo: "jogar", carta: por(s, 0, "REE-0001", "mao"), alvo: "AE1" });
  // Burnout: "Uma vez durante o turno" é rápida (autor, 24/12/2026). A segunda também, desde 28/12/2026,
  // mas exige que um oponente tenha perdido Vida pelos seus efeitos neste turno.
  const habs = jogadasLegais(s, 1).filter((a) => a.tipo === "habilidade");
  assert.ok(habs.length && habs.every((a) => a.fonte === "AE" && a.n === 0));
  s.jogadores[1].causouPerda = true;
  assert.ok(jogadasLegais(s, 1).some((a) => a.fonte === "AE" && a.n === 1));
});

test("sem monte de DROPs no deck, cada jogador escolhe 10 entre 20 antes do dado", () => {
  const { dropPile: _a, ...a } = BURNOUT, { dropPile: _b, ...b } = SPARK;
  let s = criarPartida([a, b], 4);
  assert.equal(s.pendente.tipo, "monteDrops");
  assert.equal(s.pendente.opcoes.length, 11);
  assert.deepEqual(visaoDe(s, 1).pendente, { jogador: 0, aguardando: true });
  s = escolher(s, (o) => o.monte.Vermelho === 8 && o.monte.Verde === 2);
  assert.deepEqual(visaoDe(s, 1).jogadores[0].monteDrops, { total: 10 }, "o oponente não vê a divisão");
  s = escolher(s, (o) => o.monte.Azul === 5);
  assert.equal(s.pendente.tipo, "quemComeca");
});

test("cancelar: a carta de anexar pode ser cancelada antes de anexar", () => {
  let s = partida({ decks: [BURNOUT, SPARK], turno: 3 });
  darDrops(s, 0, "Vermelho", 2); darDrops(s, 1, "Azul", 2);
  const f = por(s, 0, "ACO-0017", "mao"), q = por(s, 1, "REE-0003", "mao");
  s = agir(s, { tipo: "jogar", carta: f });
  s = assentar(agir(s, { tipo: "jogar", carta: q, alvo: s.pilha[0].id }));
  assert.ok(s.jogadores[0].descarte.includes(f) && !s.jogadores[0].anexos.length);
  assert.equal(s.jogadores[0].vida, 40, "Ao anexar não disparou");
});

test("cancelar: Queda de Força e Sinal de Alerta só em carta do oponente; Sinal a põe no topo do deck dele", () => {
  let s = partida({ turno: 3 });
  darDrops(s, 0, "Azul", 6); darDrops(s, 1, "Azul", 5);
  const feixe = por(s, 0, "ACO-0003", "mao"), queda = por(s, 0, "REE-0003", "mao"), sinal = por(s, 0, "REE-0011", "mao"), dele = porQualquer(s, 1, "REE-0011", "mao");
  s = agir(s, { tipo: "jogar", carta: feixe });
  assert.ok(!jogadasLegais(passar(s), 0).some((a) => [queda, sinal].includes(a.carta)));
  s = assentar(agir(s, { tipo: "jogar", carta: dele, alvo: s.pilha[0].id }));
  assert.equal(s.jogadores[0].deck[0], feixe);
});

test("Silêncio cancela a habilidade do Alter Ego que está na pilha", () => {
  let s = partida({ decks: [BURNOUT, SPARK], turno: 3 });
  darDrops(s, 1, "Azul", 1);
  const x = por(s, 1, "REE-0009", "mao");
  s = agir(s, { tipo: "habilidade", fonte: "AE", n: 0 });
  s = assentar(agir(s, { tipo: "jogar", carta: x, alvo: s.pilha[0].id }));
  assert.equal(s.jogadores[1].vida, 36);
});

test("correções das imagens valem por cima do JSON do site", () => {
  assert.equal(CARTAS.get("ACD-0011").type, "Reação");
  assert.equal(CARTAS.get("TAS-0005").name, "Serenidade do Predador");
  assert.equal(CARTAS.get("ACD-0008").attributes.defesa, 1);
  assert.equal([...CARTAS.values()].filter((c) => !["Drop", "Alter Ego"].includes(c.type)).length, 100);
  const s = partida({ turno: 3 });
  darDrops(s, 1, "Verde", 1);
  const o = por(s, 1, "ACD-0011", "mao");
  assert.ok(jogadasLegais(passar(s), 1).some((a) => a.carta === o), "Olhos de Tigre é Reação: vale no turno do oponente");
});

test("a visão esconde mão e deck do oponente, e o estado original não muda", () => {
  const s = partida({ turno: 3 }), copia = JSON.stringify(s), v = visaoDe(s, 0);
  s.jogadores[1].mao.forEach((i) => assert.ok(v.cartas[i].oculta));
  s.jogadores[0].deck.forEach((i) => assert.ok(v.cartas[i].oculta));
  s.jogadores[0].mao.forEach((i) => assert.ok(!v.cartas[i].oculta));
  assert.equal(v.rng, undefined);
  passar(s);
  assert.equal(JSON.stringify(s), copia);
});

test("recusa carta não implementada e jogada ilegal", async () => {
  const ruim = { ...SPARK, mainDeck: { ...SPARK.mainDeck, "REA-0009": 2 } };
  await semCarta("REA-0009", () => assert.throws(() => criarPartida([ruim, BURNOUT], 1), /não implementadas/));
  assert.throws(() => agir(partida(), { tipo: "atacar" }), /ilegal/);
});

test("toda operação usada pelas cartas existe", () => {
  const acha = (x) => {
    if (Array.isArray(x) && typeof x[0] === "string" && x[0] in OPERACOES) return;
    if (x?.ops) x.ops.forEach(([op]) => assert.ok(op in OPERACOES, op));
    if (x?.efeito) x.efeito.forEach(([op]) => assert.ok(op in OPERACOES, op));
    if (x && typeof x === "object") Object.values(x).forEach(acha);
  };
  Object.values(COMPORTAMENTO).forEach(acha);
});

test("1.000 partidas aleatórias, com todos os decks de teste, terminam sem perder nem duplicar cartas e repetem com a mesma semente", () => {
  const todos = Object.values(DECKS), par = (k) => [todos[k % todos.length], todos[Math.floor(k / todos.length) % todos.length]];
  const confere = (s) => s.jogadores.forEach((p, j) => {
    const naPilha = [...s.pilha, ...(s.resolvendo ? [s.resolvendo] : [])].filter((x) => x.tipo === "carta" && s.cartas[x.carta].dono === j).map((x) => x.carta);
    const todas = [...p.deck, ...p.mao, ...p.descarte, ...p.campo, ...p.anexos, ...naPilha];
    assert.equal(todas.length, 50);
    assert.equal(new Set(todas).size, 50);
    assert.equal(p.drops.length + Object.values(p.monteDrops).reduce((a, b) => a + b, 0), 10);
  });
  let interrompidas = 0;
  for (let k = 1; k <= 1000; k++) {
    const { s, acoes, interrompida } = jogar(par(k), k, [criarAleatorio(k), criarAleatorio(k + 1e6)], confere);
    if (interrompida) interrompidas++;
    if (k % 100 === 0) {
      let r = criarPartida(par(k), k);
      for (const [j, a] of acoes) r = aplicar(r, j, a);
      assert.deepEqual({ ...r, historico: 0, eventos: 0 }, { ...s, historico: 0, eventos: 0 });
    }
  }
  assert.ok(interrompidas <= 20, `${interrompidas} partidas passaram de 300 turnos`);
});
