/**
 * Etapa 5: salas online por WebSocket. Duas "pessoas" jogam por WebSocket até o fim;
 * cada mensagem recebida é conferida contra o estado completo do servidor.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";
import { criarApp } from "../servidor/app.js";
import { ligarTempoReal } from "../servidor/tempo-real.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { repetir } from "../engine/registro.js";

let servidor, base, pasta, app;
before(async () => {
  pasta = mkdtempSync(join(tmpdir(), "alterego-online-"));
  app = criarApp({ atrasoBot: 0, atrasoPasse: [0, 0], pastaPartidas: pasta, salas: { relogiosPermitidos: [0, 5, 0.01], salasPorEndereco: 50, mensagensPorSegundo: 100000 } });
  await new Promise((ok) => { servidor = app.listen(0, "127.0.0.1", ok); });
  ligarTempoReal(servidor, app);
  base = `127.0.0.1:${servidor.address().port}`;
});
after(() => { app.fechar(); servidor.closeAllConnections?.(); servidor.close(); rmSync(pasta, { recursive: true, force: true }); });

const pedir = async (metodo, caminho, corpo) => {
  const r = await fetch(`http://${base}${caminho}`, { method: metodo, headers: { "content-type": "application/json" }, body: corpo && JSON.stringify(corpo) });
  return { status: r.status, dados: await r.json() };
};

/** Cliente de teste: guarda todas as mensagens e deixa esperar pela próxima que cumpra uma condição. */
function conectar(q) {
  const ws = new WebSocket(`ws://${base}/ws?${new URLSearchParams(q)}`);
  const c = { ws, msgs: [], ultimo: null, esperas: [] };
  ws.on("message", (bruto) => {
    const m = JSON.parse(bruto);
    c.msgs.push({ m, bruto: String(bruto) });
    if (m.tipo === "estado") c.ultimo = m;
    c.esperas = c.esperas.filter(({ f, ok }) => (f(m) ? (ok(m), false) : true));
  });
  c.esperar = (f, ms = 5000) => {
    const ja = c.msgs.map((x) => x.m).findLast(f); // já chegou?
    if (ja) return Promise.resolve(ja);
    return new Promise((ok, falha) => {
      const t = setTimeout(() => falha(new Error(`Tempo esgotado esperando mensagem: ${f}`)), ms);
      c.esperas.push({ f, ok: (m) => { clearTimeout(t); ok(m); } });
    });
  };
  c.aberto = new Promise((ok, falha) => { ws.on("open", ok); ws.on("error", falha); });
  c.fechado = new Promise((ok) => ws.on("close", (code) => ok(code)));
  return c;
}

async function novaSala(deck = "KIMERA", relogio = 0) {
  const criada = await pedir("POST", "/salas", { deck, relogio });
  assert.equal(criada.status, 200, criada.dados.erro);
  assert.match(criada.dados.codigo, /^[A-Z]{6}$/);
  const a = conectar({ sala: criada.dados.codigo, token: criada.dados.token });
  await a.aberto;
  const entrou = await pedir("POST", `/salas/${criada.dados.codigo}/entrar`, { deck: "NEBULA" });
  assert.equal(entrou.status, 200, entrou.dados.erro);
  const b = conectar({ sala: criada.dados.codigo, token: entrou.dados.token });
  await b.aberto;
  const sala = app.salas.pegar(criada.dados.codigo);
  const v = sala.partida.versao;
  await Promise.all([a.esperar((m) => m.dados?.versao === v), b.esperar((m) => m.dados?.versao === v)]);
  return { codigo: criada.dados.codigo, tokens: [criada.dados.token, entrou.dados.token], c: [a, b], sala };
}

/**
 * Nenhuma carta escondida de j na mensagem: mão do oponente, os dois decks (menos o que um efeito mostra a j),
 * o monte de DROPs do oponente e o gerador de sorteio.
 */
