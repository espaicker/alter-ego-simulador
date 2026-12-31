/** Cartas liberadas pelas respostas do autor (C1 a C13, B2, B3). Um teste ou mais para cada uma. */
import test from "node:test";
import assert from "node:assert/strict";
import { jogadasLegais, atributo } from "../engine/jogo.js";
import { BURNOUT, SPARK, NEBULA, FENRIR, KIMERA_2 } from "../sim/decks.js";
import { agir, escolher, passar, passarDois, assentar, partida, por, darDrops, jogarCarta } from "./ajuda.js";

/** Jogador 0 na fase principal do turno pedido, sem DROPs. */
function mesa({ turno = 1, decks = [BURNOUT, SPARK] } = {}) {
  const s = partida({ decks, turno });
  s.jogadores.forEach((p) => { p.drops = []; });
  return s;
}
const vida = (s, j) => s.jogadores[j].vida;
const zona = (s, i) => ["deck", "mao", "descarte", "campo", "anexos"].find((z) => s.jogadores[s.cartas[i].dono][z].includes(i));
const ativos = (s, j) => s.jogadores[j].drops.filter((d) => d.ativo).length;
/** Põe as cartas no topo do deck, nesta ordem. */
const topo = (s, j, ids) => {
  const lista = ids.map((id) => por(s, j, id, "deck"));
  const p = s.jogadores[j];
  p.deck = [...lista, ...p.deck.filter((i) => !lista.includes(i))];
  return lista;
};
const proximoTurno = (s) => { s = passarDois(assentar(s)); while (s.pendente?.tipo === "drops" || s.pendente?.tipo === "limiteMao") s = escolher(s, (o) => !o.cores?.length); return assentar(s); };
const atacar = (s) => { s = agir(s, { tipo: "atacar" }); if (s.pendente?.opcoes[0]?.usar !== undefined) s = escolher(s, (o) => o.usar === false); return assentar(s); };

/* ---------- C1: "enquanto estiver anexado, até o final desse turno" ---------- */

test("Parasita Voraz (C1): ganha 1 a cada perda de Vida do oponente só no turno em que foi anexado; o ponto fica", () => {
  let s = mesa({ turno: 3 });
  darDrops(s, 0, "Vermelho", 6);
  const p = por(s, 0, "ACO-0001", "mao");
  s = jogarCarta(s, p);
  s = jogarCarta(s, por(s, 0, "ACE-0001", "mao"), { alvo: "AE1" });
  s = jogarCarta(s, por(s, 0, "REE-0001", "mao"), { alvo: "AE1" });
  assert.equal(atributo(s, p), 1 + 2);
  s.jogadores[0].ativo = false; // não ataca: a ofensiva continua anexada
  s = proximoTurno(proximoTurno(s));
  assert.equal(atributo(s, p), 3, "o ponto ganho fica na carta");
  darDrops(s, 0, "Vermelho", 1);
  s = jogarCarta(s, por(s, 0, "ACE-0001", "mao"), { alvo: "AE1" });
  assert.equal(atributo(s, p), 3, "em outro turno não ganha mais");
});

test("Campo de Força (C1): ganha 1 de Resistência a cada compra por efeito no turno em que foi anexado", () => {
  let s = mesa();
  darDrops(s, 0, "Azul", 6);
  const c = por(s, 0, "ACD-0004", "mao");
  s = jogarCarta(s, c);
  s = jogarCarta(s, por(s, 0, "ACO-0003", "mao")); // ao anexar, compre uma carta
  assert.equal(atributo(s, c), 1 + 1);
});

test("Receptáculo Amaldiçoado (C1): ganha 1 a cada descarte do topo pelos seus efeitos, no turno em que foi anexado", () => {
  let s = mesa({ decks: [FENRIR, SPARK] });
  darDrops(s, 0, "Roxo", 5);
  topo(s, 0, ["ACO-0016", "ACD-0011"]); // nada com Exumar no topo
  const r = por(s, 0, "ACD-0021", "mao");
  s = jogarCarta(s, r);
  s = jogarCarta(s, por(s, 0, "ACA-0008", "mao")); // descarta 1 do topo e compra 1
  assert.equal(atributo(s, r), 1 + 1);
});

