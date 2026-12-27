/**
 * Partidas em memória. É o único lugar do servidor que chama o motor.
 * Nada aqui decide regra: só guarda o estado, confere a versão e repassa ao motor.
 */
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { criarPartida, jogadasLegais, aplicar, visaoDe, atributo, mesma, ordemImporta, pagamentoAutomatico } from "../engine/jogo.js";
import { evento } from "../engine/nucleo.js";
import { novoRegistro, anotar, encerrar } from "../engine/registro.js";
import { implementada } from "../engine/cartas.js";
import { criarAprendiz, carregarPesos } from "../bots/aprendiz.js";
import { ATES, MODOS, ateVale, decidir, mesmosDrops, novoAte } from "./parada.js";
import * as DECKS from "../sim/decks.js";

export const PASTA_PARTIDAS = fileURLToPath(new URL("../partidas/", import.meta.url));

export class ErroMesa extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}

/** Quem precisa decidir agora (null se ninguém). Informação pública. */
export const vezDe = (s) => (s.fim ? null : s.pendente ? s.pendente.jogador : s.prioridade ?? null);

/** Decks de sim/decks.js. Deck com carta ainda não implementada fica de fora, com aviso. */
export function decksDisponiveis() {
  const lista = [];
  for (const [chave, d] of Object.entries(DECKS)) {
    if (!d?.alterEgoId || !d.mainDeck) continue;
    const faltam = [d.alterEgoId, ...Object.keys(d.mainDeck)].filter((id) => !implementada(id));
    if (faltam.length) { console.warn(`Deck ${chave} fora da mesa: cartas não implementadas (${faltam.join(", ")}).`); continue; }
    lista.push({ chave, deck: d });
  }
  return lista;
}

const carimbo = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

class Partida {
  constructor(gerente, { modo, decks, semente, pessoa }) {
    this.g = gerente;
    this.id = randomUUID().slice(0, 8);
    this.modo = modo;
    this.semente = semente;
    this.pessoas = modo === "bot" ? [pessoa === 0, pessoa === 1] : [true, true];
    this.s = criarPartida(decks, semente);
    this.registro = novoRegistro(decks, semente, this.pessoas);
    this.versao = 0;
    this.desde = 1;               // primeiro evento da última mudança: a mesa só recebe os dali em diante
    this.desfazer = [];           // estados antes de cada decisão da pessoa (só contra o bot)
    this.espera = new Set();      // consultas aguardando nova versão
    this.ouvintes = new Set();    // conexões (WebSocket) avisadas a cada mudança
    this.juntando = false;        // dentro de `juntar`: o aviso sai uma vez só, no fim
    this.botRapido = false;       // espera um quarto do tempo antes de cada jogada; não muda o que ele joga
    this.modos = ["auto", "auto"]; // quando a mesa para para cada pessoa (parada.js)
    this.ate = [null, null];       // "passar até…" pedido por cada uma
    this.dropsSozinho = [false, false]; // repetir a última escolha de DROPs sem perguntar
    this.ultimosDrops = [null, null];   // cores escolhidas por cada um da última vez
    this.perguntarDrops = false;        // depois de Desfazer, pergunta: quem voltou quer escolher
    this.timer = null;             // a jogada do bot ou, no online, um passe automático à espera
    this.arquivo = null;
    this.mexida = Date.now();
    this.bot = modo === "bot" ? criarAprendiz(carregarPesos(), { semente: semente + 7, variacao: gerente.variacaoBot }) : null;
    this.juntar(() => this.seguir());
    this.desde = 1; // a primeira mensagem conta desde o começo (decks embaralhados)
  }

  /** Resposta para um jogador: só a visão dele, nunca o estado completo. */
  resposta(j) {
    const s = this.s, atributos = {}, visao = visaoDe(s, j), jogadas = jogadasLegais(s, j);
    visao.eventos = visao.eventos.filter((e) => e.n >= this.desde);
    for (const p of s.jogadores) for (const i of p.anexos) atributos[i] = atributo(s, i);
    return {
      id: this.id, modo: this.modo, jogador: j, versao: this.versao, vez: vezDe(s), pessoas: this.pessoas,
      visao, jogadas, atributos,
      podeDesfazer: this.modo === "bot" && !s.fim && this.desfazer.length > 0,
      passando: this.ate[j]?.tipo ?? null,
      ultimosDrops: this.ultimosDrops[j],
      pagarSozinho: this.pagarSozinho(j, jogadas),
      gravada: this.arquivo ? this.arquivo.split(/[\\/]/).pop() : null,
    };
  }

