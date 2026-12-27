/**
 * Salas online por código. Quem cria recebe um código de 6 letras e um token secreto; quem entra pelo
 * link recebe outro token. O token fica no navegador e serve para reconectar. Sem conta, por enquanto.
 * Nada aqui decide regra do jogo: a partida é a mesma de partidas.js (modo "online").
 */
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { ErroMesa, vezDe } from "./partidas.js";

const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // sem I e O, para não confundir com 1 e 0
const novoCodigo = () => Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
const novoToken = () => randomBytes(24).toString("base64url");
const mesmoToken = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
};

export const PADRAO_SALAS = {
  salasPorEndereco: 5,          // salas abertas ao mesmo tempo por endereço
  minutosParada: 60,            // sala sem movimento por esse tempo é apagada
  minutosReconexao: 2,          // quem cai e não volta nesse tempo perde
  relogiosPermitidos: [0, 5, 10, 15, 20, 30], // minutos por jogador; 0 = sem relógio
  frases: 3, segundosFrases: 10, // cada pessoa manda no máximo 3 frases rápidas a cada 10 s
  mensagensPorSegundo: 20,      // por conexão; acima disso a mensagem é recusada
};

class Sala {
  constructor(salas, { codigo, deck, relogio, endereco }) {
    Object.assign(this, { salas, codigo, endereco });
    this.decks = [deck, null];
    this.tokens = [novoToken(), null];
    this.partida = null;
    this.conexoes = [new Set(), new Set()];
    this.tapetes = [null, null];          // nome do tapete da galeria de cada lado; só enfeite
    this.prazoVolta = [null, null];       // quando quem caiu perde (ms)
    this.timerVolta = [null, null];
    this.minutos = relogio;
    this.relogio = null;
    this.zerarRelogio();
    this.revanche = [false, false];       // quem já pediu outra partida depois do fim
    this.pedido = null;                   // desfazer: { de, ultima, estado: "aberto" | "recusado" }
    this.frases = [[], []];               // horários das últimas frases de cada lado
    this.mexida = Date.now();
  }

  zerarRelogio() {
    if (this.relogio) clearTimeout(this.relogio.timer);
    const ms = this.minutos * 60000;
    this.relogio = ms ? { restante: [ms, ms], de: null, desde: 0, timer: null } : null;
  }

  /** Jogador (0 ou 1) dono do token, ou erro. */
  jogadorDo(token) {
    const j = this.tokens.findIndex((t) => t && mesmoToken(t, token));
    if (j < 0) throw new ErroMesa(403, "Token inválido para esta sala.");
    return j;
  }

  entrar(deck) {
    if (this.tokens[1]) throw new ErroMesa(409, "A sala já tem dois jogadores.");
    this.decks[1] = deck;
    this.tokens[1] = novoToken();
    try { this.comecar(); }
    catch (e) { this.decks[1] = null; this.tokens[1] = null; throw e; }
    return 1;
  }

  comecar() {
    this.partida = this.salas.gerente.criar({ modo: "online", decks: this.decks, semente: randomInt(2 ** 31) });
    this.partida.ouvintes.add(() => this.mudou());
    this.mudou();
  }

  /** Pede (ou retira o pedido de) outra partida com os mesmos decks. Começa quando os dois pediram. */
  pedirRevanche(j, quer) {
    if (!this.partida?.s.fim) throw new ErroMesa(409, "A partida ainda não terminou.");
    if (quer && !this.conexoes[1 - j].size) throw new ErroMesa(409, "O oponente saiu da sala.");
    this.revanche[j] = quer;
    if (!this.revanche.every(Boolean)) { this.mexida = Date.now(); this.enviarTodos(); return; }
    this.revanche = [false, false];
    this.zerarRelogio();
    this.comecar();
  }

  /** A cada mudança da partida: acerta o relógio e avisa as conexões. */
  mudou() {
    this.mexida = Date.now();
    // Alguém jogou ou a partida acabou: o pedido de desfazer perdeu o sentido.
    if (this.pedido && (this.partida.ultima !== this.pedido.ultima || this.partida.s.fim)) this.pedido = null;
    this.acertarRelogio();
    this.enviarTodos();
  }

