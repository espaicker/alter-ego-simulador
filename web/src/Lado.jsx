import { Carta } from "./Carta.jsx";
import { Icone } from "./Icone.jsx";
import { Mao } from "./Mao.jsx";
import { CORES, aeDe, corDoLado, dadosInst, dropDe } from "./textos.js";

/** Quanto cada carta anexada aparece por baixo do Alter Ego, em unidades da mesa. Com muitas, aperta para caber. */
const passoAnexo = (n) => (n <= 2 ? 38 : 102 / n);

/** Uma metade da mesa. A do oponente é a mesma, girada: anexos para cima, DROPs no alto, deck à esquerda. */
export function Lado({ ctx, j, rival, vez, jogadasDe, abrir, abrirAE, abrirDescarte, focar, tapete }) {
  const { v } = ctx, p = v.jogadores[j], ae = aeDe(ctx, j);
  const mao = Array.isArray(p.mao) ? p.mao : null;
  const perdeu = v.fim && v.fim.vencedor !== null && v.fim.vencedor !== j, caindo = ctx.anima?.tipo === "fim" && ![null, j].includes(ctx.anima.eventos[0].vencedor);

  return (
    <>
      {rival && (mao ? <MaoAberta ctx={ctx} j={j} mao={mao} abrir={abrir} focar={focar} /> : <MaoFechada j={j} n={p.mao} nome={ctx.nome(j)} />)}
      <section className={`lado ${rival ? "rival" : "meu"} ${vez === j ? "com-vez" : ""} ${perdeu ? "perdeu" : ""} ${caindo ? "caindo" : ""} ${tapete ? "com-tapete" : ""}`} style={{ "--ae": corDoLado(ctx, j), background: tapete }} aria-label={`Lado de ${ctx.nome(j)}`}>
        <div className="canto drops-canto"><MonteDrops j={j} p={p} /></div>

        <div className="centro">
          <div className="linha-ae">
            <Taticas ctx={ctx} p={p} jogadasDe={jogadasDe} abrir={abrir} focar={focar} />
            <AlterEgo ctx={ctx} j={j} p={p} ae={ae} rival={rival} acoes={!rival && jogadasDe("AE").length > 0} abrir={abrir} abrirAE={abrirAE} focar={focar} />
            <Atributos ctx={ctx} j={j} p={p} ae={ae} />
          </div>
          <div className="drops">
            {p.drops.map((d, k) => (
              <Carta key={k} id={`d-${j}-${k}`} dados={dropDe(ctx.cartas, d.cor)} classe="drop"
                virada={!d.ativo} titulo={`DROP ${d.cor}${d.ativo ? "" : " (desativado)"}`} />
            ))}
            {!p.drops.length && <span className="vazio">Sem DROPs</span>}
          </div>
        </div>

        <div className="canto deck-canto">
          <div className="monte" id={`deck-${j}`} title="Baralho de compra">
            <div className="carta verso m" />
            <small><Icone nome="deck" /> Deck <b>{p.deck}</b></small>
          </div>
          <Descarte ctx={ctx} j={j} p={p} jogadasDe={jogadasDe} abrirDescarte={abrirDescarte} focar={focar} />
        </div>
      </section>
      {!rival && <Mao ctx={ctx} mao={mao ?? []} jogadasDe={jogadasDe} abrir={abrir} focar={focar} />}
    </>
  );
}

function AlterEgo({ ctx, j, p, ae, rival, acoes, abrir, abrirAE, focar }) {
  const n = p.anexos.length, passo = passoAnexo(n);
  const faz = (tipo) => (ctx.anima?.tipo === tipo ? ctx.anima.eventos.at(-1) : null);
  const entra = faz("anexar"), recebe = entra?.jogador === j, treme = faz("dano")?.jogador === j, ataca = faz("ataque")?.jogador === j;
  return (
    <div className="ae-bloco" style={{ "--anexos": n * passo }}>
      {p.anexos.map((i, k) => {
        const d = dadosInst(ctx, i), dano = ctx.v.cartas[i].dano, ofensiva = d.subtype === "ofensiva";
        return (
          <div key={i} className={`anexo ${entra?.carta === i ? "entra" : ""}`} style={{ "--k": (k + 1) * passo, "--passo": passo, zIndex: n - k }}>
            <div className="anexo-carta"><Carta id={`c-${i}`} dados={d} classe="ae" clicavel onClick={() => abrir(i)} /></div>
            {/* Só a faixa à mostra recebe o mouse: a carta cresce por cima do Alter Ego sem atrapalhar o clique nele. */}
            <div className="anexo-faixa" onClick={() => abrir(i)} onMouseEnter={(ev) => focar(d.id, ev)} onMouseLeave={() => focar(null)} />
            <span className={`selo-anexo ${ofensiva ? "ofensiva" : "defensiva"}`} title={`${d.name}${dano > 0 ? `, com ${dano} de dano` : ""}`}>
              <Icone nome={ofensiva ? "ataque" : "defesa"} /> {ofensiva ? "+" : ""}{ctx.atributos[i]}
            </span>
          </div>
        );
      })}
      <div className={`ae-carta ${ctx.v.combate?.atacante === j ? "atacando" : ""} ${recebe ? "recebe" : ""} ${treme ? "treme" : ""}`} style={{ zIndex: n + 1 }}>
        <Carta id={`ae-${j}`} dados={ae} classe={`ae ${ataca ? "ataca" : ""}`} virada={!p.ativo} clicavel marcada={acoes}
          onClick={() => abrirAE(j)} onFoco={focar} titulo={`${ae.name}${p.ativo ? "" : " (desativado)"}`} />
      </div>
    </div>
  );
}

