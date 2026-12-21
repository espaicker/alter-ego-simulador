/** Um teste (pelo menos) para cada carta implementada na etapa 3. */
import test from "node:test";
import assert from "node:assert/strict";
import { jogadasLegais, atributo, visaoDe, custoDe } from "../engine/jogo.js";
import { BURNOUT, SPARK, KIMERA, NEBULA } from "../sim/decks.js";
import { agir, escolher, passar, passarDois, assentar, partida, por, darDrops, jogarCarta } from "./ajuda.js";

/** Burnout (J1 na tela, jogador 0) contra Spark, na fase principal do turno pedido. Sem DROPs. */
function mesa({ turno = 1, decks = [BURNOUT, SPARK] } = {}) {
  const s = partida({ decks, turno });
  s.jogadores.forEach((p) => { p.drops = []; });
  return s;
}
const vida = (s, j) => s.jogadores[j].vida;
const zona = (s, i) => ["deck", "mao", "descarte", "campo", "anexos"].find((z) => s.jogadores[s.cartas[i].dono][z].includes(i));
/** Ataca e recusa o "Ao atacar" opcional do Alter Ego (Kimera, Spark), se ele perguntar. Com vários "Ao atacar", mantém a ordem antiga (o último anexado resolve primeiro). */
const atacar = (s) => { s = agir(s, { tipo: "atacar" }); while (s.pendente?.tipo === "ordemGatilhos") s = escolher(s, (o, k, todas) => k === todas.length - 1); if (s.pendente?.opcoes[0]?.usar !== undefined) s = escolher(s, (o) => o.usar === false); return assentar(s); };
const habilidade = (s, fonte, extra = {}) => assentar(agir(s, { tipo: "habilidade", fonte, n: 0, ...extra }));
/** Passa até chegar à fase principal do próximo turno, sem pegar DROPs. */
const proximoTurno = (s) => { s = passarDois(assentar(s)); while (s.pendente?.tipo === "drops" || s.pendente?.tipo === "limiteMao") s = escolher(s, (o) => !o.cores?.length); return assentar(s); };

/* ---------- Vermelho ---------- */

test("Tributo Vital: cada DROP que o oponente desativar tira 1 de Vida, até o começo do seu próximo turno", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 7); darDrops(s, 1, "Vermelho", 3);
  s = jogarCarta(s, por(s, 0, "ACE-0005", "mao"));
  const ign = por(s, 1, "REE-0001", "mao");
  s = agir(passar(s), { tipo: "jogar", carta: ign, alvo: "AE0" });
  s = assentar(s);
  assert.equal(vida(s, 1), 36 - 1, "pagou 1 DROP");
  assert.equal(vida(s, 0), 38 - 1, "Ponto de Ignição");
  s = proximoTurno(s); // turno do Spark: o efeito continua
  assert.equal(s.efeitos.length, 1);
  s = proximoTurno(s); // começo do próximo turno do Burnout
  assert.equal(s.efeitos.length, 0);
});

test("Reação em Cadeia: a cada três cartas nas duas mãos, o Alter Ego alvo perde 1", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 3); // Transpor
  const c = por(s, 0, "REE-0002", "mao");
  s.jogadores[0].mao = [c, ...s.jogadores[0].mao.filter((i) => i !== c).slice(0, 3)]; // 3 depois de jogar
  s.jogadores[1].mao = s.jogadores[1].mao.slice(0, 5);
  s = jogarCarta(s, c, { alvo: "AE1" });
  assert.equal(vida(s, 1), 36 - Math.floor((3 + 5) / 3));
});

test("Planejar Emboscada: destrói uma carta sua e depois uma Tática - Superior", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 2);
  const minha = por(s, 0, "REO-0001", "anexos"), sup = por(s, 1, "TAS-0004", "campo");
  s = jogarCarta(s, por(s, 0, "REE-0006", "mao"));
  assert.equal(zona(s, minha), "descarte", "só havia uma carta sua: vai sem perguntar");
  assert.equal(zona(s, sup), "descarte");
  s = mesa();
  darDrops(s, 0, "Vermelho", 2);
  const a = por(s, 0, "REO-0001", "anexos"), b = por(s, 0, "TAB-0001", "campo"), basica = por(s, 1, "TAB-0003", "campo");
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "REE-0006", "mao") }));
  s = assentar(escolher(s, (o) => o.carta === a));
  assert.equal(zona(s, b), "campo");
  assert.equal(zona(s, basica), "campo", "Tática - Básica não é destruída");
});