  conferirJogador(j) {
    if (j !== 0 && j !== 1) throw new ErroMesa(400, "Jogador deve ser 0 ou 1.");
    if (!this.pessoas[j]) throw new ErroMesa(403, "Esse lado é do bot.");
  }

  jogar(j, versao, jogada) {
    this.conferirJogador(j);
    if (versao !== this.versao) throw new ErroMesa(409, `Versão antiga (${versao}); a atual é ${this.versao}.`);
    let legal = jogadasLegais(this.s, j).find((a) => mesma(a, jogada));
    if (!legal) throw new ErroMesa(409, "Essa jogada não está entre as jogadas legais agora.");
    if (!jogada.pagamento && legal.pagamento) { const { pagamento, ...semCores } = legal; legal = semCores; } // quem não escolheu deixa o motor escolher
    if (this.modo === "bot") this.desfazer.push(this.ponto());
    this.juntar(() => { this.executar(j, legal); this.seguir(); });
    return this.resposta(j);
  }

  voltar(j) {
    this.conferirJogador(j);
    if (this.modo !== "bot") throw new ErroMesa(400, "Desfazer só vale contra o bot.");
    if (this.s.fim) throw new ErroMesa(409, "A partida já terminou.");
    const ultimo = this.desfazer.pop();
    if (!ultimo) throw new ErroMesa(409, "Nada para desfazer.");
    clearTimeout(this.timer); this.timer = null;
    this.s = ultimo.s;
    this.ultimosDrops = ultimo.ultimosDrops ?? [null, null];
    this.perguntarDrops = true;
    this.ate = [null, null];
    this.registro.acoes.length = ultimo.acoes;
    this.juntar(() => { this.mudou(); this.seguir(); });
    return this.resposta(j);
  }

  /** { quantidade: cores } que o motor usaria em cada custo com mais de um jeito de pagar. */
  pagarSozinho(j, jogadas) {
    const custos = new Set(jogadas.filter((a) => a.pagamento).map((a) => Object.values(a.pagamento).reduce((x, y) => x + y, 0)));
    return Object.fromEntries([...custos].map((n) => [n, pagamentoAutomatico(this.s, j, n)]));
  }

  /** O que Desfazer precisa para voltar a este ponto. */
  ponto() { return { s: this.s, acoes: this.registro.acoes.length, ultimosDrops: this.ultimosDrops }; }

  executar(j, jogada) {
    if (this.s.pendente?.tipo === "drops") this.ultimosDrops = this.ultimosDrops.map((x, k) => (k === j ? this.s.pendente.opcoes[jogada.opcao].cores : x));
    this.perguntarDrops = false;
    clearTimeout(this.timer); this.timer = null; // quem decidiu antes do passe automático dispensa a espera
    this.s = aplicar(this.s, j, jogada);
    anotar(this.registro, j, jogada);
    if (this.s.fim) this.gravar();
    this.mudou();
  }

  /**
   * Uma decisão e os passes automáticos que vêm atrás dela viram um aviso só, com todos os eventos.
   * Avisar a cada passe mostraria estados que ninguém chega a decidir.
   */
  juntar(fazer) {
    const versao = this.versao, desde = this.desde;
    this.desde = this.s.proximoEvento;
    this.juntando = true;
    try { fazer(); } finally {
      this.juntando = false;
      if (this.versao !== versao) this.avisar();
      else this.desde = desde; // nada aconteceu: quem se ligar agora ainda recebe os últimos eventos
    }
  }

  mudou() {
    this.versao++;
    this.mexida = Date.now();
    if (!this.juntando) this.avisar();
  }

  avisar() {
    for (const avisar of this.espera) avisar();
    this.espera.clear();
    for (const ouvir of this.ouvintes) ouvir(this);
  }

  /**
   * Fim decidido fora das regras do jogo: abandono (caiu e não voltou), tempo (relógio da sala) ou desistência.
   * Não é regra do motor; é a mesa que encerra.
   */
  encerrar(perdedor, motivo) {
    if (this.s.fim) return;
    clearTimeout(this.timer); this.timer = null;
    const vencedor = 1 - perdedor;
    this.desde = this.s.proximoEvento;
    this.s = { ...this.s, fim: { vencedor, motivo }, historico: [...this.s.historico, `Jogador ${perdedor + 1} perde: ${{ tempo: "acabou o tempo", desistencia: "desistiu" }[motivo] ?? "não voltou à partida"}.`], eventos: [...this.s.eventos] };
    evento(this.s, "fim", { vencedor });
    this.gravar();
    this.mudou();
  }

