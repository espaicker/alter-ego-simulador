/** Online: desfazer com permissão do oponente e frases rápidas. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aplicar, criarPartida, jogadasLegais, visaoDe } from "../engine/jogo.js";
import { repetir } from "../engine/registro.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { criarApp } from "../servidor/app.js";
import { vezDe } from "../servidor/partidas.js";
import { revelou } from "../servidor/revelou.js";
import { FRASES, textoDaFrase } from "../web/src/frases.js";
import { KIMERA, NEBULA } from "../sim/decks.js";

let app, pasta;
before(() => { pasta = mkdtempSync(join(tmpdir(), "alterego-conversa-")); app = criarApp({ atrasoPasse: [0, 0], pastaPartidas: pasta }); });
after(() => { app.fechar(); rmSync(pasta, { recursive: true, force: true }); });

/** Conexão de mentira: guarda o que o servidor manda. */
const conexao = () => { const c = { readyState: 1, msgs: [], send: (t) => c.msgs.push(JSON.parse(t)), close() {} }; c.estado = () => c.msgs.findLast((m) => m.tipo === "estado"); return c; };
function novaSala(opcoes) {
  const { codigo } = app.salas.criar({ deck: "KIMERA", endereco: String(Math.random()) }), sala = app.salas.pegar(codigo);
  sala.entrar(app.gerente.resolverDeck("NEBULA"));
  const c = [conexao(), conexao()];
  c.forEach((ws, j) => sala.conectar(j, ws));
  for (const j of [0, 1]) sala.parar(j, opcoes?.modo ?? "total");
  return { sala, p: sala.partida, c };
}
/** Joga ao acaso até alguém poder pedir para desfazer uma jogada de `tipo` (e `serve`: a semente da sala é sorteada). */
function ateJogada(p, tipo, semente = 5, serve = () => true) {
  const bot = criarAleatorio(semente);
  for (let n = 0; n < 4000 && !p.s.fim; n++) {
    const j = vezDe(p.s), js = jogadasLegais(p.s, j), a = js.find((x) => x.tipo === tipo) ?? bot(js, p.s, j), antes = p.s;
    p.jogar(j, p.versao, a);
    if (a.tipo === tipo && p.podePedir(j) && serve(p.s, j)) return { j, antes };
  }
  throw new Error(`nenhuma jogada ${tipo} que dê para desfazer`);
}
const limpo = (s) => JSON.stringify(s);

test("revelou: compra, sorteio e carta mostrada contam; a própria carta jogada não", () => {
  let s = criarPartida([KIMERA, NEBULA], 4), compras = 0, jogadas = 0;
  const bots = [criarAleatorio(1), criarAleatorio(2)];
  for (let n = 0; n < 600 && !s.fim; n++) {
    const j = vezDe(s), a = bots[j](jogadasLegais(s, j), s, j), d = aplicar(s, j, a), r = revelou(s, d, j);
    const novos = d.eventos.slice(s.eventos.length);
    if (novos.some((e) => e.tipo === "comprar")) { compras++; assert.ok(r); }
    if (!r) for (const k of [0, 1]) {
      const va = visaoDe(s, k), vd = visaoDe(d, k);
      vd.cartas.forEach((c, i) => { if (!c.oculta && va.cartas[i].oculta) assert.ok(k !== j && s.jogadores[j].mao.includes(i), "só o que ele mostrou da própria mão"); });
    }
    if (a.tipo === "jogar" && s.jogadores[j].mao.includes(a.carta) && !r) jogadas++;
    s = d;
  }
  assert.ok(compras > 3 && jogadas > 3, `${compras} ${jogadas}`);
});

test("desfazer: só com o sim do oponente volta exatamente ao estado de antes, e a gravação acompanha", () => {
  const { sala, p, c } = novaSala(), { j, antes } = ateJogada(p, "jogar"), o = 1 - j, acoes = p.registro.acoes.length, depois = p.s;
  assert.equal(c[j].estado().dados.podeDesfazer, true); assert.equal(c[o].estado().dados.podeDesfazer, false);
  assert.throws(() => sala.pedirDesfazer(o), /última jogada/);
  sala.pedirDesfazer(j);
  const ped = c[o].estado().sala.desfazer;
  assert.deepEqual([ped.de, ped.estado], [j, "aberto"]);
  assert.match(c[o].estado().dados.visao.historico[ped.linha], / joga /);
  assert.equal(p.s, depois, "pedir não muda a partida");
  assert.throws(() => sala.responderDesfazer(j, true), /oponente/);
  sala.responderDesfazer(o, true);
  assert.equal(limpo(p.s), limpo(antes));
  assert.equal(p.registro.acoes.length, acoes - 1);
  assert.equal(c[j].estado().sala.desfazer, null);
  assert.equal(p.podePedir(j), false, "uma vez só: não dá para voltar mais uma jogada");
  sala.desistir(j);
  repetir(JSON.parse(JSON.stringify(p.registro)));
});