  acertarRelogio() {
    const r = this.relogio, s = this.partida?.s;
    if (!r || !s) return;
    const agora = Date.now();
    if (r.de !== null) r.restante[r.de] = Math.max(0, r.restante[r.de] - (agora - r.desde));
    clearTimeout(r.timer); r.timer = null;
    r.de = s.fim ? null : vezDe(s);
    r.desde = agora;
    if (r.de === null) return;
    const j = r.de;
    if (r.restante[j] <= 0) { setImmediate(() => this.partida.encerrar(j, "tempo")); return; }
    r.timer = setTimeout(() => { r.restante[j] = 0; r.de = null; this.partida.encerrar(j, "tempo"); }, r.restante[j]);
    r.timer.unref?.();
  }

  /** O que o jogador j recebe: a visão dele da partida e o estado público da sala. */
  mensagem(j) {
    const conectados = this.conexoes.map((c) => c.size > 0);
    const sala = { codigo: this.codigo, jogador: j, completa: !!this.tokens[1], conectados, prazoVolta: this.prazoVolta, tapetes: this.tapetes, revanche: this.revanche, desfazer: this.pedidoPublico(), agora: Date.now() };
    if (this.relogio) {
      const r = this.relogio, restante = [...r.restante];
      if (r.de !== null) restante[r.de] = Math.max(0, restante[r.de] - (Date.now() - r.desde));
      sala.relogio = { restante, correndo: r.de };
    }
    return { tipo: "estado", sala, dados: this.partida ? this.partida.resposta(j) : null };
  }

  /** `linha` = posição, no histórico, da linha da jogada que volta (null quando ela não deixou linha). */
  pedidoPublico() {
    if (!this.pedido) return null;
    const { de, estado, ultima } = this.pedido, linha = ultima.s.historico.length;
    return { de, estado, linha: / joga | usa a habilidade de | declara combate/.test(this.partida.s.historico[linha] ?? "") ? linha : null };
  }

  pedirDesfazer(j) {
    if (!this.partida?.podePedir(j)) throw new ErroMesa(409, "Só dá para desfazer a sua última jogada, e só se nada foi revelado depois.");
    if (!this.conexoes[1 - j].size) throw new ErroMesa(409, "O oponente está fora da mesa.");
    if (this.pedido?.estado === "aberto") return;
    this.pedido = { de: j, ultima: this.partida.ultima, estado: "aberto" };
    this.partida.segurar(true);
    this.mudou();
  }

  /** O oponente aceita ou recusa; quem pediu só pode retirar o pedido. Recusado ou retirado, não dá para pedir de novo a mesma jogada. */
  responderDesfazer(j, aceita) {
    const p = this.pedido;
    if (p?.estado !== "aberto") throw new ErroMesa(409, "Não há pedido de desfazer aberto.");
    if (aceita && j === p.de) throw new ErroMesa(403, "Quem responde é o oponente.");
    if (aceita) { this.pedido = null; this.partida.desfazerUltima(); return; }
    p.ultima.negada = true;
    if (j === p.de) this.pedido = null; else p.estado = "recusado";
    this.mudou();
    this.partida.segurar(false);
  }

  /** Frase rápida: só o nome passa, como no tapete. O texto é da tela, que ignora nome desconhecido. */
  dizer(j, nome) {
    if (!this.partida) throw new ErroMesa(409, "A partida ainda não começou.");
    if (typeof nome !== "string" || !/^[a-z]{1,20}$/.test(nome)) throw new ErroMesa(400, "Frase desconhecida.");
    const agora = Date.now(), { frases, segundosFrases } = this.salas.opcoes;
    this.frases[j] = this.frases[j].filter((t) => agora - t < segundosFrases * 1000);
    if (this.frases[j].length >= frases) throw new ErroMesa(429, "Muitas frases seguidas. Espere um pouco.");
    this.frases[j].push(agora);
    const texto = JSON.stringify({ tipo: "frase", de: j, nome });
    for (const lista of this.conexoes) for (const ws of lista) if (ws.readyState === 1) ws.send(texto);
  }

  enviarTodos() {
    this.conexoes.forEach((lista, j) => {
      if (!lista.size) return;
      const texto = JSON.stringify(this.mensagem(j));
      for (const ws of lista) if (ws.readyState === 1) ws.send(texto);
    });
  }

  conectar(j, ws) {
    this.conexoes[j].add(ws);
    clearTimeout(this.timerVolta[j]); this.timerVolta[j] = null; this.prazoVolta[j] = null;
    this.mexida = Date.now();
    this.enviarTodos();
  }

