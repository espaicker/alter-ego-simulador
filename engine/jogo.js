/**
 * Motor do Alter Ego. Uso:
 *   let s = criarPartida([deckA, deckB], semente);
 *   const jogadas = jogadasLegais(s, jogador);
 *   s = aplicar(s, jogador, jogadas[0]);
 * `aplicar` nunca altera o estado recebido: devolve outro.
 */
import { CONFIG } from "./config.js";
import { CARTAS, COMPORTAMENTO, implementada } from "./cartas.js";
import { sortear } from "./rng.js";
import { OPERACOES, ganchos } from "./operacoes.js";
import { validateDeck } from "../referencia/deckRules.js";
import {
  outro, inst, dadosDe, compDe, registrar, nomeJ, ehDefensiva, ehOfensiva, atributo, dropsAtivos,
  pagarDrops, disparar, empilhar, perderVida, comprar, retirar, mover, destruir, alvos, formasDePagar,
  evento, virar, tirarVida, puxar, embaralharDeck, lerAlvoDrop,
} from "./nucleo.js";

export { atributo, pagamentoAutomatico, textoPagamento } from "./nucleo.js";

/* ---------- Início ---------- */

/** Problemas que impedem o monte de DROPs de ser usado. */
export function validarMonteDrops(deck, total = CONFIG.tamanhoMonteDrops) {
  const cores = CARTAS.get(deck.alterEgoId).colors, monte = deck.dropPile ?? {}, erros = [];
  for (const [cor, q] of Object.entries(monte)) {
    if (!cores.includes(cor)) erros.push(`DROP ${cor} não é da identidade do Alter Ego.`);
    if (!Number.isInteger(q) || q < 0) erros.push(`Quantidade inválida de DROP ${cor}.`);
  }
  const soma = Object.values(monte).reduce((a, b) => a + b, 0);
  if (Object.values(monte).some((q) => q > CONFIG.dropsDisponiveisPorCor)) erros.push(`Há só ${CONFIG.dropsDisponiveisPorCor} DROPs de cada cor.`);
  if (soma !== total) erros.push(`Monte de DROPs: ${soma}/${total}.`);
  return erros;
}
/** Cartas cujo custo passa da quantidade de DROPs daquela cor. O deck é válido; é só aviso. */
export function cartasSemDropSuficiente(deck) {
  return Object.keys(deck.mainDeck).map((id) => CARTAS.get(id))
    .filter((c) => !/Transpor/.test(c.effect ?? "") && c.cost > (deck.dropPile?.[c.colors[0]] ?? 0))
    .map((c) => ({ id: c.id, nome: c.name, custo: c.cost, drops: deck.dropPile?.[c.colors[0]] ?? 0 }));
}

/**
 * deck = { alterEgoId, mainDeck: { id: quantidade }, dropPile?: { cor: quantidade } }
 * Sem `dropPile` (é o caso dos decks do site), o jogador escolhe os 10 DROPs antes de a partida começar.
 */
export function criarPartida(decks, semente = 1, regras = {}) {
  const cfg = { ...CONFIG, ...regras };
  const s = {
    cfg, rng: semente >>> 0, turno: 0, ativo: 0, fase: "inicio", prioridade: null, passes: 0,
    cartas: [], jogadores: [], pilha: [], gatilhos: [], resolvendo: null, pendente: null,
    proximoItem: 0, combate: null, fim: null, historico: [], efeitos: [], exumar: [],
    eventos: [], proximoEvento: 1,
  };
  decks.forEach((d, j) => {
    const ae = CARTAS.get(d.alterEgoId);
    const faltam = [d.alterEgoId, ...Object.keys(d.mainDeck)].filter((id) => !implementada(id));
    if (faltam.length) throw new Error(`Cartas ainda não implementadas: ${faltam.join(", ")}`);
    const erros = validateDeck({ alterEgo: ae, mainDeck: d.mainDeck, sideboard: {}, cardIndex: CARTAS });
    if (d.dropPile) erros.push(...validarMonteDrops(d, cfg.tamanhoMonteDrops));
    if (erros.length) throw new Error(erros.join(" "));
    const p = {
      alterEgo: d.alterEgoId, vida: ae.attributes.vida, ativo: true,
      deck: [], mao: [], descarte: [], campo: [], anexos: [], drops: [],
      monteDrops: d.dropPile ? Object.fromEntries(ae.colors.map((c) => [c, d.dropPile[c] ?? 0])) : null,
      usos: {}, causouPerda: false, danoBaseExtra: 0, semDeckNaCompra: false,
      reducoes: [], descartouTopo: 0, aeAtivadoPorEfeito: false,
      liberadas: [], // grupos de cartas do descarte: até o final do turno, pode jogar uma de cada grupo (Burnout)
    };
    for (const [id, q] of Object.entries(d.mainDeck)) for (let k = 0; k < q; k++) {
      s.cartas.push({ id, dono: j, ativo: true, bonus: 0, bonusTurno: 0, dano: 0 });
      p.deck.push(s.cartas.length - 1);
    }
    s.jogadores.push(p);
    embaralharDeck(s, j);
  });
  preparar(s);
  return s;
}

