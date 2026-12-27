import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Carta } from "./Carta.jsx";
import { semMovimento } from "./config.js";
import { dadosInst } from "./textos.js";

/** A mão de quem olha. No computador, um leque; no celular, uma fileira que rola (com o dedo, a barrinha ou os botões). */
export function Mao({ ctx, mao, jogadasDe, abrir, focar }) {
  const fileira = useRef(null), antes = useRef(mao.length);
  const [rola, setRola] = useState({ em: 0, ate: 0 });
  const medir = () => {
    const el = fileira.current, novo = { em: Math.round(el.scrollLeft), ate: Math.max(0, el.scrollWidth - el.clientWidth) };
    setRola((r) => (r.em === novo.em && r.ate === novo.ate ? r : novo));
  };
  useLayoutEffect(() => {
    // Carta nova entra no fim da fileira: mostra o fim, para a animação da compra chegar num lugar visível.
    if (mao.length > antes.current) fileira.current.scrollLeft = fileira.current.scrollWidth;
    antes.current = mao.length;
    medir();
  }, [mao.length]);
  useEffect(() => { addEventListener("resize", medir); return () => removeEventListener("resize", medir); }, []);

  // O deslize é feito aqui porque a rolagem suave do navegador às vezes perde o toque. Toques seguidos se somam.
  const destino = useRef(null);
  const andar = (cartas) => {
    const el = fileira.current, [a, b] = el.children; // distância entre duas cartas vizinhas
    const de = el.scrollLeft, fim = Math.min(rola.ate, Math.max(0, (destino.current ?? de) + cartas * (b.offsetLeft - a.offsetLeft)));
    if (semMovimento()) { el.scrollLeft = fim; return; }
    const inicio = performance.now();
    destino.current = fim;
    const passo = (agora) => {
      if (destino.current !== fim) return; // outro toque, a barrinha ou o dedo assumiu
      const t = Math.min(1, Math.max(0, (agora - inicio) / 220));
      el.scrollLeft = de + (fim - de) * (1 - (1 - t) ** 3);
      if (t < 1) requestAnimationFrame(passo); else destino.current = null;
    };
    requestAnimationFrame(passo);
  };
  const parar = () => { destino.current = null; };
  const meio = (mao.length - 1) / 2;
  return (
    <div className="mao-area">
      <div className="mao" ref={fileira} onScroll={medir} onPointerDown={parar} onWheel={parar}>
        {mao.map((i, k) => (
          <div key={i} className="mao-slot" onBlur={() => focar(null)}
            onFocus={(e) => { if (e.target.matches(":focus-visible")) focar(ctx.v.cartas[i].id, { clientX: e.target.getBoundingClientRect().x }); }}
            style={{ "--giro": `${(k - meio) * 2}deg`, "--desce": Math.abs(k - meio) * 2 }}>
            <Carta id={`c-${i}`} dados={dadosInst(ctx, i)} classe="mao-carta" clicavel marcada={jogadasDe(i).length > 0} onClick={(e) => abrir(i, !e)} onFoco={focar} />
          </div>
        ))}
      </div>
      <div className={`mao-barra ${rola.ate ? "" : "parada"}`}>
        <button onClick={() => andar(-2)} disabled={rola.em <= 0} aria-label="Cartas anteriores">‹</button>
        <input type="range" min="0" max={rola.ate || 1} value={rola.em} aria-label="Rolar a mão"
          onChange={(e) => { parar(); fileira.current.scrollLeft = Number(e.target.value); }} />
        <button onClick={() => andar(2)} disabled={rola.em >= rola.ate - 1} aria-label="Próximas cartas">›</button>
      </div>
    </div>
  );
}
