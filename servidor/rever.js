/**
 * Rever uma partida: a gravação (decks, semente e jogadas) é repetida pelo motor e vira uma lista de quadros.
 * Só vale para partida terminada, então a revisão pode mostrar as duas mãos. Ninguém joga aqui.
 */
import { randomUUID } from "node:crypto";
import { atributo, visaoDe } from "../engine/jogo.js";
import { repetir } from "../engine/registro.js";
import { ErroMesa, fimPelaMesa, vezDe, visaoAberta } from "./partidas.js";

const PELA_MESA = ["abandono", "tempo", "desistencia"];

/** Quadros da gravação: um por jogada que mudou algo na mesa (passar a prioridade sem efeito não conta). */
export function quadrosDe(r) {
  const quadros = [];
  let desde = 1, linhas = -1;
  const guardar = (s, sempre) => {
    if (!sempre && s.proximoEvento === desde && s.historico.length === linhas) return;
    quadros.push({ s: { ...s, eventos: s.eventos.filter((e) => e.n >= desde), historico: null }, linhas: s.historico.length });
    desde = s.proximoEvento; linhas = s.historico.length;
  };
  let fim = repetir(r, (s) => guardar(s));
  if (!fim.fim && PELA_MESA.includes(r.motivo) && [0, 1].includes(r.vencedor)) { guardar(fim); fim = fimPelaMesa(fim, 1 - r.vencedor, r.motivo); }
  guardar(fim, true);
  return { quadros, historico: fim.historico };
}

/** O arquivo vem de fora: confere a forma antes de repetir. As regras quem confere é o motor. */
function conferir(r) {
  const deck = (d) => d && typeof d.alterEgoId === "string" && d.mainDeck && typeof d.mainDeck === "object"
    && Object.values(d.mainDeck).every((q) => Number.isInteger(q) && q > 0 && q <= 50);
  if (!r || !Array.isArray(r.decks) || r.decks.length !== 2 || !r.decks.every(deck) || !Number.isInteger(r.semente) || !Array.isArray(r.acoes)
    || !r.acoes.every((a) => Array.isArray(a) && [0, 1].includes(a[0]) && typeof a[1]?.tipo === "string")) throw new ErroMesa(400, "Este arquivo não é uma partida gravada pela mesa.");
  if (r.acoes.length > 5000) throw new ErroMesa(400, "Partida longa demais para rever.");
}

export class Revisoes {
  constructor({ maximo = 12, minutos = 60 } = {}) {
    Object.assign(this, { maximo, minutos });
    this.lista = new Map();
    this.limpeza = setInterval(() => this.limpar(), 5 * 60 * 1000);
    this.limpeza.unref?.();
  }

  /** `quem` = lado de quem está revendo (null = arquivo de duas pessoas). O bot é o lado que não é pessoa. */
  criar(registro, quem) {
    conferir(registro);
    let q;
    try { q = quadrosDe(registro); }
    catch (e) { throw new ErroMesa(400, `Não dá para rever: ${e.message}`); }
    const pessoas = Array.isArray(registro.pessoas) ? registro.pessoas : [true, true], bot = pessoas.indexOf(false);
    const rev = { id: randomUUID(), ...q, quem: quem ?? (bot >= 0 ? 1 - bot : null), bot: bot >= 0, mexida: Date.now() };
    this.lista.set(rev.id, rev);
    while (this.lista.size > this.maximo) this.lista.delete([...this.lista.values()].reduce((a, b) => (b.mexida < a.mexida ? b : a)).id);
    return { id: rev.id };
  }

  pegar(id) {
    const rev = this.lista.get(id);
    if (!rev) throw new ErroMesa(404, "Esta revisão expirou. Abra a partida de novo.");
    rev.mexida = Date.now();
    return rev;
  }

  /** Dados gerais: `turnos[n]` é o turno do quadro n. */
  ver(id) {
    const { quadros, quem, bot } = this.pegar(id);
    return { id, quem, bot, turnos: quadros.map((q) => q.s.turno) };
  }

  /** O quadro n como a mesa espera. `aberta` mostra também a mão do outro lado; os decks continuam escondidos. */
  quadro(id, n, j, aberta) {
    const { quadros, historico } = this.pegar(id), q = quadros[n];
    if (!q) throw new ErroMesa(400, "Passo fora da partida.");
    if (j !== 0 && j !== 1) throw new ErroMesa(400, "Jogador deve ser 0 ou 1.");
    const s = { ...q.s, historico: historico.slice(0, q.linhas) }, atributos = {};
    const visao = aberta ? visaoAberta(s, j) : visaoDe(s, j);
    if (visao.pendente) visao.pendente = { jogador: s.pendente.jogador, aguardando: true };
    for (const p of s.jogadores) for (const i of p.anexos) atributos[i] = atributo(s, i);
    return { id, modo: "rever", jogador: j, versao: n, vez: vezDe(s), visao, jogadas: [], atributos, podeDesfazer: false, passando: null, previaDano: null };
  }

  limpar() { const limite = Date.now() - this.minutos * 60000; for (const [id, r] of this.lista) if (r.mexida < limite) this.lista.delete(id); }
  fechar() { clearInterval(this.limpeza); this.lista.clear(); }
}