test("Senda da Navalha: o Alter Ego perde Vida igual ao atributo da carta escolhida", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 3);
  const olhos = por(s, 1, "ACD-0011", "anexos");
  const arame = por(s, 1, "ACD-0001", "anexos");
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "REE-0007", "mao"), alvo: "AE1" }));
  assert.deepEqual(s.pendente.opcoes.map((o) => o.carta), [olhos, arame]);
  s = assentar(escolher(s, (o) => o.carta === olhos));
  assert.equal(vida(s, 1), 36 - 3);
});

test("Marcado em Brasa: o oponente perde 1 a cada compra, inclusive a da etapa de compra", () => {
  let s = mesa();
  por(s, 0, "TAS-0002", "campo");
  s = proximoTurno(s);
  assert.equal(vida(s, 1), 36 - 1);
});

/* ---------- Azul ---------- */

test("Reverter Proteção: devolve Ação - Defensiva de custo 2 ou menor à mão do dono", () => {
  let s = mesa();
  darDrops(s, 0, "Azul", 1);
  const arame = por(s, 1, "ACD-0001", "anexos"), olhos = por(s, 1, "ACD-0011", "anexos"), c = por(s, 0, "REA-0002", "mao");
  assert.ok(!jogadasLegais(s, 0).some((a) => a.carta === c && a.alvo === olhos), "Olhos de Tigre é Reação");
  s = jogarCarta(s, c, { alvo: arame });
  assert.equal(zona(s, arame), "mao");
});

test("Resetar ao Padrão e Atração Magnética: Tática ou anexada vai para o fundo do deck / para a mão", () => {
  let s = mesa();
  darDrops(s, 0, "Azul", 5);
  const t = por(s, 1, "TAS-0004", "campo"), a = por(s, 1, "ACD-0001", "anexos");
  s = jogarCarta(s, por(s, 0, "REA-0003", "mao"), { alvo: t });
  assert.equal(s.jogadores[1].deck.at(-1), t);
  s = jogarCarta(s, por(s, 0, "REE-0010", "mao"), { alvo: a });
  assert.equal(zona(s, a), "mao");
});

test("Troca Instantânea: só cartas anexadas ao seu Alter Ego voltam para a sua mão", () => {
  let s = mesa();
  darDrops(s, 0, "Azul", 1);
  const minha = por(s, 0, "REO-0001", "anexos"), dele = por(s, 1, "ACD-0001", "anexos"), c = por(s, 0, "REE-0004", "mao");
  assert.ok(!jogadasLegais(s, 0).some((a) => a.carta === c && a.alvo === dele));
  s = jogarCarta(s, c, { alvo: minha });
  assert.equal(zona(s, minha), "mao");
});

test("Explosão Temporal: ela e o alvo vão para o fundo dos decks", () => {
  let s = mesa();
  darDrops(s, 0, "Azul", 2);
  const t = por(s, 0, "TAB-0002", "campo"), alvo = por(s, 1, "ACD-0001", "anexos");
  s = habilidade(s, t, { alvo });
  assert.equal(s.jogadores[0].deck.at(-1), t);
  assert.equal(s.jogadores[1].deck.at(-1), alvo);
  assert.equal(s.jogadores[0].drops.filter((d) => d.ativo).length, 0);
});

/* ---------- Verde ---------- */

test("Corrosão: ao anexar, destrói Ação - Defensiva de custo 2 ou menor", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 3);
  const arame = por(s, 1, "ACD-0001", "anexos");
  s = jogarCarta(s, por(s, 0, "ACD-0006", "mao"));
  assert.equal(zona(s, arame), "descarte");
});

test("Retaguarda da Matilha: traz uma Verde de custo 2 ou menor do descarte, menos outra Retaguarda", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 2); // Transpor
  const vit = por(s, 0, "ACD-0012", "descarte"), outra = por(s, 0, "ACD-0007", "descarte");
  s = jogarCarta(s, por(s, 0, "ACD-0007", "mao"));
  assert.equal(zona(s, vit), "mao", "a única opção vai sem perguntar");
  assert.equal(zona(s, outra), "descarte");
});

test("Persistência da Carpa: anexa uma Ação - Ofensiva do descarte, que dispara o próprio Ao anexar", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 5);
  const frenesi = por(s, 0, "ACO-0017", "descarte");
  s = jogarCarta(s, por(s, 0, "ACD-0009", "mao"));
  assert.equal(zona(s, frenesi), "anexos");
  assert.equal(vida(s, 0), 38 - 2, "Frenesi: você perde 2 ao anexar");
});

