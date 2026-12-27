import { Tecla } from "./Config.jsx";
import { VELOCIDADES } from "./useRevisao.js";

/** Controles da partida gravada, no lugar dos botões de jogar. */
export function ControlesRever({ ctx, rever, sair }) {
  const { passo, ultimo, turnos, visao, setVisao, tocando, tocar, ir, andar, velocidade, setVelocidade } = rever;
  const turno = turnos[passo];
  return (
    <div className="rever" role="group" aria-label="Rever a partida">
      <p><b>Revendo</b> <span>{turno ? `Turno ${turno}` : "Preparação"}, passo {passo + 1} de {ultimo + 1}</span></p>
      <input type="range" min="0" max={ultimo} value={passo} onChange={(e) => ir(Number(e.target.value))} aria-label="Passo da partida" />
      <div className="rever-botoes">
        <button onClick={() => ir(0)} disabled={!passo} aria-label="Ir para o começo" title="Começo">⏮&#xFE0E;</button>
        <button onClick={() => andar(-1)} disabled={!passo} aria-label="Passo anterior" title="Passo anterior (←)">◀&#xFE0E;</button>
        <button className="principal" onClick={tocar}>{tocando ? "Pausar" : "Tocar"}<Tecla de="passar" /></button>
        <button onClick={() => andar(1)} disabled={passo === ultimo} aria-label="Próximo passo" title="Próximo passo (→)">▶&#xFE0E;</button>
        <button onClick={() => ir(ultimo)} disabled={passo === ultimo} aria-label="Ir para o fim" title="Fim">⏭&#xFE0E;</button>
      </div>
      <div className="rever-opcoes">
        <label>Velocidade
          <select value={velocidade} onChange={(e) => setVelocidade(Number(e.target.value))}>
            {VELOCIDADES.map((x) => <option key={x} value={x}>{String(x).replace(".", ",")}×</option>)}
          </select>
        </label>
        <label>Ver a mão de
          <select value={visao} onChange={(e) => setVisao(e.target.value === "todos" ? "todos" : Number(e.target.value))}>
            {[0, 1].map((j) => <option key={j} value={j}>{ctx.nome(j)}</option>)}
            <option value="todos">Todos</option>
          </select>
        </label>
      </div>
      <button className="rever-sair" onClick={sair}>Sair da revisão</button>
    </div>
  );
}
