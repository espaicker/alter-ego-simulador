import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api.js";
import { useConexao } from "./conexao.js";
import { useAtalhos } from "./atalhos.js";
import { Carta, CartaAmpliada } from "./Carta.jsx";
import { JanelaRegistro, LinhaSolta } from "./Registro.jsx";
import { Atalhos, Config, PARADAS, Tecla, useConfig } from "./Config.jsx";
import { mudarConfig } from "./config.js";
import { Escolha } from "./Escolha.jsx";
import { Baloes, MenuFrases, useMudo } from "./Frases.jsx";
import { Fim } from "./Fim.jsx";
import { ControlesRever } from "./Rever.jsx";
import { useRevisao } from "./useRevisao.js";
import { Setas } from "./Setas.jsx";
import { Lado } from "./Lado.jsx";
import { Painel, mmss } from "./Painel.jsx";
import { Voos } from "./Voos.jsx";
import { tocar } from "./sons.js";
import { EscolhaTapete } from "./Tapete.jsx";
import { fundoDe, guardarTapete, lerTapete, nomePublico } from "./tapetes.js";
import { useAnimacao } from "./useAnimacao.js";
import { agruparPagamentos, totalPagamento, CORES, ETAPAS, FASES, aeDe, corDoLado, dadosInst, nomeAlvo, rotuloJogada } from "./textos.js";

/** Relógio da tela: redesenha a cada segundo enquanto ligado (contagens da sala online). */
function useAgora(ligado) {
  const [agora, setAgora] = useState(Date.now());
  useEffect(() => {
    if (!ligado) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ligado]);
  return agora;
}

/** Com menos que isto no relógio de quem decide, o pavio acende. */
const PAVIO = 20000;
/** No celular não há mouse: tocar numa carta abre ela grande, com os botões, em vez de jogar direto. */
const noCelular = () => matchMedia("(hover: none), (max-width: 900px)").matches;

/**
 * endereco = { partida, jogador } (local ou contra o bot), { sala, token } (online) ou { rever } (partida gravada).
 * `irPara(endereco)` abre outra partida ou revisão; `aoSair` volta ao início.
 * A mesa recebe pelo WebSocket só a visão do jogador; nada aqui decide regra.
 */
