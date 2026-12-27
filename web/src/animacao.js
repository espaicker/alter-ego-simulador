/**
 * Fila de animações, parte sem tela: agrupa os eventos do motor em passos e calcula a visão entre um passo e outro.
 * Nada aqui decide regra: só repete, na cópia que está na tela, o que o evento diz que já aconteceu.
 */

/** Duração de cada passo em ms. As cinco primeiras e `dano` vêm do protótipo aprovado. */
export const DURACAO = {
  embaralhar: 2200, comprar: 800, anexar: 900, tatica: 850, ataque: 1000, dano: 900,
  jogar: 450, drop: 420, descartar: 450, destruida: 700, desanexar: 450, exumar: 600, desativar: 300, reativar: 300, fim: 900,
  mostrar: 1500, // a jogada do oponente, grande, antes de acontecer
};
/** Atraso entre um DROP e o seguinte, quando entram juntos. */
export const ATRASO_DROP = 90;
/** Com mais eventos que isto na fila, tudo toca na metade do tempo. */
export const FILA_LONGA = 6;

export const duracaoDe = (passo) => (passo.tipo === "drop" ? DURACAO.drop + ATRASO_DROP * (passo.eventos.length - 1)
  : passo.eventos.some((e) => e.destruida) ? DURACAO.destruida : DURACAO[passo.tipo]);

/**
 * Eventos → passos { tipo, eventos }, tocados um de cada vez. Vira um passo só o que é um movimento só:
 * carta que sai dos anexos para o descarte, carta anexada direto do descarte, DROPs que entram juntos,
 * cartas que viram juntas e os dois decks embaralhados no começo.
 */
export function passosDe(eventos) {
  const passos = [];
  for (const e of eventos) {
    const p = passos.at(-1), u = p?.eventos.at(-1);
    const mesmaCarta = u && u.carta === e.carta && u.jogador === e.jogador;
    if (e.tipo === "descartar" && u?.tipo === "desanexar" && mesmaCarta) { p.tipo = "descartar"; p.eventos.push(e); }
    else if (e.tipo === "anexar" && u?.tipo === "exumar" && u.para === "anexos" && mesmaCarta) { p.tipo = "anexar"; p.eventos.push(e); }
    else if (p?.tipo === e.tipo && (["desativar", "reativar"].includes(e.tipo) || (e.tipo === "drop" && u.jogador === e.jogador)
      || (e.tipo === "embaralhar" && p.eventos.every((x) => x.jogador !== e.jogador)))) p.eventos.push(e);
    else passos.push({ tipo: e.tipo, eventos: [e] });
  }
  return passos;
}

/**
 * Põe na fila um passo "mostrar" para cada jogada de `rival`: a carta, logo antes de sair da mão (ou do descarte) para a
 * pilha; a habilidade, que não tem evento próprio, no começo. `habilidades` são os ids das cartas (registro.js).
 * O passo leva `jogada` = { id, carta? } em vez de eventos.
 */
export function comDestaques(passos, rival, habilidades, final) {
  const mostrar = (jogada) => ({ tipo: "mostrar", eventos: [], jogada });
  return [
    ...habilidades.map((id) => mostrar({ id, habilidade: true })),
    ...passos.flatMap((p) => {
      const e = p.eventos[0], joga = e.jogador === rival && (e.tipo === "jogar" || (e.tipo === "exumar" && e.para === "pilha"));
      return joga ? [mostrar({ id: final.visao.cartas[e.carta].id, carta: e.carta }), p] : [p];
    }),
  ];
}

const ehACarta = (i) => (item) => item?.tipo === "carta" && item.carta === i;
/** Item da pilha (ou resolvendo) que é a carta i. O que está resolvendo aparece na tela com "R" na frente. */
export function itemDaCarta(v, i) {
  const x = v.pilha.find(ehACarta(i));
  if (x) return x;
  return ehACarta(i)(v.resolvendo) ? { ...v.resolvendo, id: `R${v.resolvendo.id ?? ""}` } : null;
}