function conferirSegredo(s, j, m) {
  const o = 1 - j, v = m.dados.visao;
  const mostradas = new Set(s.pendente?.jogador === j ? s.pendente.opcoes.map((x) => x.carta).filter((x) => x !== undefined) : []);
  const escondidas = [...s.jogadores[o].mao, ...s.jogadores[0].deck, ...s.jogadores[1].deck].filter((i) => !mostradas.has(i));
  for (const i of escondidas) {
    assert.deepEqual(Object.keys(v.cartas[i]).sort(), ["dono", "oculta"], `carta ${i} escondida de ${j} foi enviada`);
  }
  assert.equal(typeof v.jogadores[o].mao, "number");
  assert.equal(typeof v.jogadores[0].deck, "number");
  assert.equal(typeof v.jogadores[1].deck, "number");
  if (v.jogadores[o].monteDrops) assert.deepEqual(Object.keys(v.jogadores[o].monteDrops), ["total"]);
  const ruim = new Set(escondidas);
  for (const a of m.dados.jogadas) for (const k of ["carta", "alvo", "alvo2", "descarta"]) assert.ok(!ruim.has(a[k]), `jogada cita carta escondida (${k})`);
  if (s.pendente && s.pendente.jogador === o) assert.deepEqual(v.pendente, { jogador: o, aguardando: true });
  const texto = JSON.stringify(m);
  assert.ok(!texto.includes('"rng"') && !texto.includes('"semente"'), "o sorteio não pode ir ao jogador");
  assert.ok(!texto.includes(s.jogadores[o].token ?? "§§"), "token");
}

test("duas pessoas jogam uma partida online até o fim, uma recarrega no meio, e nada escondido vaza", async () => {
  const { codigo, tokens, c, sala } = await novaSala();
  const toques = [criarAleatorio(11), criarAleatorio(12)];
  let recarregou = false, conferidas = 0;
  for (let passos = 0; !sala.partida.s.fim; passos++) {
    assert.ok(passos < 20000, "partida sem fim");
    const s = sala.partida.s, versao = sala.partida.versao;
    // Estado parado: a última mensagem de cada um tem que ser desta versão e não pode ter segredo.
    for (const j of [0, 1]) {
      const m = await c[j].esperar((x) => x.dados?.versao === versao);
      conferirSegredo(s, j, m);
      conferidas++;
    }
    if (!recarregou && s.turno >= 3) {
      // Recarregar a página: a conexão fecha e uma nova abre com o mesmo token.
      recarregou = true;
      c[0].ws.close();
      await c[0].fechado;
      await new Promise((ok) => setTimeout(ok, 30));
      const pelo1 = await c[1].esperar((x) => x.sala && !x.sala.conectados[0]);
      assert.ok(pelo1.sala.prazoVolta[0] > pelo1.sala.agora, "o outro vê o prazo para a volta");
      c[0] = conectar({ sala: codigo, token: tokens[0] });
      await c[0].aberto;
      const volta = await c[0].esperar((x) => x.dados?.versao === sala.partida.versao);
      assert.equal(volta.sala.jogador, 0);
      assert.ok(volta.sala.conectados[0] && volta.sala.conectados[1]);
      assert.equal(sala.prazoVolta[0], null, "voltou a tempo: sem derrota");
      continue;
    }
    const j = s.pendente ? s.pendente.jogador : s.prioridade;
    const jogadas = c[j].ultimo.dados.jogadas;
    assert.ok(jogadas.length, "quem tem a vez precisa ter jogadas");
    c[j].ws.send(JSON.stringify({ tipo: "jogada", versao, jogada: toques[j](jogadas) }));
    await c[j].esperar((x) => (x.dados && x.dados.versao > versao) || x.tipo === "erro");
    assert.ok(sala.partida.versao > versao, `jogada recusada: ${JSON.stringify(c[j].msgs.slice(-2).map((x) => x.m.mensagem ?? x.m.dados?.versao))} ${JSON.stringify(jogadas.slice(0, 3))}`);
  }
  assert.ok(recarregou, "a partida precisa ter chegado ao turno 3");
  assert.ok(conferidas > 50);
  const fim = sala.partida.versao;
  for (const j of [0, 1]) {
    const m = await c[j].esperar((x) => x.dados?.versao === fim);
    assert.ok(m.dados.visao.fim);
    conferirSegredo(sala.partida.s, j, m);
  }
  // Gravada com as duas pessoas marcadas, e o registro refaz a partida.
  const arquivo = readdirSync(pasta).find((f) => f === c[0].ultimo.dados.gravada);
  const registro = JSON.parse(readFileSync(join(pasta, arquivo), "utf8"));
  assert.deepEqual(registro.pessoas, [true, true]);
  assert.equal(repetir(registro).fim.vencedor, sala.partida.s.fim.vencedor);
  c.forEach((x) => x.ws.close());
});