export default function Mesa({ endereco, cartas, aoSair, irPara }) {
  const online = !!endereco.sala, revendo = !!endereco.rever; // não mudam enquanto a mesa existe (key, em App.jsx)
  const [jog, setJog] = useState(endereco.jogador ?? 0);
  const [ritmoRever, setRitmoRever] = useState(1);
  const { tela, receber, pular, segurar, avancarPasso } = useAnimacao(cartas, endereco.nova, revendo ? ritmoRever : 1);
  const con = (revendo ? useRevisao : useConexao)(online || revendo ? endereco : { partida: endereco.partida, jogador: jog }, receber);
  const { rever } = con;
  useEffect(() => { if (rever) setRitmoRever(rever.velocidade); }, [rever?.velocidade]);
  const dados = tela?.dados, anima = tela?.passo ?? null; // o que está na tela; o servidor pode já estar à frente
  const { sala, erro, setErro, enviando } = con;
  const [folha, setFolha] = useState(null);   // painel com a carta grande e as jogadas dela
  const [foco, setFoco] = useState(null);     // { id, lado }: carta ampliada, do lado oposto ao do mouse (computador)
  const [janela, setJanela] = useState(null); // "registro", "tapete", "ajustes" ou "atalhos"
  const ajustes = useConfig();
  const [ctrl, setCtrl] = useState(false);       // Ctrl preso: Controle total enquanto segura
  const [travado, setTravado] = useState(null);  // turno em que Ctrl+Shift ligou o Controle total
  const atalhos = useAtalhos(setCtrl);
  atalhos.current = null; // só vale com a mesa na tela; preenchido lá embaixo
  const [tapete, setTapete] = useState(lerTapete);
  const tapeteAtual = useRef(tapete); // a imagem demora a abrir: junta com o que mudou nesse meio-tempo
  const mudarTapete = (novo) => { const t = tapeteAtual.current = { ...tapeteAtual.current, ...novo }; setTapete(t); return guardarTapete(t); };
  // Online: o oponente recebe o nome do tapete ao conectar (e reconectar) e a cada troca.
  useEffect(() => { if (online && con.conectado) con.tapete(nomePublico(tapete.tapete)); }, [online, con.conectado, tapete.tapete]);
  const contraBot = dados?.modo === "bot";
  useEffect(() => { if (contraBot && con.conectado) con.ritmoBot(ajustes.bot === "rapido"); }, [contraBot, con.conectado, ajustes.bot]);
  useEffect(() => { if (con.dados && con.conectado) con.dropsSozinho(ajustes.drops); }, [con.dados?.id, con.conectado, jog, ajustes.drops]);
  // Quem para ou passa é o servidor (servidor/parada.js); a mesa só diz como a pessoa quer.
  const turno = con.dados?.visao.turno, controle = ctrl ? "ctrl" : travado !== null && travado === turno ? "turno" : null;
  const parada = controle ? "total" : ajustes.parada, temPartida = !!con.dados;
  useEffect(() => { if (temPartida && con.conectado) con.parada(parada); }, [con.dados?.id, con.conectado, jog, parada]);
  const agora = useAgora(online);
  const mudo = useMudo(endereco.sala), [menuFrases, setMenuFrases] = useState(false);
  useEffect(() => (rever && !anima ? rever.parado() : undefined), [rever?.tocando, rever?.passo, rever?.velocidade, con.dados, !anima]);
  // Revanche na mesma sala: nada da partida anterior continua aberto.
  const idPartida = con.dados?.id;
  useEffect(() => { setFolha(null); setJanela(null); setTravado(null); }, [idPartida]);
  const focar = (id, e) => setFoco(id ? { id, lado: (e?.clientX ?? 0) < innerWidth / 2 ? "dir" : "esq" } : null);
  useEffect(() => setFoco(null), [dados?.versao, !anima]); // a carta sob o mouse pode ter saído do lugar

  useEffect(() => { if (!online && !revendo) history.replaceState(null, "", `#p=${endereco.partida}&j=${jog}`); }, [online, endereco.partida, jog]);

  // Laboratório: a mesma pessoa joga os dois lados, então a mesa vira sozinha para quem decide.
  const virar = dados?.laboratorio && !anima && dados.vez !== null && dados.vez !== jog;
  useEffect(() => { if (virar) { setFolha(null); setJog(dados.vez); } }, [virar]);

  const enviar = (jogada) => { if (anima) return; setFolha(null); if (["passar", "escolher"].includes(jogada.tipo)) tocar("escolher"); con.enviar(jogada); };
  const desfazer = () => { if (anima) return; setFolha(null); con.desfazer(); };

  const ctx = useMemo(() => {
    if (!dados) return null;
    const nome = (j) => (dados.modo === "rever" ? (rever.quem === null ? `Jogador ${j + 1}` : j === rever.quem ? "Você" : rever.bot ? "Bot" : "Oponente")
      : dados.modo === "bot" ? (j === dados.jogador ? "Você" : "Bot")
      : dados.modo === "online" ? (j === dados.jogador ? "Você" : "Oponente") : `Jogador ${j + 1}`);
    return { cartas, v: dados.visao, eu: dados.jogador, nome, atributos: dados.atributos, anima };
  }, [dados, cartas, anima]);

  // Jogadas legais organizadas pelo que se clica.
  const jogadas = useMemo(() => {
    const porCarta = new Map(), porFonte = new Map();
    let passar = null, atacar = null;
    const junta = (m, k, a) => { if (!m.has(k)) m.set(k, []); m.get(k).push(a); };
    for (const a of dados?.jogadas ?? []) {
      if (a.tipo === "jogar") junta(porCarta, a.carta, a);
      else if (a.tipo === "habilidade") junta(porFonte, a.fonte, a);
      else if (a.tipo === "passar") passar = a;
      else if (a.tipo === "atacar") atacar = a;
    }
    return { porCarta, porFonte, passar, atacar };
  }, [dados]);

  if (online && sala && !sala.completa) return <SalaEsperando sala={sala} aoSair={aoSair} conectado={con.conectado} />;
  if (!dados || !ctx || (!online && !revendo && dados.jogador !== jog)) { // nunca mostra a mão de quem acabou de passar o aparelho
    return <div className="carregando">{erro && (con.fatal || !online) ? <ErroCaixa erro={erro} aoSair={aoSair} /> : "Carregando a mesa…"}</div>;
  }

  const v = dados.visao, eu = dados.jogador, rival = 1 - eu, local = dados.modo === "local", lab = !!dados.laboratorio;

  // Duas pessoas no mesmo computador: esconde tudo até o próximo jogador assumir.
  if (local && !lab && !anima && dados.vez !== null && dados.vez !== jog) {
    return (
      <div className="capa">
        <div>
          <p>Vez do</p>
          <h1>Jogador {dados.vez + 1}</h1>
          <p className="dica">Passe o aparelho. Sua mão fica escondida até você tocar no botão.</p>
          <button className="principal grande" onClick={() => { setFolha(null); setJog(dados.vez); }}>
            Sou o Jogador {dados.vez + 1}: mostrar
          </button>
        </div>
      </div>
    );
  }

  const meuPendente = v.pendente && v.pendente.jogador === eu && !v.pendente.aguardando ? v.pendente : null;
  const jogadasDe = (i) => [...(jogadas.porCarta.get(i) ?? []), ...(jogadas.porFonte.get(i) ?? [])];

  /** Pelo teclado (`ler`), sempre abre a carta: um Enter não joga sem querer. */
  const abrir = (i, ler) => {
    const lista = jogadasDe(i);
    if (lista.length === 1 && !ler && !noCelular()) { enviar(lista[0]); return; }
    setFolha({ dados: dadosInst(ctx, i), opcoes: lista });
  };
  const abrirAE = (j) => {
    const lista = j === eu ? [...(jogadas.atacar ? [jogadas.atacar] : []), ...(jogadas.porFonte.get("AE") ?? [])] : [];
    setFolha({ dados: aeDe(ctx, j), opcoes: lista });
  };
  const abrirDescarte = (j) => setFolha({ titulo: `Descarte de ${ctx.nome(j)}`, lista: v.jogadores[j].descarte });

  // Sala online: contagens que o servidor manda (relógio e prazo de quem caiu), acertadas pelo tempo que passou.
  const passou = sala ? Math.max(0, agora - sala.recebido) : 0;
  const relogio = sala?.relogio && ((j) => sala.relogio.restante[j] - (sala.relogio.correndo === j ? passou : 0));
  // Pavio: queima na faixa do meio nos últimos segundos de quem decide.
  const correndo = v.fim ? null : sala?.relogio?.correndo ?? null, falta = correndo === null ? Infinity : relogio(correndo);
  const queima = falta < PAVIO ? Math.max(0, falta) / PAVIO : null;
  const caiu = online && !v.fim && sala && !sala.conectados[rival];
  const prazoRival = caiu && sala.prazoVolta[rival] ? sala.prazoVolta[rival] - sala.agora - passou : null;

  const vez = dados.vez;
  const status = revendo && !v.fim ? (vez === null ? "" : vez === rever.quem ? "Sua vez" : `Vez: ${ctx.nome(vez)}`) : v.fim ? "Partida encerrada"
    : meuPendente ? meuPendente.texto
    : vez === eu ? (v.pilha.length ? "Você tem prioridade: responda ou passe" : v.fase === "principal" ? "Sua vez: jogue, ataque ou passe" : "Sua vez")
    : vez === null ? "…" : `${ctx.nome(vez)} está decidindo…`;

  // Setas da pilha: origem → efeito (contínua) e efeito → alvo (tracejada).
  const ligacoes = [];
  const idAlvo = (alvo) => (typeof alvo !== "string" ? `c-${alvo}` : alvo.startsWith("AE") ? `ae-${alvo.slice(2)}`
    : alvo.startsWith("D") ? `d-${alvo.slice(1).replace(":", "-")}` : `p-${alvo}`);
  const itens = [...v.pilha];
  if (v.resolvendo) itens.push({ ...v.resolvendo, id: `R${v.resolvendo.id ?? ""}` });
  for (const item of itens) {
    const cor = corDoLado(ctx, item.ctrl);
    if (item.tipo !== "carta") ligacoes.push({ de: item.fonte === "AE" ? `ae-${item.ctrl}` : `c-${item.fonte}`, para: `p-${item.id}`, cor });
    if (item.alvo !== undefined && item.alvo !== null) ligacoes.push({ de: `p-${item.id}`, para: idAlvo(item.alvo), cor, tracejada: true });
  }

  const usarHabilidade = jogadas.porFonte.has("AE") ? () => setFolha({ dados: aeDe(ctx, eu), opcoes: jogadas.porFonte.get("AE") }) : null;
  const passando = con.dados?.passando ?? null; // o do servidor, sem esperar a animação
  const fluxo = {
    passando, controle, parada: ajustes.parada,
    trocarParada: () => { const m = Object.keys(PARADAS); mudarConfig({ parada: m[(m.indexOf(ajustes.parada) + 1) % m.length] }); },
    // Vale também na vez do oponente: fica combinado de antemão.
    passarAte: v.fim || revendo || meuPendente || v.fase === "inicio" ? null : (ate) => { if (ate && anima) return; setFolha(null); if (ate) tocar("escolher"); con.passarAte(ate); },
    cancelar: () => con.passarAte(null),
    nadaMais: !anima && dados.jogadas.length === 1 && !!jogadas.passar,
  };
  const frases = online && <MenuFrases aberto={menuFrases} abrir={setMenuFrases} dizer={con.dizer} mudo={mudo} />;
  const pedido = online && !v.fim ? sala?.desfazer : null;
  const desistir = v.fim || revendo ? null : con.desistir;
  const trocarSom = () => { mudarConfig({ som: !ajustes.som }); tocar("escolher"); };
  const verCarta = (id) => setFolha({ dados: cartas.get(id), opcoes: [] });
  const registro = { aberto: ajustes.registro, alternar: () => mudarConfig({ registro: !ajustes.registro }), verCarta };
  const alternar = (qual) => setJanela(janela === qual ? null : qual);

  // Fim da partida: o que dá para fazer depois.
  const avisar = (f) => async () => { try { await f(); } catch (e) { setErro(e.message); } };
  const aqui = online ? { ...endereco, jogador: eu } : { partida: endereco.partida, jogador: jog };
  const depois = {
    revanche: online ? async (quer) => { con.revanche(quer); }
      : avisar(async () => { const r = await api.revanche(endereco.partida, eu); irPara({ partida: r.id, jogador: local ? 0 : r.jogador, nova: true }); }),
    rever: lab ? null : avisar(async () => { const r = await (online ? api.reverSala(endereco.sala, endereco.token) : api.reverPartida(endereco.partida, eu)); irPara({ rever: r.id, volta: { ...aqui, nova: false } }); }),
    trocar: lab ? () => irPara({ laboratorio: true }) : aoSair, // volta com a última montagem
  };
  const sairRevisao = () => (endereco.volta ? irPara(endereco.volta) : aoSair());

  atalhos.current = revendo ? {
    anima: false, janela, folha: !!folha,
    fazer: {
      passar: rever.tocar, mao: (tecla) => rever.andar(tecla === "arrowright" ? 1 : -1),
      registro: () => (janela || noCelular() ? alternar("registro") : registro.alternar()), som: trocarSom, atalhos: () => alternar("atalhos"),
      fechar: () => { if (janela && !(janela === "registro" && folha)) setJanela(null); else if (folha) setFolha(null); else if (anima) pular(); },
    },
  } : {
    anima: !!anima, janela, folha: !!folha,
    fazer: {
      passar: () => { if (jogadas.passar && !enviando) enviar(jogadas.passar); },
      ateResposta: () => { if (!enviando) fluxo.passarAte?.("resposta"); },
      ateTurno: () => { if (!enviando) fluxo.passarAte?.("turno"); },
      travar: () => setTravado(controle === "turno" || travado === turno ? null : turno),
      atacar: () => { if (jogadas.atacar && !enviando) enviar(jogadas.atacar); },
      habilidade: () => { if (!enviando) usarHabilidade?.(); },
      desfazer: () => { if (dados.podeDesfazer && !pedido && !enviando) desfazer(); },
      opcao: (n) => {
        const el = document.querySelector(`${folha ? ".folha" : ".painel-escolha"} [data-opcao="${n}"]`);
        if (!enviando) (el?.tagName === "BUTTON" ? el : el?.querySelector(".carta"))?.click(); // no mulligan, o número é da carta
      },
      mao: (tecla) => {
        const cs = [...document.querySelectorAll(".mao .carta")], em = cs.indexOf(document.activeElement);
        if (cs.length) cs[em < 0 ? (tecla === "arrowright" ? 0 : cs.length - 1) : (em + (tecla === "arrowright" ? 1 : -1) + cs.length) % cs.length].focus();
      },
      registro: () => (janela || noCelular() ? alternar("registro") : registro.alternar()), // no celular não há registro no painel
      frases: () => { if (online) setMenuFrases(!menuFrases); },
      som: trocarSom,
      atalhos: () => alternar("atalhos"),
      fechar: () => { if (menuFrases) setMenuFrases(false); else if (janela && !(janela === "registro" && folha)) setJanela(null); else if (folha) setFolha(null); else if (passando) con.passarAte(null); else if (anima) pular(); else document.activeElement?.blur(); },
    },
  };

  return (
    <div className={`mesa ${itens.length ? "com-pilha" : ""} ${anima ? "animando" : ""} ${ajustes.dicas ? "" : "sem-dicas"} ${ajustes.animacoes === "desligadas" ? "sem-movimento" : ""}`} style={{ "--ritmo": tela.ritmo ?? 1 }}>
      <Painel ctx={ctx} itens={itens} focar={focar} vez={vez} relogio={relogio} semRede={online && !con.conectado}
        enviando={enviando} jogadas={jogadas} enviar={enviar} fluxo={fluxo} desfazer={dados.podeDesfazer && !pedido ? desfazer : null} online={online} frases={!v.fim && frases} desistir={desistir} lab={lab && { recomecar: depois.revanche, montagem: depois.trocar }}
        usarHabilidade={usarHabilidade} trocarSom={trocarSom} abrir={setJanela} registro={registro} previaDano={dados.previaDano}
        controles={revendo && <ControlesRever ctx={ctx} rever={rever} sair={sairRevisao} />} />

      <main className="tabuleiro">
        <Lado ctx={ctx} j={rival} rival vez={vez} jogadasDe={jogadasDe} abrir={abrir} abrirAE={abrirAE} abrirDescarte={abrirDescarte} focar={focar}
          tapete={tapete.rival ? fundoDe(sala?.tapetes?.[rival], tapete.escuro) : undefined} />
        <div className="faixa-meio">
          <span className="fase">{FASES[v.fase] ?? v.fase}{v.combate ? `: ataque de ${ctx.nome(v.combate.atacante)}${ETAPAS[v.combate.etapa] ? ` (${ETAPAS[v.combate.etapa]})` : ""}` : ""}</span>
          {queima !== null && <div className="pavio" role="timer" aria-label="O tempo está acabando"><i style={{ width: `${queima * 100}%` }} /></div>}
          {anima ? <button className="pular" onClick={pular}>Pular animação</button> : <span className={`status ${vez === eu && !v.fim ? "minha-vez" : ""}`} role="status">{status}</span>}
        </div>
        <Lado ctx={ctx} j={eu} vez={vez} jogadasDe={jogadasDe} abrir={abrir} abrirAE={abrirAE} abrirDescarte={abrirDescarte} focar={focar}
          tapete={fundoDe(tapete.tapete, tapete.escuro, tapete.imagem)} />
      </main>

      {foco && <div className={`previa ${foco.lado} ${janela === "registro" ? "acima" : ""}`}><CartaAmpliada dados={cartas.get(foco.id)} /></div>}

      {meuPendente && !v.fim && (
        <div className="painel-escolha"><Escolha key={`${dados.versao}`} ctx={ctx} pendente={meuPendente} enviar={enviar} onFoco={focar} ultimosDrops={dados.ultimosDrops} /></div>
      )}

      {anima?.tipo === "mostrar" && <Destaque ctx={ctx} rival={rival} passo={anima} segurar={segurar} seguir={avancarPasso} />}

      {/* Antes da folha: a carta tocada no registro abre por cima dele. */}
      {janela === "registro" && <JanelaRegistro ctx={ctx} fechar={() => setJanela(null)} verCarta={verCarta} focar={focar} />}

      {/* Também antes da folha: a carta do resumo abre por cima. */}
      {v.fim && !revendo && !anima && <Fim key={dados.id} ctx={ctx} dados={dados} sala={sala} fazer={depois} verCarta={verCarta} frases={frases} />}

      {folha && <Folha ctx={ctx} folha={folha} fechar={() => setFolha(null)} enviar={enviar} jogadasDe={jogadasDe} abrir={abrir} pagarSozinho={dados.pagarSozinho} />}


      {janela === "tapete" && <EscolhaTapete pref={tapete} mudar={mudarTapete} fechar={() => setJanela(null)} />}
      {janela === "ajustes" && <Config contraBot={contraBot} abrir={setJanela} fechar={() => setJanela(null)} />}
      {janela === "atalhos" && <Atalhos fechar={() => setJanela(null)} />}

      {pedido && <PedidoDesfazer ctx={ctx} pedido={pedido} responder={con.responderDesfazer} verCarta={verCarta} focar={focar} />}
      {online && <Baloes ctx={ctx} frases={con.frases} mudo={mudo.mudo} />}
      {caiu && (
        <div className="aguardando-oponente">
          Aguardando oponente{prazoRival !== null ? `: se não voltar em ${mmss(prazoRival)}, você vence` : "…"}
        </div>
      )}
      {erro && <div className="aviso-erro" onClick={() => setErro(null)}>{erro}</div>}
      <Setas ligacoes={ligacoes} />
      {tela.voos && <Voos key={anima.eventos[0].n} voos={tela.voos} escondidos={tela.escondidos} />}
    </div>
  );
}

