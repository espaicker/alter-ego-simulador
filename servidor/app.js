/**
 * Rotas da mesa. O cliente nunca recebe o estado completo, só `visaoDe`.
 *   GET  /decks                         decks que podem ser escolhidos
 *   POST /decks/importar                { texto } do botão Exportar do site → { deck, nome, erros, naoImplementadas }
 *   GET  /cartas                        dados das cartas (texto, custo, atributos)
 *   POST /partidas                      { modo: "bot" | "local", decks: [...], semente?, pessoa?, montagem? }  (montagem: Laboratório, laboratorio.js)
 *   GET  /partidas/:id?jogador=0        { versao, visao, jogadas, ... }; &esperar=versao segura até mudar
 *   POST /partidas/:id/jogada           { jogador, versao, jogada }
 *   POST /partidas/:id/desfazer         { jogador }  (contra o bot e no Laboratório)
 *   POST /partidas/:id/revanche         { jogador }  outra partida com os mesmos decks (não vale online)
 *   POST /partidas/:id/rever            { jogador }  → { id } da revisão (não vale online)
 *   POST /salas/:codigo/rever           { token }    → { id }
 *   POST /revisoes                      { registro } (arquivo de partidas/) → { id }
 *   GET  /revisoes/:id                  { quem, bot, turnos }
 *   GET  /revisoes/:id/:passo           ?jogador=0&aberta=1  o quadro, no formato da mesa
 *   POST /salas                         { deck, relogio? } → { codigo, token, jogador: 0 }
 *   GET  /salas/:codigo                 dados públicos da sala (para a tela de entrada)
 *   POST /salas/:codigo/entrar          { deck } → { codigo, token, jogador: 1 }
 * O acompanhamento da partida é por WebSocket: servidor/tempo-real.js.
 */
import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CARTAS, implementada } from "../engine/cartas.js";
import { importarDeck } from "../engine/importar.js";
import { Gerente, ErroMesa, decksDisponiveis } from "./partidas.js";
import { zonaEmJogo } from "./laboratorio.js";
import { Revisoes } from "./rever.js";
import { Salas } from "./salas.js";

const raiz = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

export function criarApp(opcoes = {}) {
  const gerente = new Gerente(opcoes);
  const salas = new Salas(gerente, opcoes.salas);
  const revisoes = new Revisoes(opcoes.revisoes);
  const app = express();
  app.set("trust proxy", 1); // atrás do proxy do Render, req.ip é o endereço de quem acessa
  app.use(express.json({ limit: "200kb" }));

  const rota = (f) => async (req, res) => {
    try { res.json(await f(req, res)); }
    catch (e) {
      const status = e instanceof ErroMesa ? e.status : 500;
      if (status === 500) console.error(e);
      res.status(status).json({ erro: e.message });
    }
  };
  const jogadorDe = (x) => (x === undefined || x === "" ? NaN : Number(x));

  app.get("/decks", rota(() => decksDisponiveis().map(({ chave, deck }) => ({
    chave, alterEgo: deck.alterEgoId, nome: deck.nome ?? CARTAS.get(deck.alterEgoId).name,
    cartas: Object.values(deck.mainDeck).reduce((a, b) => a + b, 0), drops: deck.dropPile ?? null,
  }))));

  app.post("/decks/importar", rota((req) => {
    const r = importarDeck(req.body?.texto);
    if (r.erros.length) throw new ErroMesa(400, r.erros.join(" "));
    if (r.naoImplementadas.length) throw new ErroMesa(400, `Este deck tem cartas ainda não implementadas: ${r.naoImplementadas.map((c) => c.nome).join(", ")}.`);
    return { ...r, nome: CARTAS.get(r.deck.alterEgoId).name, cartas: Object.values(r.deck.mainDeck).reduce((a, b) => a + b, 0) };
  }));

  app.get("/cartas", rota(() => [...CARTAS.values()].map((c) => ({ ...c, implementada: implementada(c.id), emJogo: !!zonaEmJogo(c) }))));

  app.post("/partidas", rota((req) => {
    const p = gerente.criar(req.body ?? {});
    return p.resposta(p.pessoas.indexOf(true));
  }));

  app.get("/partidas/:id", rota(async (req) => {
    const p = gerente.pegar(req.params.id), j = jogadorDe(req.query.jogador);
    p.conferirJogador(j);
    if (req.query.esperar !== undefined) await p.aguardar(Number(req.query.esperar), Math.min(Number(req.query.ms) || 25000, 25000));
    return p.resposta(j);
  }));

  app.post("/partidas/:id/jogada", rota((req) => {
    const { jogador, versao, jogada } = req.body ?? {};
    return gerente.pegar(req.params.id).jogar(jogadorDe(jogador), versao, jogada ?? {});
  }));

  app.post("/partidas/:id/desfazer", rota((req) => gerente.pegar(req.params.id).voltar(jogadorDe(req.body?.jogador))));

  app.post("/partidas/:id/revanche", rota((req) => {
    const p = gerente.revanche(req.params.id, jogadorDe(req.body?.jogador));
    return p.resposta(p.pessoas.indexOf(true));
  }));

  /** Só partida terminada: a revisão mostra as duas mãos. */
  const rever = (p, quem) => {
    if (!p?.s.fim) throw new ErroMesa(409, "A partida ainda não terminou.");
    return revisoes.criar(p.registro, quem);
  };
  app.post("/partidas/:id/rever", rota((req) => {
    const p = gerente.pegar(req.params.id), j = jogadorDe(req.body?.jogador);
    if (p.modo === "online") throw new ErroMesa(403, "Partida online: a revisão é pela sala.");
    if (p.montagem) throw new ErroMesa(409, "Partida do Laboratório não é gravada, então não dá para rever.");
    p.conferirJogador(j);
    return rever(p, p.modo === "bot" ? j : null);
  }));
  app.post("/salas/:codigo/rever", rota((req) => {
    const sala = salas.pegar(req.params.codigo);
    return rever(sala.partida, sala.jogadorDo(req.body?.token));
  }));
  app.post("/revisoes", rota((req) => revisoes.criar(req.body?.registro, null)));
  app.get("/revisoes/:id", rota((req) => revisoes.ver(req.params.id)));
  app.get("/revisoes/:id/:passo", rota((req) => revisoes.quadro(req.params.id, Number(req.params.passo), jogadorDe(req.query.jogador), req.query.aberta === "1")));

  app.post("/salas", rota((req) => salas.criar({ deck: req.body?.deck, relogio: req.body?.relogio, endereco: req.ip })));
  app.get("/salas/:codigo", rota((req) => salas.publico(req.params.codigo)));
  app.post("/salas/:codigo/entrar", rota((req) => salas.entrar(req.params.codigo, { deck: req.body?.deck })));

  // Imagens das cartas e a mesa já compilada (npm run mesa).
  app.use("/cards", express.static(raiz("public/cards"), { maxAge: "1d", fallthrough: false }));
  if (existsSync(raiz("web/dist"))) app.use(express.static(raiz("web/dist")));

  app.gerente = gerente;
  app.salas = salas;
  app.fechar = () => { salas.fechar(); revisoes.fechar(); gerente.fechar(); };
  return app;
}