test("desfazer: recusado ou retirado não se repete; jogar responde não; sair da mesa cancela", () => {
  const { sala, p, c } = novaSala();
  let { j } = ateJogada(p, "jogar"), s = p.s;
  sala.pedirDesfazer(j); sala.responderDesfazer(1 - j, false);
  assert.equal(p.s, s);
  assert.equal(c[j].estado().sala.desfazer.estado, "recusado");
  assert.throws(() => sala.pedirDesfazer(j), /última jogada/);
  assert.throws(() => sala.responderDesfazer(1 - j, true), /Não há pedido/);

  ({ j } = ateJogada(p, "jogar", 6));
  assert.equal(sala.pedido, null, "a recusa some na jogada seguinte");
  sala.pedirDesfazer(j); sala.responderDesfazer(j, false);
  assert.equal(sala.pedido, null); assert.equal(p.podePedir(j), false);

  ({ j } = ateJogada(p, "jogar", 7));
  sala.pedirDesfazer(j);
  const vez = vezDe(p.s);
  p.jogar(vez, p.versao, jogadasLegais(p.s, vez)[0]);
  assert.equal(sala.pedido, null); assert.equal(p.segurando, false);

  ({ j } = ateJogada(p, "jogar", 8));
  sala.pedirDesfazer(j); sala.desconectar(1 - j, c[1 - j]);
  assert.equal(sala.pedido, null); assert.equal(p.segurando, false);
  assert.throws(() => sala.pedirDesfazer(j), /fora da mesa/);
});

test("desfazer: o oponente passar não tira o direito de pedir; com o pedido aberto, passar é um não", () => {
  const passar = (p, j) => p.jogar(j, p.versao, { tipo: "passar" });
  const { sala, p } = novaSala(), { j, antes } = ateJogada(p, "atacar", 5, (s, k) => !s.pendente && s.prioridade === k), o = 1 - j; // sem escolha aberta: dá para passar
  p.ultima = { ...p.ultima }; // o ataque continua sendo a última jogada enquanto só o oponente passa
  p.s = { ...p.s, prioridade: o };
  passar(p, o);
  assert.ok(p.podePedir(j));
  sala.pedirDesfazer(j); sala.responderDesfazer(o, true);
  assert.equal(limpo(p.s), limpo(antes));

  const outra = ateJogada(p, "jogar", 9, (s, k) => !s.pendente && s.prioridade === 1 - k);
  sala.pedirDesfazer(outra.j);
  assert.equal(vezDe(p.s), 1 - outra.j);
  passar(p, 1 - outra.j);
  assert.equal(sala.pedido, null); assert.equal(p.podePedir(outra.j), false);
});

test("desfazer: com o pedido aberto, os passes automáticos esperam a resposta", async () => {
  const { sala, p } = novaSala(), { j } = ateJogada(p, "jogar"), o = 1 - j;
  app.gerente.atrasoPasse = [15, 15];
  try {
    p.ate[o] = { tipo: "turno", turno: p.s.turno, vistos: [] };
    p.seguir();
    assert.ok(p.timer, "o oponente ia passar sozinho");
    sala.pedirDesfazer(j);
    const s = p.s;
    await new Promise((ok) => setTimeout(ok, 60));
    assert.equal(p.s, s);
    sala.responderDesfazer(o, false);
    await new Promise((ok) => setTimeout(ok, 60));
    assert.notEqual(p.s, s, "respondido, o passe segue");
  } finally { app.gerente.atrasoPasse = [0, 0]; p.encerrarTimers(); }
});

test("frases: chegam aos dois, só o nome, com limite de 3 a cada 10 s por pessoa", () => {
  const { sala, c } = novaSala(), s = sala.partida.s;
  for (const nome of ["ola", "hmm", "ops"]) sala.dizer(0, nome);
  assert.throws(() => sala.dizer(0, "boa"), /Espere/);
  sala.dizer(1, "obrigado"); // o limite é de cada um
  for (const x of c) assert.deepEqual(x.msgs.filter((m) => m.tipo === "frase").map((m) => [m.de, m.nome]), [[0, "ola"], [0, "hmm"], [0, "ops"], [1, "obrigado"]]);
  for (const nome of ["<b>oi</b>", "oi tudo bem", "", 3, null, "x".repeat(21)]) assert.throws(() => sala.dizer(1, nome), /desconhecida/);
  sala.frases[0] = sala.frases[0].map((t) => t - 10001);
  sala.dizer(0, "boa");
  assert.equal(sala.partida.s, s);
  for (const nome of Object.keys(FRASES)) assert.match(nome, /^[a-z]{1,20}$/);
  assert.equal(textoDaFrase({ de: 1, nome: "ola" }, 0, false), "Olá!");
  assert.equal(textoDaFrase({ de: 1, nome: "ola" }, 0, true), null, "silenciado");
  assert.equal(textoDaFrase({ de: 0, nome: "ola" }, 0, true), "Olá!", "a própria frase aparece");
  assert.equal(textoDaFrase({ de: 1, nome: "constructor" }, 0, false), null);
});