/** `dados` sem nada clicável, para mostrar enquanto a fila toca. */
export const quieto = (dados) => ({ ...dados, jogadas: [], podeDesfazer: false, visao: { ...dados.visao, pendente: null } });

/** `dados` depois dos eventos de um passo. `final` é o estado que o servidor mandou, de onde vêm as cartas que apareceram. */
export function avancar(dados, eventos, final) {
  const novo = quieto(dados), a = dados.visao, f = final.visao;
  const v = novo.visao = {
    ...novo.visao, pilha: [...a.pilha],
    cartas: a.cartas.map((k, i) => ({ ...(k.oculta && !f.cartas[i].oculta ? { ...f.cartas[i], ativo: true } : k) })),
    jogadores: a.jogadores.map((p) => ({
      ...p, mao: Array.isArray(p.mao) ? [...p.mao] : p.mao, descarte: [...p.descarte], campo: [...p.campo], anexos: [...p.anexos],
      drops: p.drops.map((d) => ({ ...d })), monteDrops: p.monteDrops && { ...p.monteDrops },
    })),
  };
  novo.atributos = { ...dados.atributos };

  const tirar = (j, i, zona) => {
    const p = v.jogadores[j];
    if (zona === "pilha") {
      v.pilha = v.pilha.filter((x) => !ehACarta(i)(x));
      if (ehACarta(i)(v.resolvendo)) v.resolvendo = null;
    } else if (typeof p[zona] === "number") p[zona]--;
    else p[zona] = p[zona].filter((x) => x !== i);
    if (typeof i === "number" && !v.cartas[i].oculta) v.cartas[i].ativo = true; // mudou de zona: entra ativa
  };
  const por = (j, i, zona) => {
    const p = v.jogadores[j];
    if (zona === "pilha") v.pilha.push(f.pilha.find(ehACarta(i)) ?? { id: `X${i}`, tipo: "carta", ctrl: j, fonte: i, carta: i });
    else if (typeof p[zona] === "number") p[zona]++;
    else p[zona].push(i);
  };

  for (const e of eventos) {
    const p = v.jogadores[e.jogador], i = e.carta;
    switch (e.tipo) {
      case "comprar": tirar(e.jogador, i, "deck"); por(e.jogador, i, "mao"); break;
      case "jogar": tirar(e.jogador, i, e.de); por(e.jogador, i, "pilha"); break;
      case "tatica": tirar(e.jogador, i, "pilha"); por(e.jogador, i, "campo"); break;
      case "anexar": tirar(e.jogador, i, "pilha"); por(e.jogador, i, "anexos"); novo.atributos[i] = final.atributos[i] ?? 0; break;
      case "descartar": tirar(e.jogador, i, e.de); por(e.jogador, i, "descarte"); break;
      // Os dois abaixo vêm acompanhados quando a carta vai para o descarte ou para os anexos: o outro evento põe.
      case "desanexar": tirar(e.jogador, i, "anexos"); if (e.para !== "descarte") por(e.jogador, i, e.para); break;
      case "exumar": tirar(e.jogador, i, "descarte"); if (!["descarte", "anexos"].includes(e.para)) por(e.jogador, i, e.para); break;
      case "drop":
        p.drops.push({ cor: e.cor, ativo: true });
        if (p.monteDrops) p.monteDrops[p.monteDrops.total === undefined ? e.cor : "total"]--;
        break;
      case "desativar": case "reativar": {
        const alvo = typeof i === "number" ? v.cartas[i] : i.startsWith("AE") ? p : p.drops[Number(i.slice(1))];
        alvo.ativo = e.tipo === "reativar";
        break;
      }
      case "ataque": p.ativo = false; v.fase = "combate"; v.combate = f.combate ?? { atacante: e.jogador, etapa: "efeitos" }; break;
      case "dano": p.vida = Math.max(0, p.vida - e.valor); break;
    }
  }
  return novo;
}
