/** Fim de partida: resumo, revanche e rever a gravação passo a passo. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";
import { criarPartida, jogadasLegais, aplicar } from "../engine/jogo.js";
import { anotar, encerrar, novoRegistro } from "../engine/registro.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { criarApp } from "../servidor/app.js";
import { fimPelaMesa } from "../servidor/partidas.js";
import { quadrosDe } from "../servidor/rever.js";
import { resumoDe } from "../servidor/resumo.js";
import { ligarTempoReal } from "../servidor/tempo-real.js";
import { avancar, passosDe } from "../web/src/animacao.js";
import * as DECKS from "../sim/decks.js";

const LISTA = Object.values(DECKS).filter((d) => d?.mainDeck);
let servidor, base, pasta, app;
before(async () => {
  pasta = mkdtempSync(join(tmpdir(), "alterego-fim-"));
  app = criarApp({ atrasoBot: 0, atrasoPasse: [0, 0], pastaPartidas: pasta, salas: { relogiosPermitidos: [0, 5], salasPorEndereco: 50, mensagensPorSegundo: 1000 } });
  await new Promise((ok) => { servidor = app.listen(0, "127.0.0.1", ok); });
  ligarTempoReal(servidor, app);
  base = `127.0.0.1:${servidor.address().port}`;
});
after(() => { app.fechar(); servidor.closeAllConnections?.(); servidor.close(); rmSync(pasta, { recursive: true, force: true }); });
const pedir = async (metodo, caminho, corpo) => {
  const r = await fetch(`http://${base}${caminho}`, { method: metodo, headers: { "content-type": "application/json" }, body: corpo && JSON.stringify(corpo) });
  return { status: r.status, dados: await r.json() };
};

function jogarInteira(k) {
  const decks = [LISTA[k % LISTA.length], LISTA[(k * 5 + 3) % LISTA.length]], r = novoRegistro(decks, k, [true, true]);
  const bots = [criarAleatorio(k), criarAleatorio(k + 1e6)];
  let s = criarPartida(decks, k);
  for (let n = 0; n < 700 && !s.fim; n++) {
    const j = s.pendente ? s.pendente.jogador : s.prioridade, a = bots[j](jogadasLegais(s, j), s, j);
    s = aplicar(s, j, a); anotar(r, j, a);
  }
  if (!s.fim) s = fimPelaMesa(s, 0, "desistencia");
  return { s, r: JSON.parse(JSON.stringify(encerrar(r, s))) };
}
const PARTIDAS = [1, 2, 3, 4, 5, 6].map(jogarInteira);

test("resumo: bate com o registro da partida", () => {
  for (const { s } of PARTIDAS) {
    const { turnos, lados } = resumoDe(s), nomes = s.jogadores.map((_, j) => `(J${j + 1})`);
    assert.equal(turnos, s.turno);
    lados.forEach((l, j) => {
      const conta = (re) => s.historico.filter((t) => re.test(t) && t.includes(nomes[j])).length;
      assert.equal(l.cartas, conta(/^[^:]*\(J\d\) joga /));
      assert.equal(l.ataques, conta(/declara combate/));
      const combate = s.historico.reduce((t, x) => t + Number(new RegExp(`^Combate: .*, (\\d+) de dano em .*\\(J${2 - j}\\)`).exec(x)?.[1] ?? 0), 0);
      assert.ok(l.dano - l.danoCartas >= combate);
      assert.ok(l.danoCartas <= l.dano && (l.melhor?.dano ?? 0) <= l.danoCartas);
    });
  }
  assert.ok(PARTIDAS.some(({ s }) => resumoDe(s).lados.some((l) => l.dano > 0)));
});

test("rever: os quadros vão do começo ao mesmo fim, e andar para a frente pelos eventos chega a cada quadro", async () => {
  for (const { s, r } of PARTIDAS) {
    const { quadros, historico } = quadrosDe(r);
    assert.deepEqual(historico, s.historico);
    assert.deepEqual(quadros.at(-1).s.fim, s.fim);
    assert.deepEqual(quadros.flatMap((q) => q.s.eventos), s.eventos, "nenhum evento falta nem se repete");
  }
  const { r } = PARTIDAS[1], { status, dados } = await pedir("POST", "/revisoes", { registro: r });
  assert.equal(status, 200, dados.erro);
  const { dados: geral } = await pedir("GET", `/revisoes/${dados.id}`);
  assert.equal(geral.quem, null);
  const { quadros } = quadrosDe(r);
  assert.equal(geral.turnos.length, quadros.length);
  let antes = null;
  for (let n = 0; n < quadros.length; n += 1) {
    const { dados: f } = await pedir("GET", `/revisoes/${dados.id}/${n}?jogador=0`), alvo = quadros[n].s;
    assert.deepEqual(f.jogadas, []);
    assert.equal(typeof f.visao.jogadores[1].mao, "number");
    for (const i of [...alvo.jogadores[1].mao, ...alvo.jogadores[0].deck, ...alvo.jogadores[1].deck]) assert.ok(f.visao.cartas[i].oculta);
    const { dados: t } = await pedir("GET", `/revisoes/${dados.id}/${n}?jogador=0&aberta=1`);
    assert.deepEqual(t.visao.jogadores[1].mao, alvo.jogadores[1].mao);
    for (const i of alvo.jogadores[1].mao) assert.equal(t.visao.cartas[i].id, alvo.cartas[i].id);
    for (const i of alvo.jogadores[1].deck) assert.ok(t.visao.cartas[i].oculta, "os decks continuam escondidos");
    if (antes) {
      const d = passosDe(t.visao.eventos).reduce((x, p) => avancar(x, p.eventos, t), antes);
      d.visao.jogadores.forEach((p, x) => assert.deepEqual([...p.descarte].sort(), [...t.visao.jogadores[x].descarte].sort()));
      assert.ok(d.visao.jogadores[1].mao.every((i) => typeof i === "number"), "com as mãos abertas, a compra mostra a carta");
    }
    antes = t;
  }
  assert.equal((await pedir("GET", `/revisoes/${dados.id}/${quadros.length}?jogador=0`)).status, 400);
  assert.equal((await pedir("GET", "/revisoes/nao-existe")).status, 404);
});

test("rever: arquivo estranho ou jogada ilegal é recusado com aviso", async () => {
  const { r } = PARTIDAS[0], ruins = [undefined, {}, { ...r, decks: [r.decks[0]] }, { ...r, semente: "x" }, { ...r, acoes: [[0, null]] }, { ...r, acoes: [[0, { tipo: "atacar" }]] }, { ...r, antiga: "regra mudou" }];
  for (const registro of ruins) {
    const { status, dados } = await pedir("POST", "/revisoes", { registro });
    assert.equal(status, 400); assert.ok(dados.erro);
  }
});

test("contra o bot: revanche e revisão só depois do fim; revanche mantém os decks e troca a semente", async () => {
  const { dados: p } = await pedir("POST", "/partidas", { modo: "bot", decks: ["BURNOUT", "SPARK"], semente: 8 });
  for (const rota of ["revanche", "rever"]) assert.equal((await pedir("POST", `/partidas/${p.id}/${rota}`, { jogador: 0 })).status, 409);
  const partida = app.gerente.pegar(p.id);
  partida.desistir(0);
  assert.ok(partida.resposta(0).resumo.lados.length === 2);
  assert.equal((await pedir("POST", `/partidas/${p.id}/rever`, { jogador: 1 })).status, 403);
  const { dados: rev } = await pedir("POST", `/partidas/${p.id}/rever`, { jogador: 0 });
  const { dados: geral } = await pedir("GET", `/revisoes/${rev.id}`);
  assert.deepEqual([geral.quem, geral.bot], [0, true]);
  const { status, dados: nova } = await pedir("POST", `/partidas/${p.id}/revanche`, { jogador: 0 });
  assert.equal(status, 200, nova.erro);
  assert.notEqual(nova.id, p.id);
  assert.equal(nova.resumo, null);
  assert.deepEqual(nova.visao.jogadores.map((x) => x.alterEgo), p.visao.jogadores.map((x) => x.alterEgo));
  assert.notEqual(app.gerente.pegar(nova.id).semente, 8);
});

test("online: a revanche só começa com os dois, zera o relógio e fica na mesma sala; sair retira o pedido", async () => {
  const { dados: a } = await pedir("POST", "/salas", { deck: "KIMERA", relogio: 5 });
  const { dados: b } = await pedir("POST", `/salas/${a.codigo}/entrar`, { deck: "NEBULA" });
  const ligar = (token) => {
    const ws = new WebSocket(`ws://${base}/ws?${new URLSearchParams({ sala: a.codigo, token })}`), c = { ws, m: null, erro: null };
    ws.on("message", (x) => { const m = JSON.parse(x); if (m.tipo === "estado") c.m = m; else c.erro = m; });
    c.mandar = (m) => ws.send(JSON.stringify(m));
    c.ate = async (f) => { for (let k = 0; k < 300; k++) { if (f(c)) return; await new Promise((ok) => setTimeout(ok, 10)); } throw new Error(`não chegou: ${f}`); };
    return c;
  };
  const x = ligar(a.token); let y = ligar(b.token);
  await x.ate((c) => c.m?.dados && c.m.sala.conectados.every(Boolean)); await y.ate((c) => c.m?.dados);
  const id = x.m.dados.id, sala = app.salas.pegar(a.codigo);
  x.mandar({ tipo: "revanche", quer: true });
  await x.ate((c) => c.erro); assert.match(x.erro.mensagem, /ainda não terminou/);
  assert.equal((await pedir("POST", `/salas/${a.codigo}/rever`, { token: a.token })).status, 409);
  assert.equal((await pedir("POST", `/salas/${a.codigo}/rever`, { token: "outro" })).status, 403);
  assert.equal((await pedir("POST", `/partidas/${id}/revanche`, { jogador: 0 })).status, 403);
  sala.relogio.restante[0] = 1234;
  y.mandar({ tipo: "desistir" });
  await x.ate((c) => c.m.dados.visao.fim);
  assert.equal((await pedir("POST", `/partidas/${id}/rever`, { jogador: 0 })).status, 403);
  const { dados: rev } = await pedir("POST", `/salas/${a.codigo}/rever`, { token: b.token });
  assert.equal((await pedir("GET", `/revisoes/${rev.id}`)).dados.quem, 1);

  x.mandar({ tipo: "revanche", quer: true });
  await y.ate((c) => c.m.sala.revanche[0]);
  assert.equal(y.m.dados.id, id, "um só pedido não começa nada");
  x.ws.close();
  await y.ate((c) => !c.m.sala.revanche[0] && !c.m.sala.conectados[0]);
  y.mandar({ tipo: "revanche", quer: true });
  await y.ate((c) => c.erro); assert.match(y.erro.mensagem, /saiu da sala/);

  const x2 = ligar(a.token);
  await x2.ate((c) => c.m?.sala.conectados.every(Boolean));
  y.mandar({ tipo: "revanche", quer: true });
  await x2.ate((c) => c.m.sala.revanche[1]);
  x2.mandar({ tipo: "revanche", quer: true });
  await x2.ate((c) => c.m.dados.id !== id); await y.ate((c) => c.m.dados.id !== id);
  assert.equal(x2.m.dados.visao.fim, null);
  assert.deepEqual(x2.m.sala.revanche, [false, false]);
  assert.ok(x2.m.sala.relogio.restante.every((ms) => ms > 290000));
  assert.equal(JSON.stringify(x2.m.dados.visao.jogadores.map((p) => p.alterEgo)), JSON.stringify(sala.decks.map((d) => d.alterEgoId)));
  y.mandar({ tipo: "desistir" }); // a nova partida funciona pela mesma conexão
  await x2.ate((c) => c.m.dados.visao.fim);
  x2.ws.close(); y.ws.close();
});
