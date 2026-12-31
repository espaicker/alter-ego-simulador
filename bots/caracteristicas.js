/**
 * Descreve uma jogada em números, usando só o que o jogador pode ver.
 * É com esses números que o bot decide e aprende. Nome da característica => valor.
 */
import { CARTAS, COMPORTAMENTO } from "../engine/cartas.js";

const dono = (v, alvo, eu) => {
  if (typeof alvo === "string" && alvo.startsWith("AE")) return Number(alvo.slice(2)) === eu ? "meu" : "rival";
  if (typeof alvo === "string" && alvo.startsWith("D")) return Number(alvo[1]) === eu ? "meu" : "rival"; // DROP
  if (typeof alvo === "string") return v.pilha.find((x) => x.id === alvo)?.ctrl === eu ? "meu" : "rival";
  return v.cartas[alvo].dono === eu ? "meu" : "rival";
};
const carta = (v, i) => CARTAS.get(v.cartas[i].id);
function valor(v, i) {
  const c = carta(v, i), k = v.cartas[i], b = COMPORTAMENTO[c.id]?.bonus, mao = v.jogadores[k.dono].mao;
  const n = (c.attributes.ataque ?? c.attributes.defesa ?? 0) + k.bonus + k.bonusTurno - k.dano;
  return Math.max(0, n + (b && (mao.length ?? mao) >= b.seMaoTem ? b.valor : 0));
}

/** Nomes de todas as operações de uma lista, inclusive as de dentro de "seFez", "seAeAtivado" etc. */
const nomesOps = (ops) => (ops ?? []).flatMap((op) => [op[0], ...op.slice(1).filter(Array.isArray).flatMap((x) => (typeof x[0] === "string" ? nomesOps([x]) : nomesOps(x)))]);
/**
 * Ordem de vários efeitos ao mesmo tempo: os que preparam (ativam o Alter Ego, descartam do topo, devolvem um
 * anexo, o que ativa a Kimera) vêm antes dos que conferem condição (Disparo Sequenciado, Iniciar Heresias).
 */
const PREPARAM = ["ativarAE", "reativar", "devolverAnexoSeu", "descartarTopo", "descartarTopoTodos", "descartarTopoDeJogador"];
const CONFEREM = ["seAeAtivado", "seDescartouTopo"];

/**
 * Quantas cartas da mão dava para pagar antes e deixam de dar depois deste pagamento.
 * Serve para o bot escolher as cores de uma habilidade ou de um Transpor sem travar as próprias cartas.
 */
function travadasPeloPagamento(v, p, pag) {
  const antes = {};
  p.drops.forEach((d) => { if (d.ativo) antes[d.cor] = (antes[d.cor] ?? 0) + 1; });
  const depois = { ...antes };
  for (const [c, q] of Object.entries(pag)) depois[c] = (depois[c] ?? 0) - q;
  return p.mao.filter((i) => {
    const c = carta(v, i), cor = c.colors[0];
    return c.cost <= (antes[cor] ?? 0) && c.cost > (depois[cor] ?? 0);
  }).length;
}

/** Resumo da mesa, calculado uma vez por decisão. */
export function lerMesa(v, eu, jogadas) {
  const p = v.jogadores[eu], r = v.jogadores[1 - eu], ae = (q) => CARTAS.get(q.alterEgo).attributes;
  const soma = (q, sub) => q.anexos.filter((i) => carta(v, i).subtype === sub).reduce((t, i) => t + valor(v, i), 0);
  const dano = Math.max(0, ae(p).ataque + p.danoBaseExtra + soma(p, "ofensiva") - soma(r, "defensiva") - ae(r).defesa);
  const livre = v.ativo === eu && !v.pilha.length && v.fase === "principal";
  return {
    v, eu, p, r, dano, livre, meuTurno: v.ativo === eu, minhaDefesa: soma(p, "defensiva"),
    podeAtacar: jogadas.some((a) => a.tipo === "atacar"),
    ofensivaJogavel: jogadas.some((a) => a.tipo === "jogar" && carta(v, a.carta).subtype === "ofensiva"),
  };
}

