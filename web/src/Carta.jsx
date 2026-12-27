import { useState } from "react";
import { CORES } from "./textos.js";

const semImagem = new Set();

/** Uma carta. Sem imagem, mostra o texto. `virada` = desativada. */
export function Carta({ dados, oculta, id, classe = "", clicavel, marcada, virada, atributo, onClick, onFoco, titulo }) {
  const [, recarregar] = useState(0);
  if (oculta || !dados) {
    return <div id={id} className={`carta verso ${classe}`} title={titulo ?? "Carta escondida"}><span>AE</span></div>;
  }
  const cor = CORES[dados.colors?.[0]] ?? "#888";
  const temImagem = !semImagem.has(dados.id);
  const classes = ["carta", classe, clicavel && "clicavel", marcada && "marcada", virada && "virada"].filter(Boolean).join(" ");
  return (
    <div
      id={id}
      className={classes}
      style={{ "--cor": cor }}
      title={titulo ?? dados.name}
      onClick={onClick}
      onMouseEnter={onFoco && ((e) => onFoco(dados.id, e))}
      onMouseLeave={onFoco && (() => onFoco(null))}
      role={clicavel ? "button" : undefined}
      tabIndex={clicavel ? 0 : undefined}
      onKeyDown={clicavel ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick?.(); } } : undefined}
    >
      {temImagem ? (
        <img src={`/cards/${dados.id}.jpg`} alt={dados.name} draggable={false} decoding="sync"
          onError={() => { semImagem.add(dados.id); recarregar((n) => n + 1); }} />
      ) : (
        <TextoCarta dados={dados} />
      )}
      {atributo !== undefined && <span className="selo">{atributo}</span>}
    </div>
  );
}

export function TextoCarta({ dados, grande }) {
  const a = dados.attributes ?? {};
  return (
    <div className={`texto-carta ${grande ? "grande" : ""}`}>
      <div className="tc-topo">
        <b>{dados.name}</b>
        {dados.cost !== null && dados.cost !== undefined && <span className="custo">{dados.cost}</span>}
      </div>
      <div className="tc-tipo">{[dados.type, dados.subtype].filter(Boolean).join(" · ")}</div>
      <div className="tc-efeito">{dados.effect}</div>
      <div className="tc-atrib">
        {a.vida !== undefined && <span>♥ {a.vida}</span>}
        {a.ataque !== undefined && <span>⚔ {a.ataque}</span>}
        {a.defesa !== undefined && <span>⛨ {a.defesa}</span>}
      </div>
    </div>
  );
}

/** Carta grande com o texto ao lado, para ler antes de decidir. */
export function CartaAmpliada({ dados }) {
  if (!dados) return null;
  return (
    <div className="ampliada">
      <Carta dados={dados} classe="g" />
      <div className="ampliada-texto">
        <h3>{dados.name}</h3>
        <p className="tc-tipo">
          {[dados.type, dados.subtype].filter(Boolean).join(" · ")}
          {dados.cost !== null && dados.cost !== undefined && ` · custo ${dados.cost} ${dados.colors?.[0] ?? ""}`}
        </p>
        <p className="efeito">{dados.effect}</p>
      </div>
    </div>
  );
}
