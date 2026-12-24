import { useEffect, useMemo, useState } from "react";
import { useConexao } from "./conexao.js";
import { Carta, CartaAmpliada } from "./Carta.jsx";
import { Escolha } from "./Escolha.jsx";
import { Setas } from "./Setas.jsx";
import { agruparPagamentos, CORES, ETAPAS, FASES, MOTIVOS, aeDe, dadosInst, fonteDoItem, nomeAlvo, rotuloJogada, tituloItem } from "./textos.js";

const COR_J = ["#4fb3ff", "#ff8a4f"];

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
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/**
 * endereco = { partida, jogador } (local ou contra o bot) ou { sala, token } (online).
 * A mesa recebe pelo WebSocket só a visão do jogador; nada aqui decide regra.
 */
export default function Mesa({ endereco, cartas, aoSair }) {
  const online = !!endereco.sala;
  const [jog, setJog] = useState(endereco.jogador ?? 0);
  const con = useConexao(online ? endereco : { partida: endereco.partida, jogador: jog });
  const { dados, sala, erro, setErro, enviando } = con;
  const [folha, setFolha] = useState(null);   // painel com a carta grande e as jogadas dela
  const [foco, setFoco] = useState(null);     // carta ampliada ao lado (computador)
  const [verHistorico, setVerHistorico] = useState(false);
  const agora = useAgora(online);

  useEffect(() => { if (!online) history.replaceState(null, "", `#p=${endereco.partida}&j=${jog}`); }, [online, endereco.partida, jog]);

  const enviar = (jogada) => { setFolha(null); con.enviar(jogada); };
  const desfazer = () => { setFolha(null); con.desfazer(); };

  const ctx = useMemo(() => {
    if (!dados) return null;
    const nome = (j) => (dados.modo === "bot" ? (j === dados.jogador ? "Você" : "Bot")
      : dados.modo === "online" ? (j === dados.jogador ? "Você" : "Oponente") : `Jogador ${j + 1}`);
    return { cartas, v: dados.visao, eu: dados.jogador, nome, atributos: dados.atributos };
  }, [dados, cartas]);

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
  if (!dados || !ctx) {
    return <div className="carregando">{erro && (con.fatal || !online) ? <ErroCaixa erro={erro} aoSair={aoSair} /> : "Carregando a mesa…"}</div>;
  }

  const v = dados.visao, eu = dados.jogador, rival = 1 - eu, local = dados.modo === "local";

  // Duas pessoas no mesmo computador: esconde tudo até o próximo jogador assumir.
  if (local && dados.vez !== null && dados.vez !== jog) {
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
    if (lista.length === 1) { enviar(lista[0]); return; }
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
    const cor = COR_J[item.ctrl];
    if (item.tipo !== "carta") ligacoes.push({ de: item.fonte === "AE" ? `ae-${item.ctrl}` : `c-${item.fonte}`, para: `p-${item.id}`, cor });
    if (item.alvo !== undefined && item.alvo !== null) ligacoes.push({ de: `p-${item.id}`, para: idAlvo(item.alvo), cor, tracejada: true });
  }

  return (
    <div className={`mesa ${v.pilha.length || v.resolvendo ? "com-pilha" : ""}`}>
      <div className="campo-jogo">
        <Lado ctx={ctx} j={rival} espelhado vez={vez} jogadasDe={jogadasDe} abrir={abrir} abrirAE={abrirAE} abrirDescarte={abrirDescarte} setFoco={setFoco} combate={v.combate} />

        <div className="faixa-meio">
          <span className="fase">Turno {v.turno || "–"} · {FASES[v.fase] ?? v.fase}{v.combate ? ` · ataque de ${ctx.nome(v.combate.atacante)}${ETAPAS[v.combate.etapa] ? ` (${ETAPAS[v.combate.etapa]})` : ""}` : ""}</span>
          <span className={`status ${vez === eu && !v.fim ? "minha-vez" : ""}`}>{status}</span>
        </div>

        <Lado ctx={ctx} j={eu} vez={vez} jogadasDe={jogadasDe} abrir={abrir} abrirAE={abrirAE} abrirDescarte={abrirDescarte} setFoco={setFoco} combate={v.combate} />
      </div>

      <aside className="lateral">
        <div className="previa">{foco ? <CartaAmpliada dados={cartas.get(foco)} /> : <p className="dica">Passe o mouse numa carta para ler.</p>}</div>
        <Pilha ctx={ctx} itens={itens} setFoco={setFoco} />
        <div className={`historico ${verHistorico ? "aberto" : ""}`}>
          <h3 onClick={() => setVerHistorico((x) => !x)}>Histórico</h3>
          <ol>{v.historico.slice(-14).reverse().map((t, k) => <li key={v.historico.length - k}>{t}</li>)}</ol>
        </div>
      </aside>

      <div className="barra">
        <div className="barra-info">
          <Vida ctx={ctx} j={rival} vez={vez} relogio={relogio && relogio(rival)} />
          <Vida ctx={ctx} j={eu} vez={vez} relogio={relogio && relogio(eu)} />
          {online && !con.conectado && <span className="sem-rede">Reconectando…</span>}
        </div>
        <div className="barra-acoes">
          {dados.podeDesfazer && <button onClick={desfazer} disabled={enviando}>Desfazer</button>}
          <button className="so-celular" onClick={() => setVerHistorico((x) => !x)}>Histórico</button>
          {jogadas.atacar && <button className="atacar" onClick={() => enviar(jogadas.atacar)} disabled={enviando}>Atacar</button>}
          <button className="passar" onClick={() => jogadas.passar && enviar(jogadas.passar)} disabled={!jogadas.passar || enviando}>
            {jogadas.passar ? (v.pilha.length ? "Passar (resolver)" : v.combate ? "Passar (dano)" : v.fase === "principal" && v.ativo === eu ? "Passar (fim do turno)" : "Passar") : "Passar"}
          </button>
        </div>
      </div>

      {meuPendente && !v.fim && (
        <div className="painel-escolha"><Escolha key={`${dados.versao}`} ctx={ctx} pendente={meuPendente} enviar={enviar} onFoco={setFoco} /></div>
      )}

      {folha && <Folha ctx={ctx} folha={folha} fechar={() => setFolha(null)} enviar={enviar} jogadasDe={jogadasDe} abrir={abrir} />}

      {v.fim && <Fim ctx={ctx} fim={v.fim} gravada={dados.gravada} aoSair={aoSair} local={local} online={online} />}

      {verHistorico && (
        <div className="fundo-escuro so-celular" onClick={() => setVerHistorico(false)}>
          <div className="caixa-historico" onClick={(e) => e.stopPropagation()}>
            <h3>Histórico</h3>
            <ol>{v.historico.slice(-30).reverse().map((t, k) => <li key={k}>{t}</li>)}</ol>
            <button onClick={() => setVerHistorico(false)}>Fechar</button>
          </div>
        </div>
      )}

      {caiu && (
        <div className="aguardando-oponente">
          Aguardando oponente{prazoRival !== null ? `: se não voltar em ${mmss(prazoRival)}, você vence` : "…"}
        </div>
      )}
      {erro && <div className="aviso-erro" onClick={() => setErro(null)}>{erro}</div>}
      <Setas ligacoes={ligacoes} />
    </div>
  );
}