test("Ruptura: anexa uma Ação - Defensiva de custo 3 ou menor do descarte", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 5);
  const arame = por(s, 0, "ACD-0001", "descarte");
  s = jogarCarta(s, por(s, 0, "ACO-0009", "mao"));
  assert.equal(zona(s, arame), "anexos");
});

test("Força Verde: +1 de Resistência a cada quatro cartas no descarte", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 2);
  s.jogadores[0].descarte.push(...s.jogadores[0].deck.splice(0, 9));
  const f = por(s, 0, "ACD-0016", "mao");
  s = jogarCarta(s, f);
  assert.equal(atributo(s, f), 1 + 2);
});

test("Retroalimentar: descarta o topo e pega uma carta de custo 1 ou menor do descarte", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 2); // Transpor
  const golpe = por(s, 0, "REO-0001", "descarte");
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACO-0006", "mao") }));
  s = passarDois(s);
  if (s.pendente) s = escolher(s, (o) => o.carta === golpe);
  s = assentar(s);
  assert.equal(zona(s, golpe), "mao");
  assert.equal(s.jogadores[0].descartouTopo, 1);
});

test("Investida Feroz: ao atacar, anexa do descarte até somar custo 7, e elas entram no ataque", () => {
  let s = mesa({ turno: 3 });
  por(s, 0, "ACO-0019", "anexos");
  const frenesi = por(s, 0, "ACO-0017", "descarte"), golpe = por(s, 0, "REO-0001", "descarte");
  por(s, 0, "ACO-0009", "descarte"); // custo 5: não cabe depois das outras
  s = passarDois(agir(s, { tipo: "atacar" }));
  s = escolher(s, (o) => o.carta === frenesi);
  s = escolher(s, (o) => o.carta === golpe);
  assert.equal(s.pendente, null, "sobrou custo 3: Ruptura (5) não cabe, e acabou sozinho");
  s = assentar(s);
  assert.equal(s.jogadores[0].descarte.filter((i) => s.cartas[i].id === "ACO-0009").length, 1);
  assert.equal(vida(s, 0), 38 - 2, "Frenesi anexada dispara o Ao anexar");
  assert.equal(vida(s, 1), 36 - (5 + 2 + 4 + 2 - 1), "Burnout 5 + Investida 2 + Frenesi 4 + Golpe 2, menos a defesa do Spark");
});

test("Naturalizar Terreno: descarta uma carta da mão e destrói a Tática alvo", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 2);
  const t = por(s, 1, "TAS-0003", "campo");
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "REA-0007", "mao"), alvo: t }));
  s = assentar(escolher(s, () => true));
  assert.equal(zona(s, t), "descarte");
});

test("Desenvolvimento Inesperado: carta Verde anexada ganha 2 até o final do turno", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 1);
  const v = por(s, 0, "ACD-0012", "anexos");
  s = jogarCarta(s, por(s, 0, "REA-0008", "mao"), { alvo: v });
  assert.equal(atributo(s, v), 3);
  s = proximoTurno(s);
  assert.equal(atributo(s, v), 1);
});

test("Garras Caniforme: olha três, uma vai para a mão e duas para o descarte", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 2);
  const [a, b, c] = s.jogadores[0].deck;
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "REA-0010", "mao") }));
  s = assentar(escolher(s, (o) => o.carta === b));
  assert.equal(zona(s, b), "mao");
  assert.equal(zona(s, a), "descarte");
  assert.equal(zona(s, c), "descarte");
});

/* ---------- Roxo ---------- */

test("Manifestar o Mistério: compra uma e devolve uma ao topo", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 1); // Transpor
  const topo = s.jogadores[0].deck[0], mao = s.jogadores[0].mao.length;
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACA-0004", "mao") }));
  assert.ok(s.jogadores[0].mao.includes(topo));
  const volta = s.jogadores[0].mao[0];
  s = assentar(escolher(s, (o) => o.carta === volta));
  assert.equal(s.jogadores[0].deck[0], volta);
  assert.equal(s.jogadores[0].mao.length, mao);
});

