/** Mudanças de jogo dos textos de 28/12/2026 (V1 a V7 em docs/PERGUNTAS.md). */
import test from "node:test";
import assert from "node:assert/strict";
import { jogadasLegais, atributo, custoDe, visaoDe } from "../engine/jogo.js";
import { CARTAS } from "../engine/cartas.js";
import { lerMesa, caracteristicas } from "../bots/caracteristicas.js";
import { nomeAlvo, rotuloJogada } from "../web/src/textos.js";
import { BURNOUT, SPARK, KIMERA, KIMERA_2, NEBULA, FENRIR } from "../sim/decks.js";
import { agir, escolher, passar, passarDois, assentar, partida, por, darDrops, jogarCarta } from "./ajuda.js";

function mesa({ turno = 1, decks = [BURNOUT, SPARK] } = {}) {
  const s = partida({ decks, turno });
  s.jogadores.forEach((p) => { p.drops = []; });
  return s;
}
const vida = (s, j) => s.jogadores[j].vida;
const zona = (s, i) => ["deck", "mao", "descarte", "campo", "anexos"].find((z) => s.jogadores[s.cartas[i].dono][z].includes(i));
const ativos = (s, j) => s.jogadores[j].drops.filter((d) => d.ativo).length;
const alvosDe = (s, j, carta) => jogadasLegais(s, j).filter((a) => a.carta === carta).map((a) => a.alvo);
const proximoTurno = (s) => { s = passarDois(assentar(s)); while (["drops", "limiteMao"].includes(s.pendente?.tipo)) s = escolher(s, (o) => !o.cores?.length); return assentar(s); };
const topo = (s, j, ids) => {
  const lista = ids.map((id) => por(s, j, id, "deck")), p = s.jogadores[j];
  p.deck = [...lista, ...p.deck.filter((i) => !lista.includes(i))];
  return lista;
};

/* ---------- V2: "de um oponente" ---------- */

test("V2: Bola de Fogo, Crematório, Reação em Cadeia e Veneno Carmesim só miram o Alter Ego do oponente", () => {
  const s = mesa();
  darDrops(s, 0, "Vermelho", 5); darDrops(s, 0, "Roxo", 5);
  por(s, 1, "TAB-0003", "campo");
  for (const id of ["ACE-0001", "ACE-0002", "REE-0002", "ACA-0005"]) {
    const alvos = new Set(alvosDe(s, 0, por(s, 0, id, "mao")));
    assert.deepEqual([...alvos], ["AE1"], CARTAS.get(id).name);
  }
});

test("V2: Ponto de Ignição, Zona de Explosão e Sifão de Vida continuam mirando qualquer Alter Ego", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 4); darDrops(s, 0, "Roxo", 6);
  for (const id of ["REE-0001", "ACE-0006"]) assert.deepEqual([...new Set(alvosDe(s, 0, por(s, 0, id, "mao")))], ["AE0", "AE1"], id);
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "RED-0001", "mao") }));
  assert.deepEqual(s.pendente.opcoes.map((o) => o.alvo), ["AE0", "AE1"]);
});

test("V2: Arame Farpado e o Spark tiram Vida do oponente sem perguntar", () => {
  let s = mesa();
  darDrops(s, 0, "Azul", 1); darDrops(s, 0, "Vermelho", 1);
  const outro = por(s, 1, "ACD-0001", "anexos"), sol = por(s, 0, "REA-0001", "mao");
  s = jogarCarta(s, sol, { alvo: outro });
  assert.equal(zona(s, outro), "descarte");
  assert.equal(vida(s, 0), 40 - 2, "Arame Farpado do Spark mirou o Burnout");
  s = mesa({ decks: [SPARK, BURNOUT] });
  darDrops(s, 0, "Azul", 2);
  s = jogarCarta(s, por(s, 0, "ACO-0003", "mao"));
  assert.equal(s.pendente, null);
  assert.equal(vida(s, 1), 40 - 1);
});