/** Antes da partida: cada um fecha seu monte de DROPs e depois rolam o dado. */
function preparar(s) {
  const j = s.jogadores.findIndex((p) => !p.monteDrops);
  if (j >= 0) {
    const [a, b] = CARTAS.get(s.jogadores[j].alterEgo).colors, total = s.cfg.tamanhoMonteDrops, max = s.cfg.dropsDisponiveisPorCor, opcoes = [];
    for (let q = Math.min(total, max); q >= 0 && total - q <= max; q--) opcoes.push({ monte: { [a]: q, [b]: total - q } });
    s.pendente = { tipo: "monteDrops", jogador: j, texto: `Monte seu baralho com ${total} DROPs`, opcoes };
    return;
  }
  let a, b;
  do { a = 1 + sortear(s, 6); b = 1 + sortear(s, 6); } while (a === b);
  const vence = a > b ? 0 : 1;
  registrar(s, `Dado: J1 tirou ${a}, J2 tirou ${b}.`);
  s.pendente = { tipo: "quemComeca", jogador: vence, texto: "Você venceu o dado. Quem começa?", opcoes: [{ comeca: vence }, { comeca: outro(vence) }] };
}

function pedirMulligan(s, j) {
  const mao = s.jogadores[j].mao;
  const opcoes = Array.from({ length: 2 ** mao.length }, (_, m) => ({ trocar: mao.filter((_, b) => m & (1 << b)) }));
  s.pendente = { tipo: "mulligan", jogador: j, texto: "Escolha as cartas que quer trocar", opcoes };
}

/* ---------- Turno ---------- */

function iniciarTurno(s) {
  s.turno++;
  const p = s.jogadores[s.ativo];
  registrar(s, `Turno ${s.turno}: ${nomeJ(s, s.ativo)}.`);
  // Preparação: tudo que está desativado fica ativo. Sem prioridade.
  s.fase = "preparacao";
  // Efeitos "até o começo do seu próximo turno" acabam agora.
  s.efeitos = s.efeitos.filter((e) => !(e.ate === "inicioTurno" && e.ctrl === s.ativo));
  virar(s, s.ativo, `AE${s.ativo}`, true);
  p.drops.forEach((_, k) => virar(s, s.ativo, `D${k}`, true));
  p.campo.forEach((i) => { const k = inst(s, i); if (k.presa) k.presa = false; else virar(s, s.ativo, i, true); }); // Liberdade Condicional
  s.jogadores.forEach((q) => { q.usos = {}; q.causouPerda = false; q.descartouTopo = 0; q.aeAtivadoPorEfeito = false; });
  // Compra. Sem prioridade.
  s.fase = "compra";
  if (s.turno > 1 || s.cfg.primeiroTurnoCompra) {
    if (!p.deck.length) { p.semDeckNaCompra = true; return; } // a checagem encerra a partida
    comprar(s, s.ativo, s.cfg.compraPorTurno, false);
  }
  // DROPs. Sem prioridade.
  s.fase = "drops";
  const cores = Object.keys(p.monteDrops), opcoes = [];
  const tem = (lista) => cores.every((c) => lista.filter((x) => x === c).length <= p.monteDrops[c]);
  const gerar = (lista, de) => {
    if (tem(lista)) opcoes.push({ cores: lista });
    if (lista.length < s.cfg.dropsPorTurno) for (let k = de; k < cores.length; k++) gerar([...lista, cores[k]], k);
  };
  gerar([], 0);
  if (opcoes.length === 1) { s.fase = "principal"; darPrioridade(s, s.ativo); return; } // monte acabou
  s.pendente = { tipo: "drops", jogador: s.ativo, texto: `Escolha até ${s.cfg.dropsPorTurno} DROPs`, opcoes };
}

function etapaFinal(s) {
  s.fase = "final";
  s.prioridade = null;
  const mao = s.jogadores[s.ativo].mao;
  if (mao.length > s.cfg.limiteMao) {
    s.pendente = { tipo: "limiteMao", jogador: s.ativo, texto: `Descarte até ficar com ${s.cfg.limiteMao} cartas`, opcoes: mao.map((carta) => ({ carta })) };
    return;
  }
  // Reforço perene: desanexa no final do seu turno, tendo atacado ou não (C10).
  for (const i of [...s.jogadores[s.ativo].anexos]) if (compDe(s, i).desanexaFimTurno) mover(s, i, "descarte");
  s.cartas.forEach((k) => { k.bonusTurno = 0; });
  s.jogadores.forEach((q) => { q.reducoes = q.reducoes.filter((r) => r.ate !== "turno"); q.liberadas = []; });
  s.ativo = outro(s.ativo);
  iniciarTurno(s);
}

const darPrioridade = (s, j) => { s.prioridade = j; s.passes = 0; };

/* ---------- Combate ---------- */

function declararCombate(s) {
  const j = s.ativo, p = s.jogadores[j];
  p.ativo = false;
  evento(s, "ataque", { jogador: j, alvo: `AE${outro(j)}` });
  s.fase = "combate";
  s.combate = { atacante: j, etapa: "efeitos" };
  registrar(s, `${nomeJ(s, j)} declara combate.`);
  disparar(s, j, "AE", "aoAtacar");
  p.anexos.forEach((i) => disparar(s, j, i, "aoAtacar"));
  darPrioridade(s, j);
}

