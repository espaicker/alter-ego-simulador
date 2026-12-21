import test from "node:test";
import assert from "node:assert/strict";
import { atributo } from "../engine/jogo.js";
import { KIMERA, SPARK } from "../sim/decks.js";
import { agir, escolher, assentar, partida, por, darDrops } from "./ajuda.js";

function kimeraAtacando() {
  const s = partida({ decks: [KIMERA, SPARK], turno: 3 });
  s.jogadores.forEach((p) => { p.drops = []; });
  darDrops(s, 0, "Amarelo", 2);
  const disparo = por(s, 0, "ACO-0011", "anexos");
  const feixe = por(s, 0, "ACO-0003", "anexos");
  return { s: agir(s, { tipo: "atacar" }), disparo, feixe };
}

test("Kimera resolve antes do Disparo Sequenciado: ativa o Alter Ego e o Disparo ganha 3 no mesmo ataque", () => {
  let { s, disparo, feixe } = kimeraAtacando();
  assert.equal(s.pendente.tipo, "ordemGatilhos");
  s = escolher(s, (o) => o.ae); // Kimera primeiro
  s = escolher(s, (o) => o.usar === true);
  s = escolher(assentar(s), (o) => o.carta === feixe);
  s = assentar(s);
  assert.equal(s.jogadores[0].ativo, true);
  assert.equal(s.jogadores[1].vida, 36 - (3 + 3 - 1), "AE 3 + Disparo 0+3, defesa 1");
  assert.equal(s.jogadores[0].descarte.includes(disparo), true, "desanexou depois do ataque");
});

test("Disparo antes da Kimera: o Alter Ego ainda não foi ativado, sem bônus", () => {
  let { s, feixe } = kimeraAtacando();
  s = escolher(s, (o) => o.carta !== undefined && o.carta !== feixe); // Disparo primeiro
  s = escolher(s, (o) => o.usar === true);
  s = escolher(assentar(s), (o) => o.carta === feixe);
  s = assentar(s);
  assert.equal(s.jogadores[1].vida, 36 - (3 - 1));
});