test("V2: Corrosão só destrói a Defensiva do oponente; sem ela, a sua fica", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 3);
  const minha = por(s, 0, "ACD-0001", "anexos");
  s = jogarCarta(s, por(s, 0, "ACD-0006", "mao"));
  assert.equal(s.pendente, null);
  assert.equal(zona(s, minha), "anexos");
});

test("V2: Sinal de Alerta só cancela carta de um oponente e a põe no topo do deck dele", () => {
  let s = mesa({ decks: [SPARK, BURNOUT] });
  darDrops(s, 0, "Azul", 6); darDrops(s, 1, "Azul", 5);
  const minha = por(s, 0, "ACO-0003", "mao"), meu = por(s, 0, "REE-0011", "mao"), dele = por(s, 1, "REE-0011", "mao");
  s = agir(s, { tipo: "jogar", carta: minha });
  assert.deepEqual(alvosDe(s, 1, dele), [s.pilha[0].id]);
  assert.deepEqual(alvosDe(passar(s), 0, meu), [], "a própria carta não serve");
  s = assentar(agir(s, { tipo: "jogar", carta: dele, alvo: s.pilha[0].id }));
  assert.equal(s.jogadores[0].deck[0], minha);
});

test("V3: Resetar ao Padrão pega Tática dos dois lados, mas só carta anexada ao oponente", () => {
  let s = mesa();
  darDrops(s, 0, "Azul", 3);
  const minhaT = por(s, 0, "TAB-0001", "campo"), deleT = por(s, 1, "TAB-0003", "campo");
  por(s, 0, "ACD-0001", "anexos");
  const deleA = por(s, 1, "ACD-0001", "anexos"), c = por(s, 0, "REA-0003", "mao");
  assert.deepEqual(alvosDe(s, 0, c), [minhaT, deleT, deleA]);
  s = jogarCarta(s, c, { alvo: minhaT });
  assert.equal(s.jogadores[0].deck.at(-1), minhaT);
});

/* ---------- Alter Egos ---------- */

test("Burnout: a 2ª habilidade é rápida e libera uma das duas descartadas até o final do turno (V4)", () => {
  let s = mesa({ turno: 3 });
  darDrops(s, 0, "Vermelho", 3);
  const [bola, ign] = topo(s, 0, ["ACE-0001", "REE-0001"]);
  s.jogadores[0].causouPerda = true;
  s = assentar(agir(s, { tipo: "habilidade", fonte: "AE", n: 1 }));
  assert.equal(s.pendente, null, "não pergunta: a permissão fica até o final do turno");
  const livres = jogadasLegais(s, 0).filter((a) => a.liberada);
  assert.deepEqual([...new Set(livres.map((a) => a.carta))], [bola, ign]);
  const ctx = { v: visaoDe(s, 0), eu: 0, cartas: CARTAS, nome: (j) => `J${j + 1}` };
  assert.match(rotuloJogada(ctx, livres[0]), /^Jogar Bola de Fogo/);
  s = jogarCarta(s, bola, { alvo: "AE1", liberada: true });
  assert.equal(vida(s, 1), 36 - 2);
  assert.equal(ativos(s, 0), 3 - 1, "pagou o custo");
  assert.ok(!jogadasLegais(s, 0).some((a) => a.liberada), "só uma das duas");
  assert.ok(jogadasLegais(s, 0).some((a) => a.carta === ign), "Improvisar continua valendo por conta própria");
});

test("Burnout: a permissão acaba no final do turno, e no turno do oponente só vale para Reação (V4)", () => {
  let s = mesa({ turno: 3 });
  darDrops(s, 0, "Vermelho", 3);
  topo(s, 0, ["ACE-0001", "REO-0001"]);
  s.jogadores[0].causouPerda = true;
  s = assentar(agir(s, { tipo: "habilidade", fonte: "AE", n: 1 }));
  s = proximoTurno(s);
  assert.ok(!jogadasLegais(passar(s), 0).some((a) => a.liberada), "acabou");
  s.jogadores[0].causouPerda = true;
  const [bola, golpe] = topo(s, 0, ["ACE-0001", "REO-0001"]);
  s = agir(passar(s), { tipo: "habilidade", fonte: "AE", n: 1 }); // turno do oponente
  s = passar(passarDois(s));
  const livres = jogadasLegais(s, 0).filter((a) => a.liberada).map((a) => a.carta);
  assert.ok(livres.includes(golpe) && !livres.includes(bola));
});