  desistir(j) {
    this.conferirJogador(j);
    this.encerrar(j, "desistencia");
  }

  /** Troca o modo de parada. No mesmo aparelho vale para os dois lados. */
  parar(j, modo) {
    this.conferirJogador(j);
    if (!MODOS.includes(modo)) throw new ErroMesa(400, "Modo de parada desconhecido.");
    this.modos = this.modos.map((m, k) => (k === j || this.modo === "local" ? modo : m));
    this.retomar();
  }

  /** Vale a partir da próxima escolha: ligar no meio de uma não responde por quem está olhando para ela. */
  repetirDrops(j, ligado) {
    this.conferirJogador(j);
    this.dropsSozinho = this.dropsSozinho.map((x, k) => (k === j || this.modo === "local" ? ligado : x));
  }

  /** Escolha que a mesa pode responder pela pessoa: ordem de gatilhos iguais e, se ela quis, os DROPs de sempre. */
  respostaPronta(j) {
    const pend = this.s.pendente;
    if (pend?.tipo === "ordemGatilhos" && !ordemImporta(this.s)) return { tipo: "escolher", opcao: 0 };
    if (pend?.tipo !== "drops" || !this.dropsSozinho[j] || this.perguntarDrops) return null;
    const opcao = mesmosDrops(pend.opcoes, this.ultimosDrops[j]);
    return opcao < 0 ? null : { tipo: "escolher", opcao };
  }

  /** "Passar até…": `tipo` é "resposta", "turno" ou null (cancela). `versao` é a que a pessoa estava vendo. */
  passarAte(j, tipo, versao) {
    this.conferirJogador(j);
    if (tipo !== null && !ATES.includes(tipo)) throw new ErroMesa(400, "Pedido de passar desconhecido.");
    if (this.s.fim) return;
    const v0 = this.versao, antes = this.ponto(), viu = versao === v0;
    this.ate[j] = tipo && novoAte(tipo, this.s, j, viu);
    const jogadas = viu && tipo && vezDe(this.s) === j ? jogadasLegais(this.s, j) : [], passar = jogadas.find((a) => a.tipo === "passar");
    if (this.modo === "bot") this.desfazer.push(antes);
    // O primeiro passe é um clique da pessoa: sai na hora, sem a espera do online.
    if (passar) this.juntar(() => { this.executar(j, passar); this.seguir(); });
    else this.retomar();
    if (this.versao === v0) { if (this.modo === "bot") this.desfazer.pop(); this.avisar(); }
  }

  /** O jeito de parar mudou: refaz a decisão de quem está com a vez. A jogada do bot, se agendada, continua. */
  retomar() {
    if (this.modo !== "bot") { clearTimeout(this.timer); this.timer = null; }
    this.juntar(() => this.seguir());
  }

  /** Passa por quem não quer parar (parada.js); no modo bot, agenda a jogada do bot. */
  seguir() {
    for (let guarda = 0; guarda < 100000; guarda++) {
      this.ate = this.ate.map((a, k) => (ateVale(a, this.s, k) ? a : null));
      const j = vezDe(this.s);
      if (j === null || this.timer) return;
      const jogadas = jogadasLegais(this.s, j);
      if (this.pessoas[j]) {
        const pronta = this.respostaPronta(j);
        if (pronta) { this.executar(j, pronta); continue; }
        const { passa, ate } = decidir({ modo: this.modos[j], ate: this.ate[j] }, this.s, j, jogadas);
        this.ate[j] = ate;
        if (!passa) return;
        const passar = jogadas.find((a) => a.tipo === "passar"), [min, max] = this.g.atrasoPasse;
        if (this.modo !== "online" || !max) { this.executar(j, passar); continue; }
        // Passar na hora contaria ao oponente que esta pessoa não tem Reação: espera um tempo sorteado (fora do sorteio da partida).
        this.timer = setTimeout(() => { this.timer = null; this.juntar(() => { this.executar(j, passar); this.seguir(); }); }, min + Math.random() * (max - min));
        return;
      }
      if (jogadas.length === 1) { this.executar(j, jogadas[0]); continue; }
      this.timer = setTimeout(() => {
        this.timer = null;
        this.juntar(() => {
          try { this.executar(j, this.bot(jogadas, this.s, j)); }
          catch (e) { console.error(`Partida ${this.id}: erro na jogada do bot`, e); return; }
          this.seguir();
        });
      }, this.g.atrasoBot / (this.botRapido ? 4 : 1));
      return;
    }
    throw new Error("A partida não sai do lugar.");
  }