/** Online: pedido de desfazer aberto, dos dois lados, e a resposta quando é "não". */
function PedidoDesfazer({ ctx, pedido: { de, estado, linha }, responder, ...resto }) {
  const meu = de === ctx.eu, temLinha = linha !== null && ctx.v.historico[linha];
  if (estado === "recusado") return meu ? <div className="pedido-desfazer recusado" role="status"><p>O oponente não aceitou desfazer.</p></div> : null;
  return (
    <div className="pedido-desfazer" role={meu ? "status" : "alertdialog"} aria-label="Pedido para desfazer">
      <p>{meu ? "Esperando o oponente aceitar desfazer…" : `O oponente quer desfazer ${temLinha ? "esta jogada:" : "a última escolha dele."}`}</p>
      {!meu && temLinha && <ol><LinhaSolta ctx={ctx} n={linha} {...resto} /></ol>}
      <div>
        {meu ? <button onClick={() => responder(false)}>Retirar o pedido</button> : <>
          <button className="principal" onClick={() => responder(true)}>Aceitar</button>
          <button onClick={() => responder(false)}>Recusar</button>
        </>}
      </div>
    </div>
  );
}

/** A jogada do oponente, grande, do lado dele. Mexer o mouse nela segura; clicar segue o jogo. */
function Destaque({ ctx, rival, passo: { jogada, alvo }, segurar, seguir }) {
  return (
    <div className="destaque-rival" style={{ "--cj": corDoLado(ctx, rival) }} role="status" onClick={seguir}
      onMouseMove={(e) => { if (e.movementX || e.movementY) segurar(true); /* parado onde ela apareceu, não segura */ }} onMouseLeave={() => segurar(false)}>
      <p><b>{ctx.nome(rival)}</b> {jogada.habilidade ? "usa a habilidade de" : "joga"}</p>
      <CartaAmpliada dados={ctx.cartas.get(jogada.id)} />
      {alvo !== undefined && alvo !== null && <p className="item-alvo">Alvo: {nomeAlvo(ctx, alvo)}</p>}
    </div>
  );
}