/** A conta do dano de um ataque de j com o que está anexado agora. Só calcula: quem aplica é resolverDano. */
function contaDano(s, j) {
  const p = s.jogadores[j], q = s.jogadores[outro(j)];
  const ofensivas = p.anexos.filter((i) => ehOfensiva(dadosDe(s, i)));
  const ataque = CARTAS.get(p.alterEgo).attributes.ataque + p.danoBaseExtra + ofensivas.reduce((t, i) => t + atributo(s, i), 0);
  let resto = ataque;
  // A última defensiva jogada é a primeira a sofrer o dano. A defesa do Alter Ego vem por último.
  const absorve = q.anexos.filter((i) => ehDefensiva(dadosDe(s, i))).reverse().map((carta) => {
    const n = Math.min(resto, atributo(s, carta));
    resto -= n;
    return { carta, n };
  });
  const defesa = CARTAS.get(q.alterEgo).attributes.defesa;
  return { ataque, ofensivas, absorve, defesa, dano: Math.max(0, resto - defesa) };
}

/**
 * Quanto dano o ataque de j causaria com a mesa como está: { ataque, defensivas, defesa, dano }. Não muda nada.
 * Não conta o que ainda pode acontecer: efeitos "ao atacar" e respostas.
 */
export function previaDano(s, j) {
  const { ataque, absorve, defesa, dano } = contaDano(s, j);
  return { ataque, defensivas: absorve.reduce((t, { carta }) => t + atributo(s, carta), 0), defesa, dano };
}

/** Dano e checagem: tudo ao mesmo tempo. */
function resolverDano(s) {
  const j = s.combate.atacante, d = outro(j), p = s.jogadores[j], q = s.jogadores[d];
  const { ataque, ofensivas, absorve, dano: resto } = contaDano(s, j);
  const desanexam = ofensivas.filter((i) => !compDe(s, i).desanexaFimTurno);
  for (const { carta, n } of absorve) inst(s, carta).dano += n;
  tirarVida(s, d, resto, j, "AE");
  registrar(s, `Combate: ataque ${ataque}, ${resto} de dano em ${nomeJ(s, d)} (${q.vida}).`);
  // Limpeza: os efeitos "no final do ataque" entram na pilha com a carta ainda anexada.
  // Depois que resolvem, as ofensivas desanexam. Ninguém responde ao dano nem à limpeza,
  // e as cartas que vão desanexar não podem ser alvo nesse meio-tempo (não dá para devolvê-las à mão).
  s.combate.saindo = desanexam;
  for (const i of desanexam) disparar(s, j, i, "aoFimCombate");
  p.danoBaseExtra = 0;
  s.combate.etapa = "limpeza";
  darPrioridade(s, j);
}

function desanexarFimDoAtaque(s) {
  const p = s.jogadores[s.combate.atacante];
  for (const i of s.combate.saindo) if (p.anexos.includes(i)) mover(s, i, "descarte");
  s.combate.saindo = [];
  s.combate.etapa = "fim";
}

/* ---------- Jogar cartas e usar habilidades ---------- */

const casaReducao = (c, r) => (!r.tipo || c.type === r.tipo) && (!r.cor || c.colors[0] === r.cor) && (!r.subtipo || c.subtype === r.subtipo);

/**
 * Custo final da carta. Aumentos: Dra. Nebula nas Especiais do oponente.
 * Reduções: "a sua próxima carta ... jogada da mão". Nunca fica negativo.
 */
export function custoDe(s, i, reducao = 0) {
  const c = dadosDe(s, i), j = inst(s, i).dono, p = s.jogadores[j];
  let custo = c.cost - reducao;
  if (c.subtype === "especial") s.jogadores.forEach((q, k) => {
    const cada = COMPORTAMENTO[q.alterEgo]?.aumentaEspeciaisRivais;
    if (k !== j && cada) custo += Math.floor(q.descarte.length / cada);
  });
  if (p.mao.includes(i)) for (const r of p.reducoes) if (casaReducao(c, r)) custo -= r.valor;
  return Math.max(0, custo);
}

const corExigida = (s, i) => (compDe(s, i).transpor ? null : dadosDe(s, i).colors[0]);

