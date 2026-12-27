/** Fila de animações da mesa (web/src/animacao.js) e os eventos que o servidor manda para ela. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarPartida, jogadasLegais, aplicar, visaoDe, atributo } from "../engine/jogo.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { criarApp } from "../servidor/app.js";
import { avancar, duracaoDe, passosDe, DURACAO } from "../web/src/animacao.js";
import * as DECKS from "../sim/decks.js";

const LISTA = Object.values(DECKS).filter((d) => d?.mainDeck);
const tipos = (eventos) => passosDe(eventos).map((p) => [p.tipo, p.eventos.length]);

test("passos: junta só o que é um movimento só", () => {
  const e = (tipo, jogador, carta, resto) => ({ tipo, jogador, carta, ...resto });
  assert.deepEqual(tipos([e("embaralhar", 0), e("embaralhar", 1), e("embaralhar", 1)]), [["embaralhar", 2], ["embaralhar", 1]]);
  assert.deepEqual(tipos([e("comprar", 0, 1), e("comprar", 0, 2)]), [["comprar", 1], ["comprar", 1]]);
  assert.deepEqual(tipos([e("desativar", 0, "D0"), e("desativar", 0, "D1"), e("jogar", 0, 5)]), [["desativar", 2], ["jogar", 1]]);
  assert.deepEqual(tipos([e("drop", 0, "D0"), e("drop", 0, "D1")]), [["drop", 2]]);
  assert.deepEqual(tipos([e("desanexar", 0, 5, { para: "descarte" }), e("descartar", 0, 5, { de: "anexos" })]), [["descartar", 2]]);
  assert.deepEqual(tipos([e("desanexar", 0, 5, { para: "mao" }), e("descartar", 0, 6, { de: "mao" })]), [["desanexar", 1], ["descartar", 1]]);
  assert.deepEqual(tipos([e("exumar", 0, 5, { para: "anexos" }), e("anexar", 0, 5)]), [["anexar", 2]]);
});

test("a visão montada pelos eventos chega ao estado do servidor, nos dois lados da mesa", () => {
  const dadosDe = (s, j) => ({
    jogador: j, jogadas: [], visao: visaoDe(s, j),
    atributos: Object.fromEntries(s.jogadores.flatMap((p) => p.anexos).map((i) => [i, atributo(s, i)])),
  });
  const vistos = new Set();
  for (let k = 1; k <= 20; k++) {
    let s = criarPartida([LISTA[k % LISTA.length], LISTA[(k * 5 + 3) % LISTA.length]], k);
    const bots = [criarAleatorio(k), criarAleatorio(k + 1e6)];
    for (let passo = 0; passo < 500 && !s.fim; passo++) {
      s = { ...s, eventos: [] };
      const j = s.pendente ? s.pendente.jogador : s.prioridade, antes = s;
      s = aplicar(s, j, bots[j](jogadasLegais(s, j), s, j));
      if (!s.eventos.length) continue;
      for (const q of [0, 1]) {
        const inicio = dadosDe(antes, q), copia = structuredClone(inicio), final = dadosDe(s, q);
        let d = inicio;
        for (const p of passosDe(final.visao.eventos)) { vistos.add(p.tipo); assert.ok(duracaoDe(p) > 0, p.tipo); d = avancar(d, p.eventos, final); }
        assert.deepEqual(inicio, copia, "não mexe no estado que está na tela");
        assert.deepEqual(d.jogadas, []); assert.equal(d.visao.pendente, null);
        d.visao.jogadores.forEach((p, x) => {
          const f = final.visao.jogadores[x], ordem = (l) => (Array.isArray(l) ? [...l].sort((a, b) => a - b) : l);
          for (const z of ["descarte", "anexos", "drops", "monteDrops"]) assert.deepEqual(z === "descarte" || z === "anexos" ? ordem(p[z]) : p[z], z === "descarte" || z === "anexos" ? ordem(f[z]) : f[z], z);
          assert.equal(p.ativo, f.ativo);
          for (const i of f.anexos) assert.equal(d.visao.cartas[i].ativo, final.visao.cartas[i].ativo);
          for (const i of f.campo) if (p.campo.includes(i)) assert.equal(d.visao.cartas[i].ativo, final.visao.cartas[i].ativo);
        });
        for (const x of final.visao.pilha) if (x.tipo === "carta") assert.ok(d.visao.pilha.concat(d.visao.resolvendo ?? []).some((y) => y.carta === x.carta), "carta na pilha");
      }
    }
  }
  for (const t of Object.keys(DURACAO).filter((t) => t !== "mostrar") /* só da tela: test/acompanhar.test.js */) if (t !== "destruida") assert.ok(vistos.has(t), `nenhuma partida passou por ${t}`);
});

test("servidor: manda só os eventos da última mudança, sem buraco entre uma mensagem e outra", () => {
  const { gerente } = criarApp({ pastaPartidas: null });
  const p = gerente.criar({ modo: "local", decks: ["SPARK", "BURNOUT"], semente: 1 });
  p.gravar = () => {};
  let ultimo = 0, mensagens = 0;
  const receber = () => {
    const v = p.resposta(0).visao;
    assert.deepEqual(v.eventos.map((e) => e.n), Array.from({ length: v.proximoEvento - 1 - ultimo }, (_, k) => ultimo + 1 + k));
    ultimo = v.proximoEvento - 1; mensagens++;
  };
  receber();
  p.ouvintes.add(receber);
  let decisoes = 0;
  for (let k = 0; k < 60 && !p.s.fim; k++) {
    const j = p.s.pendente ? p.s.pendente.jogador : p.s.prioridade;
    p.jogar(j, p.versao, jogadasLegais(p.s, j)[0]);
    decisoes++;
  }
  assert.equal(p.s.fim, null);
  assert.equal(mensagens, 1 + decisoes, "uma mensagem por decisão, com os passes automáticos juntos");
  p.encerrar(0, "tempo");
  assert.ok(ultimo > 20);
  assert.deepEqual(p.resposta(0).visao.eventos.map((e) => e.tipo), ["fim"]);
});

test("servidor: desfazer não manda evento nenhum", () => {
  const { gerente } = criarApp({ pastaPartidas: null });
  const p = gerente.criar({ modo: "bot", decks: ["SPARK", "BURNOUT"], semente: 3 });
  p.desfazer.push({ s: p.s, acoes: p.registro.acoes.length });
  p.voltar(0);
  assert.deepEqual(p.resposta(0).visao.eventos, []);
  gerente.fechar();
});
