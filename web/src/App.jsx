import { useEffect, useRef, useState } from "react";
import { api } from "./api.js";
import { useConfig } from "./Config.jsx";
import { mudarConfig } from "./config.js";
import { Laboratorio } from "./Laboratorio.jsx";
import { ajustar, guardarMontagem, lerMontagem } from "./laboratorio.js";
import Mesa from "./Mesa.jsx";
import { tokens } from "./conexao.js";
import { CORES } from "./textos.js";

/**
 * #p=ID&j=0: partida local ou contra o bot.
 * #rever=ID: partida gravada, passo a passo.
 * #laboratorio: mostra o Laboratório neste navegador (só o autor sabe do endereço; a escolha fica guardada).
 * #sala=CODIGO: convite (tela de entrar). #sala=CODIGO&eu=0: a própria partida, com o token guardado.
 */
const lerEndereco = () => {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("sala")) {
    const sala = h.get("sala").toUpperCase(), eu = h.get("eu"), token = eu !== null && tokens.ler(sala, eu);
    return token ? { sala, token } : { entrar: sala };
  }
  if (h.has("laboratorio")) return { laboratorio: true };
  if (h.get("rever")) return { rever: h.get("rever") };
  return h.get("p") ? { partida: h.get("p"), jogador: Number(h.get("j") ?? 0) } : null;
};

export default function App() {
  const [cartas, setCartas] = useState(null);
  const [partida, setPartida] = useState(lerEndereco);
  const [erro, setErro] = useState(null);
  const lembrar = useRef({}); // última escolha da tela inicial, para "Trocar decks" voltar com ela pronta

  useEffect(() => {
    api.cartas().then((lista) => setCartas(new Map(lista.map((c) => [c.id, c])))).catch((e) => setErro(e.message));
    const mudou = () => setPartida(lerEndereco());
    addEventListener("hashchange", mudou);
    return () => removeEventListener("hashchange", mudou);
  }, []);
  const sair = () => { history.replaceState(null, "", location.pathname); setPartida(null); };
  const irPara = (p) => {
    if (p.sala) { tokens.guardar(p.sala, p.jogador, p.token); history.replaceState(null, "", `#sala=${p.sala}&eu=${p.jogador}`); }
    if (p.laboratorio) history.replaceState(null, "", "#laboratorio");
    if (p.rever) history.replaceState(null, "", `#rever=${p.rever}`);
    setPartida(p);
  };

  if (erro) return <div className="carregando">Não consegui falar com o servidor: {erro}. Ele está rodando (npm run servidor)?</div>;
  if (!cartas) return <div className="carregando">Carregando cartas…</div>;
  if (partida && !partida.entrar && !partida.laboratorio) return <Mesa key={partida.rever ?? partida.sala ?? partida.partida} endereco={partida} cartas={cartas} aoSair={sair} irPara={irPara} />;
  return <Inicio key={partida?.entrar ?? (partida?.laboratorio ? "laboratorio" : "inicio")} abrirLab={!!partida?.laboratorio} cartas={cartas} comecar={irPara} lembrar={lembrar} entrarEm={partida?.entrar} aoSair={sair} />;
}

const RELOGIOS = [0, 5, 10, 15, 20, 30];