/** Formas de jogar a carta agora, olhando só custo e alvo (não o momento). */
function formasDeJogar(s, j, i, gratis = false, reducao = 0) {
  const comp = compDe(s, i), p = s.jogadores[j];
  if (!gratis && dropsAtivos(s, j, corExigida(s, i)) < custoDe(s, i, reducao)) return [];
  if (comp.soUmaAnexada && p.anexos.some((x) => inst(s, x).id === inst(s, i).id)) return []; // Reforço perene
  const descartes = comp.custoDescarte ? p.mao.filter((x) => x !== i) : [undefined];
  let lista = comp.alvo ? alvos(s, comp.alvo, j, i) : [undefined];
  // Medida Restritiva: um DROP seu que vai pagar o custo já conta como desativado, então não serve de alvo.
  if (comp.alvo === "dropAtivo" && !gratis) lista = lista.filter((a) => {
    const alvo = lerAlvoDrop(s, a);
    return alvo.j !== j || alvo.drop.cor !== corExigida(s, i) || dropsAtivos(s, j, alvo.drop.cor) > custoDe(s, i, reducao);
  });
  // Segundo alvo (Crematório). Sem alvo válido, a carta não pode ser jogada (C5).
  const lista2 = comp.alvo2 ? alvos(s, comp.alvo2, j, i) : [undefined];
  if (comp.exigeDesativadas) {
    // Ordem do Caçador (C8b): precisa de N alvos; os DROPs que o custo desativa já contam.
    const desativadas = p.campo.filter((x) => !inst(s, x).ativo).length + (p.ativo ? 0 : 1) + p.drops.filter((d) => !d.ativo).length;
    if (desativadas + (gratis ? 0 : custoDe(s, i, reducao)) < comp.exigeDesativadas) return [];
  }
  // Transpor: o custo sai de DROPs de qualquer cor, e o jogador escolhe quais.
  const pagamentos = !gratis && corExigida(s, i) === null ? formasDePagar(s, j, custoDe(s, i, reducao)) : [undefined];
  return lista.flatMap((alvo) => lista2.flatMap((alvo2) => descartes.flatMap((descarta) => pagamentos.map((pagamento) => {
    const a = { tipo: "jogar", carta: i };
    if (alvo !== undefined) a.alvo = alvo;
    if (alvo2 !== undefined) a.alvo2 = alvo2;
    if (descarta !== undefined) a.descarta = descarta;
    if (reducao) a.reducao = reducao;
    if (pagamento) a.pagamento = pagamento;
    return a;
  }))));
}
/** Para cartas jogadas por efeito, na hora (Torre Bélica, Sexto Sentido): o tipo precisa permitir este momento. */
const podeJogarAgora = (s, j, i) => dadosDe(s, i).type === "Reação" || (s.fase === "principal" && s.ativo === j && !s.pilha.length);
ganchos.formasDeJogar = (s, j, i, reducao = 0) => (podeJogarAgora(s, j, i) ? formasDeJogar(s, j, i, false, reducao) : []);
ganchos.formasGratis = (s, j, i) => formasDeJogar(s, j, i, true);

function colocarNaPilha(s, j, a) {
  const i = a.carta, c = dadosDe(s, i), comp = compDe(s, i);
  const p = s.jogadores[j], improvisada = p.descarte.includes(i) && !a.daHabilidade && !a.liberada, daMao = p.mao.includes(i);
  if (!a.gratis) pagarDrops(s, j, custoDe(s, i, a.reducao), corExigida(s, i), a.pagamento);
  if (daMao) p.reducoes = p.reducoes.filter((r) => !casaReducao(c, r)); // a redução vale para uma carta só
  if (a.liberada) p.liberadas = p.liberadas.filter((g) => !g.includes(i)); // só uma de cada grupo
  if (a.descarta !== undefined) mover(s, a.descarta, "descarte");
  if (comp.custoVida) perderVida(s, j, comp.custoVida, j, i);
  const de = retirar(s, i);
  if (de === "descarte") evento(s, "exumar", { jogador: j, carta: i, para: "pilha" });
  else evento(s, "jogar", { jogador: j, carta: i, de });
  empilhar(s, { tipo: "carta", ctrl: j, fonte: i, carta: i, alvo: a.alvo, alvo2: a.alvo2, improvisada, ops: comp.efeito ?? [], deAcao: c.type === "Ação" });
  registrar(s, `${nomeJ(s, j)} joga ${c.name}.`);
}

function habilidadesUsaveis(s, j) {
  const p = s.jogadores[j], topo = s.pilha.at(-1), saida = [];
  const ver = (fonte, comp, podeDesativar) => (comp.habilidades ?? []).forEach((h, n) => {
    // Rápida: qualquer turno, responde a tudo. Lenta: só no seu turno, e na pilha só responde a Ação.
    if (!h.rapida && (s.ativo !== j || (topo && !topo.deAcao))) return;
    if (h.custo.desativa && !podeDesativar) return;
    if (dropsAtivos(s, j) < (h.custo.drops ?? 0)) return;
    if (h.umaVez && p.usos[`${fonte}:${n}`]) return;
    if (h.condicao === "causouPerda" && !p.causouPerda) return;
    // Habilidades de Alter Ego e de Tática pagam com DROPs de qualquer cor; o jogador escolhe quais.
    const pagamentos = formasDePagar(s, j, h.custo.drops ?? 0);
    const comAlvo = h.alvo ? alvos(s, h.alvo, j, fonte) : [undefined];
    for (const alvo of comAlvo) for (const pagamento of pagamentos) {
      const a = { tipo: "habilidade", fonte, n };
      if (alvo !== undefined) a.alvo = alvo;
      if (pagamento) a.pagamento = pagamento;
      saida.push(a);
    }
  });
  ver("AE", COMPORTAMENTO[p.alterEgo], p.ativo);
  p.campo.forEach((i) => ver(i, compDe(s, i), inst(s, i).ativo));
  return saida;
}