test("Manto do Caçador (C1): ganha 1 por efeito que ativa cartas suas; dois DROPs no mesmo efeito contam uma vez", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Amarelo", 3);
  s.jogadores[0].drops.push({ cor: "Azul", ativo: false }, { cor: "Azul", ativo: false }, { cor: "Azul", ativo: false });
  const m = por(s, 0, "ACD-0017", "mao"), lucro = por(s, 0, "TAS-0006", "campo");
  s = jogarCarta(s, m);
  s = jogarCarta(s, por(s, 0, "ACD-0014", "mao")); // Aparar: ativa 1 DROP
  if (s.pendente) s = assentar(escolher(s, (o) => o.cor === "Azul"));
  assert.equal(atributo(s, m), 2);
  s = assentar(agir(s, { tipo: "habilidade", fonte: lucro, n: 0 }));
  while (s.pendente) s = assentar(escolher(s, () => true));
  assert.equal(atributo(s, m), 3);
});

test("C1: carta que sai do campo e volta é outro objeto, com o atributo base", () => {
  let s = mesa({ turno: 3 });
  darDrops(s, 0, "Vermelho", 6);
  const p = por(s, 0, "ACO-0001", "mao");
  s = jogarCarta(s, p);
  s = jogarCarta(s, por(s, 0, "ACE-0001", "mao"), { alvo: "AE1" });
  assert.equal(atributo(s, p), 2);
  s = atacar(s); // desanexa no final do ataque
  assert.equal(zona(s, p), "descarte");
  assert.equal(atributo(s, p), 1);
});

/* ---------- C2: pode escolher a própria carta ---------- */

test("Carga Seletiva (C2): pode devolver a si mesma, depois até uma carta do oponente", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 3); // Transpor
  const dele = por(s, 1, "ACD-0001", "anexos"), c = por(s, 0, "ACD-0005", "mao");
  s = assentar(agir(s, { tipo: "jogar", carta: c }));
  assert.ok(s.pendente.opcoes.some((o) => o.carta === c));
  s = escolher(s, (o) => o.carta === c);
  s = assentar(escolher(s, (o) => o.carta === dele));
  assert.equal(zona(s, c), "mao");
  assert.equal(zona(s, dele), "mao");
});

test("Tensão Alternada: ao atacar, devolve uma Defensiva de custo 2 ou menor (de qualquer Alter Ego) à mão do dono", () => {
  let s = mesa({ turno: 3 });
  por(s, 0, "ACO-0018", "anexos");
  const def = por(s, 1, "ACD-0012", "anexos"), minha = por(s, 0, "ACD-0001", "anexos"), cara = por(s, 1, "ACD-0010", "anexos");
  s = agir(s, { tipo: "atacar" });
  assert.deepEqual(s.pendente.opcoes.map((o) => o.alvo), [minha, def], "nem Ofensiva, nem custo 3");
  s = assentar(escolher(s, (o) => o.alvo === def));
  assert.equal(zona(s, def), "mao");
  assert.equal(vida(s, 1), 36 - (5 + 2 - 2 - 1), "só a Ursa Maior (2) defendeu");
  assert.equal(zona(s, cara), "descarte");
});

/* ---------- C3: quando é o oponente, ele escolhe ---------- */

test("Extorção (C3): no final do ataque, o jogador alvo escolhe e descarta uma carta da própria mão", () => {
  let s = mesa({ turno: 3 });
  por(s, 0, "ACO-0022", "anexos");
  const mao = s.jogadores[1].mao.length;
  s = agir(s, { tipo: "atacar" });
  s = assentar(s);
  s = escolher(s, (o) => o.alvo === "AE1");
  s = passarDois(s);
  assert.equal(s.pendente.jogador, 1, "quem escolhe é o jogador alvo");
  const carta = s.pendente.opcoes[0].carta;
  s = assentar(escolher(s, (o) => o.carta === carta));
  assert.equal(s.jogadores[1].mao.length, mao - 1);
  assert.equal(zona(s, carta), "descarte");
});

test("Punir Ganância (C3): até o seu próximo turno, quem comprar por efeito põe uma carta da mão no fundo (ele escolhe)", () => {
  let s = mesa({ decks: [BURNOUT, NEBULA] });
  darDrops(s, 0, "Azul", 3); darDrops(s, 1, "Azul", 2);
  s = jogarCarta(s, por(s, 0, "REE-0008", "mao"));
  const conv = por(s, 1, "REA-0004", "mao");
  s = passarDois(agir(passar(s), { tipo: "jogar", carta: conv })); // Convergência: põe uma no fundo e compra duas
  s = escolher(s, () => true);
  s = assentar(s);
  assert.equal(s.pendente?.jogador, 1);
  assert.match(s.pendente.texto, /fundo/);
  const mao = s.jogadores[1].mao.length, fundo = s.pendente.opcoes[0].carta;
  s = assentar(escolher(s, (o) => o.carta === fundo));
  assert.equal(s.jogadores[1].mao.length, mao - 1);
  assert.equal(s.jogadores[1].deck.at(-1), fundo);
});