  /** Espera até a versão mudar (ou o tempo acabar). */
  aguardar(versao, ms) {
    if (versao !== this.versao) return Promise.resolve();
    return new Promise((ok) => {
      const fim = () => { clearTimeout(t); this.espera.delete(fim); ok(); };
      const t = setTimeout(fim, ms);
      this.espera.add(fim);
    });
  }

  gravar() {
    const pasta = this.g.pastaPartidas;
    mkdirSync(pasta, { recursive: true });
    const base = carimbo();
    let nome = `${base}.json`;
    for (let k = 2; existsSync(join(pasta, nome)); k++) nome = `${base}-${k}.json`;
    this.arquivo = join(pasta, nome);
    writeFileSync(this.arquivo, JSON.stringify(encerrar(this.registro, this.s)));
  }

  encerrarTimers() { clearTimeout(this.timer); this.timer = null; for (const f of this.espera) f(); }
}

export class Gerente {
  constructor({ atrasoBot = 800, atrasoPasse = [600, 1800], pastaPartidas = PASTA_PARTIDAS, variacaoBot = 0.3, horasGuardar = 6 } = {}) {
    Object.assign(this, { atrasoBot, atrasoPasse, pastaPartidas, variacaoBot, horasGuardar });
    this.partidas = new Map();
    this.limpeza = setInterval(() => this.limpar(), 10 * 60 * 1000);
    this.limpeza.unref?.();
  }

  /** Deck de sim/decks.js (pelo nome) ou importado ({ alterEgoId, mainDeck, dropPile? }). */
  resolverDeck(d) {
    if (typeof d !== "string") {
      if (!d?.alterEgoId || !d.mainDeck || typeof d.mainDeck !== "object") throw new ErroMesa(400, "Deck inválido.");
      return { alterEgoId: String(d.alterEgoId), mainDeck: d.mainDeck, ...(d.dropPile ? { dropPile: d.dropPile } : {}) };
    }
    const achado = decksDisponiveis().find((x) => x.chave === d);
    if (!achado) throw new ErroMesa(400, `Deck desconhecido: ${d}.`);
    return achado.deck;
  }

  /** modo: "bot", "local" (duas pessoas no mesmo aparelho) ou "online" (salas, servidor/salas.js). */
  criar({ modo, decks, semente, pessoa = 0 } = {}) {
    if (!["bot", "local", "online"].includes(modo)) throw new ErroMesa(400, 'modo deve ser "bot" ou "local".');
    if (!Array.isArray(decks) || decks.length !== 2) throw new ErroMesa(400, "Envie dois decks.");
    if (pessoa !== 0 && pessoa !== 1) throw new ErroMesa(400, "pessoa deve ser 0 ou 1.");
    const resolvidos = decks.map((d) => this.resolverDeck(d));
    const sem = semente === undefined || semente === null || semente === "" ? Math.floor(Math.random() * 2 ** 31) : Number(semente);
    if (!Number.isInteger(sem) || sem < 0) throw new ErroMesa(400, "Semente deve ser um inteiro positivo.");
    let p;
    try { p = new Partida(this, { modo, decks: resolvidos, semente: sem, pessoa }); }
    catch (e) { if (e instanceof ErroMesa) throw e; throw new ErroMesa(400, e.message); }
    this.partidas.set(p.id, p);
    return p;
  }

  pegar(id) {
    const p = this.partidas.get(id);
    if (!p) throw new ErroMesa(404, "Partida não encontrada. O servidor pode ter sido reiniciado.");
    return p;
  }

  limpar() {
    const limite = Date.now() - this.horasGuardar * 3600 * 1000;
    for (const [id, p] of this.partidas) if (p.mexida < limite) { p.encerrarTimers(); this.partidas.delete(id); }
  }

  fechar() { clearInterval(this.limpeza); for (const p of this.partidas.values()) p.encerrarTimers(); }
}
