/** Acompanhar a partida: prévia do dano (motor) e jogada do oponente em destaque (fila da mesa). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CARTAS } from "../engine/cartas.js";
import { criarPartida, jogadasLegais, aplicar, previaDano, visaoDe } from "../engine/jogo.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { comDestaques, duracaoDe, passosDe } from "../web/src/animacao.js";
import { habilidadesDe, leitor } from "../web/src/registro.js";
import { partida, por } from "./ajuda.js";
import * as DECKS from "../sim/decks.js";

const LISTA = Object.values(DECKS).filter((d) => d?.mainDeck);

test("prévia do dano: ofensivas somam, defensivas e DEF descontam, nunca fica negativa e nada muda", () => {
  const s = partida({ decks: [DECKS.BURNOUT, DECKS.NEBULA], turno: 7 });
  const ae = (j) => CARTAS.get(s.jogadores[j].alterEgo).attributes;
  const base = previaDano(s, 0);
  assert.deepEqual(base, { ataque: ae(0).ataque, defensivas: 0, defesa: ae(1).defesa, dano: Math.max(0, ae(0).ataque - ae(1).defesa) });
  por(s, 0, "ACO-0001", "anexos"); por(s, 1, "RED-0002", "anexos");
  const copia = structuredClone(s), p = previaDano(s, 0);
  assert.deepEqual(s, copia);
  assert.ok(p.ataque > base.ataque && p.defensivas > 0);
  assert.equal(p.dano, Math.max(0, p.ataque - p.defensivas - p.defesa));
});

test("partidas inteiras: a prévia é igual ao dano de verdade, e toda jogada do oponente vira destaque", () => {
  const ler = leitor(CARTAS);
  let combates = 0, habilidades = 0, jogadas = 0;
  for (let k = 1; k <= 25; k++) {
    let s = criarPartida([LISTA[k % LISTA.length], LISTA[(k * 5 + 3) % LISTA.length]], k);
    const bots = [criarAleatorio(k), criarAleatorio(k + 1e6)];
    for (let passo = 0; passo < 500 && !s.fim; passo++) {
      s = { ...s, eventos: [] };
      const j = s.pendente ? s.pendente.jogador : s.prioridade, antes = s, atacante = s.combate?.atacante;
      const acao = bots[j](jogadasLegais(s, j), s, j), previa = s.combate ? previaDano(s, atacante) : null;
      s = aplicar(s, j, acao);
      const linhas = s.historico.slice(antes.historico.length);
      const conta = linhas.map((t) => /^Combate: ataque (\d+), (\d+) de dano/.exec(t)).find(Boolean);
      if (conta) { combates++; assert.deepEqual([previa.ataque, previa.dano], [Number(conta[1]), Number(conta[2])], linhas.join(" ")); }

      const visao = visaoDe(s, 1 - j), usadas = habilidadesDe(linhas, ler, j, visao.jogadores[j].alterEgo);
      const passos = passosDe(visao.eventos), com = comDestaques(passos, j, usadas, { visao });
      const mostra = com.filter((p) => p.tipo === "mostrar");
      assert.deepEqual(com.filter((p) => p.tipo !== "mostrar"), passos, "o destaque só acrescenta passos");
      for (const m of mostra) { assert.ok(CARTAS.has(m.jogada.id)); assert.ok(duracaoDe(m) > 0); }
      const jogou = linhas.map(ler).filter((l) => l.tipo === "jogada" && l.jogador === j);
      if (acao.tipo === "habilidade") { habilidades++; assert.equal(usadas.length, 1); }
      for (const l of jogou) { jogadas++; assert.ok(mostra.some((m) => CARTAS.get(m.jogada.id).name === l.partes.find((p) => p.carta).nome)); }
      assert.deepEqual(comDestaques(passos, 1 - j, [], { visao }).filter((p) => p.tipo === "mostrar" && p.jogada.carta !== undefined
        && visao.cartas[p.jogada.carta].dono === j), [], "a própria jogada não aparece");
    }
  }
  assert.ok(combates > 30 && habilidades > 10 && jogadas > 100, `${combates} ${habilidades} ${jogadas}`);
});