function usarHabilidade(s, j, a) {
  const p = s.jogadores[j], comp = a.fonte === "AE" ? COMPORTAMENTO[p.alterEgo] : compDe(s, a.fonte);
  const h = comp.habilidades[a.n];
  if (h.custo.desativa) virar(s, j, a.fonte, false);
  if (h.custo.drops) pagarDrops(s, j, h.custo.drops, null, a.pagamento);
  p.usos[`${a.fonte}:${a.n}`] = true;
  empilhar(s, { tipo: "habilidade", ctrl: j, fonte: a.fonte, alvo: a.alvo, ops: structuredClone(h.ops), deAcao: false });
  registrar(s, `${nomeJ(s, j)} usa a habilidade de ${a.fonte === "AE" ? "seu Alter Ego" : dadosDe(s, a.fonte).name}.`);
}

/* ---------- Jogadas legais ---------- */

export function jogadasLegais(s, j) {
  if (s.fim) return [];
  if (s.pendente) return s.pendente.jogador === j ? s.pendente.opcoes.map((_, opcao) => ({ tipo: "escolher", opcao })) : [];
  if (s.prioridade !== j) return [];
  const p = s.jogadores[j], lista = [{ tipo: "passar" }];
  const principalLivre = s.fase === "principal" && s.ativo === j && !s.pilha.length;
  const podeAgora = (i) => dadosDe(s, i).type === "Reação" || principalLivre;
  for (const i of p.mao) if (podeAgora(i)) lista.push(...formasDeJogar(s, j, i));
  for (const i of p.descarte) if (compDe(s, i).improvisar && podeAgora(i)) lista.push(...formasDeJogar(s, j, i));
  // Burnout: as cartas que a 2ª habilidade liberou seguem o tempo do próprio tipo (Ação só no seu turno).
  for (const i of p.liberadas.flat()) if (podeAgora(i)) lista.push(...formasDeJogar(s, j, i).map((a) => ({ ...a, liberada: true })));
  lista.push(...habilidadesUsaveis(s, j));
  if (principalLivre && p.ativo && (s.turno > 1 || s.cfg.primeiroTurnoAtaca)) lista.push({ tipo: "atacar" });
  return lista;
}

const chavePagamento = (p) => Object.entries(p).filter(([, q]) => q).sort().map(([c, q]) => `${c}${q}`).join();
/** Mesma jogada. Uma jogada sem `pagamento` vale como qualquer pagamento (o motor escolhe as cores). */
export const mesma = (a, b) => ["tipo", "opcao", "carta", "alvo", "alvo2", "descarta", "fonte", "n", "liberada"].every((k) => a[k] === b[k])
  && (!b.pagamento || (a.pagamento && chavePagamento(a.pagamento) === chavePagamento(b.pagamento)));

export function aplicar(estado, j, acao) {
  if (!jogadasLegais(estado, j).some((a) => mesma(a, acao))) throw new Error(`Jogada ilegal: ${JSON.stringify(acao)}`);
  return aplicarNoLugar(structuredClone(estado), j, acao);
}

/**
 * Como aplicar, mas muda o próprio estado recebido e não confere se a jogada é legal.
 * Só para simulações (bots/previsor.js), com uma jogada tirada de jogadasLegais desse mesmo estado.
 */
export function aplicarNoLugar(s, j, acao) {
  switch (acao.tipo) {
    case "escolher": responder(s, s.pendente.opcoes[acao.opcao]); break;
    case "passar": s.passes++; s.prioridade = outro(j); break;
    case "atacar": declararCombate(s); break;
    case "jogar": colocarNaPilha(s, j, acao); darPrioridade(s, outro(j)); break;
    case "habilidade": usarHabilidade(s, j, acao); darPrioridade(s, outro(j)); break;
  }
  avancar(s);
  return s;
}

/* ---------- Escolhas pendentes ---------- */