test("Burnout: carta liberada com Improvisar vai para o descarte se foi jogada pela habilidade, e ao fundo do deck se foi improvisada", () => {
  const jogar = (liberada) => {
    let s = mesa({ turno: 3 });
    darDrops(s, 0, "Vermelho", 2);
    const [ign] = topo(s, 0, ["REE-0001", "ACO-0009"]);
    s.jogadores[0].causouPerda = true;
    s = assentar(agir(s, { tipo: "habilidade", fonte: "AE", n: 1 }));
    return zona(jogarCarta(s, ign, { alvo: "AE1", ...(liberada && { liberada }) }), ign);
  };
  assert.equal(jogar(true), "descarte");
  assert.equal(jogar(false), "deck");
});

test("Spark e Kimera: o \"Ao atacar\" vale uma vez durante o turno; recusado, pode ser usado no ataque seguinte", () => {
  let s = mesa({ decks: [SPARK, BURNOUT], turno: 3 });
  darDrops(s, 0, "Azul", 6);
  s = assentar(escolher(agir(s, { tipo: "atacar" }), (o) => o.usar === false));
  s.jogadores[0].ativo = true;
  s = agir(s, { tipo: "atacar" });
  assert.equal(s.pendente?.tipo, "gatilho", "recusou antes: ainda pode usar");
  s = assentar(escolher(s, (o) => o.usar === true));
  s.jogadores[0].ativo = true;
  s = agir(s, { tipo: "atacar" });
  assert.equal(s.pendente, null, "já usou neste turno");

  let k = mesa({ decks: [KIMERA, SPARK], turno: 3 });
  darDrops(k, 0, "Amarelo", 6);
  const anexo = por(k, 0, "ACD-0014", "anexos");
  por(k, 0, "ACD-0002", "anexos");
  k = passarDois(escolher(agir(k, { tipo: "atacar" }), (o) => o.usar === true));
  k = assentar(escolher(k, (o) => o.carta === anexo));
  assert.ok(k.jogadores[0].ativo, "Kimera ativou");
  k = agir(k, { tipo: "atacar" });
  assert.equal(k.pendente, null);
  k = proximoTurno(proximoTurno(assentar(k)));
  assert.equal(agir(k, { tipo: "atacar" }).pendente?.tipo, "gatilho", "volta no turno seguinte");
});

/* ---------- Medida Restritiva ---------- */

test("Medida Restritiva: Reação que desativa 1 DROP ativo de qualquer jogador; um alvo por cor", () => {
  let s = mesa({ decks: [KIMERA, SPARK], turno: 2 }); // turno do Spark
  darDrops(s, 0, "Amarelo", 2); darDrops(s, 1, "Azul", 2); darDrops(s, 1, "Vermelho", 1);
  s.jogadores[1].drops[2].ativo = false;
  const m = por(s, 0, "ACO-0014", "mao");
  s = passar(s);
  assert.deepEqual(alvosDe(s, 0, m), ["D0:1", "D1:1"], "o Vermelho já está desativado");
  const ctx = { v: visaoDe(s, 0), eu: 0, cartas: CARTAS, nome: (j) => ["Você", "Bot"][j] };
  assert.equal(nomeAlvo(ctx, "D1:1"), "DROP Azul (Bot)");
  const jogadas = jogadasLegais(s, 0), lida = lerMesa(ctx.v, 0, jogadas), f = (alvo) => caracteristicas(lida, jogadas.find((a) => a.alvo === alvo));
  assert.ok(f("D1:1")["jogar:ACO-0014:rival"] && f("D0:1")["jogar:ACO-0014:meu"], "o bot sabe de quem é o DROP");
  s = jogarCarta(s, m, { alvo: "D1:1" });
  assert.equal(ativos(s, 1), 1);
  assert.equal(zona(s, m), "descarte");
});

