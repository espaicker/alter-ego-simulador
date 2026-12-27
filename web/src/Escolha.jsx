import { useState } from "react";
import { Carta } from "./Carta.jsx";
import { Tecla } from "./Config.jsx";
import { CORES, dadosInst, rotuloOpcao, textoPagamento } from "./textos.js";

/**
 * Painel das escolhas pendentes. Só mostra as opções que o motor mandou;
 * cada botão envia { tipo: "escolher", opcao: índice }.
 */
export function Escolha({ ctx, pendente, enviar, onFoco, ultimosDrops }) {
  const escolher = (opcao) => enviar({ tipo: "escolher", opcao });
  const { tipo, opcoes, texto } = pendente;

  if (tipo === "mulligan") return <Mulligan ctx={ctx} pendente={pendente} escolher={escolher} onFoco={onFoco} />;

  // Opções ligadas a uma carta ficam agrupadas embaixo da carta.
  const comCarta = new Map(), soltas = [];
  opcoes.forEach((o, k) => {
    if (typeof o.carta === "number") {
      if (!comCarta.has(o.carta)) comCarta.set(o.carta, []);
      comCarta.get(o.carta).push(k);
    } else soltas.push(k);
  });

  // A mesma escolha de DROPs da última vez vem primeiro.
  const igual = tipo === "drops" && ultimosDrops?.length ? opcoes.findIndex((o) => o.cores.join() === ultimosDrops.join()) : -1;
  if (igual >= 0) soltas.unshift(...soltas.splice(soltas.indexOf(igual), 1));

  // Número de cada opção na ordem em que aparece (teclas 1 a 9).
  const ordem = [...[...comCarta.values()].flat(), ...soltas], numero = (k) => ordem.indexOf(k) + 1;

  return (
    <div className="escolha">
      <h2>{texto}</h2>
      {comCarta.size > 0 && (
        <div className="escolha-cartas">
          {[...comCarta].map(([i, ks]) => (
            <div key={i} className="escolha-carta">
              <Carta dados={dadosInst(ctx, i)} id={`e-${i}`} onFoco={onFoco}
                clicavel={ks.length === 1} onClick={ks.length === 1 ? () => escolher(ks[0]) : undefined} />
              <div className="escolha-botoes">
                {ks.map((k) => (
                  <button key={k} data-opcao={numero(k)} onClick={() => escolher(k)}><Tecla n={numero(k)} />{rotuloCurto(ctx, tipo, opcoes[k])}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {soltas.length > 0 && (
        <div className="escolha-botoes soltas">
          {soltas.map((k) => (
            <button key={k} data-opcao={numero(k)} className={k === igual ? "principal" : undefined} onClick={() => escolher(k)}>
              <Tecla n={numero(k)} />{k === igual && "Repetir: "}{tipo === "drops" || tipo === "monteDrops" ? <Cores ctx={ctx} tipo={tipo} o={opcoes[k]} /> : rotuloOpcao(ctx, tipo, opcoes[k])}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function rotuloCurto(ctx, tipo, o) {
  if (tipo === "ordemGatilhos") return o.nome;
  if (o.onde) return o.onde === "topo" ? "Topo" : "Fundo";
  if (o.acao) return o.acao === "manter" ? "Manter" : "Descartar";
  if (o.tipo === "jogar") {
    const alvos = [o.alvo, o.alvo2].filter((x) => x !== undefined).map((alvo) => rotuloOpcao(ctx, tipo, { alvo }));
    return `Jogar${alvos.length ? ` → ${alvos.join(" e ")}` : ""}${o.pagamento ? `, ${textoPagamento(o.pagamento)}` : ""}`;
  }
  return "Escolher";
}

function Cores({ ctx, tipo, o }) {
  if (tipo === "drops") {
    if (!o.cores.length) return <span>Nenhum</span>;
    return <span className="pastilhas">{o.cores.map((c, k) => <i key={k} style={{ background: CORES[c] }} title={c} />)}{o.cores.join(" + ")}</span>;
  }
  return (
    <span className="pastilhas">
      {Object.entries(o.monte).map(([c, q]) => <span key={c}><i style={{ background: CORES[c] }} />{q} {c}</span>)}
    </span>
  );
}

function Mulligan({ ctx, pendente, escolher, onFoco }) {
  const mao = ctx.v.jogadores[ctx.eu].mao;
  const [trocar, setTrocar] = useState(() => new Set());
  const alternar = (i) => setTrocar((t) => { const n = new Set(t); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const confirmar = () => {
    const k = pendente.opcoes.findIndex((o) => o.trocar.length === trocar.size && o.trocar.every((i) => trocar.has(i)));
    if (k >= 0) escolher(k);
  };
  return (
    <div className="escolha">
      <h2>{pendente.texto}</h2>
      <p className="dica">Toque nas cartas que quer trocar. Elas vão para o fundo do deck e você compra a mesma quantidade.</p>
      <div className="escolha-cartas">
        {mao.map((i, k) => (
          <div key={i} data-opcao={k + 1} className={`escolha-carta ${trocar.has(i) ? "trocar" : ""}`}>
            <Carta dados={dadosInst(ctx, i)} clicavel marcada={trocar.has(i)} onClick={() => alternar(i)} onFoco={onFoco} />
            <small><Tecla n={k + 1} />{trocar.has(i) ? "Trocar" : "Manter"}</small>
          </div>
        ))}
      </div>
      <div className="escolha-botoes soltas">
        <button className="principal" data-opcao={mao.length + 1} onClick={confirmar}>
          <Tecla n={mao.length + 1} />          {trocar.size ? `Trocar ${trocar.size} carta${trocar.size > 1 ? "s" : ""}` : "Manter todas"}
        </button>
      </div>
    </div>
  );
}
