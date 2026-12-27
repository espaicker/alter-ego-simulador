import { useMemo, useState } from "react";
import { Carta } from "./Carta.jsx";
import { CORES } from "./textos.js";
import { ZONAS, ajustar, ladoVazio, servem } from "./laboratorio.js";

const semAcento = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function Numero({ nome, valor, min, max, mudar }) {
  const por = (n) => mudar(Math.min(max, Math.max(min, n)));
  return (
    <div className="numero" role="group" aria-label={nome}>
      <span>{nome}</span>
      <button onClick={() => por(valor - 1)} disabled={valor <= min} aria-label={`Menos: ${nome}`}>−</button>
      <input inputMode="numeric" value={valor} aria-label={nome} onChange={(e) => por(Number(e.target.value.replace(/\D/g, "")) || min)} />
      <button onClick={() => por(valor + 1)} disabled={valor >= max} aria-label={`Mais: ${nome}`}>+</button>
    </div>
  );
}

function Lado({ j, lado, ae, dropPile, cartas, mudar }) {
  const [zona, setZona] = useState("mao"), [busca, setBusca] = useState("");
  const lista = useMemo(() => {
    const achar = semAcento(busca.trim());
    return servem(cartas, ae, zona).filter((c) => semAcento(`${c.name} ${c.type} ${c.subtype ?? ""} ${c.effect ?? ""}`).includes(achar))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [cartas, ae, zona, busca]);
  const nomeZona = ZONAS.find(([z]) => z === zona)[1];
  return (
    <section className="lab-lado" aria-label={`Jogador ${j + 1}`}>
      <h2>Jogador {j + 1} <small>{ae.name}</small></h2>
      <div className="numeros">
        <Numero nome="Vida" valor={lado.vida} min={1} max={999} mudar={(vida) => mudar({ ...lado, vida })} />
        {ae.colors.map((cor) => (
          <Numero key={cor} nome={`DROPs ${cor}`} valor={lado.drops[cor]} min={0} max={dropPile ? dropPile[cor] ?? 0 : 10} mudar={(n) => mudar({ ...lado, drops: { ...lado.drops, [cor]: n } })} />
        ))}
        <Numero nome="Completar a mão até" valor={lado.completar} min={0} max={10} mudar={(completar) => mudar({ ...lado, completar })} />
      </div>
      {ZONAS.map(([z, nome]) => (
        <div key={z} className={`lab-zona ${zona === z ? "ativa" : ""}`}>
          <button aria-pressed={zona === z} onClick={() => setZona(z)}>{nome} <b>{lado[z].length}</b></button>
          <ol>
            {lado[z].map((id, k) => (
              <li key={k}>
                <button style={{ "--cor": CORES[cartas.get(id).colors[0]] }} title="Tirar" aria-label={`Tirar ${cartas.get(id).name}`}
                  onClick={() => mudar({ ...lado, [z]: lado[z].filter((_, n) => n !== k) })}>{cartas.get(id).name} ×</button>
              </li>
            ))}
          </ol>
        </div>
      ))}
      {zona === "topo" && <p className="dica">A primeira da lista é a próxima compra.</p>}
      {zona === "campo" && <p className="dica">As cartas já estavam em campo: “ao anexar” e “ao entrar” não acontecem.</p>}
      <input className="lab-busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={`Procurar carta para: ${nomeZona}`} aria-label={`Procurar carta para: ${nomeZona}`} />
      <div className="lab-cartas">
        {lista.map((c) => <div key={c.id}><Carta dados={c} classe="m" clicavel titulo={`${c.name} (${c.cost}): ${c.effect ?? ""}`} onClick={() => mudar({ ...lado, [zona]: [...lado[zona], c.id] })} /><small>{c.name}</small></div>)}
        {!lista.length && <p className="dica">Nenhuma carta encontrada.</p>}
      </div>
      <button onClick={() => mudar(ladoVazio())}>Limpar o Jogador {j + 1}</button>
    </section>
  );
}

/** Montar a situação dos dois lados. `decks` = os dois escolhidos, como vêm de /decks ou da importação. */
export function Laboratorio({ montagem, mudar, decks, cartas }) {
  return (
    <div className="laboratorio">
      <fieldset>
        <legend>De quem é o turno</legend>
        <div className="segmentos" style={{ "--n": 2 }}>
          {[0, 1].map((j) => <button key={j} aria-pressed={montagem.ativo === j} onClick={() => mudar({ ...montagem, ativo: j })}>Jogador {j + 1}</button>)}
        </div>
        <p className="dica">A partida começa na fase principal do turno 2. Toque numa zona e depois nas cartas que vão para ela. Cópias que o deck não tem são criadas.</p>
      </fieldset>
      <div className="lab-lados">
        {decks.map((d, j) => {
          const ae = cartas.get(d.alterEgo), pilha = d.drops ?? d.deck?.dropPile ?? null;
          return <Lado key={`${j} ${ae.id}`} j={j} ae={ae} dropPile={pilha} cartas={cartas} lado={ajustar(montagem.lados[j], ae, cartas, pilha)}
            mudar={(l) => mudar({ ...montagem, lados: montagem.lados.map((x, k) => (k === j ? l : x)) })} />;
        })}
      </div>
    </div>
  );
}
