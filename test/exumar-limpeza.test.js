/** Respostas do autor em 23/12/2026: ordem do Exumar, Exumar no meio de um efeito e limpeza do combate. */
import test from "node:test";
import assert from "node:assert/strict";
import { jogadasLegais } from "../engine/jogo.js";
import { FENRIR, SPARK } from "../sim/decks.js";
import { agir, escolher, passar, assentar, partida, por, darDrops } from "./ajuda.js";

function mesa(turno = 3) {
  const s = partida({ decks: [FENRIR, SPARK], turno });
  s.jogadores.forEach((p) => { p.drops = []; });
  return s;
}
/** Põe a carta no topo do deck (o topo é o começo da lista). */
const noTopo = (s, j, id) => { const i = por(s, j, id, "deck"); const d = s.jogadores[j].deck; d.unshift(d.pop()); return i; };
const nomes = (s) => s.historico.map((h) => (typeof h === "string" ? h : h.texto ?? JSON.stringify(h)));

test("Garganta do Diabo: a carta exumada resolve antes do resto do efeito", () => {
  let s = mesa();
  darDrops(s, 0, "Roxo", 1);
  const garganta = por(s, 0, "TAS-0007", "campo");
  const outra = noTopo(s, 0, "ACD-0011");   // vai ser descartada pela Compra Abissal
  const abissal = noTopo(s, 0, "ACA-0008"); // topo: descartada pela Garganta, tem Exumar
  s = assentar(agir(s, { tipo: "habilidade", fonte: garganta, n: 0 }));
  assert.equal(s.pendente.tipo, "exumar");
  s = assentar(escolher(s, (o) => o.carta === abissal));
  // A Compra Abissal já resolveu (descartou a outra carta); só agora a Garganta pede a carta que vai para o topo.
  assert.equal(s.pendente.tipo, "operacao");
  assert.ok(s.jogadores[0].descarte.includes(outra));
  assert.ok(s.pendente.opcoes.some((o) => o.carta === outra), "pode escolher a carta que a Compra Abissal descartou");
});

test("Ursa Maior com duas cartas de Exumar: quem descartou escolhe a ordem, e elas resolvem antes de pegar a carta", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 3);
  const ursa = por(s, 0, "ACD-0010", "mao");
  noTopo(s, 0, "ACD-0011");
  const busca = noTopo(s, 0, "ACE-0007");
  const abissal = noTopo(s, 0, "ACA-0008");
  s = assentar(agir(s, { tipo: "jogar", carta: ursa }));
  s = escolher(s, (o) => o.usar === true); // "você poderá descartar as três"
  s = assentar(s);
  assert.equal(s.pendente.tipo, "exumar");
  assert.match(s.pendente.texto, /escolha a carta que entra na pilha/);
  s = escolher(s, (o) => o.carta === busca); // entra primeiro: resolve por último
  assert.equal(s.pendente.tipo, "exumar");
  s = escolher(s, (o) => o.carta === abissal);
  s = assentar(s);
  while (s.pendente?.tipo === "exumar") s = assentar(escolher(s, (o) => o.nao)); // recusa o que a Compra Abissal descartar
  const h = nomes(s);
  const abissalResolveu = h.findLastIndex((t) => /Fenrir.*descarta do topo/.test(t));
  const buscaResolveu = h.findLastIndex((t) => /Spark.*descarta do topo/.test(t));
  assert.ok(abissalResolveu < buscaResolveu, "a última a entrar (Compra Abissal) resolve primeiro");
  assert.equal(s.pendente?.tipo, "operacao", "só depois a Ursa Maior pede a carta para a mão");
});

test("Exumar: recusar deixa as outras cartas no descarte", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 3);
  const ursa = por(s, 0, "ACD-0010", "mao");
  noTopo(s, 0, "ACD-0011"); noTopo(s, 0, "ACE-0007"); noTopo(s, 0, "ACA-0008");
  s = assentar(agir(s, { tipo: "jogar", carta: ursa }));
  s = assentar(escolher(s, (o) => o.usar === true));
  s = assentar(escolher(s, (o) => o.nao));
  assert.equal(s.exumar.length, 0);
  assert.equal(s.pendente?.tipo, "operacao");
});

test("Final do ataque: a carta ainda está anexada quando o efeito resolve, e não pode ser alvo até desanexar", () => {
  let s = mesa();
  darDrops(s, 1, "Azul", 2);
  const extorcao = por(s, 0, "ACO-0022", "anexos");
  const atracao = por(s, 1, "REE-0010", "mao");
  s = agir(s, { tipo: "atacar" });
  while (!s.pendente && s.combate?.etapa !== "limpeza") s = passar(s);
  if (s.pendente?.tipo === "gatilho") s = escolher(s, (o) => o.alvo === "AE1"); // jogador alvo
  while (!s.pendente && s.prioridade !== 1) s = passar(s);
  assert.equal(s.combate.etapa, "limpeza");
  assert.ok(s.jogadores[0].anexos.includes(extorcao), "ainda anexada");
  const jogadas = jogadasLegais(s, 1).filter((a) => a.carta === atracao);
  assert.ok(!jogadas.some((a) => a.alvo === extorcao), "Atração Magnética não pode devolver a Extorção");
  s = assentar(s);
  if (s.pendente) s = assentar(escolher(s, () => true)); // o Spark descarta uma carta da mão
  assert.ok(s.jogadores[0].descarte.includes(extorcao), "desanexou depois de resolver");
  assert.equal(s.combate, null);
});