test("Segunda Chance: traz carta de custo 3 ou menor do descarte, menos outra Segunda Chance", () => {
  let s = mesa();
  darDrops(s, 0, "Roxo", 2);
  const x = por(s, 0, "ACE-0001", "descarte"), outra = por(s, 0, "ACA-0007", "descarte"), c = por(s, 0, "ACA-0007", "mao");
  assert.ok(!jogadasLegais(s, 0).some((a) => a.carta === c && a.alvo === outra));
  s = jogarCarta(s, c, { alvo: x });
  assert.equal(zona(s, x), "mao");
});

test("Enfermidade Pulsante: vê duas do topo do oponente, uma vai para o fundo e a outra fica", () => {
  let s = mesa();
  darDrops(s, 0, "Roxo", 4);
  const [a, b] = s.jogadores[1].deck;
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACD-0019", "mao") }));
  s = passarDois(s);
  assert.ok(!visaoDe(s, 0).cartas[a].oculta, "quem jogou vê as cartas");
  assert.ok(visaoDe(s, 1).cartas[a].oculta, "o dono do deck não vê");
  s = assentar(escolher(s, (o) => o.carta === a));
  assert.equal(s.jogadores[1].deck[0], b);
  assert.equal(s.jogadores[1].deck.at(-1), a);
});

test("Sifão de Vida: a cada cinco cartas nos dois descartes, o alvo perde 1 e você ganha 1", () => {
  let s = mesa();
  darDrops(s, 0, "Roxo", 6);
  s.jogadores[0].descarte.push(...s.jogadores[0].deck.splice(0, 7));
  s.jogadores[1].descarte.push(...s.jogadores[1].deck.splice(0, 4));
  s = jogarCarta(s, por(s, 0, "ACE-0006", "mao"), { alvo: "AE1" });
  assert.equal(vida(s, 1), 36 - 2);
  assert.equal(vida(s, 0), 38 + 2);
});

test("Adentrar o Oculto e Iniciais Heresias: descartar duas do topo no turno dá +3 de Dano", () => {
  const atacar = (descartadas) => {
    let s = mesa({ turno: 3 });
    s.jogadores[0].descartouTopo = descartadas;
    por(s, 0, "ACO-0023", "anexos");
    const adentrar = por(s, 0, "ACO-0016", "anexos");
    s = agir(s, { tipo: "atacar" });
    s = escolher(s, (o) => o.carta === adentrar); // o atacante escolhe: Adentrar o Oculto resolve primeiro
    return assentar(s);
  };
  assert.equal(vida(atacar(1), 1), 36 - (5 + 3 + 0 + 3 - 1));
  assert.equal(vida(atacar(0), 1), 36 - (5 + 3 + 0 - 1));
});

test("Imprevisto: ao atacar, destrói uma Tática desativada", () => {
  let s = mesa({ turno: 3 });
  por(s, 0, "ACO-0021", "anexos");
  const t = por(s, 1, "TAS-0003", "campo"), ativa = por(s, 1, "TAB-0001", "campo");
  s.cartas[t].ativo = false;
  s = assentar(agir(s, { tipo: "atacar" }));
  assert.equal(zona(s, t), "descarte");
  assert.equal(zona(s, ativa), "campo");
});

test("A qualquer custo: cancela a carta do oponente e você perde Vida igual ao custo dela", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 2); darDrops(s, 1, "Roxo", 2);
  const frenesi = por(s, 0, "ACO-0017", "mao"), c = por(s, 1, "REA-0011", "mao");
  s = agir(s, { tipo: "jogar", carta: frenesi });
  s = assentar(agir(s, { tipo: "jogar", carta: c, alvo: s.pilha[0].id }));
  assert.equal(zona(s, frenesi), "descarte");
  assert.equal(vida(s, 1), 36 - 2);
  assert.equal(vida(s, 0), 38, "Frenesi não anexou");
});

test("Pesquisa suspensa: o oponente não compra por efeitos até o seu próximo turno; a compra do turno vale", () => {
  let s = mesa();
  darDrops(s, 0, "Roxo", 3); darDrops(s, 1, "Azul", 1);
  s = jogarCarta(s, por(s, 0, "REE-0012", "mao"));
  const conv = por(s, 1, "REA-0004", "mao"), mao = s.jogadores[1].mao.length;
  s = passarDois(agir(passar(s), { tipo: "jogar", carta: conv }));
  s = assentar(escolher(s, () => true));
  assert.equal(s.jogadores[1].mao.length, mao - 2, "jogou uma, pôs uma no fundo e não comprou");
  const antes = s.jogadores[1].mao.length;
  s = proximoTurno(s);
  assert.equal(s.jogadores[1].mao.length, antes + 1);
});