function Inicio({ abrirLab, cartas, comecar, lembrar, entrarEm, aoSair }) {
  const [decks, setDecks] = useState([]);
  const [modo, setModo] = useState(entrarEm ? "entrar" : abrirLab ? "laboratorio" : lembrar.current.modo ?? "bot");
  const [relogio, setRelogio] = useState(lembrar.current.relogio ?? 0);
  const [codigo, setCodigo] = useState("");
  const [salaInfo, setSalaInfo] = useState(null);
  const [escolha, setEscolha] = useState(["", ""]);
  const [semente, setSemente] = useState("");
  const [erro, setErro] = useState(null);
  const [criando, setCriando] = useState(false);
  const [colado, setColado] = useState("");
  const { laboratorio } = useConfig(), [montagem, setMontagem] = useState(lerMontagem);
  useEffect(() => { if (abrirLab) mudarConfig({ laboratorio: true }); }, [abrirLab]);
  const [importados, setImportados] = useState(lembrar.current.importados ?? []);

  useEffect(() => {
    api.decks().then((lista) => {
      setDecks(lista);
      const doLab = modo === "laboratorio" && montagem.escolha.length === 2 && montagem.escolha.every((c) => lista.some((d) => d.chave === c)) ? montagem.escolha : null;
      setEscolha(lembrar.current.escolha ?? doLab ?? [lista[0]?.chave ?? "", (lista[1] ?? lista[0])?.chave ?? ""]);
    }).catch((e) => setErro(e.message));
    if (entrarEm) api.verSala(entrarEm).then(setSalaInfo).catch((e) => setErro(e.message));
  }, [entrarEm]);

  const criar = async () => {
    setCriando(true); setErro(null);
    try {
      lembrar.current = { modo: modo === "entrar" ? "online" : modo, escolha, importados, relogio };
      const deDe = (chave) => importados.find((d) => d.chave === chave)?.deck ?? chave;
      if (modo === "online" || modo === "entrar") {
        const r = modo === "online" ? await api.criarSala(deDe(escolha[0]), relogio) : await api.entrarSala(entrarEm, deDe(escolha[0]));
        comecar({ sala: r.codigo, token: r.token, jogador: r.jogador, nova: true });
        return;
      }
      const lab = modo === "laboratorio" && { ativo: montagem.ativo, lados: montagem.lados.map((l, k) => ajustar(l, cartas.get(escolhidos[k].alterEgo), cartas, escolhidos[k].drops ?? escolhidos[k].deck?.dropPile)) };
      if (lab) guardarMontagem(lab, escolha);
      const r = await api.criar({ modo: lab ? "local" : modo, decks: escolha.map(deDe), ...(lab ? { montagem: lab } : {}), ...(semente !== "" ? { semente: Number(semente) } : {}) });
      comecar({ partida: r.id, jogador: modo === "bot" ? r.jogador : 0, nova: true });
    } catch (e) { setErro(e.message); setCriando(false); }
  };

  /** Arquivo de partidas/ (ou baixado): o servidor confere e monta a revisão. */
  const abrirGravada = async (arquivo) => {
    if (!arquivo) return;
    setErro(null);
    let registro;
    try { registro = JSON.parse(await arquivo.text()); } catch { setErro("Este arquivo não é uma partida gravada pela mesa."); return; }
    try { comecar({ rever: (await api.reverArquivo(registro)).id }); } catch (e) { setErro(e.message); }
  };

  const importar = async () => {
    setErro(null);
    try {
      const r = await api.importar(colado);
      const chave = `importado-${importados.length + 1}`;
      setImportados((l) => [...l, { chave, alterEgo: r.deck.alterEgoId, nome: `${r.nome} (importado ${importados.length + 1})`, cartas: r.cartas, deck: r.deck }]);
      setEscolha((e) => [chave, e[1]]);
      setColado("");
    } catch (e) { setErro(e.message); }
  };

  const todos = [...decks, ...importados], escolhidos = escolha.map((c) => todos.find((d) => d.chave === c));
  const rotulos = modo === "bot" ? ["Seu deck", "Deck do bot"] : ["local", "laboratorio"].includes(modo) ? ["Deck do Jogador 1", "Deck do Jogador 2"] : ["Seu deck"];
  const lados = modo === "online" || modo === "entrar" ? [0] : [0, 1];
  const textoBotao = criando ? "Preparando…" : modo === "online" ? "Criar sala" : modo === "entrar" ? `Entrar na sala ${entrarEm}` : "Começar";
  return (
    <div className="inicio">
      <h1>Alter Ego</h1>
      <p className="sub">Mesa de teste</p>

      {modo === "entrar" ? (
        <div className="entrar-sala">
          <h2>Sala {entrarEm}</h2>
          {salaInfo && [0, 1].some((j) => tokens.ler(entrarEm, j)) && (
            <button className="principal" onClick={() => { const j = tokens.ler(entrarEm, 1) ? 1 : 0; comecar({ sala: entrarEm, token: tokens.ler(entrarEm, j), jogador: j }); }}>
              Voltar à minha partida nesta sala
            </button>
          )}
          {salaInfo && (salaInfo.completa ? <p className="aviso-erro fixo">Esta sala já tem dois jogadores.</p>
            : <p className="dica">Quem criou joga com {cartas.get(salaInfo.alterEgo)?.name ?? "?"}{salaInfo.relogio ? `; relógio de ${salaInfo.relogio} minutos para cada um` : ""}. Escolha seu deck.</p>)}
          <button onClick={aoSair}>Voltar ao início</button>
        </div>
      ) : (
        <div className="modos">
          <button className={modo === "bot" ? "ativo" : ""} onClick={() => setModo("bot")}>Contra o bot</button>
          <button className={modo === "local" ? "ativo" : ""} onClick={() => setModo("local")}>Duas pessoas neste aparelho</button>
          <button className={modo === "online" ? "ativo" : ""} onClick={() => setModo("online")}>Online (outro aparelho)</button>
          {laboratorio && <button className={modo === "laboratorio" ? "ativo" : ""} onClick={() => setModo("laboratorio")}>Laboratório</button>}
        </div>
      )}

      {modo === "online" && (
        <div className="entrar-sala">
          <label>Relógio por jogador:{" "}
            <select value={relogio} onChange={(e) => setRelogio(Number(e.target.value))}>
              {RELOGIOS.map((m) => <option key={m} value={m}>{m ? `${m} minutos` : "sem relógio"}</option>)}
            </select>
          </label>
          <p className="dica">Ou entre numa sala que alguém criou:</p>
          <form onSubmit={(e) => { e.preventDefault(); if (codigo.length === 6) location.hash = `sala=${codigo}`; }}>
            <input value={codigo} maxLength={6} placeholder="CÓDIGO" onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} />
            <button type="submit" disabled={codigo.length !== 6}>Entrar</button>
          </form>
        </div>
      )}

      <div className="escolha-decks">
        {lados.map((k) => (
          <label key={k}>
            <span>{rotulos[k]}</span>
            <div className="opcoes-deck">
              {todos.map((d) => {
                const ae = cartas.get(d.alterEgo);
                return (
                  <button key={d.chave} className={escolha[k] === d.chave ? "ativo" : ""}
                    onClick={() => setEscolha((e) => e.map((x, n) => (n === k ? d.chave : x)))}>
                    <img src={`/cards/${d.alterEgo}.jpg`} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                    <b>{d.nome}</b>
                    <small>
                      {ae.colors.map((c) => <i key={c} style={{ background: CORES[c] }} />)}
                      {d.cartas} cartas
                    </small>
                  </button>
                );
              })}
            </div>
          </label>
        ))}
      </div>

      {modo === "laboratorio" && escolhidos.every(Boolean) && <Laboratorio montagem={montagem} mudar={setMontagem} decks={escolhidos} cartas={cartas} />}

      <details className="avancado">
        <summary>Importar deck do site</summary>
        <p className="dica">No montador de decks do site, use Exportar e cole o texto aqui. Sem a divisão dos DROPs, a mesa pergunta antes do dado.</p>
        <textarea rows={6} value={colado} onChange={(e) => setColado(e.target.value)} placeholder={"ALTER EGO: Burnout [AE-0001]\nDECK (50/50)\n4x Bola de Fogo [ACE-0001]\n..."} />
        <button onClick={importar} disabled={!colado.trim()}>Importar</button>
      </details>

      <details className="avancado">
        <summary>Rever uma partida gravada</summary>
        <p className="dica">Escolha um arquivo .json da pasta partidas/. A mesa mostra a partida passo a passo.</p>
        <input type="file" accept=".json,application/json" onChange={(e) => { abrirGravada(e.target.files[0]); e.target.value = ""; }} />
      </details>

      {lados.length === 2 && <details className="avancado">
        <summary>Opções</summary>
        <label>Semente (para repetir uma partida): <input inputMode="numeric" value={semente} onChange={(e) => setSemente(e.target.value.replace(/\D/g, ""))} placeholder="sorteada" /></label>
      </details>}

      <button className="principal grande" onClick={criar} disabled={criando || !escolha[0] || (lados.length === 2 && !escolha[1]) || salaInfo?.completa}>
        {textoBotao}
      </button>
      {erro && <p className="aviso-erro fixo">{erro}</p>}

      {modo === "laboratorio" ? <>
        <p className="aviso">As partidas do Laboratório não são gravadas nem ensinam o bot.</p>
        <button onClick={() => { mudarConfig({ laboratorio: false }); lembrar.current = {}; aoSair(); setModo("bot"); }}>Esconder o Laboratório</button>
      </> : <p className="aviso">As partidas ajudam o bot a aprender. Nenhum nome é gravado.</p>}
      <p className="dica">Só aparecem decks com todas as cartas já implementadas. São decks de teste, não os decks iniciais do jogo.</p>
    </div>
  );
}
