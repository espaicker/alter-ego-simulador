import { useEffect, useMemo, useRef, useState } from "react";
import { useConexao } from "./conexao.js";
import { Carta, CartaAmpliada } from "./Carta.jsx";
import { Escolha } from "./Escolha.jsx";
import { Setas } from "./Setas.jsx";
import { Lado } from "./Lado.jsx";
import { Painel, mmss } from "./Painel.jsx";
import { Voos } from "./Voos.jsx";
import { tocar } from "./sons.js";
import { EscolhaTapete } from "./Tapete.jsx";
import { fundoDe, guardarTapete, lerTapete, nomePublico } from "./tapetes.js";
import { useAnimacao } from "./useAnimacao.js";
import { agruparPagamentos, CORES, ETAPAS, FASES, MOTIVOS, aeDe, corDoLado, dadosInst, rotuloJogada } from "./textos.js";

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

/** No celular não há mouse: tocar numa carta abre ela grande, com os botões, em vez de jogar direto. */
const noCelular = () => matchMedia("(hover: none), (max-width: 900px)").matches;

/**
 * endereco = { partida, jogador } (local ou contra o bot) ou { sala, token } (online).
 * A mesa recebe pelo WebSocket só a visão do jogador; nada aqui decide regra.
 */
export default function Mesa({ endereco, cartas, aoSair }) {
  const online = !!endereco.sala;
  const [jog, setJog] = useState(endereco.jogador ?? 0);
  const { tela, receber, pular } = useAnimacao(cartas, endereco.nova);
  const con = useConexao(online ? endereco : { partida: endereco.partida, jogador: jog }, receber);
  const dados = tela?.dados, anima = tela?.passo ?? null; // o que está na tela; o servidor pode já estar à frente
  const { sala, erro, setErro, enviando } = con;
  const [folha, setFolha] = useState(null);   // painel com a carta grande e as jogadas dela
  const [foco, setFoco] = useState(null);     // { id, lado }: carta ampliada, do lado oposto ao do mouse (computador)
  const [verHistorico, setVerHistorico] = useState(false);
  const [tapete, setTapete] = useState(lerTapete);
  const [verTapete, setVerTapete] = useState(false);
  const tapeteAtual = useRef(tapete); // a imagem demora a abrir: junta com o que mudou nesse meio-tempo
  const mudarTapete = (novo) => { const t = tapeteAtual.current = { ...tapeteAtual.current, ...novo }; setTapete(t); return guardarTapete(t); };
  // Online: o oponente recebe o nome do tapete ao conectar (e reconectar) e a cada troca.
  useEffect(() => { if (online && con.conectado) con.tapete(nomePublico(tapete.tapete)); }, [online, con.conectado, tapete.tapete]);
  const agora = useAgora(online);
  const focar = (id, e) => setFoco(id ? { id, lado: (e?.clientX ?? 0) < innerWidth / 2 ? "dir" : "esq" } : null);
  useEffect(() => setFoco(null), [dados?.versao, !anima]); // a carta sob o mouse pode ter saído do lugar

  useEffect(() => { if (!online) history.replaceState(null, "", `#p=${endereco.partida}&j=${jog}`); }, [online, endereco.partida, jog]);

  const enviar = (jogada) => { if (anima) return; setFolha(null); if (["passar", "escolher"].includes(jogada.tipo)) tocar("escolher"); con.enviar(jogada); };
  const desfazer = () => { if (anima) return; setFolha(null); con.desfazer(); };

  const ctx = useMemo(() => {
    if (!dados) return null;
    const nome = (j) => (dados.modo === "bot" ? (j === dados.jogador ? "Você" : "Bot")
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
  if (!dados || !ctx || (!online && dados.jogador !== jog)) { // nunca mostra a mão de quem acabou de passar o aparelho
    return <div className="carregando">{erro && (con.fatal || !online) ? <ErroCaixa erro={erro} aoSair={aoSair} /> : "Carregando a mesa…"}</div>;
  }

  const v = dados.visao, eu = dados.jogador, rival = 1 - eu, local = dados.modo === "local";

  // Duas pessoas no mesmo computador: esconde tudo até o próximo jogador assumir.
  if (local && !anima && dados.vez !== null && dados.vez !== jog) {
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

  const abrir = (i) => {
    const lista = jogadasDe(i);
    if (lista.length === 1 && !noCelular()) { enviar(lista[0]); return; }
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
  const caiu = online && !v.fim && sala && !sala.conectados[rival];
  const prazoRival = caiu && sala.prazoVolta[rival] ? sala.prazoVolta[rival] - sala.agora - passou : null;

  const vez = dados.vez;
  const status = v.fim ? "Partida encerrada"
    : meuPendente ? meuPendente.texto
    : vez === eu ? (v.pilha.length ? "Você tem prioridade: responda ou passe" : v.fase === "principal" ? "Sua vez: jogue, ataque ou passe" : "Sua vez")
    : vez === null ? "…" : `${ctx.nome(vez)} está decidindo…`;

  // Setas da pilha: origem → efeito (contínua) e efeito → alvo (tracejada).
  const ligacoes = [];
  const idAlvo = (alvo) => (typeof alvo === "string" ? (alvo.startsWith("AE") ? `ae-${alvo.slice(2)}` : `p-${alvo}`) : `c-${alvo}`);
  const itens = [...v.pilha];
  if (v.resolvendo) itens.push({ ...v.resolvendo, id: `R${v.resolvendo.id ?? ""}` });
  for (const item of itens) {
    const cor = corDoLado(ctx, item.ctrl);
    if (item.tipo !== "carta") ligacoes.push({ de: item.fonte === "AE" ? `ae-${item.ctrl}` : `c-${item.fonte}`, para: `p-${item.id}`, cor });
    if (item.alvo !== undefined && item.alvo !== null) ligacoes.push({ de: `p-${item.id}`, para: idAlvo(item.alvo), cor, tracejada: true });
  }

  const semHabilidade = !jogadas.porFonte.has("AE");
  return (
    <div className={`mesa ${itens.length ? "com-pilha" : ""} ${anima ? "animando" : ""}`} style={{ "--ritmo": tela.ritmo ?? 1 }}>
      <Painel ctx={ctx} itens={itens} focar={focar} vez={vez} relogio={relogio} semRede={online && !con.conectado}
        enviando={enviando} jogadas={jogadas} enviar={enviar} desfazer={dados.podeDesfazer ? desfazer : null} desistir={v.fim ? null : con.desistir}
        usarHabilidade={semHabilidade ? null : () => setFolha({ dados: aeDe(ctx, eu), opcoes: jogadas.porFonte.get("AE") })}
        verRegistro={() => setVerHistorico(true)} verTapete={() => setVerTapete(true)} />

      <main className="tabuleiro">
        <Lado ctx={ctx} j={rival} rival vez={vez} jogadasDe={jogadasDe} abrir={abrir} abrirAE={abrirAE} abrirDescarte={abrirDescarte} focar={focar}
          tapete={tapete.rival ? fundoDe(sala?.tapetes?.[rival], tapete.escuro) : undefined} />
        <div className="faixa-meio">
          <span className="fase">{FASES[v.fase] ?? v.fase}{v.combate ? `: ataque de ${ctx.nome(v.combate.atacante)}${ETAPAS[v.combate.etapa] ? ` (${ETAPAS[v.combate.etapa]})` : ""}` : ""}</span>
          {anima ? <button className="pular" onClick={pular}>Pular animação</button> : <span className={`status ${vez === eu && !v.fim ? "minha-vez" : ""}`} role="status">{status}</span>}
        </div>
        <Lado ctx={ctx} j={eu} vez={vez} jogadasDe={jogadasDe} abrir={abrir} abrirAE={abrirAE} abrirDescarte={abrirDescarte} focar={focar}
          tapete={fundoDe(tapete.tapete, tapete.escuro, tapete.imagem)} />
      </main>

      {foco && <div className={`previa ${foco.lado}`}><CartaAmpliada dados={cartas.get(foco.id)} /></div>}

      {meuPendente && !v.fim && (
        <div className="painel-escolha"><Escolha key={`${dados.versao}`} ctx={ctx} pendente={meuPendente} enviar={enviar} onFoco={focar} /></div>
      )}

      {folha && <Folha ctx={ctx} folha={folha} fechar={() => setFolha(null)} enviar={enviar} jogadasDe={jogadasDe} abrir={abrir} />}

      {v.fim && <Fim ctx={ctx} fim={v.fim} gravada={dados.gravada} aoSair={aoSair} local={local} online={online} />}

      {verHistorico && (
        <div className="fundo-escuro" onClick={() => setVerHistorico(false)}>
          <div className="caixa-historico" onClick={(e) => e.stopPropagation()}>
            <h3>Registro</h3>
            <ol>{v.historico.slice(-60).reverse().map((t, k) => <li key={v.historico.length - k}>{t}</li>)}</ol>
            <button onClick={() => setVerHistorico(false)}>Fechar</button>
          </div>
        </div>
      )}

      {verTapete && <EscolhaTapete pref={tapete} mudar={mudarTapete} fechar={() => setVerTapete(false)} />}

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

function Folha({ ctx, folha, fechar, enviar, jogadasDe, abrir }) {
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
            {folha.opcoes.length > 0 && <Acoes ctx={ctx} opcoes={folha.opcoes} enviar={enviar} />}
          </>
        )}
        <button className="fechar" onClick={fechar}>Voltar</button>
      </div>
    </div>
  );
}

/** Botões das jogadas. Se só mudam as cores do pagamento, a jogada é um botão e as cores são a segunda escolha. */
function Acoes({ ctx, opcoes, enviar }) {
  const grupos = agruparPagamentos(opcoes);
  const [escolhido, setEscolhido] = useState(null);
  const grupo = grupos.length === 1 ? grupos[0] : grupos[escolhido];
  const nome = (a) => rotuloJogada(ctx, { ...a, pagamento: undefined });
  if (!grupo || grupo.length === 1) {
    return (
      <div className="folha-acoes">
        {grupos.map((g, k) => (
          <button key={k} className="principal" onClick={() => (g.length === 1 ? enviar(g[0]) : setEscolhido(k))}>
            {nome(g[0])}{g.length > 1 ? "…" : ""}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="folha-acoes">
      <p>{nome(grupo[0])}: pagar com quais DROPs?</p>
      {grupo.map((a, k) => (
        <button key={k} onClick={() => enviar(a)}>
          <span className="pastilhas">
            {Object.entries(a.pagamento).flatMap(([c, q]) => Array.from({ length: q }, (_, n) => <i key={c + n} style={{ background: CORES[c] }} />))}
            {Object.entries(a.pagamento).map(([c, q]) => `${q} ${c}`).join(" + ")}
          </span>
        </button>
      ))}
      {grupos.length > 1 && <button onClick={() => setEscolhido(null)}>Escolher outra jogada</button>}
    </div>
  );
}

function Fim({ ctx, fim, gravada, aoSair, local, online }) {
  const [oculto, setOculto] = useState(false);
  if (oculto) return <button className="principal botao-nova" onClick={aoSair}>Nova partida</button>;
  const texto = fim.vencedor === null ? "Empate"
    : local ? `Jogador ${fim.vencedor + 1} venceu`
    : fim.vencedor === ctx.eu ? "Você venceu!" : online ? "O oponente venceu" : "O bot venceu";
  return (
    <div className="fundo-escuro">
      <div className="caixa-fim">
        <h1>{texto}</h1>
        <p>{MOTIVOS[fim.motivo] ?? fim.motivo}</p>
        {gravada && <p className="dica">Partida gravada em partidas/{gravada}</p>}
        <button className="principal grande" onClick={aoSair}>Nova partida</button>
        <button onClick={() => setOculto(true)}>Ver a mesa</button>
      </div>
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