test("Dilúvio: destrói tudo que está anexado e todas as Táticas", () => {
  let s = mesa();
  darDrops(s, 0, "Roxo", 5);
  const cartas = [por(s, 0, "REO-0001", "anexos"), por(s, 1, "ACD-0012", "anexos"), por(s, 1, "TAS-0004", "campo"), por(s, 0, "TAS-0003", "campo")];
  s = jogarCarta(s, por(s, 0, "REE-0013", "mao"));
  cartas.forEach((i) => assert.equal(zona(s, i), "descarte"));
});

test("Descarte de Amostras: o jogador escolhido descarta o topo; no seu deck, conta para o turno", () => {
  let s = mesa();
  darDrops(s, 0, "Roxo", 2);
  const t = por(s, 0, "TAS-0010", "campo"), dele = s.jogadores[1].deck[0];
  s = passarDois(agir(s, { tipo: "habilidade", fonte: t, n: 0 }));
  s = assentar(escolher(s, (o) => o.jogador === 1));
  assert.equal(zona(s, dele), "descarte");
  assert.equal(s.jogadores[0].descartouTopo, 0);
  assert.ok(!jogadasLegais(passar(s), 1).some((a) => a.fonte === t), "habilidade lenta");
});

test("Dra. Nebula: olha o topo e escolhe manter ou descartar; Especiais do oponente ficam mais caras", () => {
  let s = mesa({ decks: [NEBULA, BURNOUT] });
  darDrops(s, 0, "Roxo", 2);
  const topo = s.jogadores[0].deck[0];
  s = passarDois(agir(s, { tipo: "habilidade", fonte: "AE", n: 0 }));
  s = assentar(escolher(s, (o) => o.acao === "descartar"));
  assert.equal(zona(s, topo), "descarte");
  assert.equal(s.jogadores[0].descartouTopo, 1);
  assert.ok(!jogadasLegais(s, 0).some((a) => a.tipo === "habilidade" && a.fonte === "AE"), "uma vez no turno");
  const bola = por(s, 1, "ACE-0001", "mao");
  assert.equal(custoDe(s, bola), 1);
  s.jogadores[0].descarte.push(...s.jogadores[0].deck.splice(0, 23)); // 24 cartas
  assert.equal(custoDe(s, bola), 3);
});

/* ---------- Amarelo ---------- */

test("Kimera: ao atacar, paga 2, devolve uma anexada, compra uma e se ativa de novo", () => {
  let s = mesa({ decks: [KIMERA, SPARK], turno: 3 });
  darDrops(s, 0, "Amarelo", 2);
  const anexo = por(s, 0, "ACD-0014", "anexos"), mao = s.jogadores[0].mao.length;
  s = agir(s, { tipo: "atacar" });
  s = escolher(s, (o) => o.usar === true);
  s = passarDois(s);
  s = escolher(s, (o) => o.carta === anexo);
  s = assentar(s);
  assert.equal(zona(s, anexo), "mao");
  assert.equal(s.jogadores[0].mao.length, mao + 2);
  assert.ok(s.jogadores[0].ativo, "Kimera foi ativado");
  assert.ok(jogadasLegais(s, 0).some((a) => a.tipo === "atacar"), "pode atacar de novo");
});

test("Kimera: devolver a anexada com Troca Instantânea também ativa", () => {
  let s = mesa({ decks: [KIMERA, SPARK], turno: 3 });
  darDrops(s, 0, "Azul", 1);
  const anexo = por(s, 0, "ACD-0014", "anexos");
  s.jogadores[0].ativo = false;
  s = jogarCarta(s, por(s, 0, "REE-0004", "mao"), { alvo: anexo });
  assert.ok(s.jogadores[0].ativo);
});

test("Otimizar Recursos: a próxima Ação Amarela da mão custa 2 a menos, só neste turno e só uma vez", () => {
  let s = mesa({ decks: [KIMERA, SPARK] });
  darDrops(s, 0, "Amarelo", 1);
  s = jogarCarta(s, por(s, 0, "ACA-0003", "mao"));
  const a = por(s, 0, "ACO-0013", "mao"), b = por(s, 0, "ACO-0011", "mao");
  assert.equal(custoDe(s, a), 0);
  assert.equal(custoDe(s, por(s, 0, "RED-0002", "mao")), 2, "Reação não conta");
  s = jogarCarta(s, a);
  assert.equal(custoDe(s, b), 2, "já foi usada");
  s = mesa({ decks: [KIMERA, SPARK] });
  darDrops(s, 0, "Amarelo", 1);
  s = proximoTurno(proximoTurno(jogarCarta(s, por(s, 0, "ACA-0003", "mao"))));
  assert.equal(custoDe(s, por(s, 0, "ACO-0011", "mao")), 2, "acaba no fim do turno");
});