function responder(s, r) {
  const pend = s.pendente;
  s.pendente = null;
  const p = s.jogadores[pend.jogador];
  switch (pend.tipo) {
    case "monteDrops": p.monteDrops = r.monte; preparar(s); break;
    case "quemComeca":
      s.ativo = r.comeca;
      s.jogadores.forEach((_, j) => puxar(s, j, s.cfg.maoInicial));
      pedirMulligan(s, s.ativo);
      break;
    case "mulligan": {
      r.trocar.forEach((i) => mover(s, i, "deck"));
      puxar(s, pend.jogador, r.trocar.length);
      embaralharDeck(s, pend.jogador);
      registrar(s, `${nomeJ(s, pend.jogador)} troca ${r.trocar.length} carta(s).`);
      if (pend.jogador === s.ativo) pedirMulligan(s, outro(s.ativo)); else iniciarTurno(s);
      break;
    }
    case "drops":
      r.cores.forEach((cor) => { p.monteDrops[cor]--; p.drops.push({ cor, ativo: true }); evento(s, "drop", { jogador: pend.jogador, carta: `D${p.drops.length - 1}`, cor }); });
      s.fase = "principal";
      darPrioridade(s, s.ativo);
      break;
    case "limiteMao": mover(s, r.carta, "descarte"); etapaFinal(s); break;
    case "exumar":
      if (r.nao) { s.exumar = s.exumar.filter((e) => e.ctrl !== pend.jogador); break; } // recusa as que sobraram
      s.exumar = s.exumar.filter((e) => e.carta !== r.carta);
      // A carta exumada resolve antes do resto do efeito que a descartou (Garganta do Diabo, Ursa Maior):
      // o efeito volta para a pilha, por baixo dela, e depois continua de onde parou.
      if (s.resolvendo) {
        // Depois de resolver, a exumada volta ao descarte como objeto novo: não é mais "uma das descartadas" (Burnout).
        const { mem } = s.resolvendo;
        if (mem.descartadas) mem.descartadas = mem.descartadas.filter((i) => i !== r.carta);
        s.pilha.push({ ...s.resolvendo, suspensa: true });
        s.resolvendo = null;
      }
      colocarNaPilha(s, pend.jogador, { ...r, gratis: true, daHabilidade: true });
      darPrioridade(s, s.ativo);
      break;
    case "superior": { // B2: fica a escolhida; a outra vai para o descarte
      const sai = pend.opcoes.map((o) => o.carta).find((i) => i !== r.carta);
      mover(s, sai, "descarte");
      registrar(s, `${dadosDe(s, sai).name} vai para o descarte (só uma Tática - Superior com o mesmo nome).`);
      break;
    }
    case "operacao": s.resolvendo.resposta = r; break;
    case "ordemGatilhos": {
      const doCtrl = s.gatilhos.filter((g) => g.ctrl === pend.jogador);
      s.gatilhos[r.gatilho].ordem = doCtrl.filter((g) => g.ordem !== undefined).length + 1;
      break;
    }
    case "gatilho": {
      const g = s.gatilhos[0];
      if (r.usar === false) s.gatilhos.shift();
      else if (r.usar) { g.aceito = true; if (r.pagamento) g.pagamento = r.pagamento; }
      else g.alvoEscolhido = r.alvo;
      break;
    }
  }
}

/* ---------- Laço principal ---------- */

function checagem(s) {
  for (const p of s.jogadores) for (const i of [...p.anexos]) if (ehDefensiva(dadosDe(s, i)) && atributo(s, i) <= 0) destruir(s, i);
  const perdeu = s.jogadores.map((p) => p.vida <= 0 || p.semDeckNaCompra);
  if (perdeu[0] || perdeu[1]) {
    const vencedor = perdeu[0] && perdeu[1] ? null : perdeu[0] ? 1 : 0;
    const k = vencedor === null ? null : s.jogadores[outro(vencedor)];
    s.fim = { vencedor, motivo: !k ? "empate" : k.vida <= 0 ? "vida" : "deck" };
    evento(s, "fim", { vencedor });
    registrar(s, vencedor === null ? "Empate." : `${nomeJ(s, vencedor)} vence (${s.fim.motivo}).`);
  }
}

const nomeGatilho = (s, g) => (g.fonte === "AE" ? CARTAS.get(s.jogadores[g.ctrl].alterEgo).name : dadosDe(s, g.fonte).name);

/**
 * Vários gatilhos do mesmo jogador ao mesmo tempo (ex.: "Ao atacar" da Kimera e do Disparo Sequenciado):
 * quem controla escolhe a ordem em que resolvem. A pilha é LIFO, então o que resolve primeiro entra por último.
 */
function pedirOrdemGatilhos(s) {
  const ctrl = s.gatilhos[0].ctrl;
  const doCtrl = s.gatilhos.filter((g) => g.ctrl === ctrl);
  const soltos = doCtrl.filter((g) => g.ordem === undefined);
  if (soltos.length >= 2) {
    s.pendente = {
      tipo: "ordemGatilhos", jogador: ctrl,
      texto: "Vários efeitos ao mesmo tempo. Qual resolve primeiro?",
      opcoes: soltos.map((g) => ({ gatilho: s.gatilhos.indexOf(g), nome: nomeGatilho(s, g), ...(g.fonte === "AE" ? { ae: true } : { carta: g.fonte }) })),
    };
    return true;
  }
  if (soltos.length === 1 && doCtrl.length > 1) {
    soltos[0].ordem = Math.max(...doCtrl.map((g) => g.ordem ?? 0)) + 1; // o último a resolver
    // Entra primeiro na pilha quem resolve por último.
    const ordenados = [...doCtrl].sort((a, b) => b.ordem - a.ordem);
    s.gatilhos = [...ordenados, ...s.gatilhos.filter((g) => g.ctrl !== ctrl)];
  }
  return false;
}

/** Operações que não olham a carta de onde vêm: tanto faz qual das cópias resolve primeiro. */
const NAO_OLHAM_A_FONTE = new Set(["comprar", "perderVida", "ganharVida", "premeditar", "ativarDrop", "ativarAE", "descartarTopo", "descartarTopoTodos", "maoParaFundoDe"]);

