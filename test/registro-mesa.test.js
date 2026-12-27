/** Leitura do registro para a mesa: turnos, jogador, tipo e cartas de cada linha. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CARTAS } from "../engine/cartas.js";
import { criarPartida, jogadasLegais, aplicarNoLugar } from "../engine/jogo.js";
import { criarAprendiz, carregarPesos } from "../bots/aprendiz.js";
import * as DECKS from "../sim/decks.js";
import { filtrar, leitor, porTurno } from "../web/src/registro.js";

const ler = leitor(CARTAS);
const cartasDe = (l) => l.partes.filter((p) => p.carta).map((p) => p.nome);

test("linha: tipo, jogador e cartas", () => {
  const carta = CARTAS.get("ACE-0001").name, outra = CARTAS.get("TAS-0001").name;
  const l = ler(`Burnout (J1) joga ${carta}.`);
  assert.deepEqual(l, { tipo: "jogada", grupo: "jogadas", jogador: 0, partes: [{ jogador: 0 }, " joga ", { carta: "ACE-0001", nome: carta }, "."] });
  assert.deepEqual(cartasDe(ler(`Dra. Nebula (J2) descarta do topo: ${carta}, ${outra}.`)), [carta, outra]);
  const tipo = (t) => { const x = ler(t); return [x.tipo, x.jogador]; };
  assert.deepEqual(tipo("Combate: ataque 7, 3 de dano em Dra. Nebula (J2) (29)."), ["dano", 1]);
  assert.deepEqual(tipo("Fenrir (J1) ganha 2 de Vida (30)."), ["vida", 0]);
  assert.deepEqual(tipo(`${carta} ganha 2 (5).`), ["ponto", null]);
  assert.deepEqual(tipo("Dado: J1 tirou 5, J2 tirou 2."), ["outro", null]);
  assert.deepEqual(tipo("Jogador 2 perde: desistiu."), ["fim", 1]);
  assert.deepEqual(tipo("Empate."), ["fim", null]);
});

test("turnos e filtro: cabeçalho por turno, turnos vazios somem, o fim aparece sempre", () => {
  const h = ["Dado: J1 tirou 5, J2 tirou 2.", "Turno 1: Burnout (J1).", "Turno 2: Spark (J2).", "Spark (J2) compra 1.", "Burnout (J1) perde 2 de Vida (0).", "Spark (J2) vence (vida)."];
  const ts = porTurno(h, ler);
  assert.deepEqual(ts.map((t) => [t.turno, t.jogador, t.linhas.length]), [[0, null, 1], [1, 0, 0], [2, 1, 3]]);
  assert.deepEqual(ts[2].linhas.map((l) => l.n), [3, 4, 5]);
  assert.deepEqual(filtrar(ts, "tudo").map((t) => t.turno), [0, 1, 2]);
  assert.deepEqual(filtrar(ts, "dano").map((t) => [t.turno, t.linhas.map((l) => l.n)]), [[2, [4, 5]]]);
  assert.deepEqual(filtrar(ts, "jogadas").map((t) => t.linhas.map((l) => l.n)), [[5]]);
});

test("partidas inteiras: toda linha tem tipo conhecido, e remontar as partes dá o texto do motor", () => {
  const decks = Object.values(DECKS).filter((d) => d?.mainDeck), semTipo = new Set(), citadas = new Set();
  for (let k = 0; k < decks.length * 2; k++) {
    const par = [decks[k % decks.length], decks[(k * 3 + 1) % decks.length]];
    const bots = [0, 1].map((j) => criarAprendiz(carregarPesos(), { semente: k * 2 + j, variacao: 0.5 }));
    const s = criarPartida(par, k);
    for (let n = 0; n < 3000 && !s.fim; n++) { const j = s.pendente?.jogador ?? s.prioridade; aplicarNoLugar(s, j, bots[j](jogadasLegais(s, j), s, j)); s.eventos = []; }
    const nome = (j) => CARTAS.get(s.jogadores[j].alterEgo).name;
    for (const texto of s.historico) {
      if (/^Turno \d/.test(texto)) continue;
      const l = ler(texto);
      if (texto.startsWith("Dado")) continue;
      assert.equal(l.partes.map((p) => (typeof p === "string" ? p : p.carta ? p.nome : `${nome(p.jogador)} (J${p.jogador + 1})`)).join(""), texto);
      assert.ok(l.jogador !== null || cartasDe(l).length || texto === "Empate." || texto.startsWith("Habilidade é"), `sem jogador nem carta: ${texto}`);
      // Depois de tirar jogadores e cartas não pode sobrar nome próprio no meio da frase.
      const resto = l.partes.filter((p) => typeof p === "string").join("").replace(/Alter Ego|DROP \p{L}+|Vida|Fase de Ativação|Tática - Superior/gu, "");
      assert.ok(!/ \p{Lu}/u.test(resto), `carta não reconhecida: ${texto}`);
      cartasDe(l).forEach((c) => citadas.add(c));
      if (l.tipo === "outro") semTipo.add(texto);
    }
  }
  assert.ok(citadas.size > 50, `só ${citadas.size} cartas citadas`);
  const esperado = [/embaralha/, / troca \d/, /não pode comprar/, /revela: /, /vale até/, /não ativará/];
  const novos = [...semTipo].filter((t) => !esperado.some((re) => re.test(t)));
  assert.deepEqual(novos, [], "linha nova no motor: dê um tipo a ela em web/src/registro.js");
});