test("Aparar e Reflexo Colateral: ao anexar, ativam 1 DROP desativado", () => {
  let s = mesa({ decks: [KIMERA, SPARK] });
  darDrops(s, 0, "Amarelo", 1); darDrops(s, 0, "Azul", 2);
  s = jogarCarta(s, por(s, 0, "ACD-0014", "mao"));
  assert.equal(s.jogadores[0].drops.filter((d) => d.ativo).length, 3, "pagou 1 e ativou 1");
  s = jogarCarta(s, por(s, 0, "RED-0002", "mao"));
  if (s.pendente) s = assentar(escolher(s, () => true)); // de que cor ativar
  assert.equal(s.jogadores[0].drops.filter((d) => d.ativo).length, 2, "Transpor: pagou 2 e ativou 1");
});

test("Armadilha Desencadeada ativa o Alter Ego no final do ataque; Disparo Sequenciado ganha 3 depois disso", () => {
  let s = mesa({ decks: [KIMERA, SPARK], turno: 3 });
  darDrops(s, 0, "Amarelo", 2);
  por(s, 0, "ACO-0015", "anexos");
  s = atacar(s);
  assert.equal(vida(s, 1), 36 - (3 + 4 - 1));
  assert.ok(s.jogadores[0].ativo && s.jogadores[0].aeAtivadoPorEfeito);
  s = atacar(jogarCarta(s, por(s, 0, "ACO-0011", "mao")));
  assert.equal(vida(s, 1), 36 - 6 - (3 + 3 - 1));
});

test("Disparo Sequenciado sem o Alter Ego ter sido ativado por efeito: sem bônus", () => {
  let s = mesa({ decks: [KIMERA, SPARK], turno: 3 });
  por(s, 0, "ACO-0011", "anexos");
  s = atacar(s);
  assert.equal(vida(s, 1), 36 - (3 - 1));
});

test("Medida Restritiva: no final do ataque, ativa 1 DROP", () => {
  let s = mesa({ decks: [KIMERA, SPARK], turno: 3 });
  darDrops(s, 0, "Amarelo", 2);
  por(s, 0, "ACO-0014", "anexos");
  s = agir(s, { tipo: "atacar" });
  s = assentar(escolher(s, (o) => o.usar === true)); // paga 2
  if (s.pendente) s = assentar(escolher(s, (o) => o.nao));
  assert.equal(s.jogadores[0].drops.filter((d) => d.ativo).length, 1);
});

test("Mandato da Rainha: embaralha uma carta de custo 1 do descarte e ativa 1 DROP Amarelo", () => {
  let s = mesa({ decks: [KIMERA, SPARK] });
  darDrops(s, 0, "Amarelo", 1); darDrops(s, 0, "Azul", 1);
  const c1 = por(s, 0, "ACD-0014", "descarte");
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACO-0013", "mao"), pagamento: undefined }));
  s = passarDois(s);
  if (s.pendente) s = escolher(s, (o) => o.carta === c1);
  s = assentar(s);
  assert.equal(zona(s, c1), "deck");
  assert.equal(s.jogadores[0].drops.find((d) => d.cor === "Amarelo").ativo, true);
});

test("Relembrar: embaralha até duas de custo 3 ou menor; se embaralhou alguma, ativa 1 DROP", () => {
  const jogar = (quantas) => {
    let s = mesa({ decks: [KIMERA, SPARK] });
    darDrops(s, 0, "Azul", 3);
    const [a, b] = [por(s, 0, "ACD-0014", "descarte"), por(s, 0, "ACO-0013", "descarte")];
    s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "REE-0005", "mao") }));
    if (quantas >= 1) s = escolher(s, (o) => o.carta === a);
    if (quantas >= 2) s = escolher(s, (o) => o.carta === b);
    else s = escolher(s, (o) => o.parar);
    return assentar(s);
  };
  const dois = jogar(2);
  assert.equal(dois.jogadores[0].descarte.filter((i) => ["ACD-0014", "ACO-0013"].includes(dois.cartas[i].id)).length, 0);
  assert.equal(dois.jogadores[0].drops.filter((d) => d.ativo).length, 1);
  assert.equal(jogar(0).jogadores[0].drops.filter((d) => d.ativo).length, 0);
});