/* ---------- C5: Crematório precisa dos dois alvos ---------- */

test("Crematório (C5): sem Tática - Básica em campo não pode ser jogada; com ela, tira 1 de Vida e destrói a Tática", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 2);
  const c = por(s, 0, "ACE-0002", "mao");
  por(s, 1, "TAS-0004", "campo"); // Superior não serve
  assert.ok(!jogadasLegais(s, 0).some((a) => a.carta === c));
  const t = por(s, 1, "TAB-0003", "campo");
  s = jogarCarta(s, c, { alvo: "AE1", alvo2: t });
  assert.equal(vida(s, 1), 36 - 1);
  assert.equal(zona(s, t), "descarte");
});

/* ---------- C6: Exumar ---------- */

test("Exumar (C6): descartada do topo pelo seu efeito, pode ser jogada de graça na hora, no meio do outro efeito", () => {
  let s = mesa({ decks: [FENRIR, SPARK] });
  darDrops(s, 0, "Roxo", 2);
  const [veneno] = topo(s, 0, ["ACA-0005", "ACO-0016", "ACD-0011"]);
  const mao = s.jogadores[0].mao.length;
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACA-0008", "mao") })); // Compra Abissal
  assert.equal(s.pendente.tipo, "exumar");
  assert.equal(s.jogadores[0].mao.length, mao, "ainda não comprou: o Exumar vem logo depois do descarte");
  s = escolher(s, (o) => o.carta === veneno);
  assert.equal(s.pilha.at(-1).carta, veneno, "Veneno Carmesim entra na pilha e pode ser respondido");
  s = assentar(s);
  assert.equal(vida(s, 0), 34 + 2);
  assert.equal(vida(s, 1), 36 - 2);
  assert.equal(ativos(s, 0), 0, "Veneno Carmesim não custou nada");
  assert.equal(zona(s, veneno), "descarte");
});

test("Exumar (C6): é opcional; recusando, a carta fica no descarte", () => {
  let s = mesa({ decks: [FENRIR, SPARK] });
  darDrops(s, 0, "Roxo", 2);
  const [veneno] = topo(s, 0, ["ACA-0005"]);
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACA-0008", "mao") }));
  s = assentar(escolher(s, (o) => o.nao));
  assert.equal(zona(s, veneno), "descarte");
  assert.equal(vida(s, 0), 34);
});

test("Exumar (C6): vale no turno do oponente; Garganta do Diabo descarta Troca Equivalente, que anexa e faz cada um descartar", () => {
  let s = mesa({ decks: [FENRIR, SPARK], turno: 2 }); // turno do Spark
  darDrops(s, 0, "Roxo", 1);
  const g = por(s, 0, "TAS-0007", "campo"), volta = por(s, 0, "ACD-0012", "descarte");
  const [troca] = topo(s, 0, ["ACO-0024", "ACD-0011"]);
  const deckRival = s.jogadores[1].deck.length;
  s = passar(s); // prioridade com Fenrir
  s = passarDois(agir(s, { tipo: "habilidade", fonte: g, n: 0 }));
  s = escolher(s, (o) => o.carta === troca); // Exumar
  // Garganta: a única carta do descarte vai para o topo sem perguntar
  s = assentar(s);
  assert.equal(zona(s, troca), "anexos");
  assert.equal(zona(s, volta), "descarte", "a Garganta a pôs no topo e a Troca Equivalente a descartou");
  assert.equal(s.jogadores[1].deck.length, deckRival - 1, "o oponente descartou 1");
});

test("Exumar (C6): não vale quando é o efeito do oponente que descarta o seu topo", () => {
  let s = mesa({ decks: [FENRIR, SPARK] });
  darDrops(s, 0, "Roxo", 2);
  const [vene] = topo(s, 1, ["ACA-0005"]);
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACD-0020", "mao") })); // Cerimônia Fúnebre
  s = assentar(escolher(s, (o) => o.alvo === "AE1"));
  assert.equal(zona(s, vene), "descarte");
  assert.equal(s.pendente, null);
});

