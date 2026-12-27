/** Eventos estruturados (s.eventos): o que a mesa usa para animar. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarPartida, jogadasLegais, aplicar, visaoDe } from "../engine/jogo.js";
import { criarAleatorio } from "../bots/aleatorio.js";
import { criarApp } from "../servidor/app.js";
import * as DECKS from "../sim/decks.js";
import { agir, escolher, passar, passarDois, assentar, partida, por, darDrops } from "./ajuda.js";

const { SPARK, BURNOUT, FENRIR } = DECKS;
const semDrops = (s) => { s.jogadores.forEach((p) => { p.drops = []; }); return s; };
/** Eventos que `depois` tem a mais que `antes`. */
const novos = (antes, depois) => depois.eventos.filter((e) => e.n >= antes.proximoEvento);
const doTipo = (lista, tipo) => lista.filter((e) => e.tipo === tipo).map(({ n, tipo: _, ...dados }) => dados);
const DECKS_LISTA = Object.values(DECKS).filter((d) => d?.mainDeck);

test("preparação: embaralha os dois decks e compra a mão inicial de cada um", () => {
  let s = criarPartida([SPARK, BURNOUT], 7);
  assert.deepEqual(doTipo(s.eventos, "embaralhar"), [{ jogador: 0, zona: "deck" }, { jogador: 1, zona: "deck" }]);
  const antes = s;
  s = escolher(s, (o) => o.comeca === 0);
  for (const j of [0, 1]) assert.deepEqual(doTipo(novos(antes, s), "comprar").filter((e) => e.jogador === j).map((e) => e.carta), s.jogadores[j].mao);
});

test("comprar no turno gera `comprar`; a visão do oponente esconde a carta, mas não o evento", () => {
  const antes = partida({ turno: 2 }), s = passarDois(antes); // turno 3, do jogador 0
  const carta = s.jogadores[0].mao.at(-1);
  assert.deepEqual(doTipo(novos(antes, s), "comprar"), [{ jogador: 0, carta, soVe: 0 }]);
  const compra = (j) => visaoDe(s, j).eventos.filter((e) => e.tipo === "comprar").at(-1);
  assert.deepEqual({ ...compra(0), n: 0 }, { n: 0, tipo: "comprar", jogador: 0, carta });
  assert.deepEqual({ ...compra(1), n: 0 }, { n: 0, tipo: "comprar", jogador: 0, carta: null });
  assert.equal(compra(0).n, compra(1).n);
  assert.equal(s.eventos.at(-1).carta, carta, "a visão não mexe no estado");
});

test("a compra continua escondida depois que a carta é jogada", () => {
  let s = semDrops(partida({ turno: 3 }));
  darDrops(s, 0, "Azul", 5); darDrops(s, 0, "Vermelho", 5);
  const compradas = new Set(s.eventos.filter((e) => e.tipo === "comprar" && e.jogador === 0).map((e) => e.carta));
  const jogada = jogadasLegais(s, 0).find((a) => a.tipo === "jogar" && compradas.has(a.carta));
  assert.ok(jogada);
  s = agir(s, jogada);
  const v = visaoDe(s, 1);
  assert.deepEqual(doTipo(v.eventos, "jogar"), [{ jogador: 0, carta: jogada.carta, de: "mao" }]);
  assert.ok(v.eventos.filter((e) => e.tipo === "comprar" && e.jogador === 0).every((e) => e.carta === null));
});

