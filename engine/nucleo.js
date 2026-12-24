/** Consultas e mudanças básicas de estado. Nada aqui decide fluxo de turno. */
import { CARTAS, COMPORTAMENTO } from "./cartas.js";

export const outro = (j) => 1 - j;
export const inst = (s, i) => s.cartas[i];
export const dadosDe = (s, i) => CARTAS.get(s.cartas[i].id);
export const compDe = (s, i) => COMPORTAMENTO[s.cartas[i].id];
export const registrar = (s, texto) => { s.historico.push(texto); };
export const nomeJ = (s, j) => `${CARTAS.get(s.jogadores[j].alterEgo).name} (J${j + 1})`;
export const ehDefensiva = (c) => c.subtype === "defensiva";
export const ehOfensiva = (c) => c.subtype === "ofensiva";

export function atributo(s, i) {
  const c = dadosDe(s, i), k = inst(s, i), b = compDe(s, i).bonus;
  const base = ehDefensiva(c) ? c.attributes.defesa : c.attributes.ataque;
  let v = (base ?? 0) + k.bonus + k.bonusTurno - k.dano;
  if (b && s.jogadores[k.dono].mao.length >= b.seMaoTem) v += b.valor;
  return Math.max(0, v);
}

export function dropsAtivos(s, j, cor) {
  return s.jogadores[j].drops.filter((d) => d.ativo && (!cor || d.cor === cor)).length;
}
/**
 * Jeitos de pagar n DROPs de qualquer cor (habilidades de Alter Ego e de Tática, Transpor, gatilhos com custo).
 * Devolve uma lista de { cor: quantidade }. Com um jeito só (uma cor ativa, ou custo 0), devolve [undefined]:
 * não há o que escolher.
 */
export function formasDePagar(s, j, n) {
  if (!n) return [undefined];
  const ativos = {};
  for (const d of s.jogadores[j].drops) if (d.ativo) ativos[d.cor] = (ativos[d.cor] ?? 0) + 1;
  const cores = Object.keys(ativos).sort(), saida = [];
  const gerar = (k, resto, atual) => {
    if (k === cores.length) { if (!resto) saida.push({ ...atual }); return; }
    for (let q = Math.min(resto, ativos[cores[k]]); q >= 0; q--) gerar(k + 1, resto - q, q ? { ...atual, [cores[k]]: q } : atual);
  };
  gerar(0, n, {});
  return saida.length > 1 ? saida : [undefined];
}
/** Texto curto de um pagamento: "1 Roxo + 1 Amarelo". */
export const textoPagamento = (pag) => Object.entries(pag).map(([c, q]) => `${q} ${c}`).join(" + ");

/**
 * Desativa n DROPs. `pagamento` ({ cor: n }) é a escolha do jogador. Sem cor e sem escolha,
 * paga com a cor que tem mais DROPs ativos, um de cada vez, para não gastar a cor que está acabando.
 */
export function pagarDrops(s, j, n, cor, pagamento) {
  if (pagamento && !cor) {
    const soma = Object.values(pagamento).reduce((a, b) => a + b, 0);
    if (soma !== n) throw new Error("Pagamento não bate com o custo.");
    for (const [c, q] of Object.entries(pagamento)) if (q) pagarDrops(s, j, q, c);
    return;
  }
  if (!cor && n) {
    const ativos = s.jogadores[j].drops.filter((d) => d.ativo);
    if (ativos.length < n) throw new Error("DROPs ativos insuficientes.");
    const conta = {};
    for (const d of ativos) conta[d.cor] = (conta[d.cor] ?? 0) + 1;
    const pag = {};
    for (let k = 0; k < n; k++) {
      const c = Object.keys(conta).sort((a, b) => conta[b] - conta[a])[0];
      conta[c]--; pag[c] = (pag[c] ?? 0) + 1;
    }
    return pagarDrops(s, j, n, null, pag);
  }
  const lista = s.jogadores[j].drops.filter((d) => d.ativo && (!cor || d.cor === cor));
  if (lista.length < n) throw new Error("DROPs ativos insuficientes.");
  lista.slice(0, n).forEach((d) => { d.ativo = false; });
  // Tributo Vital: cada DROP que um oponente desativar tira 1 de Vida dele.
  if (n) for (const e of s.efeitos) if (e.tipo === "tributo" && e.ctrl !== j)
    s.gatilhos.push({ ctrl: e.ctrl, fonte: e.fonte, nome: "tributo", ops: [["perderVida", "oponentes", n]] });
}

export function disparar(s, j, fonte, nome) {
  const comp = fonte === "AE" ? COMPORTAMENTO[s.jogadores[j].alterEgo] : compDe(s, fonte);
  const g = comp?.gatilhos?.[nome];
  if (!g) return;
  for (const um of Array.isArray(g) ? g : [g]) s.gatilhos.push({ ctrl: j, fonte, nome, ...structuredClone(um) });
}