test("Busca Oculta: compra uma e só um oponente pode ser o alvo", () => {
  let s = mesa({ decks: [FENRIR, SPARK] });
  darDrops(s, 0, "Roxo", 3);
  const b = por(s, 0, "ACE-0007", "mao"), deck = s.jogadores[1].deck.length;
  assert.deepEqual(jogadasLegais(s, 0).filter((a) => a.carta === b).map((a) => a.alvo), ["AE1"]);
  s = jogarCarta(s, b, { alvo: "AE1" });
  assert.equal(s.jogadores[1].deck.length, deck - 1);
});

/* ---------- C7, B3: Fenrir ---------- */

test("Fenrir: uma carta anexada a ele ganha 2 e ele ganha 1 de Vida, uma vez por turno; sem anexada, não pode usar", () => {
  let s = mesa({ decks: [FENRIR, SPARK] });
  darDrops(s, 0, "Verde", 2);
  assert.ok(!jogadasLegais(s, 0).some((a) => a.fonte === "AE"), "sem carta anexada não há alvo");
  const anexo = por(s, 0, "ACD-0011", "anexos"), dele = por(s, 1, "ACD-0001", "anexos");
  assert.ok(!jogadasLegais(s, 0).some((a) => a.fonte === "AE" && a.alvo === dele), "só as anexadas a Fenrir");
  s = assentar(agir(s, { tipo: "habilidade", fonte: "AE", n: 0, alvo: anexo }));
  assert.equal(atributo(s, anexo), 3 + 2);
  assert.equal(vida(s, 0), 34 + 1);
  assert.equal(s.jogadores[0].descarte.length, 0, "não mexe mais no descarte");
  assert.ok(!jogadasLegais(s, 0).some((a) => a.fonte === "AE"), "uma vez por turno");
});

test("Fenrir (B3): a habilidade vale no turno do oponente; e qualquer ganho de anexada pelos seus efeitos dá 1 de Vida", () => {
  let s = mesa({ decks: [FENRIR, SPARK], turno: 2 });
  darDrops(s, 0, "Verde", 3);
  por(s, 0, "ACD-0011", "anexos");
  s = passar(s);
  assert.ok(jogadasLegais(s, 0).some((a) => a.fonte === "AE"));
  s = mesa({ decks: [FENRIR, SPARK] });
  darDrops(s, 0, "Verde", 2);
  const outra = por(s, 0, "ACD-0011", "anexos");
  s = jogarCarta(s, por(s, 0, "ACD-0012", "mao")); // Vitalidade Feroz: outra anexada ganha 2
  if (s.pendente) s = assentar(escolher(s, (o) => o.alvo === outra));
  assert.equal(atributo(s, outra), 5);
  assert.equal(vida(s, 0), 34 + 1);
});

/* ---------- C8: Reativar vale para Tática, Alter Ego e DROP ---------- */

test("Flecha Alternativa e Formação da Trincheira (C8): Reativar pode ativar o Alter Ego, um DROP ou uma Tática", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK], turno: 3 });
  darDrops(s, 0, "Amarelo", 4);
  const t = por(s, 0, "TAB-0004", "campo");
  s.cartas[t].ativo = false;
  s.jogadores[0].ativo = false;
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACO-0010", "mao") }));
  s = passarDois(s);
  assert.deepEqual(s.pendente.opcoes.map((o) => (o.ae ? "AE" : o.cor ?? "tatica")), ["tatica", "AE", "Amarelo"]);
  s = assentar(escolher(s, (o) => o.ae));
  assert.ok(s.jogadores[0].ativo && s.jogadores[0].aeAtivadoPorEfeito);
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACD-0013", "mao") }));
  s = passarDois(s);
  s = assentar(escolher(s, (o) => o.cor === "Amarelo"));
  assert.equal(ativos(s, 0), 1);
});

test("Serenidade do Predador: rápida, ativa outra carta do seu campo, menos outra Serenidade", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK], turno: 2 });
  const a = por(s, 0, "TAS-0005", "campo"), b = por(s, 0, "TAS-0005", "campo"), t = por(s, 0, "TAB-0004", "campo");
  s.cartas[b].ativo = false; s.cartas[t].ativo = false;
  s = passar(s); // turno do Spark
  s = assentar(agir(s, { tipo: "habilidade", fonte: a, n: 0 }));
  assert.equal(s.cartas[t].ativo, true);
  assert.equal(s.cartas[b].ativo, false);
  assert.equal(s.cartas[a].ativo, false);
});