test("anexar, atacar e limpar: `jogar`, `anexar`, `ataque`, `dano`, `desanexar` e `descartar`, nessa ordem", () => {
  let s = semDrops(partida({ turno: 3 }));
  darDrops(s, 0, "Vermelho", 1);
  const golpe = por(s, 0, "REO-0001", "mao"), antes = s;
  s = assentar(agir(s, { tipo: "jogar", carta: golpe }));
  s = agir(s, { tipo: "atacar" });
  while (s.pendente) s = escolher(s, (o) => o.usar === false);
  s = assentar(s);
  const lista = novos(antes, s), vida = antes.jogadores[1].vida - s.jogadores[1].vida;
  assert.deepEqual(lista.map((e) => e.tipo), ["desativar", "jogar", "anexar", "ataque", "dano", "desanexar", "descartar"]);
  assert.deepEqual(lista.map(({ n, tipo, ...d }) => d), [
    { jogador: 0, carta: "D0" },
    { jogador: 0, carta: golpe, de: "mao" },
    { jogador: 0, carta: golpe },
    { jogador: 0, alvo: "AE1" },
    { jogador: 1, valor: vida, fonte: "AE0" },
    { jogador: 0, carta: golpe, para: "descarte" },
    { jogador: 0, carta: golpe, de: "anexos" },
  ]);
});

test("Tática: `tatica` ao entrar; usar a habilidade desativa a carta; ela reativa no turno seguinte do dono", () => {
  let s = semDrops(partida({ turno: 3 }));
  darDrops(s, 0, "Vermelho", 2);
  const hostil = por(s, 0, "TAS-0001", "mao");
  let antes = s;
  s = assentar(agir(s, { tipo: "jogar", carta: hostil }));
  assert.deepEqual(doTipo(novos(antes, s), "tatica"), [{ jogador: 0, carta: hostil }]);
  antes = s;
  s = agir(s, { tipo: "habilidade", fonte: hostil, n: 0 });
  assert.deepEqual(doTipo(novos(antes, s), "desativar"), [{ jogador: 0, carta: hostil }, { jogador: 0, carta: "D1" }]);
  antes = s = assentar(s);
  while (s.turno < 5) { s = passarDois(s); while (s.pendente && s.turno < 5) s = escolher(s, (o) => !o.cores?.length); }
  const voltou = doTipo(novos(antes, s), "reativar").filter((e) => e.jogador === 0).map((e) => e.carta);
  assert.deepEqual(voltou, ["D0", "D1", hostil], "só o que estava desativado; o Alter Ego não tinha virado");
});

test("DROP: `drop` com a posição na fileira e a cor", () => {
  let s = passarDois(partida());
  const antes = s;
  s = escolher(s, (o) => o.cores.length === 2 && new Set(o.cores).size === 2);
  assert.deepEqual(doTipo(novos(antes, s), "drop"), s.jogadores[1].drops.map((d, k) => ({ jogador: 1, carta: `D${k}`, cor: d.cor })));
});

test("Exumar: `descartar` do deck e depois `exumar` para a pilha, sem `jogar`", () => {
  let s = semDrops(partida({ decks: [FENRIR, SPARK], turno: 3 }));
  darDrops(s, 0, "Verde", 3);
  const ursa = por(s, 0, "ACD-0010", "mao"), abissal = por(s, 0, "ACA-0008", "deck");
  s.jogadores[0].deck.unshift(s.jogadores[0].deck.pop());
  s = assentar(agir(s, { tipo: "jogar", carta: ursa }));
  s = assentar(escolher(s, (o) => o.usar === true));
  const antes = s;
  assert.ok(doTipo(s.eventos, "descartar").some((e) => e.carta === abissal && e.de === "deck"));
  s = escolher(s, (o) => o.carta === abissal);
  assert.deepEqual(novos(antes, s).map(({ n, ...e }) => e), [{ tipo: "exumar", jogador: 0, carta: abissal, para: "pilha" }]);
});

test("fim: um evento só, com o vencedor", () => {
  let s = partida({ turno: 3 });
  s.jogadores[1].vida = 1;
  s = agir(s, { tipo: "atacar" });
  while (!s.fim) s = s.pendente ? escolher(s, (o) => o.usar === false) : passar(s);
  assert.deepEqual(doTipo(s.eventos, "fim"), [{ vencedor: 0 }]);
});