test("Medida Restritiva: o DROP que paga a carta não serve de alvo, e sem DROP ativo ela não pode ser jogada", () => {
  const s = mesa({ decks: [KIMERA, SPARK] });
  darDrops(s, 0, "Amarelo", 1);
  assert.deepEqual(alvosDe(s, 0, por(s, 0, "ACO-0014", "mao")), []);
});

test("Medida Restritiva: em resposta, o oponente gasta primeiro o DROP mirado; duas seguidas miram DROPs diferentes", () => {
  let s = mesa({ decks: [KIMERA, SPARK] });
  darDrops(s, 0, "Amarelo", 2); darDrops(s, 1, "Vermelho", 3);
  const a = por(s, 0, "ACO-0014", "mao"), b = por(s, 0, "ACO-0014", "mao"), ign = por(s, 1, "REE-0001", "mao");
  s = agir(s, { tipo: "jogar", carta: a, alvo: "D1:2" });
  const resposta = assentar(agir(s, { tipo: "jogar", carta: ign, alvo: "AE0" }));
  assert.equal(ativos(resposta, 1), 2, "pagou com o DROP que ia perder");
  s = passar(s);
  assert.ok(alvosDe(s, 0, b).includes("D1:1"));
  s = jogarCarta(s, b, { alvo: "D1:1" });
  assert.equal(ativos(s, 1), 1);
});

test("Medida Restritiva não conta como o oponente desativando um DROP (Tributo Vital)", () => {
  let s = mesa({ decks: [BURNOUT, SPARK] });
  darDrops(s, 0, "Vermelho", 7); darDrops(s, 0, "Amarelo", 1); darDrops(s, 1, "Azul", 1);
  s = jogarCarta(s, por(s, 0, "ACE-0005", "mao"));
  s = jogarCarta(s, por(s, 0, "ACO-0014", "mao"), { alvo: "D1:0" });
  assert.equal(ativos(s, 1), 0);
  assert.equal(vida(s, 1), 36);
});

/* ---------- Tempo das habilidades ---------- */

test("Em qualquer turno: Expansão Voltaica, Sentido Rapina e Liberdade Condicional; Segundo Sol e Sétima Lua Cheia só no seu", () => {
  const s = mesa({ turno: 2 }); // turno do oponente
  darDrops(s, 0, "Vermelho", 3);
  const de = (id) => por(s, 0, id, "campo");
  const rapidas = ["TAS-0003", "TAS-0004", "TAB-0004"].map(de), lentas = ["TAB-0001", "TAB-0003", "TAS-0001"].map(de);
  const usaveis = new Set(jogadasLegais(passar(s), 0).filter((a) => a.tipo === "habilidade").map((a) => a.fonte));
  rapidas.forEach((i) => assert.ok(usaveis.has(i), CARTAS.get(s.cartas[i].id).name));
  lentas.forEach((i) => assert.ok(!usaveis.has(i), CARTAS.get(s.cartas[i].id).name));
});

/* ---------- Demais cartas ---------- */

test("Veneno Carmesim: o Alter Ego do oponente perde 2 e o seu ganha 2", () => {
  let s = mesa({ decks: [FENRIR, SPARK] });
  darDrops(s, 0, "Roxo", 3);
  s = jogarCarta(s, por(s, 0, "ACA-0005", "mao"), { alvo: "AE1" });
  assert.equal(vida(s, 1), 36 - 2);
  assert.equal(vida(s, 0), 34 + 2);
});