test("Reerguer: ao entrar, Reativar; desative e 2 DROPs: ative o seu Alter Ego", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Amarelo", 3);
  const t = por(s, 0, "TAB-0004", "campo");
  s.cartas[t].ativo = false;
  const r = por(s, 0, "TAS-0008", "mao");
  s = jogarCarta(s, r);
  s = assentar(escolher(s, (o) => o.carta === t)); // havia também o DROP pago
  assert.equal(s.cartas[t].ativo, true);
  s.jogadores[0].ativo = false;
  s = assentar(agir(s, { tipo: "habilidade", fonte: r, n: 0 }));
  assert.ok(s.jogadores[0].ativo);
});

/* ---------- C9: redução jogada logo depois ---------- */

test("Torre Bélica (C9): logo depois de resolver, pode jogar uma Ofensiva da mão com custo 3 a menos", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Amarelo", 4);
  const frenesi = por(s, 0, "ACO-0017", "mao"); // Vermelha, custo 2: sai de graça
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACD-0018", "mao") }));
  s = passarDois(s);
  s = escolher(s, (o) => o.carta === frenesi);
  s = assentar(s);
  assert.equal(zona(s, frenesi), "anexos");
});

test("Neutralizar o Alvo (C9): a redução é só para a carta jogada logo em seguida; recusando, ela se perde", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Amarelo", 4);
  const torre = por(s, 0, "ACD-0018", "mao");
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACO-0012", "mao") }));
  s = passarDois(s);
  assert.ok(s.pendente.opcoes.some((o) => o.carta === torre && o.reducao === 2), "Torre Bélica custa 2");
  s = assentar(escolher(s, (o) => o.nao));
  assert.ok(!jogadasLegais(s, 0).some((a) => a.carta === torre), "sem redução, faltam DROPs");
});

test("Sexto Sentido (C11): revela quatro, joga a escolhida com custo 2 a menos; a escolhida não jogada volta embaralhada", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Azul", 3);
  const sexto = por(s, 0, "ACA-0006", "mao");
  const [frenesi] = topo(s, 0, ["ACO-0017", "ACD-0014", "ACO-0010", "ACD-0013"]);
  const deck = s.jogadores[0].deck.length;
  s = passarDois(agir(s, { tipo: "jogar", carta: sexto }));
  s = escolher(s, (o) => o.carta === frenesi);
  s = assentar(escolher(s, (o) => o.carta === frenesi && !o.nao));
  assert.equal(zona(s, frenesi), "anexos");
  assert.equal(s.jogadores[0].deck.length, deck - 1);

  s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Azul", 3);
  const [outra] = topo(s, 0, ["ACO-0017", "ACD-0014"]);
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACA-0006", "mao") }));
  s = escolher(s, (o) => o.carta === outra);
  s = assentar(escolher(s, (o) => o.nao));
  assert.equal(zona(s, outra), "deck");
});

/* ---------- C10: Reforço perene ---------- */

test("Reforço perene (C10): fica depois do ataque e desanexa no final do seu turno, tendo atacado ou não", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK], turno: 3 });
  const r = por(s, 0, "ACO-0020", "anexos");
  s = atacar(s);
  assert.equal(zona(s, r), "anexos");
  s = proximoTurno(s);
  assert.equal(zona(s, r), "descarte");
  s = mesa({ decks: [KIMERA_2, SPARK], turno: 3 });
  const sem = por(s, 0, "ACO-0020", "anexos");
  s = proximoTurno(s);
  assert.equal(zona(s, sem), "descarte");
});

/* ---------- C13: Ursa Maior ---------- */

test("Ursa Maior (C13): pode descartar três do topo e então pegar uma de custo 2 ou menor, inclusive uma das descartadas", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 3);
  const [golpe] = topo(s, 0, ["REO-0001", "ACO-0019", "ACO-0009"]);
  const ursaCara = por(s, 0, "ACD-0010", "descarte");
  por(s, 0, "ACO-0017", "descarte"); // outra opção, para haver escolha
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACD-0010", "mao") }));
  s = escolher(s, (o) => o.usar === true);
  s = passarDois(s);
  assert.ok(!s.pendente.opcoes.some((o) => o.carta === ursaCara), "Ursa Maior custa 3");
  s = assentar(escolher(s, (o) => o.carta === golpe));
  assert.equal(zona(s, golpe), "mao");
});

