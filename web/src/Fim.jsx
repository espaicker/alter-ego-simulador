import { useState } from "react";
import { MOTIVOS, corDoLado } from "./textos.js";

/** Linhas do resumo: [texto, valor de cada lado]. */
const LINHAS = [
  ["Vida no fim", (l) => l.vida],
  ["Dano causado", (l) => l.dano],
  ["Com ataques e Alter Ego", (l) => l.dano - l.danoCartas, true],
  ["Com efeitos de cartas", (l) => l.danoCartas, true],
  ["Ataques", (l) => l.ataques],
  ["Cartas jogadas", (l) => l.cartas],
];

function Resumo({ ctx, resumo, verCarta }) {
  const lados = [ctx.eu, 1 - ctx.eu];
  return (
    <table className="resumo">
      <thead><tr><th scope="col">{resumo.turnos} {resumo.turnos === 1 ? "turno" : "turnos"}</th>{lados.map((j) => <th key={j} scope="col" style={{ color: corDoLado(ctx, j) }}>{ctx.nome(j)}</th>)}</tr></thead>
      <tbody>
        {LINHAS.map(([texto, valor, parte]) => (
          <tr key={texto} className={parte ? "parte" : ""}><th scope="row">{texto}</th>{lados.map((j) => <td key={j}>{valor(resumo.lados[j])}</td>)}</tr>
        ))}
        {resumo.lados.some((l) => l.melhor) && (
          <tr><th scope="row">Efeito de carta que mais causou dano</th>
            {lados.map((j) => { const m = resumo.lados[j].melhor; return <td key={j}>{m ? <><button className="nome-carta" onClick={() => verCarta(m.id)}>{ctx.cartas.get(m.id).name}</button> ({m.dano})</> : "–"}</td>; })}
          </tr>
        )}
      </tbody>
    </table>
  );
}

/**
 * Fim da partida. `sala` só existe no online: lá a revanche precisa dos dois.
 * `fazer` = { revanche(quer), rever(), trocar() }; os dois primeiros devolvem promessa quando falam com o servidor.
 */
export function Fim({ ctx, dados, sala, fazer, verCarta, frases }) {
  const [oculto, setOculto] = useState(false), [ocupado, setOcupado] = useState(false);
  const { modo, gravada, resumo, laboratorio: lab } = dados, { fim } = ctx.v;
  const pedi = sala?.revanche[ctx.eu], pediu = sala?.revanche[1 - ctx.eu], saiu = sala && !sala.conectados[1 - ctx.eu];
  const chamar = async (f) => { setOcupado(true); try { await f(); } finally { setOcupado(false); } };
  if (oculto) return <button className="principal botao-nova" onClick={() => setOculto(false)}>{pediu && !pedi ? "O oponente quer revanche" : "Ver o resultado"}</button>;
  const texto = fim.vencedor === null ? "Empate"
    : modo === "local" ? `Jogador ${fim.vencedor + 1} venceu`
    : fim.vencedor === ctx.eu ? "Você venceu!" : modo === "online" ? "O oponente venceu" : "O bot venceu";
  return (
    <div className="fundo-escuro">
      <div className="caixa-fim">
        <h1>{texto}</h1>
        <p>{MOTIVOS[fim.motivo] ?? fim.motivo}</p>
        {resumo && <Resumo ctx={ctx} resumo={resumo} verCarta={verCarta} />}
        {sala && <p className="recado" role="status">{saiu ? "O oponente saiu ou está revendo a partida." : pedi ? "Esperando o oponente aceitar a revanche…" : pediu ? "O oponente quer revanche." : ""}</p>}
        <button className="principal grande" disabled={ocupado || (saiu && !pedi)} onClick={() => chamar(() => fazer.revanche(!pedi))}>
          {pedi ? "Cancelar o pedido" : pediu ? "Aceitar revanche" : lab ? "Recomeçar" : "Revanche"}
        </button>
        <div className="fim-botoes">
          {fazer.rever && <button disabled={ocupado} onClick={() => chamar(fazer.rever)}>Rever a partida</button>}
          <button onClick={fazer.trocar}>{sala ? "Sair e trocar decks" : lab ? "Mudar a montagem" : "Trocar decks"}</button>
          <button onClick={() => setOculto(true)}>Ver a mesa</button>
        </div>
        {frases}
        {gravada && <p className="dica">Gravada em partidas/{gravada}</p>}
      </div>
    </div>
  );
}
