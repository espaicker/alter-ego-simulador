/**
 * WebSocket da mesa (biblioteca ws). A cada mudança, cada jogador recebe só a visão dele.
 *   /ws?sala=CODIGO&token=TOKEN        partida online
 *   /ws?partida=ID&jogador=0           partida local ou contra o bot
 * Mensagens do cliente: { tipo: "jogada", versao, jogada } e { tipo: "desfazer" } (na sala online, é um pedido ao oponente) e { tipo: "desistir" }
 * e { tipo: "tapete", nome } (só na sala online; nome da galeria ou null)
 * e { tipo: "parada", modo } e { tipo: "passarAte", ate, versao } (servidor/parada.js)
 * e { tipo: "dropsSozinho", ligado }: repetir a última escolha de DROPs sem perguntar
 * e { tipo: "responderDesfazer", aceita } e { tipo: "frase", nome } (só na sala online)
 * e { tipo: "revanche", quer } (só na sala online, depois do fim)
 * e { tipo: "ritmoBot", rapido } (só contra o bot).
 * Mensagens do servidor: { tipo: "estado", dados, sala? }, { tipo: "erro", mensagem } e { tipo: "frase", de, nome }.
 */
import { WebSocketServer } from "ws";
import { ErroMesa } from "./partidas.js";

const enviar = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };

export function ligarTempoReal(server, app) {
  const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 16 * 1024 });

  // Conexão que parou de responder é fechada (o navegador fechou sem avisar, a rede caiu).
  const batida = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.vivo === false) { ws.terminate(); continue; }
      ws.vivo = false;
      ws.ping();
    }
  }, 30000);
  batida.unref?.();
  wss.on("close", () => clearInterval(batida));

  wss.on("connection", (ws, req) => {
    ws.vivo = true;
    ws.on("pong", () => { ws.vivo = true; });
    const q = new URL(req.url, "http://x").searchParams;
    let alvo;
    try { alvo = q.has("sala") ? ligarSala(app, ws, q) : ligarPartida(app, ws, q); }
    catch (e) {
      enviar(ws, { tipo: "erro", mensagem: e.message, status: e.status ?? 500 });
      ws.close(4000 + (e.status === 404 ? 4 : e.status === 403 ? 3 : 0), e.message.slice(0, 100));
      return;
    }

    let recentes = 0;
    const zerar = setInterval(() => { recentes = 0; }, 1000);
    zerar.unref?.();
    ws.on("message", (bruto) => {
      if (++recentes > app.salas.opcoes.mensagensPorSegundo) return enviar(ws, { tipo: "erro", mensagem: "Muitas mensagens seguidas. Espere um instante." });
      let msg;
      try { msg = JSON.parse(bruto); } catch { return enviar(ws, { tipo: "erro", mensagem: "Mensagem inválida." }); }
      try {
        if (msg?.tipo === "jogada") alvo.jogar(msg.versao, msg.jogada ?? {});
        else if (msg?.tipo === "desfazer") alvo.desfazer();
        else if (msg?.tipo === "desistir") alvo.desistir();
        else if (msg?.tipo === "parada") alvo.parar(msg.modo);
        else if (msg?.tipo === "passarAte") alvo.passarAte(msg.ate, msg.versao);
        else if (msg?.tipo === "dropsSozinho") alvo.repetirDrops(msg.ligado === true);
        else if (msg?.tipo === "tapete" && alvo.tapete) alvo.tapete(msg.nome);
        else if (msg?.tipo === "responderDesfazer" && alvo.responderDesfazer) alvo.responderDesfazer(msg.aceita === true);
        else if (msg?.tipo === "frase" && alvo.dizer) alvo.dizer(msg.nome);
        else if (msg?.tipo === "revanche" && alvo.revanche) alvo.revanche(msg.quer === true);
        else if (msg?.tipo === "ritmoBot" && alvo.ritmoBot) alvo.ritmoBot(msg.rapido === true);
        else throw new ErroMesa(400, "Tipo de mensagem desconhecido.");
      } catch (e) {
        if (!(e instanceof ErroMesa)) console.error(e);
        enviar(ws, { tipo: "erro", mensagem: e.message, status: e.status ?? 500 });
        alvo.reenviar(); // devolve o estado atual, para a tela se acertar
      }
    });
    ws.on("close", () => { clearInterval(zerar); alvo.sair(); });
  });

  return wss;
}

function ligarSala(app, ws, q) {
  const sala = app.salas.pegar(q.get("sala"));
  const j = sala.jogadorDo(q.get("token"));
  sala.conectar(j, ws);
  return {
    jogar: (versao, jogada) => sala.jogar(j, versao, jogada),
    desistir: () => sala.desistir(j),
    parar: (modo) => sala.parar(j, modo),
    repetirDrops: (ligado) => sala.repetirDrops(j, ligado),
    passarAte: (ate, versao) => sala.passarAte(j, ate, versao),
    tapete: (nome) => sala.trocarTapete(j, nome),
    revanche: (quer) => sala.pedirRevanche(j, quer),
    desfazer: () => sala.pedirDesfazer(j),
    responderDesfazer: (aceita) => sala.responderDesfazer(j, aceita),
    dizer: (nome) => sala.dizer(j, nome),
    reenviar: () => enviar(ws, sala.mensagem(j)),
    sair: () => sala.desconectar(j, ws),
  };
}

function ligarPartida(app, ws, q) {
  const p = app.gerente.pegar(q.get("partida"));
  if (p.modo === "online") throw new ErroMesa(403, "Partida online: entre pela sala.");
  const j = q.get("jogador") === null ? NaN : Number(q.get("jogador"));
  p.conferirJogador(j);
  const ouvir = () => enviar(ws, { tipo: "estado", dados: p.resposta(j) });
  p.ouvintes.add(ouvir);
  ouvir();
  return {
    jogar: (versao, jogada) => p.jogar(j, versao, jogada),
    desistir: () => p.desistir(j),
    parar: (modo) => p.parar(j, modo),
    repetirDrops: (ligado) => p.repetirDrops(j, ligado),
    passarAte: (ate, versao) => p.passarAte(j, ate, versao),
    desfazer: () => p.voltar(j),
    ritmoBot: (rapido) => { p.botRapido = rapido; },
    reenviar: ouvir,
    sair: () => p.ouvintes.delete(ouvir),
  };
}