test("Liberdade Condicional: a Tática escolhida pula a próxima Fase de Ativação do dono", () => {
  let s = mesa({ decks: [KIMERA, SPARK] });
  darDrops(s, 0, "Amarelo", 1);
  const lib = por(s, 0, "TAB-0004", "campo"), dele = por(s, 1, "TAS-0003", "campo");
  s.cartas[dele].ativo = false;
  s = passarDois(agir(s, { tipo: "habilidade", fonte: lib, n: 0 }));
  s = assentar(escolher(s, (o) => o.carta === dele));
  s = proximoTurno(s);
  assert.equal(s.cartas[dele].ativo, false, "não ativou");
  s = proximoTurno(proximoTurno(s));
  assert.equal(s.cartas[dele].ativo, true, "na seguinte ativa");
});

test("Lucro de Ativos: habilidade rápida que ativa 2 DROPs", () => {
  let s = mesa({ decks: [KIMERA, SPARK], turno: 2 });
  por(s, 0, "TAS-0006", "campo");
  const lucro = s.jogadores[0].campo.at(-1);
  darDrops(s, 0, "Amarelo", 1);
  s.jogadores[0].drops.push({ cor: "Azul", ativo: false }, { cor: "Azul", ativo: false });
  s = passar(s); // turno do Spark: Kimera recebe a prioridade
  assert.ok(jogadasLegais(s, 0).some((a) => a.fonte === lucro), "vale no turno do oponente");
  s = passarDois(agir(s, { tipo: "habilidade", fonte: lucro, n: 0 }));
  s = escolher(s, (o) => o.cor === "Azul");
  s = assentar(escolher(s, (o) => o.cor === "Azul"));
  assert.equal(s.jogadores[0].drops.filter((d) => d.ativo).length, 2);
});

/* ---------- Cartas da etapa 1 que ainda não tinham teste próprio ---------- */

test("Queima de Arquivo: perde 2 de Vida como custo e compra duas; Improvisar do descarte", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 3);
  const q = por(s, 0, "ACA-0001", "descarte"), mao = s.jogadores[0].mao.length;
  s = jogarCarta(s, q);
  assert.equal(vida(s, 0), 38 - 2);
  assert.equal(s.jogadores[0].mao.length, mao + 2);
  assert.equal(s.jogadores[0].deck.at(-1), q, "improvisada vai para o fundo");
});

test("Quebra de Armadura e Solução Corrosiva: a Defensiva alvo perde 3 / 1 de Resistência", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 2); darDrops(s, 0, "Azul", 1);
  const olhos = por(s, 1, "ACD-0011", "anexos");
  s = jogarCarta(s, por(s, 0, "ACA-0002", "mao"), { alvo: olhos });
  assert.equal(zona(s, olhos), "descarte", "Resistência 3 chega a 0");
  const arame = por(s, 1, "ACD-0001", "anexos");
  s.cartas[arame].bonus = 1;
  s = jogarCarta(s, por(s, 0, "REA-0001", "mao"), { alvo: arame });
  assert.equal(atributo(s, arame), 1);
});

test("Zona de Explosão: ao anexar, o Alter Ego alvo perde 1", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 3);
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "RED-0001", "mao") }));
  s = assentar(escolher(s, (o) => o.alvo === "AE1"));
  assert.equal(vida(s, 1), 36 - 1);
});

test("Rompe Defesa e Golpe Baixo: Ação - Defensiva perde 2; Golpe Baixo só mira a do oponente", () => {
  let s = mesa();
  darDrops(s, 0, "Vermelho", 3);
  const dele = por(s, 1, "ACD-0001", "anexos");
  s.cartas[dele].bonus = 2;
  s = passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACD-0015", "mao") }));
  s = assentar(escolher(s, (o) => o.alvo === dele));
  assert.equal(atributo(s, dele), 1);
  s = mesa({ turno: 3 });
  const minha = por(s, 0, "ACD-0001", "anexos"), outra = por(s, 1, "ACD-0001", "anexos");
  s.cartas[outra].bonus = 2;
  por(s, 0, "ACO-0002", "anexos");
  s = agir(s, { tipo: "atacar" });
  assert.equal(s.pendente, null, "só um alvo possível: a defensiva do oponente");
  s = assentar(s);
  assert.equal(s.cartas[minha].dano, 0);
  assert.equal(zona(s, outra), "descarte", "perdeu 2 e depois absorveu o ataque");
});