/**
 * Com o pendente "ordemGatilhos" aberto: a ordem escolhida pode mudar alguma coisa? Só responde "não" quando os
 * gatilhos que faltam ordenar são o mesmo efeito da mesma carta e as cópias são indistinguíveis (ou o efeito nem
 * olha para elas). Na dúvida, importa. Não muda o jogo: serve para a mesa responder sozinha (servidor/partidas.js).
 */
export function ordemImporta(s) {
  const soltos = s.pendente.opcoes.map((o) => s.gatilhos[o.gatilho]);
  const efeito = (g) => JSON.stringify([g.fonte === "AE" ? "AE" : s.cartas[g.fonte].id, g.nome, g.ops, g.alvo, g.opcional, g.custoDrops]);
  if (soltos.some((g) => efeito(g) !== efeito(soltos[0]))) return true;
  const g0 = soltos[0];
  if (soltos.every((g) => g.fonte === g0.fonte) || (!g0.alvo && g0.ops.every(([op]) => NAO_OLHAM_A_FONTE.has(op)))) return false;
  const copia = (i) => {
    const k = inst(s, i), zona = s.jogadores.flatMap((p, j) => ["anexos", "campo", "mao", "descarte", "deck"].filter((z) => p[z].includes(i)).map((z) => z + j));
    const citada = [...s.pilha, ...s.efeitos].some((x) => [x.fonte, x.alvo, x.alvo2].includes(i)); // algo na mesa já aponta para esta
    const usos = s.jogadores.map((p) => Object.keys(p.usos).filter((u) => u.startsWith(`${i}:`)).map((u) => u.split(":")[1]));
    return JSON.stringify([zona, citada, usos, Object.entries(k).filter(([c]) => c !== "turnoAnexo" || compDe(s, i).cresce).sort()]);
  };
  return soltos.some((g) => copia(g.fonte) !== copia(g0.fonte));
}

/** Leva o próximo gatilho para a pilha. Primeiro os do jogador do turno. */
function empilharGatilho(s) {
  s.gatilhos.sort((a, b) => (a.ctrl === s.ativo ? 0 : 1) - (b.ctrl === s.ativo ? 0 : 1));
  if (pedirOrdemGatilhos(s)) return;
  const g = s.gatilhos[0], nome = g.fonte === "AE" ? CARTAS.get(s.jogadores[g.ctrl].alterEgo).name : dadosDe(s, g.fonte).name;
  const chaveUso = `${g.fonte}:${g.nome}`, usos = s.jogadores[g.ctrl].usos;
  if (g.umaVez && usos[chaveUso]) { s.gatilhos.shift(); return; } // "uma vez durante o seu turno" (Spark, Kimera)
  if ((g.custoDrops || g.opcional) && !g.aceito) {
    if (g.custoDrops && dropsAtivos(s, g.ctrl) < g.custoDrops) { s.gatilhos.shift(); return; }
    const formas = formasDePagar(s, g.ctrl, g.custoDrops ?? 0).map((pagamento) => (pagamento ? { usar: true, pagamento } : { usar: true }));
    s.pendente = { tipo: "gatilho", jogador: g.ctrl, texto: `${nome}: usar o efeito${g.custoDrops ? ` desativando ${g.custoDrops} DROPs` : ""}?`, opcoes: [...formas, { usar: false }] };
    return;
  }
  if (g.alvo && g.alvoEscolhido === undefined) {
    const lista = alvos(s, g.alvo, g.ctrl, g.fonte);
    if (!lista.length) { s.gatilhos.shift(); return; }
    if (lista.length > 1) {
      s.pendente = { tipo: "gatilho", jogador: g.ctrl, texto: `${nome}: escolha o alvo`, opcoes: lista.map((alvo) => ({ alvo })) };
      return;
    }
    g.alvoEscolhido = lista[0];
  }
  if (g.custoDrops) pagarDrops(s, g.ctrl, g.custoDrops, null, g.pagamento);
  if (g.umaVez) usos[chaveUso] = true;
  s.gatilhos.shift();
  empilhar(s, { tipo: "gatilho", ctrl: g.ctrl, fonte: g.fonte, alvo: g.alvoEscolhido, ops: g.ops, deAcao: g.fonte !== "AE" && dadosDe(s, g.fonte).type === "Ação" });
  darPrioridade(s, s.ativo);
}

/**
 * Exumar (C6): logo que a carta é descartada do topo, o dono pode jogá-la sem pagar, em qualquer turno
 * e mesmo no meio de outro efeito. A palavra-chave não usa a pilha; a carta jogada usa e pode ser respondida.
 */