function Folha({ ctx, folha, fechar, enviar, jogadasDe, abrir, pagarSozinho }) {
  return (
    <div className="fundo-escuro" onClick={fechar}>
      <div className="folha" onClick={(e) => e.stopPropagation()}>
        {folha.lista ? (
          <>
            <h3>{folha.titulo}</h3>
            {!folha.lista.length && <p className="dica">Vazio.</p>}
            <div className="grade">
              {folha.lista.map((i) => {
                const acoes = jogadasDe(i).length > 0;
                return <Carta key={i} dados={dadosInst(ctx, i)} classe="m" clicavel marcada={acoes} onClick={() => abrir(i)} />;
              })}
            </div>
          </>
        ) : (
          <>
            <CartaAmpliada dados={folha.dados} />
            {folha.opcoes.length > 0 && <Acoes ctx={ctx} opcoes={folha.opcoes} enviar={enviar} pagarSozinho={pagarSozinho} />}
          </>
        )}
        <button className="fechar" onClick={fechar}>Voltar</button>
      </div>
    </div>
  );
}

const Pagamento = ({ pag }) => (
  <span className="pastilhas">
    {Object.entries(pag).flatMap(([c, q]) => Array.from({ length: q }, (_, n) => <i key={c + n} style={{ background: CORES[c] }} />))}
    {Object.entries(pag).map(([c, q]) => `${q} ${c}`).join(" + ")}
  </span>
);

