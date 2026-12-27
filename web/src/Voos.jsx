import { Carta } from "./Carta.jsx";
import { ATRASO_DROP, itemDaCarta } from "./animacao.js";
import { dropDe } from "./textos.js";

/** Onde está a carta do evento numa visão, como seletor de elemento da mesa. */
function lugar(dados, e, zona) {
  const { visao: v } = dados, j = e.jogador, p = v.jogadores[j];
  switch (zona) {
    case "deck": case "descarte": case "monteDrops": return `#${zona}-${j} .carta`;
    case "drops": return `#d-${j}-${e.carta.slice(1)}`;
    case "pilha": { const item = itemDaCarta(v, e.carta); return item && `#p-${CSS.escape(String(item.id))}`; }
    case "mao": return Array.isArray(p.mao) ? `#c-${e.carta}` : `#mao-${j} .carta:last-of-type`;
    default: return `#c-${e.carta}`; // campo e anexos
  }
}
const SAIDA = {
  comprar: () => "deck", jogar: (e) => e.de, tatica: () => "pilha", drop: () => "monteDrops",
  descartar: (e) => e.de, desanexar: () => "anexos", exumar: () => "descarte",
};
const CHEGADA = {
  comprar: () => "mao", jogar: () => "pilha", tatica: () => "campo", drop: () => "drops",
  descartar: () => "descarte", desanexar: (e) => e.para, exumar: (e) => e.para,
};

/** Centro, largura e giro da carta na tela. Na pilha, a carta vira um resumo em texto: vale uma largura pequena. */
function medir(seletor) {
  const el = seletor && document.querySelector(seletor), r = el?.getBoundingClientRect();
  if (!r?.width) return { x: innerWidth / 2, y: innerHeight / 2, w: 60, giro: "0deg", some: true };
  const pilha = el.classList.contains("item-pilha");
  const leque = el.closest(".mao-slot"), aumento = Number(getComputedStyle(el).scale) || 1; // sob o mouse, sai do tamanho que está
  const giro = el.classList.contains("virada") ? "90deg" : el.closest(".rival .anexo") ? "180deg"
    : leque && getComputedStyle(leque).transform !== "none" ? leque.style.getPropertyValue("--giro") : "0deg"; // reta na fileira do celular e sob o mouse
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: pilha ? 60 : el.offsetWidth * aumento, giro, some: pilha };
}

/** Aqui as vizinhas abrem espaço antes de a carta chegar; o lugar dela fica vazio até lá. */
export const ABRE_ESPACO = new Set(["comprar", "tatica", "drop", "exumar"]);

/** Evento que descreve o movimento: em "sai dos anexos e vai para o descarte", é o último. */
const quemVoa = (passo) => (SAIDA[passo.tipo] ? passo.eventos.filter((e) => e.tipo === passo.tipo) : []);

export const medirOrigem = (passo, antes) => quemVoa(passo).map((e) => medir(lugar(antes, e, SAIDA[passo.tipo](e))));

/** Cartas que voam no passo e os elementos da mesa que ficam escondidos enquanto isso. */
export function voosDe(passo, { antes, depois, origens, cartas }) {
  const voos = [], escondidos = [];
  const naTela = (dados, i) => { const k = dados.visao.cartas[i]; return k && !k.oculta ? cartas.get(k.id) : null; };
  quemVoa(passo).forEach((e, k) => {
    const saida = SAIDA[e.tipo](e), chegada = CHEGADA[e.tipo](e);
    const para = medir(lugar(depois, e, chegada));
    const dados = e.tipo === "drop" ? dropDe(cartas, e.cor) : e.carta === null ? null : naTela(depois, e.carta) ?? naTela(antes, e.carta);
    const maoFechada = saida === "mao" && !Array.isArray(antes.visao.jogadores[e.jogador].mao);
    voos.push({
      id: e.n, tipo: e.destruida ? "destruida" : e.tipo, dados, de: origens[k], para,
      vira: !!dados && (["deck", "monteDrops"].includes(saida) || maoFechada),
      lado: e.jogador === depois.jogador ? -1 : 1, atraso: e.tipo === "drop" ? k * ATRASO_DROP : 0,
    });
    const origem = lugar(antes, e, saida);
    if (ABRE_ESPACO.has(e.tipo)) escondidos.push(chegada === "deck" ? null : lugar(depois, e, chegada));
    else if (saida === "anexos") escondidos.push(`.anexo:has(${origem})`);
    else if (saida !== "deck") escondidos.push(origem);
  });
  if (passo.tipo === "embaralhar") {
    for (const e of passo.eventos) {
      const s = lugar(depois, e, "deck");
      voos.push({ id: e.n, tipo: "embaralhar", de: medir(s) });
      escondidos.push(s);
    }
  }
  if (passo.tipo === "dano") for (const e of passo.eventos) voos.push({ id: e.n, tipo: "dano", valor: e.valor, de: medir(`#ae-${e.jogador}`) });
  return { voos, escondidos: escondidos.filter(Boolean) };
}

/** Camada por cima da mesa com as cartas em movimento. */
export function Voos({ voos, escondidos }) {
  return (
    <div className="voos" aria-hidden="true">
      {escondidos.length > 0 && <style>{`${escondidos.join(",")}{visibility:hidden}`}</style>}
      {voos.map((o) => (o.tipo === "embaralhar" ? <Embaralhar key={o.id} de={o.de} />
        : o.tipo === "dano" ? <span key={o.id} className="voo-dano" style={{ left: o.de.x, top: o.de.y }}>−{o.valor}</span>
        : <Voo key={o.id} voo={o} />))}
    </div>
  );
}

function Voo({ voo: { tipo, dados, de, para, vira, lado, atraso } }) {
  // Desenhada no maior dos dois tamanhos, para a imagem não ficar borrada.
  const w = Math.max(de.w, para.w), altura = (w * 15) / 11;
  const dx = de.x - para.x, dy = de.y - para.y;
  const estilo = {
    left: para.x - w / 2, top: para.y - altura / 2, width: w,
    "--dx": `${dx}px`, "--dy": `${dy}px`, "--e0": de.w / w, "--e1": para.w / w, "--g0": de.giro, "--g1": para.giro,
    "--o0": de.some ? 0 : 1, "--o1": para.some ? 0 : 1, "--lado": lado, "--atraso": `${atraso}ms`,
    // Tática: sobe 300 no desenho, mas sem sair da tela.
    "--topo": `${Math.max(altura * 0.7 - para.y, Math.min(0, dy) - 60, dy - 300)}px`,
  };
  return (
    <div className={`voo voo-${tipo}`} style={estilo}>
      <div className={`voo-giro ${vira ? "vira" : ""}`}>
        {dados && <div className="voo-face"><Carta dados={dados} /></div>}
        {(vira || !dados) && <div className={`voo-face ${dados ? "costas" : ""}`}><div className="carta verso" /></div>}
      </div>
    </div>
  );
}

function Embaralhar({ de }) {
  return (
    <div className="voo-monte" style={{ left: de.x - de.w / 2, top: de.y - (de.w * 15) / 22, width: de.w }}>
      {Array.from({ length: 8 }, (_, k) => <div key={k} className="carta verso" style={{ "--k": k }} />)}
    </div>
  );
}