/**
 * A carta ganha n pontos no atributo. Se está anexada e quem manda é ctrl,
 * avisa o Alter Ego de ctrl ("toda vez que uma carta anexada ganhar...", Fenrir).
 */
export function ganharPontos(s, i, n, prazo, ctrl) {
  if (!n) return;
  inst(s, i)[prazo === "turno" ? "bonusTurno" : "bonus"] += n;
  const anexada = s.jogadores.some((q) => q.anexos.includes(i));
  if (anexada && ctrl !== undefined) disparar(s, ctrl, "AE", "aoAnexoGanhar");
}
/**
 * "Enquanto estiver anexado, até o final desse turno, toda vez que ...": só no turno em que
 * a carta foi anexada, e o ponto fica na carta até ela sair do campo (C1).
 */
export function crescer(s, j, evento) {
  for (const i of s.jogadores[j].anexos)
    if (compDe(s, i).cresce === evento && inst(s, i).turnoAnexo === s.turno) {
      ganharPontos(s, i, 1, "permanente", j);
      registrar(s, `${dadosDe(s, i).name} ganha 1 (${atributo(s, i)}).`);
    }
}

export function perderVida(s, j, n, ctrl) {
  s.jogadores[j].vida -= n;
  if (ctrl !== j) s.jogadores[ctrl].causouPerda = true;
  if (ctrl !== j && n > 0) crescer(s, ctrl, "oponentePerde"); // Parasita Voraz
  registrar(s, `${nomeJ(s, j)} perde ${n} de Vida (${s.jogadores[j].vida}).`);
}

export function comprar(s, j, n, porEfeito) {
  const p = s.jogadores[j];
  if (porEfeito && s.efeitos.some((e) => e.tipo === "semCompraEfeito" && e.ctrl !== j)) {
    registrar(s, `${nomeJ(s, j)} não pode comprar cartas por efeitos.`);
    return;
  }
  let q = 0;
  for (; q < n; q++) {
    if (!p.deck.length) break; // por efeito, deck vazio só não compra
    p.mao.push(p.deck.shift());
  }
  if (!q) return;
  registrar(s, `${nomeJ(s, j)} compra ${q}.`);
  if (porEfeito) {
    disparar(s, j, "AE", "aoComprar");
    crescer(s, j, "comprou"); // Campo de Força
    // Punir Ganância: quem comprou põe uma carta da própria mão no fundo do deck (ele escolhe, C3).
    for (const e of s.efeitos) if (e.tipo === "punir" && e.ctrl !== j)
      s.gatilhos.push({ ctrl: e.ctrl, fonte: e.fonte, nome: "punir", ops: [["maoParaFundoDe", j]] });
  }
  s.jogadores.forEach((o, k) => { if (k !== j) o.campo.forEach((t) => disparar(s, k, t, "aoOponenteComprar")); });
}

/** Descarta n cartas do topo do deck de j. Conta para "descartou do topo pelos seus efeitos" se quem manda é o dono. */
export function descartarTopoDe(s, j, n, ctrl) {
  const p = s.jogadores[j], lista = p.deck.slice(0, n);
  lista.forEach((i) => mover(s, i, "descarte"));
  if (lista.length) registrar(s, `${nomeJ(s, j)} descarta do topo: ${lista.map((i) => dadosDe(s, i).name).join(", ")}.`);
  if (ctrl === j && lista.length) {
    p.descartouTopo += lista.length;
    crescer(s, j, "descartouTopo"); // Receptáculo Amaldiçoado
    // Exumar: o dono pode jogar a carta sem pagar, logo depois do descarte (C6).
    for (const i of lista) if (compDe(s, i).exumar) s.exumar.push({ ctrl: j, carta: i });
  }
  return lista;
}