test("Troca Equivalente: agora é Reação e o descarte de cada jogador é \"Ao anexar\", na pilha", () => {
  let s = mesa({ decks: [FENRIR, SPARK], turno: 2 });
  darDrops(s, 0, "Roxo", 3);
  topo(s, 0, ["ACD-0011"]);
  const t = por(s, 0, "ACO-0024", "mao"), antes = s.jogadores.map((p) => p.deck.length);
  s = passarDois(agir(passar(s), { tipo: "jogar", carta: t }));
  assert.equal(zona(s, t), "anexos");
  assert.equal(s.pilha.length, 1, "pode ser respondido");
  s = assentar(s);
  assert.deepEqual(s.jogadores.map((p) => p.deck.length), antes.map((n) => n - 1));
});

test("Manifestar o Mistério: se não comprou (Pesquisa suspensa), não devolve carta ao topo", () => {
  let s = mesa({ decks: [NEBULA, SPARK] });
  darDrops(s, 0, "Roxo", 1); darDrops(s, 1, "Roxo", 3);
  s = passar(s);
  s = jogarCarta(s, por(s, 1, "REE-0012", "mao"));
  const m = por(s, 0, "ACA-0004", "mao"), mao = s.jogadores[0].mao.length;
  s = jogarCarta(s, m);
  assert.equal(s.pendente, null);
  assert.equal(s.jogadores[0].mao.length, mao - 1);
});

test("Retroalimentar: \"em seguida\" pega a carta do descarte mesmo com o deck vazio", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 2);
  const c = por(s, 0, "ACO-0006", "mao"), golpe = por(s, 0, "REO-0001", "descarte");
  s.jogadores[0].deck = [];
  s = jogarCarta(s, c);
  assert.equal(zona(s, golpe), "mao");
});

test("Persistência da Carpa: até custo 3", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 5);
  const tres = [...CARTAS.values()].find((c) => c.type === "Ação" && c.subtype === "ofensiva" && c.cost === 3);
  const i = por(s, 0, tres.id, "descarte");
  s = jogarCarta(s, por(s, 0, "ACD-0009", "mao"));
  assert.equal(zona(s, i), "anexos", tres.name);
});

test("Reforçar Impacto: vale também para Reação - Ofensiva anexada", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 2);
  const g = por(s, 0, "REO-0001", "anexos");
  s = jogarCarta(s, por(s, 0, "REA-0006", "mao"), { alvo: g });
  assert.equal(atributo(s, g), 2 + 2);
});

test("Reforço perene: não pode ter dois anexados ao seu Alter Ego", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Amarelo", 4);
  const a = por(s, 0, "ACO-0020", "mao"), b = por(s, 0, "ACO-0020", "mao");
  s = jogarCarta(s, a);
  assert.equal(zona(s, a), "anexos");
  assert.deepEqual(alvosDe(s, 0, b), []);
});

test("Neutralizar o Alvo: a redução não serve para outro Neutralizar o Alvo", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Amarelo", 8);
  const outra = por(s, 0, "ACO-0012", "mao"), torre = por(s, 0, "ACD-0018", "mao");
  s = passarDois(passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACO-0012", "mao") })));
  const ids = s.pendente.opcoes.map((o) => o.carta);
  assert.ok(ids.includes(torre) && !ids.includes(outra));
});

test("Iniciar Heresias: Transpor, paga com qualquer cor", () => {
  const s = mesa({ decks: [NEBULA, SPARK] });
  darDrops(s, 0, "Amarelo", CARTAS.get("ACO-0023").cost);
  assert.equal(alvosDe(s, 0, por(s, 0, "ACO-0023", "mao")).length, 1);
});

test("Resetar ao Padrão, Troca Instantânea e outras que viraram Especiais: a Dra. Nebula aumenta o custo", () => {
  const s = mesa({ decks: [NEBULA, SPARK] });
  s.jogadores[0].descarte.push(...s.jogadores[0].deck.splice(0, 12));
  for (const id of ["REA-0003", "REE-0004", "REA-0007", "ACA-0005", "ACA-0003", "ACO-0014"])
    assert.equal(custoDe(s, por(s, 1, id, "mao")), CARTAS.get(id).cost + 1, id);
});
