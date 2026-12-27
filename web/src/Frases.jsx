import { useEffect, useLayoutEffect, useState } from "react";
import { Tecla, useConfig } from "./Config.jsx";
import { FRASES, TEMPO_FRASE, textoDaFrase } from "./frases.js";
import { corDoLado } from "./textos.js";

/** Salas em que o oponente foi silenciado, enquanto a página estiver aberta (sair para rever e voltar não muda). */
const mudas = new Set();

/** Estado das frases de uma sala: { mudo, sempre, alternar }. "Sempre" vem dos Ajustes. */
export function useMudo(sala) {
  const { silenciar } = useConfig(), [mudo, setMudo] = useState(mudas.has(sala));
  const alternar = () => { if (mudo) mudas.delete(sala); else mudas.add(sala); setMudo(!mudo); };
  return { mudo: mudo || silenciar, sempre: silenciar, alternar };
}

/** Botão com as frases e o silenciar. */
export function MenuFrases({ aberto, abrir, dizer, mudo }) {
  return (
    <div className="frases">
      <button onClick={() => abrir(!aberto)} aria-expanded={aberto}>Frases<Tecla de="frases" /></button>
      {aberto && (
        <div className="menu-frases" role="group" aria-label="Frases rápidas">
          {Object.entries(FRASES).map(([nome, texto]) => <button key={nome} onClick={() => { dizer(nome); abrir(false); }}>{texto}</button>)}
          <button className="silenciar" aria-pressed={mudo.mudo} disabled={mudo.sempre} onClick={mudo.alternar}>
            {mudo.sempre ? "Silenciado nos Ajustes" : mudo.mudo ? "Ouvir o oponente" : "Silenciar oponente"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Balão ao lado do Alter Ego de quem falou. `frase` = { de, nome, n }; uma nova do mesmo lado troca a anterior. */
function Balao({ ctx, frase, mudo }) {
  const texto = textoDaFrase(frase, ctx.eu, mudo), [onde, setOnde] = useState(null), [visivel, setVisivel] = useState(true);
  useLayoutEffect(() => {
    const r = document.getElementById(`ae-${frase.de}`)?.getBoundingClientRect();
    if (r) setOnde({ left: r.left + r.width / 2, top: r.top + r.height * 0.7 });
  }, [frase.de]);
  useEffect(() => { const t = setTimeout(() => setVisivel(false), TEMPO_FRASE); return () => clearTimeout(t); }, []);
  if (!texto || !visivel || !onde) return null;
  return <div className="balao" role="status" style={{ ...onde, "--cj": corDoLado(ctx, frase.de) }}><span className="so-leitor">{ctx.nome(frase.de)}: </span>{texto}</div>;
}

export const Baloes = ({ ctx, frases, mudo }) => frases.map((f) => f && <Balao key={f.n} ctx={ctx} frase={f} mudo={mudo} />);
