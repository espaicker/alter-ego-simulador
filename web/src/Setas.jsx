import { useEffect, useLayoutEffect, useState } from "react";

/**
 * Setas por cima da mesa: da carta de origem até o efeito na pilha (contínua)
 * e do efeito até o alvo (tracejada). `ligacoes` = [{ de, para, cor, tracejada }] com ids de elementos.
 */
export function Setas({ ligacoes }) {
  const [linhas, setLinhas] = useState([]);
  const [tique, setTique] = useState(0);

  useEffect(() => {
    const mexeu = () => setTique((n) => n + 1);
    window.addEventListener("resize", mexeu);
    document.addEventListener("scroll", mexeu, true);
    const t = setInterval(mexeu, 500); // imagens carregando mudam o lugar das cartas
    return () => { window.removeEventListener("resize", mexeu); document.removeEventListener("scroll", mexeu, true); clearInterval(t); };
  }, []);

  useLayoutEffect(() => {
    const novas = [];
    for (const l of ligacoes) {
      const a = document.getElementById(l.de), b = document.getElementById(l.para);
      if (!a || !b) continue;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      if (!ra.width || !rb.width) continue;
      // Da pilha, sai pela borda, para não riscar o texto do efeito.
      const x1 = !l.de.startsWith("p-") ? ra.left + ra.width / 2 : rb.left > ra.left ? ra.right : ra.left, y1 = ra.top + ra.height / 2;
      // Chega na borda do destino mais próxima.
      const x2 = rb.left + rb.width / 2 < x1 ? rb.right : rb.left, y2 = rb.top + Math.min(rb.height / 2, 28);
      novas.push({ ...l, x1, y1, x2, y2 });
    }
    const chave = JSON.stringify(novas);
    setLinhas((velhas) => (JSON.stringify(velhas) === chave ? velhas : novas));
  });

  if (!linhas.length) return null;
  void tique;
  return (
    <svg className="setas" aria-hidden="true">
      <defs>
        {linhas.map((l, k) => (
          <marker key={k} id={`ponta-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={l.cor} />
          </marker>
        ))}
      </defs>
      {linhas.map((l, k) => {
        const mx = (l.x1 + l.x2) / 2, my = Math.min(l.y1, l.y2) - 40;
        return (
          <g key={k}>
            <circle cx={l.x1} cy={l.y1} r="5" fill={l.cor} />
            <path d={`M${l.x1},${l.y1} Q${mx},${my} ${l.x2},${l.y2}`} stroke={l.cor} strokeWidth="3" fill="none"
              strokeDasharray={l.tracejada ? "7 6" : undefined} markerEnd={`url(#ponta-${k})`} opacity="0.9" />
          </g>
        );
      })}
    </svg>
  );
}