/** Vida e atributos impressos do Alter Ego. O "+" soma o que o servidor informa das cartas anexadas; o cálculo do dano é do motor. */
function Atributos({ ctx, j, p, ae }) {
  const soma = (sub) => p.anexos.filter((i) => dadosInst(ctx, i).subtype === sub).reduce((t, i) => t + (ctx.atributos[i] ?? 0), 0);
  const atq = soma("ofensiva") + p.danoBaseExtra, def = soma("defensiva");
  return (
    <div className="atributos">
      <span className="quem">{ctx.nome(j)}</span>
      <span className="vida" title="Vida"><Icone nome="vida" /> {p.vida}</span>
      <span className="atq" title={p.danoBaseExtra ? `Inclui +${p.danoBaseExtra} até o próximo combate` : "Ataque"}><Icone nome="ataque" /> {ae.attributes.ataque}{atq > 0 && <em>+{atq}</em>} <small>ATQ</small></span>
      <span className="def" title="Defesa"><Icone nome="defesa" /> {ae.attributes.defesa}{def > 0 && <em>+{def}</em>} <small>DEF</small></span>
    </div>
  );
}

function Taticas({ ctx, p, jogadasDe, abrir, focar }) {
  return (
    <div className="taticas">
      {p.campo.map((i) => {
        const acoes = jogadasDe(i).length > 0, ativa = ctx.v.cartas[i].ativo;
        return (
          <div key={i} className={`tatica ${ativa ? "" : "deitada"}`}>
            <Carta id={`c-${i}`} dados={dadosInst(ctx, i)} classe="t" virada={!ativa} clicavel marcada={acoes} onClick={() => abrir(i)} onFoco={focar} />
          </div>
        );
      })}
    </div>
  );
}

function MonteDrops({ j, p }) {
  const m = p.monteDrops;
  return (
    <div className="monte" id={`monteDrops-${j}`} title="Baralho de DROPs">
      <div className="carta verso m drop-verso"><Icone nome="drop" /></div>
      <small>
        {m === null ? "DROPs a montar" : m.total !== undefined ? <>DROPs <b>{m.total}</b></>
          : Object.entries(m).map(([c, q]) => <span key={c} className="cor-q" title={`${q} DROPs ${c}`}><i style={{ background: CORES[c] }} />{q}</span>)}
      </small>
    </div>
  );
}

function Descarte({ ctx, j, p, jogadasDe, abrirDescarte, focar }) {
  const topo = p.descarte.at(-1), daqui = p.descarte.flatMap(jogadasDe), improvisa = daqui.length > 0;
  return (
    <div id={`descarte-${j}`} className={`monte descarte ${improvisa ? "tem-jogada" : ""}`}>
      {topo !== undefined
        ? <Carta dados={dadosInst(ctx, topo)} classe="m" clicavel marcada={improvisa} onClick={() => abrirDescarte(j)} onFoco={focar} titulo={`Ver o descarte de ${ctx.nome(j)}`} />
        : <div className="carta vazia m" />}
      <small><Icone nome="descarte" /> {improvisa ? (daqui.some((a) => a.liberada) ? "Jogar" : "Improvisar") : "Descarte"} <b>{p.descarte.length}</b></small>
    </div>
  );
}

/** Mão do outro lado à mostra: só ao rever uma partida que já terminou. */
function MaoAberta({ ctx, j, mao, abrir, focar }) {
  return (
    <div className="mao-rival aberta" id={`mao-${j}`} title={`${ctx.nome(j)}: ${mao.length} carta(s) na mão`}>
      {mao.map((i) => <Carta key={i} id={`c-${i}`} dados={dadosInst(ctx, i)} clicavel onClick={() => abrir(i, true)} onFoco={focar} />)}
      <span><Icone nome="mao" /> {mao.length}</span>
    </div>
  );
}

function MaoFechada({ j, n, nome }) {
  return (
    <div className="mao-rival" id={`mao-${j}`} title={`${nome}: ${n} carta(s) na mão`}>
      {Array.from({ length: n }, (_, k) => <div key={k} className="carta verso" />)}
      <span><Icone nome="mao" /> {n}</span>
    </div>
  );
}