function oferecerExumar(s) {
  while (s.exumar.length) {
    const { ctrl } = s.exumar[0];
    // Todas as cartas com Exumar do mesmo jogador, descartadas juntas: ele escolhe a ordem em que entram na pilha.
    const formas = s.exumar.filter((e) => e.ctrl === ctrl)
      .map((e) => ({ e, opcoes: s.jogadores[ctrl].descarte.includes(e.carta) ? formasDeJogar(s, ctrl, e.carta, true) : [] }));
    s.exumar = s.exumar.filter((e) => e.ctrl !== ctrl || formas.some((f) => f.e === e && f.opcoes.length));
    const validas = formas.filter((f) => f.opcoes.length);
    if (validas.length) {
      const texto = validas.length === 1
        ? `Exumar: jogar ${dadosDe(s, validas[0].e.carta).name} sem pagar o custo?`
        : "Exumar: escolha a carta que entra na pilha agora (a última a entrar resolve primeiro), ou nenhuma";
      s.pendente = { tipo: "exumar", jogador: ctrl, texto, opcoes: [{ nao: true }, ...validas.flatMap((f) => f.opcoes)] };
      return true;
    }
  }
  return false;
}

function resolver(s) {
  const r = s.resolvendo;
  if (oferecerExumar(s)) return;
  while (r.pc < r.ops.length) {
    const [op, ...args] = r.ops[r.pc];
    const pede = OPERACOES[op](s, r, ...args);
    if (pede) { s.pendente = { tipo: "operacao", ...pede }; return; }
    r.pc++;
    if (oferecerExumar(s)) return;
  }
  s.resolvendo = null;
  if (r.tipo === "carta") {
    const c = dadosDe(s, r.carta), p = s.jogadores[r.ctrl];
    if (c.type === "Tática") {
      p.campo.push(r.carta);
      evento(s, "tatica", { jogador: r.ctrl, carta: r.carta });
      disparar(s, r.ctrl, r.carta, "aoEntrar");
      // B2: só uma Tática - Superior com o mesmo nome sob o seu controle. Você escolhe qual fica.
      const igual = c.subtype === "superior" && p.campo.find((i) => i !== r.carta && dadosDe(s, i).name === c.name);
      if (igual !== undefined && igual !== false)
        s.pendente = { tipo: "superior", jogador: r.ctrl, texto: `Só pode haver uma ${c.name} no seu campo. Qual fica?`, opcoes: [{ carta: igual }, { carta: r.carta }] };
    }
    else if (ehOfensiva(c) || ehDefensiva(c)) {
      p.anexos.push(r.carta);
      inst(s, r.carta).turnoAnexo = s.turno;
      evento(s, "anexar", { jogador: r.ctrl, carta: r.carta });
      disparar(s, r.ctrl, r.carta, "aoAnexar");
    }
    else mover(s, r.carta, r.improvisada ? "deck" : "descarte");
  }
  if (r.mem.jogar) colocarNaPilha(s, r.ctrl, { ...r.mem.jogar, daHabilidade: true, gratis: r.mem.jogarGratis });
  darPrioridade(s, s.ativo);
}

/** Avança sozinho até alguém precisar decidir algo ou a partida acabar. */
function avancar(s) {
  for (;;) {
    if (s.fim || s.pendente) return;
    if (s.resolvendo) { resolver(s); continue; }
    if (s.fase === "inicio") return;
    if (oferecerExumar(s)) return;
    checagem(s);
    if (s.fim) return;
    if (s.gatilhos.length) { empilharGatilho(s); continue; }
    if (s.combate?.etapa === "limpeza" && !s.pilha.length) { desanexarFimDoAtaque(s); continue; }
    if (s.combate?.etapa === "fim" && !s.pilha.length) {
      s.combate = null;
      s.fase = "principal";
      darPrioridade(s, s.ativo);
    }
    if (s.passes < 2) return;
    s.passes = 0;
    if (s.pilha.length) {
      const item = s.pilha.pop();
      // Item interrompido por um Exumar: retoma de onde parou.
      s.resolvendo = item.suspensa ? { ...item, suspensa: false } : { ...item, pc: 0, mem: {} };
    }
    else if (s.combate) resolverDano(s);
    else etapaFinal(s);
  }
}

/* ---------- O que cada jogador pode ver ---------- */

export function visaoDe(s, j) {
  const v = structuredClone(s), o = outro(j);
  delete v.rng;
  const ocultas = new Set([...s.jogadores[0].deck, ...s.jogadores[1].deck, ...s.jogadores[o].mao]);
  ocultas.forEach((i) => { v.cartas[i] = { oculta: true, dono: s.cartas[i].dono }; });
  v.jogadores.forEach((p) => { p.deck = p.deck.length; });
  v.jogadores[o].mao = v.jogadores[o].mao.length;
  const monte = v.jogadores[o].monteDrops;
  v.jogadores[o].monteDrops = monte && { total: Object.values(monte).reduce((x, y) => x + y, 0) };
  if (v.pendente?.jogador === o) v.pendente = { jogador: o, aguardando: true };
  else v.pendente?.opcoes.forEach((x) => { if (x.carta !== undefined) v.cartas[x.carta] = structuredClone(s.cartas[x.carta]); });
  if (v.resolvendo) delete v.resolvendo.mem;
  v.pilha.forEach((x) => { delete x.mem; }); // efeito interrompido por Exumar
  // Vale quem podia ver na hora: se a carta comprada aparecer depois, a compra antiga continua escondida.
  for (const e of v.eventos) { if (e.soVe !== undefined && e.soVe !== j) e.carta = null; delete e.soVe; }
  return v;
}
