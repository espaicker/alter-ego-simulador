/** A cor escolhida na mesa chega ao motor, fica gravada e é a que o aprendizado lê. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { criarApp } from "../servidor/app.js";
import { jogadasLegais, criarPartida, aplicar } from "../engine/jogo.js";
import { novoRegistro, anotar } from "../engine/registro.js";
import { extrairDecisoes } from "../sim/aprender.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { SPARK, BURNOUT } from "../sim/decks.js";
import { agruparPagamentos } from "../web/src/textos.js";
import { partida, por, darDrops } from "./ajuda.js";

function mesa(azuis) {
  const s = partida({ turno: 3 });
  s.jogadores.forEach((p) => { p.drops = []; });
  darDrops(s, 0, "Vermelho", 1); darDrops(s, 0, "Azul", azuis);
  const hostil = por(s, 0, "TAS-0001", "campo");
  const { gerente } = criarApp({ pastaPartidas: mkdtempSync(join(tmpdir(), "alterego-")) });
  const p = gerente.criar({ modo: "local", decks: ["SPARK", "BURNOUT"], semente: 1 });
  p.s = s;
  return { p, hostil };
}
const ativos = (p, cor) => p.s.jogadores[0].drops.filter((d) => d.ativo && d.cor === cor).length;

test("servidor: paga com a cor que o jogador escolheu, e não com a primeira da lista", () => {
  for (const cor of ["Azul", "Vermelho"]) {
    const { p, hostil } = mesa(1);
    p.jogar(0, p.versao, { tipo: "habilidade", fonte: hostil, n: 0, pagamento: { [cor]: 1 } });
    assert.equal(ativos(p, cor), 0);
    assert.equal(ativos(p, cor === "Azul" ? "Vermelho" : "Azul"), 1);
    assert.deepEqual(p.registro.acoes.find(([, x]) => x.tipo === "habilidade")[1].pagamento, { [cor]: 1 });
  }
});

test("servidor: recusa pagamento que o motor não ofereceu; sem pagamento, o motor escolhe", () => {
  const { p, hostil } = mesa(2), a = { tipo: "habilidade", fonte: hostil, n: 0 };
  for (const pagamento of [{ Verde: 1 }, { Azul: 2 }, "Azul", 1]) assert.throws(() => p.jogar(0, p.versao, { ...a, pagamento }), /legais/);
  p.jogar(0, p.versao, a);
  assert.equal(ativos(p, "Azul"), 1);
  assert.equal(ativos(p, "Vermelho"), 1);
});

test("aprendizado: a escolhida é a jogada com as cores certas", () => {
  const decks = [SPARK, BURNOUT], r = novoRegistro(decks, 3, [true, true]);
  let s = criarPartida(decks, 3), esperada = null;
  const bot = criarAleatorio(3);
  for (let n = 0; n < 3000 && esperada === null; n++) {
    assert.ok(!s.fim, "a partida precisa chegar a uma escolha de cores");
    const j = s.pendente ? s.pendente.jogador : s.prioridade, js = jogadasLegais(s, j);
    const iguais = agruparPagamentos(js.filter((a) => a.tipo !== "escolher")).find((g) => g.length > 1);
    const a = iguais ? iguais.at(-1) : bot(js, s, j);
    if (iguais) esperada = js.indexOf(a);
    anotar(r, j, a); s = aplicar(s, j, a);
  }
  assert.equal(extrairDecisoes(r).at(-1).escolhida, esperada);
});

test("mesa: jogadas que só mudam nas cores viram um grupo", () => {
  const { p } = mesa(1), hab = jogadasLegais(p.s, 0).filter((a) => a.tipo === "habilidade");
  const grupos = agruparPagamentos(hab);
  assert.ok(grupos.some((g) => g.length === 2));
  assert.equal(grupos.flat().length, hab.length);
});