test("Teia Eletromagnética: ao anexar, pode comprar uma carta", () => {
  let s = mesa({ decks: [KIMERA, SPARK] });
  darDrops(s, 0, "Azul", 2);
  const teia = por(s, 0, "ACD-0002", "mao"), mao = s.jogadores[0].mao.length;
  s = passarDois(agir(s, { tipo: "jogar", carta: teia }));
  s = assentar(escolher(s, (o) => o.usar === true));
  assert.equal(s.jogadores[0].mao.length, mao - 1 + 1);
});

test("Voltagem Absoluta: ao anexar, Premeditar 1", () => {
  let s = mesa({ decks: [SPARK, BURNOUT] });
  darDrops(s, 0, "Azul", 1);
  s = passarDois(passarDois(agir(s, { tipo: "jogar", carta: por(s, 0, "ACD-0003", "mao") })));
  if (s.pendente?.tipo === "gatilho") s = passarDois(escolher(s, (o) => o.alvo === "AE1")); // Spark comprou
  const volta = s.jogadores[0].mao[0];
  s = assentar(escolher(s, (o) => o.carta === volta && o.onde === "topo"));
  assert.equal(s.jogadores[0].deck[0], volta);
});

test("Presas Lupinas: olha duas do topo, uma para a mão e outra para o descarte", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 3);
  const presas = por(s, 0, "ACO-0007", "mao"), [a, b] = s.jogadores[0].deck;
  s = passarDois(passarDois(agir(s, { tipo: "jogar", carta: presas })));
  s = assentar(escolher(s, (o) => o.carta === a));
  assert.equal(zona(s, a), "mao");
  assert.equal(zona(s, b), "descarte");
});

test("Reforçar Impacto: Ação - Ofensiva sua ganha 2 até o final do turno", () => {
  let s = mesa();
  darDrops(s, 0, "Verde", 2);
  const f = por(s, 0, "ACO-0017", "anexos");
  s = jogarCarta(s, por(s, 0, "REA-0006", "mao"), { alvo: f });
  assert.equal(atributo(s, f), 6);
  assert.equal(atributo(proximoTurno(s), f), 4);
});

test("toda carta implementada aparece em algum teste", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const { COMPORTAMENTO } = await import("../engine/cartas.js");
  const pasta = new URL("./", import.meta.url);
  const texto = readdirSync(pasta).map((f) => readFileSync(new URL(f, pasta), "utf8")).join("\n");
  const { CARTAS: C } = await import("../engine/cartas.js");
  const sem = Object.keys(COMPORTAMENTO).filter((id) => !texto.includes(id) && !texto.includes(C.get(id).name));
  assert.deepEqual(sem, []);
});

test("importar o texto exportado pelo site: deck sem DROPs pede a divisão antes do dado", async () => {
  const { createExportText } = await import("../referencia/deckRules.js");
  const { importarDeck } = await import("../engine/importar.js");
  const { criarPartida } = await import("../engine/jogo.js");
  const { CARTAS: C } = await import("../engine/cartas.js");
  const texto = createExportText({ alterEgo: C.get(KIMERA.alterEgoId), mainDeck: KIMERA.mainDeck, sideboard: { "ACO-0003": 0 }, cardIndex: C });
  const { deck, erros, naoImplementadas } = importarDeck(texto);
  assert.deepEqual(erros, []);
  assert.deepEqual(naoImplementadas, []);
  assert.deepEqual(deck, { alterEgoId: "AE-0004", mainDeck: KIMERA.mainDeck });
  assert.equal(criarPartida([deck, SPARK], 1).pendente.tipo, "monteDrops");
  const { semCarta } = await import("./ajuda.js");
  const ruim = await semCarta("ACE-0003", () => importarDeck(texto.replace("4x Otimizar Recursos [ACA-0003]", "4x Ordem do Caçador [ACE-0003]")));
  assert.deepEqual(ruim.naoImplementadas.map((c) => c.id), ["ACE-0003"]);
  assert.match(importarDeck("DECK (1/50)\n1x Bola de Fogo [ACE-0001]").erros.join(), /ALTER EGO/);
});