/**
 * Botões das jogadas. Com mais de um jeito de pagar, o botão da jogada paga como o motor escolheria (e mostra as
 * cores); "Escolher DROPs…", ou Shift+clique, abre a escolha.
 */
function Acoes({ ctx, opcoes, enviar, pagarSozinho }) {
  const grupos = agruparPagamentos(opcoes);
  const [escolhido, setEscolhido] = useState(null);
  const grupo = grupos[escolhido];
  const nome = (a) => rotuloJogada(ctx, { ...a, pagamento: undefined });
  if (!grupo) {
    const varios = grupos.flatMap((g, k) => (g.length > 1 ? [k] : [])); // os que têm escolha de cores
    return (
      <div className="folha-acoes">
        {grupos.map((g, k) => {
          const outros = grupos.length + varios.indexOf(k) + 1;
          return g.length === 1 ? (
            <button key={k} data-opcao={k + 1} className="principal" onClick={() => enviar(g[0])}><Tecla n={k + 1} />{nome(g[0])}</button>
          ) : (
            <div key={k} className="jogada-paga">
              <button data-opcao={k + 1} className="principal" title="Shift+clique escolhe os DROPs"
                onClick={(e) => (e.shiftKey ? setEscolhido(k) : enviar({ ...g[0], pagamento: undefined }))}>
                <Tecla n={k + 1} />{nome(g[0])}<Pagamento pag={pagarSozinho[totalPagamento(g[0].pagamento)]} />
              </button>
              <button data-opcao={outros} onClick={() => setEscolhido(k)}><Tecla n={outros} />Escolher DROPs…</button>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div className="folha-acoes">
      <p>{nome(grupo[0])}: pagar com quais DROPs?</p>
      {grupo.map((a, k) => (
        <button key={k} data-opcao={k + 1} onClick={() => enviar(a)}>
          <Tecla n={k + 1} /><Pagamento pag={a.pagamento} />
        </button>
      ))}
      <button onClick={() => setEscolhido(null)}>Voltar às jogadas</button>
    </div>
  );
}

/** Sala criada, esperando o oponente entrar pelo link. */
function SalaEsperando({ sala, aoSair, conectado }) {
  const link = `${location.origin}${location.pathname}#sala=${sala.codigo}`;
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); setCopiado(true); } catch { setCopiado(false); }
  };
  return (
    <div className="capa">
      <div>
        <p>Código da sala</p>
        <h1 className="codigo-sala">{sala.codigo}</h1>
        <p className="dica">Mande este link para o oponente. A partida começa quando ele entrar.</p>
        <input className="link-sala" readOnly value={link} onFocus={(e) => e.target.select()} />
        <button className="principal" onClick={copiar}>{copiado ? "Link copiado" : "Copiar link"}</button>
        {sala.relogio && <p className="dica">Relógio: {mmss(sala.relogio.restante[0])} para cada jogador.</p>}
        <p className="dica">{conectado ? "Aguardando oponente…" : "Reconectando…"}</p>
        <button onClick={aoSair}>Voltar ao início</button>
      </div>
    </div>
  );
}

function ErroCaixa({ erro, aoSair }) {
  return (
    <div className="caixa-fim">
      <p>{erro}</p>
      <button className="principal" onClick={aoSair}>Voltar ao início</button>
    </div>
  );
}