function Vida({ ctx, j, vez, relogio }) {
  const p = ctx.v.jogadores[j];
  return (
    <span className={`vida-mini ${vez === j ? "com-vez" : ""}`} style={{ "--cj": COR_J[j] }}>
      <b>{ctx.nome(j)}</b> ♥ {p.vida} · DROPs {p.drops.filter((d) => d.ativo).length}/{p.drops.length}
      {relogio !== undefined && <span className={`relogio ${relogio < 60000 ? "pouco" : ""}`}> ⏱ {mmss(relogio)}</span>}
    </span>
  );
}

function Lado({ ctx, j, espelhado, vez, jogadasDe, abrir, abrirAE, abrirDescarte, setFoco, combate }) {
  const { v } = ctx, p = v.jogadores[j], ae = aeDe(ctx, j), eu = j === ctx.eu;
  const ativos = p.drops.filter((d) => d.ativo).length;
  const porCor = {};
  p.drops.forEach((d) => { porCor[d.cor] ??= [0, 0]; porCor[d.cor][1]++; if (d.ativo) porCor[d.cor][0]++; });
  const mao = Array.isArray(p.mao) ? p.mao : null, nMao = mao ? mao.length : p.mao;
  const topoDescarte = p.descarte.at(-1);
  const improvisaveis = p.descarte.some((i) => jogadasDe(i).length);
  const aeAcoes = eu && jogadasDe("AE").length;

  const placar = (
    <div className={`placar ${vez === j ? "com-vez" : ""}`} style={{ "--cj": COR_J[j] }}>
      <span className="quem">{ctx.nome(j)}</span>
      <span className="ae-nome">{ae.name}</span>
      <span className="vida" title="Vida">♥ {p.vida}</span>
      <span className="drops-ativos" title="DROPs ativos">
        DROPs {ativos}/{p.drops.length}
        {Object.entries(porCor).map(([c, [a, t]]) => <i key={c} style={{ background: CORES[c] }} title={`${c}: ${a} de ${t} ativos`}>{a}</i>)}
      </span>
      <span title="Cartas na mão">Mão {nMao}</span>
      <span title="Cartas no deck">Deck {p.deck}</span>
    </div>
  );

  const anexos = (
    <div className="anexos">
      {p.anexos.map((i) => {
        const d = dadosInst(ctx, i), k = v.cartas[i], valor = ctx.atributos[i];
        const ofensiva = d.subtype === "ofensiva";
        return (
          <div key={i} id={`c-${i}`} className={`faixa ${ofensiva ? "ofensiva" : "defensiva"}`} style={{ "--cor": CORES[d.colors[0]] }}
            onMouseEnter={() => setFoco(d.id)} onClick={() => abrir(i)} title={d.effect}>
            <span className="faixa-valor">{ofensiva ? "⚔" : "⛨"} {valor}</span>
            <span className="faixa-nome">{d.name}</span>
            {k.dano > 0 && <span className="faixa-dano">−{k.dano}</span>}
          </div>
        );
      })}
    </div>
  );

  const aeBloco = (
    <div className={`ae-bloco ${espelhado ? "espelhado" : ""}`}>
      <div className={`ae-carta ${combate?.atacante === j ? "atacando" : ""}`}>
        <Carta id={`ae-${j}`} dados={ae} classe="ae" virada={!p.ativo} clicavel={aeAcoes} marcada={aeAcoes}
          onClick={() => abrirAE(j)} onFoco={setFoco} titulo={`${ae.name}${p.ativo ? "" : " (desativado)"}`} />
        {p.danoBaseExtra > 0 && <span className="selo-extra">+{p.danoBaseExtra} no próximo combate</span>}
      </div>
      {p.anexos.length > 0 && anexos}
    </div>
  );

  const taticas = (
    <div className="taticas">
      {p.campo.map((i) => {
        const acoes = jogadasDe(i).length > 0;
        return (
          <Carta key={i} id={`c-${i}`} dados={dadosInst(ctx, i)} classe="m" virada={!v.cartas[i].ativo}
            clicavel={acoes} marcada={acoes} onClick={() => abrir(i)} onFoco={setFoco} />
        );
      })}
    </div>
  );

  const dropsLinha = (
    <div className="drops">
      {p.drops.map((d, k) => {
        const dropCarta = [...ctx.cartas.values()].find((c) => c.type === "Drop" && c.colors[0] === d.cor);
        return <Carta key={k} dados={dropCarta} classe="p drop" virada={!d.ativo} titulo={`DROP ${d.cor}${d.ativo ? "" : " (desativado)"}`} />;
      })}
      {!p.drops.length && <span className="vazio">Sem DROPs</span>}
    </div>
  );

  const monte = (
    <div className="monte-drops" title="Baralho de DROPs">
      <div className="carta verso p drop-verso"><span>DROP</span></div>
      <small>
        {p.monteDrops === null ? "a montar"
          : p.monteDrops.total !== undefined ? `${p.monteDrops.total} restantes`
          : Object.entries(p.monteDrops).map(([c, q]) => <span key={c} className="cor-q"><i style={{ background: CORES[c] }} />{q}</span>)}
      </small>
    </div>
  );

  const deck = (
    <div className="pilha-deck" title="Baralho de compra">
      <div className="carta verso m"><span>{p.deck}</span></div>
      <small>Deck {p.deck}</small>
    </div>
  );
  const descarte = (
    <div className={`descarte ${improvisaveis ? "tem-jogada" : ""}`} onClick={() => abrirDescarte(j)} title="Descarte (toque para ver)">
      {topoDescarte !== undefined ? <Carta dados={dadosInst(ctx, topoDescarte)} classe="m" marcada={improvisaveis} onFoco={setFoco} />
        : <div className="carta vazia m"><span>Descarte</span></div>}
      <small>Descarte {p.descarte.length}{improvisaveis ? " · Improvisar" : ""}</small>
    </div>
  );

  const maoLinha = mao ? (
    <div className="mao" style={{ "--n": mao.length }}>
      {mao.map((i, k) => {
        const acoes = jogadasDe(i).length > 0, meio = (mao.length - 1) / 2;
        return (
          <div key={i} className="mao-slot" style={{ "--giro": `${(k - meio) * 2.5}deg`, "--desce": `${Math.abs(k - meio) * 3}px` }}>
            <Carta id={`c-${i}`} dados={dadosInst(ctx, i)} classe="mao-carta" clicavel={acoes} marcada={acoes}
              onClick={() => abrir(i)} onFoco={setFoco} />
          </div>
        );
      })}
    </div>
  ) : (
    <div className="mao rival-mao">
      {Array.from({ length: nMao }, (_, k) => <div key={k} className="carta verso p"><span /></div>)}
    </div>
  );

  return (
    <section className={`lado ${espelhado ? "rival" : "meu"}`}>
      {espelhado ? <>{maoLinha}{placar}</> : placar}
      <div className="campo">
        <div className="col-esq">{monte}</div>
        <div className="col-centro">
          {espelhado && dropsLinha}
          <div className="linha-ae">{aeBloco}{taticas}</div>
          {!espelhado && dropsLinha}
        </div>
        <div className="col-dir">{espelhado ? <>{descarte}{deck}</> : <>{deck}{descarte}</>}</div>
      </div>
      {!espelhado && maoLinha}
    </section>
  );
}

