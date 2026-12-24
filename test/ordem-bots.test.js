/** Bots e registros diante do pendente "ordemGatilhos" (vários gatilhos ao mesmo tempo). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { jogadasLegais, aplicar } from "../engine/jogo.js";
import { criarAprendiz } from "../bots/aprendiz.js";
import { criarPrevisor } from "../bots/previsor.js";
import { PESOS_INICIAIS } from "../bots/pesos-iniciais.js";
import { novoRegistro, anotar, repetir, VERSAO_REGISTRO } from "../engine/registro.js";
import { KIMERA, SPARK } from "../sim/decks.js";
import { agir, partida, por, darDrops } from "./ajuda.js";

function kimeraAtacando() {
  const s = partida({ decks: [KIMERA, SPARK], turno: 3 });
  s.jogadores.forEach((p) => { p.drops = []; });
  darDrops(s, 0, "Amarelo", 2);
  por(s, 0, "ACO-0011", "anexos"); // Disparo Sequenciado: confere se o Alter Ego foi ativado
  por(s, 0, "ACO-0003", "anexos");
  return agir(s, { tipo: "atacar" });
}

test("bot de pesos e previsor resolvem primeiro o efeito da Kimera, que ativa o Alter Ego", () => {
  const s = kimeraAtacando(), js = jogadasLegais(s, 0);
  assert.equal(s.pendente.tipo, "ordemGatilhos");
  for (const bot of [criarAprendiz(PESOS_INICIAIS, { variacao: 0 }), criarPrevisor({ semente: 2, mundos: 2 })]) {
    const a = bot(js, s, 0);
    assert.equal(s.pendente.opcoes[a.opcao].ae, true);
  }
});

test("registro: partida de versão antiga que não se repete é recusada com aviso claro", () => {
  assert.equal(novoRegistro([KIMERA, SPARK], 1, [true, true]).versao, VERSAO_REGISTRO);
  // Uma jogada que o motor de agora recusa, gravada na versão 1.
  const velho = { versao: 1, decks: [KIMERA, SPARK], semente: 1, pessoas: [true, true], acoes: [[0, { tipo: "atacar" }]], vencedor: undefined };
  assert.throws(() => repetir(velho), new RegExp(`versão antiga \\(1; a atual é ${VERSAO_REGISTRO}\\).*jogada 1`));
  assert.throws(() => repetir({ ...velho, antiga: "marcada" }), /versão antiga: marcada/);
  const atual = { ...velho, versao: VERSAO_REGISTRO };
  assert.throws(() => repetir(atual), /Jogada ilegal/, "na versão atual, erro é erro de verdade");
});

test("registro da versão atual repete partidas com escolha de ordem", () => {
  // Monta um registro a partir de uma partida nova e confere a repetição até o fim.
  const bots = [criarAprendiz(PESOS_INICIAIS, { semente: 3 }), criarAprendiz(PESOS_INICIAIS, { semente: 4 })];
  const decks = [KIMERA, SPARK], r = novoRegistro(decks, 21, [false, false]);
  let t = repetir({ ...r, acoes: [] });
  while (!t.fim && r.acoes.length < 4000) {
    const j = t.pendente ? t.pendente.jogador : t.prioridade, a = bots[j](jogadasLegais(t, j), t, j);
    anotar(r, j, a); t = aplicar(t, j, a);
  }
  r.vencedor = t.fim?.vencedor;
  assert.ok(t.fim, "partida terminou");
  assert.deepEqual(repetir(r).fim, t.fim);
});
