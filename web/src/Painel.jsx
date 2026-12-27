import { useState } from "react";
import { Icone } from "./Icone.jsx";
import { PARADAS, Tecla, useConfig } from "./Config.jsx";
import { Registro } from "./Registro.jsx";
import { corDoLado, fonteDoItem, nomeAlvo, tituloItem } from "./textos.js";

export const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

const BARRA_FASES = [["preparacao", "Ativação"], ["compra", "Compra"], ["drops", "DROPs"], ["principal", "Principal"], ["combate", "Combate"], ["final", "Final"]];

/** Painel lateral: turno, fases, pilha, ações, registro e rodapé. No celular vira a barra de baixo. */
export function Painel({ ctx, itens, focar, vez, relogio, semRede, enviando, jogadas, enviar, fluxo, desfazer, desistir, usarHabilidade, trocarSom, abrir, registro, previaDano, controles, online, frases, lab }) {
  const { v, eu } = ctx, { passar, atacar } = jogadas;
  const efeito = !passar ? "" : v.pilha.length ? "resolve o topo da pilha" : v.combate ? "segue para o dano"
    : v.fase === "principal" && v.ativo === eu ? "encerra o seu turno" : "";
  const { passando, controle, parada, trocarParada, passarAte, nadaMais } = fluxo;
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

      {controles || <div className="acoes">
        <button className={`passar ${nadaMais ? "aceso" : ""}`} onClick={() => enviar(passar)} disabled={!passar || enviando}>
          Passar prioridade<Tecla de="passar" />{(nadaMais || efeito) && <small>{nadaMais ? "Nada mais a fazer" : efeito}</small>}
        </button>
        {passando ? (
          <button className="selo-fluxo" onClick={fluxo.cancelar}>
            {passando === "turno" ? "Passando até o fim do turno" : "Passando até haver resposta"}<small><span className="so-teclado">Esc cancela</span><span className="so-toque">Toque para cancelar</span></small>
          </button>
        ) : <>
          <button className="ate" onClick={() => passarAte("resposta")} disabled={!passarAte || enviando} title="Passa toda prioridade até o oponente fazer algo que você possa responder, aparecer uma escolha ou começar o seu turno">
            Até haver resposta<Tecla de="ateResposta" />
          </button>
          <button className="ate" onClick={() => passarAte("turno")} disabled={!passarAte || enviando} title="Passa tudo até este turno acabar. Só para nas escolhas obrigatórias">
            {v.ativo === eu ? "Encerrar turno" : "Passar o turno"}<Tecla de="ateTurno" />
          </button>
        </>}
        <div className="caixa-atacar">
          <button className="atacar" onClick={() => enviar(atacar)} disabled={!atacar || enviando} aria-describedby={previaDano ? "previa-dano" : undefined}>
            <Icone nome="ataque" /> Atacar<Tecla de="atacar" />{previaDano && <small className="so-toque">{previaDano.dano} de dano</small>}
          </button>
          {previaDano && (
            <div className="previa-dano" id="previa-dano" role="tooltip">
              <p>Ataque {previaDano.ataque} − defensivas {previaDano.defensivas} − DEF {previaDano.defesa} = <b>{previaDano.dano} de dano</b></p>
              <small>Com a mesa como está. Efeitos “ao atacar” e respostas do oponente ainda podem mudar.</small>
            </div>
          )}
        </div>
        <button className="habilidade" onClick={usarHabilidade} disabled={!usarHabilidade || enviando}>Habilidade<Tecla de="habilidade" /></button>
        {desfazer && <button className="desfazer" onClick={desfazer} disabled={enviando}>{online ? "Pedir para desfazer" : "Desfazer"}<Tecla de="desfazer" /></button>}
        <button className={`parada ${controle ? "presa" : ""}`} onClick={trocarParada} title={PARADAS[parada][1]}>
          {controle ? <><b>Controle total</b> {controle === "turno" ? "neste turno" : "com Ctrl"}</> : <>Parar: <b>{PARADAS[parada][0]}</b></>}
        </button>
      </div>}

      <Registro ctx={ctx} {...registro} focar={focar} verTudo={() => abrir("registro")} />

      <Rodape desistir={desistir} trocarSom={trocarSom} abrir={abrir} frases={frases} lab={lab} />
    </aside>
  );
}

function Rodape({ desistir, trocarSom, abrir, frases, lab }) {
  const [certeza, setCerteza] = useState(false);
  const { som } = useConfig();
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
      {frases}
      <button className="so-celular" onClick={() => abrir("registro")}>Registro</button>
      <button onClick={trocarSom} aria-pressed={som} title={som ? "Desligar o som" : "Ligar o som"}>{som ? "Com som" : "Sem som"}<Tecla de="som" /></button>
      <button onClick={() => abrir("tapete")}>Tapete</button>
      <button onClick={() => abrir("ajustes")}>Ajustes</button>
      {lab ? <><button onClick={lab.recomecar}>Recomeçar</button><button onClick={lab.montagem}>Montagem</button></>
        : <button onClick={() => setCerteza(true)} disabled={!desistir}>Desistir</button>}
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