function Pilha({ ctx, itens, setFoco }) {
  return (
    <div className="pilha-painel">
      <h3>Pilha {itens.length ? `(${itens.length})` : ""}</h3>
      {!itens.length && <p className="dica">Vazia</p>}
      <ol>
        {[...itens].reverse().map((item, k) => {
          const f = fonteDoItem(ctx, item), resolvendo = String(item.id).startsWith("R");
          return (
            <li key={item.id} id={`p-${item.id}`} className={`item-pilha ${resolvendo ? "resolvendo" : ""}`} style={{ "--cj": COR_J[item.ctrl] }}
              onMouseEnter={() => f.dados && setFoco(f.dados.id)}>
              <div className="item-topo">
                <span className="item-ordem">{resolvendo ? "resolvendo" : item.suspensa ? "interrompido: continua depois" : k === 0 ? "resolve primeiro" : ""}</span>
                <b>{tituloItem(ctx, item)}</b>
                <small>{ctx.nome(item.ctrl)}</small>
              </div>
              {f.dados && <p>{f.dados.effect}</p>}
              {item.alvo !== undefined && item.alvo !== null && <p className="item-alvo">Alvo: {nomeAlvo(ctx, item.alvo)}</p>}
            </li>
          );
        })}
      </ol>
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
        <button className="fechar" onClick={fechar}>Fechar</button>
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
      {grupos.length > 1 && <button onClick={() => setEscolhido(null)}>Voltar</button>}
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
