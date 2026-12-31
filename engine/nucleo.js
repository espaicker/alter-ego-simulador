/** Consultas e mudanças básicas de estado. Nada aqui decide fluxo de turno. */
import { CARTAS, COMPORTAMENTO } from "./cartas.js";
import { embaralhar } from "./rng.js";

export const outro = (j) => 1 - j;
export const inst = (s, i) => s.cartas[i];
export const dadosDe = (s, i) => CARTAS.get(s.cartas[i].id);
export const compDe = (s, i) => COMPORTAMENTO[s.cartas[i].id];
export const registrar = (s, texto) => { s.historico.push(texto); };
/**
 * Evento estruturado, para a mesa animar o que aconteceu. Não muda regra nenhuma. `n` só cresce.
 * `carta` é o número da instância, "AE0"/"AE1" (Alter Ego do jogador) ou "D0", "D1"... (posição do DROP na fileira do jogador).
 *   embaralhar { jogador, zona }             comprar   { jogador, carta }: só quem comprou vê a carta
 *   jogar      { jogador, carta, de }        exumar    { jogador, carta, para }: saiu do descarte
 *   anexar     { jogador, carta }            desanexar { jogador, carta, para }
 *   descartar  { jogador, carta, de, destruida? }   tatica { jogador, carta }
 *   drop       { jogador, carta, cor }       desativar, reativar { jogador, carta }
 *   ataque     { jogador, alvo }: o Alter Ego vira junto, sem um "desativar" à parte
 *   dano       { jogador, valor, fonte }     fim       { vencedor }: null no empate
 * Zonas de `de` e `para`: deck, mao, pilha, descarte, campo, anexos.
 * `soVe` = único jogador que pode ver a carta; visaoDe tira o campo e troca a carta por null para o outro.
 */
export function evento(s, tipo, dados) { s.eventos.push({ n: s.proximoEvento++, tipo, ...dados }); }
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

/** Ativa ou desativa uma carta do campo de j: instância, "AE0"/"AE1" ou "D0" (DROP). Só há evento se ela mudou. */
export function virar(s, j, carta, ativo) {
  const p = s.jogadores[j];
  const alvo = typeof carta === "number" ? inst(s, carta) : carta.startsWith("AE") ? p : p.drops[Number(carta.slice(1))];
  if (alvo.ativo === ativo) return;
  alvo.ativo = ativo;
  evento(s, ativo ? "reativar" : "desativar", { jogador: j, carta });
}
/** Ativa o primeiro DROP desativado da cor. */
export const ativarDropDaCor = (s, j, cor) => virar(s, j, `D${s.jogadores[j].drops.findIndex((d) => !d.ativo && d.cor === cor)}`, true);

/** DROP como alvo: "D<jogador>:<posição na fileira>". */
export const alvoDrop = (j, k) => `D${j}:${k}`;
export function lerAlvoDrop(s, alvo) {
  const [j, k] = alvo.slice(1).split(":").map(Number);
  return { j, k, drop: s.jogadores[j].drops[k] };
}

/** Como o motor paga n DROPs de qualquer cor quando ninguém escolhe: um de cada vez, da cor que tem mais DROPs ativos. */
export function pagamentoAutomatico(s, j, n) {
  const conta = {}, pag = {};
  for (const d of s.jogadores[j].drops) if (d.ativo) conta[d.cor] = (conta[d.cor] ?? 0) + 1;
  for (let k = 0; k < n; k++) {
    const c = Object.keys(conta).sort((a, b) => conta[b] - conta[a])[0];
    conta[c]--; pag[c] = (pag[c] ?? 0) + 1;
  }
  return pag;
}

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
    if (dropsAtivos(s, j) < n) throw new Error("DROPs ativos insuficientes.");
    return pagarDrops(s, j, n, null, pagamentoAutomatico(s, j, n));
  }
  // Um DROP que o oponente está mirando (Medida Restritiva) é gasto antes dos outros da mesma cor: ia desativar de qualquer jeito.
  const mirado = (d) => s.pilha.some((x) => x.ctrl !== j && x.alvo === alvoDrop(j, d.slice(1)));
  const lista = s.jogadores[j].drops.flatMap((d, k) => (d.ativo && (!cor || d.cor === cor) ? [`D${k}`] : []))
    .sort((a, b) => mirado(b) - mirado(a));
  if (lista.length < n) throw new Error("DROPs ativos insuficientes.");
  lista.slice(0, n).forEach((d) => virar(s, j, d, false));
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