  desconectar(j, ws) {
    this.conexoes[j].delete(ws);
    if (this.conexoes[j].size) return;
    this.revanche[j] = false; // quem saiu não está mais esperando
    if (this.pedido?.estado === "aberto") { this.pedido = null; this.partida.segurar(false); }
    // Caiu. Com a partida em andamento, espera alguns minutos antes de dar a derrota.
    if (this.partida && !this.partida.s.fim) {
      const ms = this.salas.opcoes.minutosReconexao * 60000;
      this.prazoVolta[j] = Date.now() + ms;
      this.timerVolta[j] = setTimeout(() => { this.prazoVolta[j] = null; this.partida.encerrar(j, "abandono"); }, ms);
      this.timerVolta[j].unref?.();
    }
    this.enviarTodos();
  }

  jogar(j, versao, jogada) {
    if (!this.partida) throw new ErroMesa(409, "A partida começa quando o oponente entrar.");
    this.partida.jogar(j, versao, jogada); // valida versão e legalidade; o aviso sai por mudou()
  }

  parar(j, modo) { this.partida?.parar(j, modo); }
  repetirDrops(j, ligado) { this.partida?.repetirDrops(j, ligado); }
  passarAte(j, ate, versao) { this.partida?.passarAte(j, ate, versao); }

  /** Só o nome passa. Quem sabe quais tapetes existem é a tela, que ignora nome desconhecido. */
  trocarTapete(j, nome) {
    if (nome !== null && !(typeof nome === "string" && /^[a-z]{1,20}$/.test(nome))) throw new ErroMesa(400, "Nome de tapete inválido.");
    if (this.tapetes[j] === nome) return;
    this.tapetes[j] = nome;
    this.enviarTodos();
  }

  desistir(j) {
    if (!this.partida) throw new ErroMesa(409, "A partida ainda não começou.");
    this.partida.desistir(j);
  }

  fechar() {
    this.timerVolta.forEach((t) => clearTimeout(t));
    if (this.relogio) clearTimeout(this.relogio.timer);
    this.partida?.encerrarTimers();
    for (const lista of this.conexoes) for (const ws of lista) ws.close(4000, "Sala encerrada");
  }
}

export class Salas {
  constructor(gerente, opcoes = {}) {
    this.gerente = gerente;
    this.opcoes = { ...PADRAO_SALAS, ...opcoes };
    this.salas = new Map();
    this.limpeza = setInterval(() => this.limpar(), 5 * 60 * 1000);
    this.limpeza.unref?.();
  }

  criar({ deck, relogio = 0, endereco = "?" } = {}) {
    const abertas = [...this.salas.values()].filter((x) => x.endereco === endereco && !x.partida?.s.fim).length;
    if (abertas >= this.opcoes.salasPorEndereco) throw new ErroMesa(429, `Limite de ${this.opcoes.salasPorEndereco} salas abertas por endereço. Termine ou espere uma sala expirar.`);
    const minutos = Number(relogio) || 0;
    if (!this.opcoes.relogiosPermitidos.includes(minutos)) throw new ErroMesa(400, `Relógio deve ser um destes: ${this.opcoes.relogiosPermitidos.join(", ")} minutos.`);
    const resolvido = this.gerente.resolverDeck(deck);
    let codigo;
    do codigo = novoCodigo(); while (this.salas.has(codigo));
    const sala = new Sala(this, { codigo, deck: resolvido, relogio: minutos, endereco });
    this.salas.set(codigo, sala);
    return { codigo, token: sala.tokens[0], jogador: 0 };
  }

  pegar(codigo) {
    const sala = this.salas.get(String(codigo ?? "").toUpperCase());
    if (!sala) throw new ErroMesa(404, "Sala não encontrada. Ela pode ter expirado.");
    return sala;
  }

  entrar(codigo, { deck } = {}) {
    const sala = this.pegar(codigo);
    const j = sala.entrar(this.gerente.resolverDeck(deck));
    return { codigo: sala.codigo, token: sala.tokens[j], jogador: j };
  }

  /** Informação pública da sala, para a tela de entrada. */
  publico(codigo) {
    const sala = this.pegar(codigo);
    return {
      codigo: sala.codigo, completa: !!sala.tokens[1], alterEgo: sala.decks[0].alterEgoId,
      relogio: sala.minutos,
    };
  }

  limpar() {
    const limite = Date.now() - this.opcoes.minutosParada * 60000;
    for (const [codigo, sala] of this.salas) if (sala.mexida < limite) { sala.fechar(); this.salas.delete(codigo); }
  }

  fechar() { clearInterval(this.limpeza); for (const sala of this.salas.values()) sala.fechar(); }
}
