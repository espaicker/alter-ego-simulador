import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { criarApp } from "../servidor/app.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { repetir } from "../engine/registro.js";

let servidor, base, pasta, app;
before(async () => {
  pasta = mkdtempSync(join(tmpdir(), "alterego-"));
  app = criarApp({ atrasoBot: 0, pastaPartidas: pasta });
  await new Promise((ok) => { servidor = app.listen(0, "127.0.0.1", ok); });
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => { app.fechar(); servidor.close(); rmSync(pasta, { recursive: true, force: true }); });

const pedir = async (metodo, caminho, corpo) => {
  const r = await fetch(base + caminho, { method: metodo, headers: { "content-type": "application/json" }, body: corpo && JSON.stringify(corpo) });
  return { status: r.status, dados: await r.json() };
};

test("lista só decks com cartas implementadas", async () => {
  const { dados } = await pedir("GET", "/decks");
  const { implementada } = await import("../engine/cartas.js");
  const DECKS = await import("../sim/decks.js");
  const esperados = Object.entries(DECKS).filter(([, d]) => [d.alterEgoId, ...Object.keys(d.mainDeck)].every(implementada)).map(([k]) => k);
  assert.deepEqual(dados.map((d) => d.chave).sort(), esperados.sort());
  assert.ok(dados.some((d) => d.chave === "KIMERA") && dados.find((d) => d.chave === "BURNOUT_2").nome === "Burnout (cartas novas)");
});

test("importa deck colado do site e começa partida com ele", async () => {
  const { createExportText } = await import("../referencia/deckRules.js");
  const { CARTAS } = await import("../engine/cartas.js");
  const { NEBULA } = await import("../sim/decks.js");
  const texto = createExportText({ alterEgo: CARTAS.get(NEBULA.alterEgoId), mainDeck: NEBULA.mainDeck, sideboard: {}, cardIndex: CARTAS });
  const { status, dados } = await pedir("POST", "/decks/importar", { texto });
  assert.equal(status, 200);
  assert.equal(dados.nome, "Dra. Nebula");
  const criada = await pedir("POST", "/partidas", { modo: "local", decks: [dados.deck, "SPARK"], semente: 3 });
  assert.equal(criada.status, 200);
  const { semCarta } = await import("./ajuda.js");
  const ruim = await semCarta("REA-0009", () => pedir("POST", "/decks/importar", { texto: texto.replace("[ACA-0004]", "[REA-0009]") }));
  assert.equal(ruim.status, 400);
  assert.match(ruim.dados.erro, /não implementadas/);
});

test("partida bot contra bot pela API até o fim, gravada e repetível", async () => {
  const { status, dados: criada } = await pedir("POST", "/partidas", { modo: "bot", decks: ["BURNOUT", "SPARK"], semente: 42 });
  assert.equal(status, 200);
  assert.equal(typeof criada.visao.jogadores[1].mao, "number", "a mão do bot fica escondida");
  assert.equal(criada.visao.rng, undefined);
  assert.equal((await pedir("GET", `/partidas/${criada.id}?jogador=1`)).status, 403, "o lado do bot não é consultável");

  const escolher = criarAleatorio(7);
  let r = criada;
  for (let passos = 0; !r.visao.fim; passos++) {
    assert.ok(passos < 20000, "partida sem fim");
    if (r.jogadas.length) {
      const resp = await pedir("POST", `/partidas/${r.id}/jogada`, { jogador: 0, versao: r.versao, jogada: escolher(r.jogadas) });
      assert.equal(resp.status, 200, resp.dados.erro);
      r = resp.dados;
    } else {
      r = (await pedir("GET", `/partidas/${r.id}?jogador=0&esperar=${r.versao}`)).dados;
    }
  }
  assert.ok([0, 1, null].includes(r.visao.fim.vencedor));
  assert.equal(r.jogadas.length, 0);

  const arquivos = readdirSync(pasta);
  assert.equal(arquivos.length, 1);
  assert.match(arquivos[0], /^\d{4}-\d{2}-\d{2}-\d{6}\.json$/);
  const registro = JSON.parse(readFileSync(join(pasta, arquivos[0]), "utf8"));
  assert.deepEqual(registro.pessoas, [true, false]);
  assert.equal(registro.vencedor, r.visao.fim.vencedor);
  assert.equal(repetir(registro).fim.vencedor, r.visao.fim.vencedor, "o registro refaz a mesma partida");
});

test("jogada com versão antiga é recusada; jogada fora das legais também", async () => {
  const { dados: r } = await pedir("POST", "/partidas", { modo: "local", decks: ["SPARK", "BURNOUT"], semente: 5 });
  const j = r.vez;
  const atual = (await pedir("GET", `/partidas/${r.id}?jogador=${j}`)).dados;
  const ok = await pedir("POST", `/partidas/${r.id}/jogada`, { jogador: j, versao: atual.versao, jogada: atual.jogadas[0] });
  assert.equal(ok.status, 200);
  const velha = await pedir("POST", `/partidas/${r.id}/jogada`, { jogador: j, versao: atual.versao, jogada: atual.jogadas[0] });
  assert.equal(velha.status, 409);
  assert.match(velha.dados.erro, /Versão antiga/);
  const vez = ok.dados.vez, agora = (await pedir("GET", `/partidas/${r.id}?jogador=${vez}`)).dados;
  const ilegal = await pedir("POST", `/partidas/${r.id}/jogada`, { jogador: vez, versao: agora.versao, jogada: { tipo: "atacar" } });
  assert.equal(ilegal.status, 409);
});

test("desfazer volta até a última decisão da pessoa, só contra o bot", async () => {
  const { dados: r } = await pedir("POST", "/partidas", { modo: "bot", decks: ["BURNOUT", "SPARK"], semente: 9 });
  let atual = r;
  while (!atual.jogadas.length) atual = (await pedir("GET", `/partidas/${r.id}?jogador=0&esperar=${atual.versao}`)).dados;
  const semEventos = (v) => JSON.stringify({ ...v, eventos: [] }); // são só os da última mudança; desfazer não manda nenhum
  const antes = semEventos(atual.visao);
  const depois = (await pedir("POST", `/partidas/${r.id}/jogada`, { jogador: 0, versao: atual.versao, jogada: atual.jogadas.at(-1) })).dados;
  assert.ok(depois.podeDesfazer);
  const desfeita = await pedir("POST", `/partidas/${r.id}/desfazer`, { jogador: 0 });
  assert.equal(desfeita.status, 200);
  assert.equal(semEventos(desfeita.dados.visao), antes);
  assert.deepEqual(desfeita.dados.visao.eventos, []);
  assert.equal(desfeita.dados.podeDesfazer, false);
  const { dados: local } = await pedir("POST", "/partidas", { modo: "local", decks: ["BURNOUT", "SPARK"] });
  assert.equal((await pedir("POST", `/partidas/${local.id}/desfazer`, { jogador: 0 })).status, 400);
});