test("fim decidido pela mesa (tempo ou abandono) também gera `fim`", () => {
  const { gerente } = criarApp({ pastaPartidas: null });
  const p = gerente.criar({ modo: "local", decks: ["SPARK", "BURNOUT"], semente: 1 });
  p.gravar = () => {};
  const antes = p.s;
  p.encerrar(0, "tempo");
  assert.deepEqual(doTipo(p.s.eventos, "fim"), [{ vencedor: 1 }]);
  assert.equal(doTipo(antes.eventos, "fim").length, 0, "não mexe no estado anterior");
});

test("partidas inteiras: `n` é crescente e os eventos contam a mesma história que o estado", () => {
  for (let k = 1; k <= 26; k++) {
    let s = criarPartida([DECKS_LISTA[k % DECKS_LISTA.length], DECKS_LISTA[(k * 5 + 3) % DECKS_LISTA.length]], k);
    const bots = [criarAleatorio(k), criarAleatorio(k + 1e6)];
    for (let passo = 0; passo < 600 && !s.fim; passo++) {
      s = { ...s, eventos: [] }; // só interessam os novos; `n` continua de onde estava
      const j = s.pendente ? s.pendente.jogador : s.prioridade, antes = s;
      s = aplicar(s, j, bots[j](jogadasLegais(s, j), s, j));
      const lista = novos(antes, s), quantos = (tipo, f) => lista.filter((e) => e.tipo === tipo && f(e)).length;
      assert.deepEqual(lista.map((e) => e.n), lista.map((_, x) => antes.proximoEvento + x));
      assert.equal(s.proximoEvento, antes.proximoEvento + lista.length);
      for (const q of [0, 1]) {
        const a = antes.jogadores[q], d = s.jogadores[q], meu = (e) => e.jogador === q;
        const saldo = (z) => d[z].length - a[z].length;
        const zona = (x) => (e) => meu(e) && [e.de, e.para].includes(x);
        assert.equal(saldo("anexos"), quantos("anexar", meu) - quantos("desanexar", meu), "anexos");
        assert.equal(saldo("descarte"), quantos("descartar", meu) - quantos("exumar", meu), "descarte");
        assert.equal(saldo("drops"), quantos("drop", meu), "DROPs");
        assert.ok(quantos("tatica", meu) - quantos("descartar", zona("campo")) >= saldo("campo"), "campo");
        const dano = lista.filter((e) => e.tipo === "dano" && meu(e)).reduce((t, e) => t + e.valor, 0);
        assert.ok(a.vida - d.vida <= dano, "Vida só cai com `dano`");
        // Quem está virado agora é o que os eventos dizem.
        const virado = new Map(d.drops.map((x, n) => [`D${n}`, a.drops[n]?.ativo ?? true]));
        virado.set(`AE${q}`, a.ativo);
        for (const e of lista.filter(meu)) {
          if (e.tipo === "ataque") virado.set(`AE${q}`, false);
          if (["reativar", "desativar"].includes(e.tipo)) virado.set(e.carta, e.tipo === "reativar");
        }
        d.drops.forEach((x, n) => assert.equal(virado.get(`D${n}`), x.ativo));
        assert.equal(virado.get(`AE${q}`), d.ativo);
        // Nada escondido escapa na visão do outro jogador.
        const v = visaoDe(s, 1 - q);
        assert.ok(v.eventos.every((e) => e.soVe === undefined && (e.tipo !== "comprar" || !meu(e) || e.carta === null)));
      }
    }
  }
});

test("carta destruída: `descartar` avisa; a que só desanexa, não", () => {
  let s = semDrops(partida({ turno: 3 }));
  const defesa = por(s, 1, "RED-0001", "anexos"), golpe = por(s, 0, "REO-0001", "anexos");
  const antes = s;
  s = agir(s, { tipo: "atacar" });
  while (s.pendente) s = escolher(s, (o) => o.usar === false);
  s = assentar(s);
  const d = doTipo(novos(antes, s), "descartar");
  assert.deepEqual(d.find((e) => e.carta === defesa), { jogador: 1, carta: defesa, de: "anexos", destruida: true });
  assert.deepEqual(d.find((e) => e.carta === golpe), { jogador: 0, carta: golpe, de: "anexos" });
});