test("o servidor valida a jogada: versão antiga, jogada ilegal e token errado", async () => {
  const { codigo, c, sala } = await novaSala("SPARK");
  const s = sala.partida.s, versao = sala.partida.versao, j = s.pendente ? s.pendente.jogador : s.prioridade;
  c[1 - j].ws.send(JSON.stringify({ tipo: "jogada", versao, jogada: c[j].ultimo.dados.jogadas[0] }));
  const e1 = await c[1 - j].esperar((m) => m.tipo === "erro");
  assert.match(e1.mensagem, /jogadas legais/);
  c[j].ws.send(JSON.stringify({ tipo: "jogada", versao: versao - 1, jogada: c[j].ultimo.dados.jogadas[0] }));
  assert.match((await c[j].esperar((m) => m.tipo === "erro")).mensagem, /Versão antiga/);
  c[j].ws.send("não é json");
  assert.match((await c[j].esperar((m) => m.tipo === "erro" && /inválida/.test(m.mensagem))).mensagem, /inválida/);
  assert.equal(sala.partida.versao, versao, "nada mudou");

  const intruso = conectar({ sala: codigo, token: "x".repeat(32) });
  assert.equal(await intruso.fechado, 4003);
  const cheia = await pedir("POST", `/salas/${codigo}/entrar`, { deck: "KIMERA" });
  assert.equal(cheia.status, 409);
  // Muitas mensagens de uma vez: recusadas com aviso, sem derrubar a conexão.
  app.salas.opcoes.mensagensPorSegundo = 3;
  for (let k = 0; k < 6; k++) c[j].ws.send(JSON.stringify({ tipo: "desfazer" }));
  assert.match((await c[j].esperar((m) => m.tipo === "erro" && /Muitas/.test(m.mensagem))).mensagem, /Muitas/);
  app.salas.opcoes.mensagensPorSegundo = 100000;
  const semSala = conectar({ sala: "ZZZZZZ", token: "x" });
  assert.equal(await semSala.fechado, 4004);
  const online = conectar({ partida: sala.partida.id, jogador: 0 });
  assert.equal(await online.fechado, 4003, "partida online não se abre pelo id");
  c.forEach((x) => x.ws.close());
});

test("quem cai e não volta a tempo perde por abandono", async () => {
  const salvo = app.salas.opcoes.minutosReconexao;
  app.salas.opcoes.minutosReconexao = 0.002; // 120 ms
  try {
    const { c, sala } = await novaSala("BURNOUT");
    c[1].ws.close();
    const m = await c[0].esperar((x) => x.dados?.visao.fim);
    assert.deepEqual({ vencedor: m.dados.visao.fim.vencedor, motivo: m.dados.visao.fim.motivo }, { vencedor: 0, motivo: "abandono" });
    assert.ok(sala.partida.arquivo, "partida encerrada é gravada");
    const r = JSON.parse(readFileSync(sala.partida.arquivo, "utf8"));
    assert.equal(r.motivo, "abandono");
    repetir(r); // o registro continua válido
    c[0].ws.close();
  } finally { app.salas.opcoes.minutosReconexao = salvo; }
});

