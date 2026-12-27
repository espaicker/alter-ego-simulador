import { useState } from "react";
import { Icone } from "./Icone.jsx";
import { ligarSom, somLigado, tocar } from "./sons.js";
import { corDoLado, fonteDoItem, nomeAlvo, tituloItem } from "./textos.js";

export const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

const BARRA_FASES = [["preparacao", "Ativação"], ["compra", "Compra"], ["drops", "DROPs"], ["principal", "Principal"], ["combate", "Combate"], ["final", "Final"]];

/** Painel lateral: turno, fases, pilha, ações, registro e rodapé. No celular vira a barra de baixo. */
export function Painel({ ctx, itens, focar, vez, relogio, semRede, enviando, jogadas, enviar, desfazer, desistir, usarHabilidade, verRegistro, verTapete }) {
  const { v, eu } = ctx, { passar, atacar } = jogadas;
  const efeito = !passar ? "" : v.pilha.length ? "resolve o topo da pilha" : v.combate ? "segue para o dano"
    : v.fase === "principal" && v.ativo === eu ? "encerra o seu turno" : "";
  return (
    <aside className="painel">
      <header className="turno">
        <h2>{v.turno ? `Turno ${v.turno}` : "Preparação"}</h2>
        {v.turno > 0 && <span className="de-quem" style={{ "--cj": corDoLado(ctx, v.ativo) }}>{ctx.nome(v.ativo)}</span>}
        {relogio && (
          <div className="relogios">
            {[1 - eu, eu].map((j) => (
              <span key={j} className={`${vez === j ? "correndo" : ""} ${relogio(j) < 60000 ? "pouco" : ""}`}><Icone nome="turno" /> {ctx.nome(j)} <b>{mmss(relogio(j))}</b></span>
            ))}
          </div>
        )}
        {semRede && <span className="sem-rede">Reconectando…</span>}
      </header>

      <ol className="fases" aria-label="Fases do turno">
        {BARRA_FASES.map(([id, nome]) => <li key={id} className={v.fase === id ? "atual" : ""} aria-current={v.fase === id ? "step" : undefined}>{nome}</li>)}
      </ol>

      <Pilha ctx={ctx} itens={itens} focar={focar} />

      <div className="acoes">
        <button className="passar" onClick={() => enviar(passar)} disabled={!passar || enviando}>
          Passar prioridade{efeito && <small>{efeito}</small>}
        </button>
        <button className="atacar" onClick={() => enviar(atacar)} disabled={!atacar || enviando}><Icone nome="ataque" /> Atacar</button>
        <button onClick={usarHabilidade} disabled={!usarHabilidade || enviando}>Habilidade</button>
        {desfazer && <button className="desfazer" onClick={desfazer} disabled={enviando}>Desfazer</button>}
      </div>

      <section className="registro">
        <h3>Registro</h3>
        <ol>{v.historico.slice(-30).reverse().map((t, k) => <li key={v.historico.length - k}>{t}</li>)}</ol>
      </section>

      <Rodape desistir={desistir} verRegistro={verRegistro} verTapete={verTapete} />
    </aside>
  );
}

function Rodape({ desistir, verRegistro, verTapete }) {
  const [certeza, setCerteza] = useState(false);
  const [som, setSom] = useState(somLigado);
  const trocarSom = () => { ligarSom(!som); setSom(!som); if (!som) tocar("escolher"); };
  if (certeza && desistir) {
    return (
      <footer className="rodape">
        <button className="perigo" onClick={() => { setCerteza(false); desistir(); }}>Desistir e perder</button>
        <button onClick={() => setCerteza(false)}>Continuar</button>
      </footer>
    );
  }
  return (
    <footer className="rodape">
      <button className="so-celular" onClick={verRegistro}>Registro</button>
      <button onClick={trocarSom} aria-pressed={som} title={som ? "Desligar o som" : "Ligar o som"}>{som ? "Com som" : "Sem som"}</button>
      <button onClick={verTapete}>Tapete</button>
      <button onClick={() => setCerteza(true)} disabled={!desistir}>Desistir</button>
    </footer>
  );
}

function Pilha({ ctx, itens, focar }) {
  return (
    <section className="pilha-painel">
      <h3><Icone nome="pilha" /> Pilha {itens.length > 0 && <b>{itens.length}</b>}</h3>
      {!itens.length && <p className="dica">Vazia</p>}
      <ol>
        {[...itens].reverse().map((item, k) => {
          const f = fonteDoItem(ctx, item), resolvendo = String(item.id).startsWith("R");
          return (
            <li key={item.id} id={`p-${item.id}`} className={`item-pilha ${resolvendo ? "resolvendo" : ""}`} style={{ "--cj": corDoLado(ctx, item.ctrl) }}
              onMouseEnter={(e) => f.dados && focar(f.dados.id, e)} onMouseLeave={() => focar(null)}>
              <span className="item-ordem">{resolvendo ? "Resolvendo" : item.suspensa ? "Interrompido: continua depois" : k === 0 ? "Resolve primeiro" : ""}</span>
              <b>{tituloItem(ctx, item)}</b> <small>{ctx.nome(item.ctrl)}</small>
              {f.dados && <p>{f.dados.effect}</p>}
              {item.alvo !== undefined && item.alvo !== null && <p className="item-alvo">Alvo: {nomeAlvo(ctx, item.alvo)}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