export function caracteristicas(m, a) {
  const { v, eu, p, r } = m, f = {}, por = (k, x = 1) => { f[k] = (f[k] ?? 0) + x; };
  const pag = a.pagamento ?? (a.tipo === "escolher" ? v.pendente?.opcoes[a.opcao]?.pagamento : undefined);
  if (pag && Array.isArray(p.mao)) por("pagar:trava carta da mão", travadasPeloPagamento(v, p, pag));
  const alvejar = (nome, alvo) => { if (alvo !== undefined) { const d = dono(v, alvo, eu); por(`alvo:${d}`); por(`${nome}:${d}`); } };
  if (a.tipo === "passar") {
    por("passar");
    if (m.livre) por("passar:turno livre");
    if (m.podeAtacar) por("passar:podia atacar");
  } else if (a.tipo === "atacar") {
    por("atacar"); por("atacar:dano", m.dano / 5);
    if (m.dano >= r.vida) por("atacar:letal");
    if (m.ofensivaJogavel) por("atacar:ainda tinha ofensiva");
  } else if (a.tipo === "jogar") {
    const c = carta(v, a.carta), nome = `jogar:${c.id}`;
    por("jogar"); por(nome); por("jogar:custo", c.cost / 5);
    if (c.subtype === "ofensiva") por(m.podeAtacar ? "jogar:ofensiva antes de atacar" : "jogar:ofensiva sem ataque");
    if (c.subtype === "defensiva") por("jogar:defensiva", 1 / (1 + m.minhaDefesa));
    if (!m.meuTurno) por("jogar:turno do rival");
    if (v.pilha.length) por(v.pilha.at(-1).ctrl === eu ? "jogar:sobre efeito meu" : "jogar:resposta ao rival");
    if (a.descarta !== undefined) por("descartar:custo", carta(v, a.descarta).cost / 5);
    alvejar(nome, a.alvo);
    if (a.alvo2 !== undefined) alvejar(`${nome}:alvo2`, a.alvo2);
  } else if (a.tipo === "habilidade") {
    const id = a.fonte === "AE" ? p.alterEgo : v.cartas[a.fonte].id;
    por("habilidade"); por(`habilidade:${id}:${a.n}`);
    alvejar(`habilidade:${id}:${a.n}`, a.alvo);
    if (p.deck < 8) por("habilidade:deck acabando");
  } else {
    const o = v.pendente.opcoes[a.opcao], t = v.pendente.tipo;
    if (t === "quemComeca") por(o.comeca === eu ? "começar" : "deixar começar");
    else if (t === "mulligan") for (const i of o.trocar) { const c = carta(v, i); por("troca"); por("troca:custo", c.cost / 5); por(`troca:${c.id}`); }
    else if (t === "monteDrops") { const q = Object.values(o.monte); por("monte:desequilíbrio", Math.abs(q[0] - q[1]) / 10); por(`monte:${p.alterEgo}`, q[0] / 10); }
    else if (t === "drops") {
      por("drops", o.cores.length);
      const tenho = {}; p.drops.forEach((d) => { tenho[d.cor] = (tenho[d.cor] ?? 0) + 1; });
      for (const cor of o.cores) {
        const pede = p.mao.filter((i) => carta(v, i).colors[0] === cor && carta(v, i).cost > (tenho[cor] ?? 0)).length;
        por("drops:cor que falta", pede / 5); tenho[cor] = (tenho[cor] ?? 0) + 1;
      }
    } else if (t === "exumar") {
      if (o.nao) por("exumar:não");
      else { const c = carta(v, o.carta); por("exumar:jogar"); por(`exumar:${c.id}`); alvejar(`jogar:${c.id}`, o.alvo); if (o.alvo2 !== undefined) alvejar(`jogar:${c.id}:alvo2`, o.alvo2); }
    } else if (t === "ordemGatilhos") {
      const g = v.gatilhos[o.gatilho], id = g.fonte === "AE" ? p.alterEgo : v.cartas[g.fonte].id, ops = nomesOps(g.ops);
      por(`ordem:${id}:${g.nome}`);
      if (ops.some((x) => PREPARAM.includes(x))) por("ordem:prepara");
      if (ops.some((x) => CONFEREM.includes(x))) por("ordem:confere");
    } else if (t === "superior") {
      por(v.cartas[o.carta].ativo ? "superior:fica a ativa" : "superior:fica a desativada");
    } else if (t === "gatilho") {
      const g = v.gatilhos[0], id = g.fonte === "AE" ? p.alterEgo : v.cartas[g.fonte].id, nome = `gatilho:${id}:${g.nome}`;
      if (o.usar !== undefined) { if (o.usar) { por("gatilho:usar"); por(`${nome}:usar`); } }
      else alvejar(nome, o.alvo);
    } else {
      const op = t === "limiteMao" ? "limiteMao" : v.resolvendo.ops[v.resolvendo.pc][0] === "seFez" ? "seFez" : v.resolvendo.ops[v.resolvendo.pc][0];
      if (o.nao) por(`${op}:não`);
      const i = o.carta;
      if (i !== undefined) {
        const c = carta(v, i), lado = o.onde ? `:${o.onde}` : "";
        por(`${op}${lado}:custo`, c.cost / 5); por(`${op}${lado}:${c.id}`);
        if (["destruirEscolha", "prenderTatica"].includes(op)) por(`${op}:${dono(v, i, eu)}`);
      }
      if (o.alvo !== undefined) alvejar(op, o.alvo);
    }
  }
  return f;
}