test("relógio: quem fica sem tempo perde; só corre o tempo de quem tem a vez", async () => {
  const { c, sala } = await novaSala("KIMERA", 0.01); // 600 ms para cada um
  const s = sala.partida.s, j = s.pendente ? s.pendente.jogador : s.prioridade;
  assert.equal(c[0].ultimo.sala.relogio.correndo, j);
  const m = await c[0].esperar((x) => x.dados?.visao.fim, 3000);
  assert.deepEqual({ vencedor: m.dados.visao.fim.vencedor, motivo: m.dados.visao.fim.motivo }, { vencedor: 1 - j, motivo: "tempo" });
  assert.equal(m.sala.relogio.restante[j], 0);
  assert.ok(m.sala.relogio.restante[1 - j] > 500, "o relógio do outro não correu");
  c.forEach((x) => x.ws.close());
});

test("limites: relógio fora da lista, salas por endereço e salas paradas apagadas", async () => {
  assert.equal((await pedir("POST", "/salas", { deck: "KIMERA", relogio: 7 })).status, 400);
  assert.equal((await pedir("POST", "/salas", { deck: "NAO_EXISTE" })).status, 400);
  const salvo = app.salas.opcoes.salasPorEndereco;
  app.salas.opcoes.salasPorEndereco = [...app.salas.salas.values()].filter((x) => !x.partida?.s.fim).length + 2;
  try {
    const a = await pedir("POST", "/salas", { deck: "KIMERA" });
    const b = await pedir("POST", "/salas", { deck: "KIMERA" });
    assert.equal(a.status, 200); assert.equal(b.status, 200);
    const c = await pedir("POST", "/salas", { deck: "KIMERA" });
    assert.equal(c.status, 429, c.dados.erro);
    const publico = await pedir("GET", `/salas/${a.dados.codigo.toLowerCase()}`);
    assert.deepEqual(publico.dados, { codigo: a.dados.codigo, completa: false, alterEgo: "AE-0004", relogio: 0 });
    assert.ok(!JSON.stringify(publico.dados).includes(a.dados.token));
    // Parada há mais de uma hora: apagada.
    app.salas.pegar(a.dados.codigo).mexida = Date.now() - 61 * 60000;
    app.salas.limpar();
    assert.equal((await pedir("GET", `/salas/${a.dados.codigo}`)).status, 404);
    assert.equal((await pedir("GET", `/salas/${b.dados.codigo}`)).status, 200);
  } finally { app.salas.opcoes.salasPorEndereco = salvo; }
});

test("mesa local e contra o bot também andam pelo WebSocket", async () => {
  const criada = await pedir("POST", "/partidas", { modo: "bot", decks: ["KIMERA", "SPARK"], pessoa: 0 });
  const c = conectar({ partida: criada.dados.id, jogador: 0 });
  await c.aberto;
  const m = await c.esperar((x) => x.tipo === "estado");
  assert.equal(m.dados.modo, "bot");
  const bot = conectar({ partida: criada.dados.id, jogador: 1 });
  assert.equal(await bot.fechado, 4003, "o lado do bot não aceita pessoa");
  c.ws.close();
});

test("desistir: quem desiste perde, a partida é gravada e a gravação se repete", async () => {
  const { c: [a, b] } = await novaSala();
  await b.esperar((m) => m.tipo === "estado" && m.dados);
  b.ws.send(JSON.stringify({ tipo: "desistir" }));
  const fim = await a.esperar((m) => m.dados?.visao.fim);
  assert.deepEqual(fim.dados.visao.fim, { vencedor: 0, motivo: "desistencia" });
  const r = JSON.parse(readFileSync(join(pasta, fim.dados.gravada), "utf8"));
  assert.equal(r.motivo, "desistencia");
  repetir(r);
  a.ws.close(); b.ws.close();
});

