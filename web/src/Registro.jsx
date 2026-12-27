import { useMemo, useState } from "react";
import { Icone } from "./Icone.jsx";
import { Tecla } from "./Config.jsx";
import { corDoLado } from "./textos.js";
import { FILTROS, filtrar, leitor, porTurno } from "./registro.js";

const ICONES = {
  jogada: "mao", habilidade: "desativar", ataque: "ataque", dano: "vida", vida: "vida", destruida: "descarte",
  anexo: "anexar", compra: "comprar", descarte: "descarte", volta: "exumar", ativa: "drop",
};

export function Linha({ ctx, l, verCarta, focar }) {
  return (
    <li className={`linha-registro ${l.tipo}`} style={l.jogador === null ? undefined : { "--cj": corDoLado(ctx, l.jogador) }}>
      <span className="simbolo">{ICONES[l.tipo] && <Icone nome={ICONES[l.tipo]} />}</span>
      <span>
        {l.partes.map((p, k) => {
          if (typeof p === "string") return p;
          if (p.carta) {
            return (
              <button key={k} className="nome-carta" onMouseEnter={(e) => focar(p.carta, e)} onMouseLeave={() => focar(null)}
                onClick={() => { focar(null); verCarta(p.carta); }}>{p.nome}</button>
            );
          }
          const nome = ctx.nome(p.jogador);
          return <b key={k} style={{ color: corDoLado(ctx, p.jogador) }}>{k ? nome.replace(/^Você$/, "você") : nome}</b>;
        })}
      </span>
    </li>
  );
}

/** Uma linha do histórico sozinha, pela posição. */
export function LinhaSolta({ ctx, n, ...resto }) {
  const ler = useMemo(() => leitor(ctx.cartas), [ctx.cartas]);
  return <Linha ctx={ctx} l={{ n, ...ler(ctx.v.historico[n]) }} {...resto} />;
}

/** Turnos do mais novo ao mais velho. No painel só o turno atual vem aberto; na janela (`todos`), todos. */
function Turnos({ ctx, turnos, todos, ...resto }) {
  if (!turnos.length) return <p className="dica">Nada deste tipo ainda.</p>;
  const lista = [...turnos].reverse();
  return (
    <div className="turnos-registro">
      {lista.map((t, k) => (
        <details key={t.turno} open={todos || k === 0}>
          <summary>
            {t.turno ? <>Turno {t.turno} <b style={{ color: corDoLado(ctx, t.jogador) }}>{ctx.nome(t.jogador)}</b></> : "Preparação"}
          </summary>
          <ol>{[...t.linhas].reverse().map((l) => <Linha key={l.n} ctx={ctx} l={l} {...resto} />)}</ol>
        </details>
      ))}
    </div>
  );
}

function Filtro({ valor, mudar }) {
  return (
    <div className="segmentos filtro-registro" style={{ "--n": FILTROS.length }} role="group" aria-label="Filtrar o registro">
      {FILTROS.map(([id, nome]) => <button key={id} aria-pressed={valor === id} onClick={() => mudar(id)}>{nome}</button>)}
    </div>
  );
}

function useTurnos(ctx) {
  const ler = useMemo(() => leitor(ctx.cartas), [ctx.cartas]);
  return useMemo(() => porTurno(ctx.v.historico, ler), [ctx.v.historico, ler]);
}

/** Registro do painel lateral: recolhido, só as 3 últimas linhas; aberto, os turnos com filtro. */
export function Registro({ ctx, aberto, alternar, verTudo, ...resto }) {
  const turnos = useTurnos(ctx), [filtro, setFiltro] = useState("tudo");
  return (
    <section className={`registro ${aberto ? "aberto" : ""}`}>
      <h3>
        <button className="abre-registro" onClick={alternar} aria-expanded={aberto}><i aria-hidden="true" />Registro <Tecla de="registro" /></button>
        {aberto && <button className="ver-tudo" onClick={verTudo}>Ampliar</button>}
      </h3>
      {aberto ? (
        <>
          <Filtro valor={filtro} mudar={setFiltro} />
          <Turnos key={filtro} ctx={ctx} turnos={filtrar(turnos, filtro)} {...resto} />
        </>
      ) : (
        <ol>{turnos.flatMap((t) => t.linhas).slice(-3).reverse().map((l) => <Linha key={l.n} ctx={ctx} l={l} {...resto} />)}</ol>
      )}
    </section>
  );
}

/** Janela grande, com a partida inteira. */
export function JanelaRegistro({ ctx, fechar, ...resto }) {
  const turnos = useTurnos(ctx), [filtro, setFiltro] = useState("tudo");
  return (
    <div className="fundo-escuro" onClick={fechar}>
      <div className="caixa-historico" role="dialog" aria-label="Registro da partida" onClick={(e) => e.stopPropagation()}>
        <h3>Registro</h3>
        <Filtro valor={filtro} mudar={setFiltro} />
        <Turnos key={filtro} ctx={ctx} turnos={filtrar(turnos, filtro)} todos {...resto} />
        <button onClick={fechar}>Fechar</button>
      </div>
    </div>
  );
}