/* ---------- B2: Tática - Superior ---------- */

test("B2: só uma Tática - Superior com o mesmo nome sob o seu controle; você escolhe qual fica", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Amarelo", 4);
  const velha = por(s, 0, "TAS-0005", "campo"), nova = por(s, 0, "TAS-0005", "mao");
  s = passarDois(agir(s, { tipo: "jogar", carta: nova }));
  assert.equal(s.pendente.tipo, "superior");
  s = assentar(escolher(s, (o) => o.carta === nova));
  assert.equal(zona(s, nova), "campo");
  assert.equal(zona(s, velha), "descarte");
  const basica = por(s, 0, "TAB-0004", "campo");
  s = jogarCarta(s, por(s, 0, "TAB-0004", "mao"));
  assert.equal(zona(s, basica), "campo", "Básica pode repetir");
});

/* ---------- C4, C8b, C12: as três últimas ---------- */

test("Espreita Ofídica (C4): ao anexar, traz do descarte uma Ação - Ofensiva ou Defensiva de custo 2 ou menor", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 2);
  const def = por(s, 0, "ACD-0012", "descarte"), ofe = por(s, 0, "ACO-0017", "descarte");
  const reacao = por(s, 0, "REO-0001", "descarte"), cara = por(s, 0, "ACO-0009", "descarte");
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "RED-0003", "mao") }));
  const opcoes = s.pendente.opcoes.map((o) => o.alvo);
  assert.ok(opcoes.includes(def) && opcoes.includes(ofe), "as duas Ações servem");
  assert.ok(!opcoes.includes(reacao) && !opcoes.includes(cara), "Reação e custo 5 não servem");
  s = assentar(escolher(s, (o) => o.alvo === def));
  assert.equal(zona(s, def), "mao");
});

test("Ordem do Caçador (C8b): precisa de 3 desativadas, contando os DROPs que o custo desativa; ativa as 3", () => {
  let s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Amarelo", 5);
  const ordem = por(s, 0, "ACE-0003", "mao");
  assert.ok(jogadasLegais(s, 0).some((a) => a.carta === ordem), "o custo desativa 5 DROPs: já são alvos");
  s = passarDois(agir(s, { tipo: "jogar", carta: ordem }));
  for (let k = 0; k < 3; k++) s = escolher(s, (o) => o.cor === "Amarelo");
  s = assentar(s);
  assert.equal(ativos(s, 0), 3);

  s = mesa({ decks: [KIMERA_2, SPARK] });
  darDrops(s, 0, "Amarelo", 1);
  s.jogadores[0].reducoes.push({ cor: "Amarelo", valor: 4, ate: "turno" }); // custo 1: só 1 DROP desativado
  const outra = por(s, 0, "ACE-0003", "mao");
  assert.ok(!jogadasLegais(s, 0).some((a) => a.carta === outra), "com menos de 3, não pode");
  const t = por(s, 0, "TAB-0004", "campo");
  s.cartas[t].ativo = false; s.jogadores[0].ativo = false;
  assert.ok(jogadasLegais(s, 0).some((a) => a.carta === outra), "Tática + Alter Ego + o DROP do custo");
});

test("Retomar (C12): a carta é escolhida ao jogar e jogada de graça na resolução; não pode escolher Retomar", () => {
  let s = mesa({ decks: [FENRIR, SPARK] });
  darDrops(s, 0, "Roxo", 2);
  const compra = por(s, 0, "ACA-0008", "descarte"), outra = por(s, 0, "REA-0009", "descarte");
  const r = por(s, 0, "REA-0009", "mao");
  const alvos = jogadasLegais(s, 0).filter((a) => a.carta === r).map((a) => a.alvo);
  assert.ok(alvos.includes(compra));
  assert.ok(!alvos.includes(outra), "exceto por Retomar");
  const mao = s.jogadores[0].mao.length;
  s = passarDois(agir(s, { tipo: "jogar", carta: r, alvo: compra }));
  assert.equal(s.pilha.at(-1)?.carta, compra, "Compra Abissal entra na pilha");
  s = assentar(s);
  while (s.pendente) s = assentar(escolher(s, (o) => o.nao || true));
  assert.equal(s.jogadores[0].mao.length, mao - 1 + 1, "jogou Retomar e comprou uma com Compra Abissal");
  assert.equal(ativos(s, 0), 0, "Compra Abissal não custou nada");
});