/** Tira a carta de onde estiver e limpa dano e bônus. */
export function retirar(s, i) {
  const k = inst(s, i), p = s.jogadores[k.dono];
  const eraTatica = p.campo.includes(i);
  for (const z of ["deck", "mao", "descarte", "campo", "anexos"]) {
    const x = p[z].indexOf(i);
    if (x >= 0) p[z].splice(x, 1);
  }
  Object.assign(k, { ativo: true, bonus: 0, bonusTurno: 0, dano: 0, presa: false }); // saiu: vira outro objeto (C1)
  delete k.turnoAnexo;
  if (eraTatica) s.jogadores.forEach((q, j) => q.campo.forEach((t) => disparar(s, j, t, "aoTaticaSair")));
}
export function mover(s, i, zona, topo = false) {
  retirar(s, i);
  const z = s.jogadores[inst(s, i).dono][zona];
  if (topo) z.unshift(i); else z.push(i);
}
export function destruir(s, i) {
  registrar(s, `${dadosDe(s, i).name} é destruída.`);
  mover(s, i, "descarte");
  disparar(s, inst(s, i).dono, i, "aoDestruir");
}
/** Anexa ao Alter Ego de j sem passar pela pilha (cartas que mandam "anexe ... do seu descarte"). */
export function anexar(s, j, i) {
  retirar(s, i);
  s.jogadores[j].anexos.push(i);
  inst(s, i).turnoAnexo = s.turno;
  registrar(s, `${dadosDe(s, i).name} é anexada a ${nomeJ(s, j)}.`);
  disparar(s, j, i, "aoAnexar");
}
/** Devolve à mão do dono. Se era anexada e quem devolve é o dono, avisa o Alter Ego (Kimera). */
export function devolverMao(s, i, ctrl) {
  const dono = inst(s, i).dono, eraAnexo = s.jogadores[dono].anexos.includes(i);
  mover(s, i, "mao");
  registrar(s, `${dadosDe(s, i).name} volta para a mão.`);
  if (eraAnexo && dono === ctrl) disparar(s, dono, "AE", "aoRetornarAnexo");
}

/** Põe um item na pilha com identificação própria, para poder ser alvo. */
export function empilhar(s, item) { s.pilha.push({ id: `P${s.proximoItem++}`, ...item }); }

/**
 * Cartas que passam no filtro. f = { zona: "descarte" | "anexos" | "campo" | [..], de: "seu" | "rival" | "todos",
 * tipo, subtipo, cor, custo, custoMax, desativada, excetoSi (outra cópia da própria carta não vale), anexavel }.
 */
export function filtrar(s, f, j, fonte) {
  const lados = f.de === "seu" ? [j] : f.de === "rival" ? [outro(j)] : [0, 1];
  const idFonte = typeof fonte === "number" ? s.cartas[fonte].id : null;
  const saida = [];
  for (const q of lados) for (const z of [].concat(f.zona)) for (const i of s.jogadores[q][z]) {
    const c = dadosDe(s, i);
    if (f.tipo && c.type !== f.tipo) continue;
    if (f.subtipo && ![].concat(f.subtipo).includes(c.subtype)) continue;
    if (f.cor && c.colors[0] !== f.cor) continue;
    if (f.custo !== undefined && c.cost !== f.custo) continue;
    if (f.custoMax !== undefined && c.cost > f.custoMax) continue;
    if (f.desativada && inst(s, i).ativo) continue;
    if (f.excetoSi && c.id === idFonte) continue;
    if (f.anexavel && !ehOfensiva(c) && !ehDefensiva(c)) continue;
    saida.push(i);
  }
  return saida;
}

/** Alvos possíveis. Alter Ego ou jogador = "AE0"/"AE1"; item da pilha = "P0", "P1"...; carta = número da instância. */
/**
 * Alvos válidos. Nunca valem: um efeito da pilha que está no meio da resolução (interrompido por Exumar)
 * nem as cartas que vão desanexar na limpeza do combate.
 */
export function alvos(s, tipo, j, fonte) {
  const bloqueados = new Set([...(s.combate?.saindo ?? []), ...s.pilha.filter((x) => x.suspensa).map((x) => x.id)]);
  return alvosBrutos(s, tipo, j, fonte).filter((a) => !bloqueados.has(a));
}
function alvosBrutos(s, tipo, j, fonte) {
  if (typeof tipo === "object") return filtrar(s, tipo, j, fonte);
  const anexos = (q, f) => s.jogadores[q].anexos.filter((i) => f(dadosDe(s, i)));
  const todos = (f) => [...anexos(0, f), ...anexos(1, f)];
  switch (tipo) {
    case "alterEgo": return ["AE0", "AE1"];
    case "alterEgoRival": return [`AE${outro(j)}`];
    case "defensiva": return todos(ehDefensiva);
    case "acaoDefensiva": return todos((c) => ehDefensiva(c) && c.type === "Ação");
    case "acaoOfensivaSua": return anexos(j, (c) => ehOfensiva(c) && c.type === "Ação");
    case "outroAnexoSeu": return s.jogadores[j].anexos.filter((i) => i !== fonte);
    case "cartaNaPilha": return s.pilha.filter((x) => x.tipo === "carta").map((x) => x.id);
    case "cartaRival": return s.pilha.filter((x) => x.tipo === "carta" && x.ctrl !== j).map((x) => x.id);
    case "cartaRivalAte3": return s.pilha.filter((x) => x.tipo === "carta" && x.ctrl !== j && dadosDe(s, x.carta).cost <= 3).map((x) => x.id);
    case "habilidadeAlterEgo": return s.pilha.filter((x) => x.fonte === "AE").map((x) => x.id);
    case "tatica": return [...s.jogadores[0].campo, ...s.jogadores[1].campo];
    default: throw new Error(`Tipo de alvo desconhecido: ${tipo}`);
  }
}