/** Tira a Vida e avisa a mesa. fonte = carta que causou, ou "AE" para o Alter Ego de ctrl. */
export function tirarVida(s, j, n, ctrl, fonte) {
  s.jogadores[j].vida -= n;
  if (n > 0) evento(s, "dano", { jogador: j, valor: n, fonte: fonte === "AE" ? `AE${ctrl}` : fonte });
}
export function perderVida(s, j, n, ctrl, fonte) {
  tirarVida(s, j, n, ctrl, fonte);
  if (ctrl !== j) s.jogadores[ctrl].causouPerda = true;
  if (ctrl !== j && n > 0) crescer(s, ctrl, "oponentePerde"); // Parasita Voraz
  registrar(s, `${nomeJ(s, j)} perde ${n} de Vida (${s.jogadores[j].vida}).`);
}

export function embaralharDeck(s, j) {
  embaralhar(s, s.jogadores[j].deck);
  evento(s, "embaralhar", { jogador: j, zona: "deck" });
}
/** Leva até n cartas do topo do deck para a mão e devolve quantas foram. Não é "comprar por efeito": não dispara nada. */
export function puxar(s, j, n) {
  const p = s.jogadores[j];
  let q = 0;
  for (; q < n && p.deck.length; q++) {
    const carta = p.deck.shift();
    p.mao.push(carta);
    evento(s, "comprar", { jogador: j, carta, soVe: j });
  }
  return q;
}
/** Compra n cartas e devolve quantas vieram. */
export function comprar(s, j, n, porEfeito) {
  if (porEfeito && s.efeitos.some((e) => e.tipo === "semCompraEfeito" && e.ctrl !== j)) {
    registrar(s, `${nomeJ(s, j)} não pode comprar cartas por efeitos.`);
    return 0;
  }
  const q = puxar(s, j, n); // por efeito, deck vazio só não compra
  if (!q) return 0;
  registrar(s, `${nomeJ(s, j)} compra ${q}.`);
  if (porEfeito) {
    disparar(s, j, "AE", "aoComprar");
    crescer(s, j, "comprou"); // Campo de Força
    // Punir Ganância: quem comprou põe uma carta da própria mão no fundo do deck (ele escolhe, C3).
    for (const e of s.efeitos) if (e.tipo === "punir" && e.ctrl !== j)
      s.gatilhos.push({ ctrl: e.ctrl, fonte: e.fonte, nome: "punir", ops: [["maoParaFundoDe", j]] });
  }
  s.jogadores.forEach((o, k) => { if (k !== j) o.campo.forEach((t) => disparar(s, k, t, "aoOponenteComprar")); });
  return q;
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

/** Tira a carta de onde estiver e limpa dano e bônus. Devolve a zona de onde saiu ("pilha" se não estava em nenhuma outra). */
export function retirar(s, i) {
  const k = inst(s, i), p = s.jogadores[k.dono];
  const eraTatica = p.campo.includes(i);
  let de = "pilha";
  for (const z of ["deck", "mao", "descarte", "campo", "anexos"]) {
    const x = p[z].indexOf(i);
    if (x >= 0) { p[z].splice(x, 1); de = z; }
  }
  Object.assign(k, { ativo: true, bonus: 0, bonusTurno: 0, dano: 0, presa: false }); // saiu: vira outro objeto (C1)
  delete k.turnoAnexo;
  if (de === "descarte") p.liberadas = p.liberadas.map((g) => g.filter((x) => x !== i)); // Burnout: saiu do descarte, perde a permissão
  if (eraTatica) s.jogadores.forEach((q, j) => q.campo.forEach((t) => disparar(s, j, t, "aoTaticaSair")));
  return de;
}
/** `extra` entra no evento `descartar` (destruir avisa que a carta foi destruída). */
export function mover(s, i, zona, topo = false, extra) {
  const de = retirar(s, i), jogador = inst(s, i).dono, z = s.jogadores[jogador][zona];
  if (topo) z.unshift(i); else z.push(i);
  if (de === "anexos") evento(s, "desanexar", { jogador, carta: i, para: zona });
  if (de === "descarte") evento(s, "exumar", { jogador, carta: i, para: zona });
  if (de === "deck" && zona === "mao") evento(s, "comprar", { jogador, carta: i, soVe: jogador });
  if (zona === "descarte") evento(s, "descartar", { jogador, carta: i, de, ...extra });
}
export function destruir(s, i) {
  registrar(s, `${dadosDe(s, i).name} é destruída.`);
  mover(s, i, "descarte", false, { destruida: true });
  disparar(s, inst(s, i).dono, i, "aoDestruir");
}
/** Anexa ao Alter Ego de j sem passar pela pilha (cartas que mandam "anexe ... do seu descarte"). */
export function anexar(s, j, i) {
  const de = retirar(s, i);
  s.jogadores[j].anexos.push(i);
  inst(s, i).turnoAnexo = s.turno;
  if (de === "descarte") evento(s, "exumar", { jogador: j, carta: i, para: "anexos" });
  evento(s, "anexar", { jogador: j, carta: i });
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

/**
 * Alvos válidos. Alter Ego ou jogador = "AE0"/"AE1"; item da pilha = "P0", "P1"...; DROP = "D0:3"; carta = número da instância.
 * Nunca valem: um efeito da pilha que está no meio da resolução (interrompido por Exumar)
 * nem as cartas que vão desanexar na limpeza do combate.
 */
export function alvos(s, tipo, j, fonte) {
  const bloqueados = new Set([...(s.combate?.saindo ?? []), ...s.pilha.filter((x) => x.suspensa).map((x) => x.id)]);
  return alvosBrutos(s, tipo, j, fonte).filter((a) => !bloqueados.has(a));
}
function alvosBrutos(s, tipo, j, fonte) {
  if (Array.isArray(tipo)) return tipo.flatMap((f) => alvosBrutos(s, f, j, fonte));
  if (typeof tipo === "object") return filtrar(s, tipo, j, fonte);
  const anexos = (q, f) => s.jogadores[q].anexos.filter((i) => f(dadosDe(s, i)));
  const todos = (f) => [...anexos(0, f), ...anexos(1, f)];
  switch (tipo) {
    case "alterEgo": return ["AE0", "AE1"];
    case "alterEgoRival": return [`AE${outro(j)}`];
    case "defensiva": return todos(ehDefensiva);
    case "acaoDefensiva": return todos((c) => ehDefensiva(c) && c.type === "Ação");
    case "outroAnexoSeu": return s.jogadores[j].anexos.filter((i) => i !== fonte);
    case "cartaRival": return s.pilha.filter((x) => x.tipo === "carta" && x.ctrl !== j).map((x) => x.id);
    case "cartaRivalAte3": return s.pilha.filter((x) => x.tipo === "carta" && x.ctrl !== j && dadosDe(s, x.carta).cost <= 3).map((x) => x.id);
    case "habilidadeAlterEgo": return s.pilha.filter((x) => x.fonte === "AE").map((x) => x.id);
    // DROPs ativos dos dois lados. Os da mesma cor são iguais: basta um de cada cor, de preferência um que ninguém mirou ainda.
    case "dropAtivo": return s.jogadores.flatMap((p, q) => [...new Set(p.drops.filter((d) => d.ativo).map((d) => d.cor))].map((cor) => {
      const lista = p.drops.flatMap((d, k) => (d.ativo && d.cor === cor ? [alvoDrop(q, k)] : []));
      return lista.findLast((a) => !s.pilha.some((x) => x.alvo === a)) ?? lista.at(-1);
    }));
    case "tatica": return [...s.jogadores[0].campo, ...s.jogadores[1].campo];
    default: throw new Error(`Tipo de alvo desconhecido: ${tipo}`);
  }
}