test("tapete: o oponente recebe só o nome, a partida não muda e nome estranho é recusado", async () => {
  const { c: [a, b], sala } = await novaSala();
  const versao = sala.partida.versao;
  a.ws.send(JSON.stringify({ tipo: "tapete", nome: "brasa" }));
  assert.deepEqual((await b.esperar((m) => m.sala?.tapetes[0] === "brasa")).sala.tapetes, ["brasa", null]);
  for (const nome of ["url(http://x)", "data:image/png;base64,AA", 7, undefined]) {
    a.msgs.length = 0;
    a.ws.send(JSON.stringify({ tipo: "tapete", nome }));
    assert.match((await a.esperar((m) => m.tipo === "erro")).mensagem, /tapete inválido/);
  }
  assert.deepEqual(sala.tapetes, ["brasa", null]);
  a.ws.send(JSON.stringify({ tipo: "tapete", nome: null }));
  await b.esperar((m) => m.sala && b.msgs.at(-1).m.sala?.tapetes[0] === null);
  assert.equal(sala.partida.versao, versao);
  a.ws.close(); b.ws.close();
});

test("velocidade do bot: muda só a espera, só contra o bot", async () => {
  const criada = await pedir("POST", "/partidas", { modo: "bot", decks: ["KIMERA", "SPARK"], pessoa: 0 });
  const c = conectar({ partida: criada.dados.id, jogador: 0 }), p = app.gerente.pegar(criada.dados.id);
  await c.esperar((m) => m.tipo === "estado");
  const manda = async (x, rapido) => {
    x.msgs.length = 0;
    x.ws.send(JSON.stringify({ tipo: "ritmoBot", rapido }));
    x.ws.send(JSON.stringify({ tipo: "nada" })); // a resposta de erro mostra que a anterior já foi lida
    return (await x.esperar((m) => m.tipo === "erro")).mensagem;
  };
  const versao = p.versao;
  await manda(c, true);
  assert.equal(p.botRapido, true);
  await manda(c, "sim");
  assert.equal(p.botRapido, false, "só vale true");
  assert.equal(p.versao, versao);
  const { c: [a, b] } = await novaSala();
  a.ws.send(JSON.stringify({ tipo: "ritmoBot", rapido: true }));
  assert.match((await a.esperar((m) => m.tipo === "erro")).mensagem, /desconhecido/);
  for (const x of [c, a, b]) x.ws.close();
});

test("modo de parada e passar até chegam pela sala, e o oponente não fica sabendo", async () => {
  const { c: [a, b], sala } = await novaSala();
  const p = sala.partida;
  const manda = async (msg) => {
    a.msgs.length = 0;
    a.ws.send(JSON.stringify(msg));
    a.ws.send(JSON.stringify({ tipo: "nada" })); // a resposta de erro mostra que a anterior já foi lida
    return (await a.esperar((m) => m.tipo === "erro")).mensagem;
  };
  await manda({ tipo: "parada", modo: "total" });
  assert.deepEqual(p.modos, ["total", "auto"]);
  assert.match(await manda({ tipo: "parada", modo: "nunca" }), /desconhecido/);
  assert.match(await manda({ tipo: "passarAte", ate: "sempre" }), /desconhecido/);
  // Na preparação há escolha obrigatória: o pedido de "turno" espera, e só quem pediu o vê.
  b.msgs.length = 0;
  a.msgs.length = 0;
  a.ws.send(JSON.stringify({ tipo: "passarAte", ate: "turno", versao: p.versao }));
  await a.esperar((m) => m.dados?.passando === "turno");
  assert.equal(p.resposta(1).passando, null);
  await new Promise((ok) => setTimeout(ok, 50));
  for (const { bruto } of b.msgs) { assert.ok(!bruto.includes('"passando":"')); assert.ok(!bruto.includes('"modos"')); }
  a.ws.close(); b.ws.close();
});
