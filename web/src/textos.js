/** Nomes e rótulos para a tela. Nada aqui decide regra: só descreve o que o motor mandou. */
export const FASES = {
  inicio: "Preparação da partida", preparacao: "Fase de Ativação", compra: "Compra",
  drops: "DROPs", principal: "Fase Principal", combate: "Combate", final: "Etapa Final",
};
export const CORES = { Vermelho: "#d9483b", Verde: "#3e9e57", Azul: "#3b7dd8", Amarelo: "#e2b33c", Roxo: "#8a5cc8" };
export const MOTIVOS = { vida: "Vida chegou a zero", deck: "deck vazio na compra", empate: "empate", abandono: "o oponente caiu e não voltou a tempo", tempo: "acabou o tempo no relógio", desistencia: "desistência" };
/** Cor de destaque de cada Alter Ego (borda e brilho do seu lado da mesa). */
export const CORES_AE = { "AE-0001": "#ff5a36", "AE-0002": "#3ecf6e", "AE-0003": "#2fa8ff", "AE-0004": "#e3e04a", "AE-0005": "#9b5cff" };

/**
 * ctx = { cartas: Map(id -> dados), v: visão, eu, nome(j) }
 */
export const dadosInst = (ctx, i) => {
  const k = ctx.v.cartas[i];
  return k && !k.oculta ? ctx.cartas.get(k.id) : null;
};
export const nomeCarta = (ctx, i) => dadosInst(ctx, i)?.name ?? "carta escondida";
export const dropDe = (cartas, cor) => [...cartas.values()].find((c) => c.type === "Drop" && c.colors[0] === cor);
export const aeDe = (ctx, j) => ctx.cartas.get(ctx.v.jogadores[j].alterEgo);

/** Cor do jogador na mesa. Com os dois no mesmo Alter Ego, o oponente fica cinza para não confundir. */
export const corDoLado = (ctx, j) => {
  const [a, b] = ctx.v.jogadores.map((p) => p.alterEgo);
  return a === b && j !== ctx.eu ? "#b9bccb" : CORES_AE[ctx.v.jogadores[j].alterEgo] ?? "#b9bccb";
};

export function fonteDoItem(ctx, item) {
  if (item.fonte === "AE") return { nome: aeDe(ctx, item.ctrl).name, dados: aeDe(ctx, item.ctrl) };
  return { nome: nomeCarta(ctx, item.fonte), dados: dadosInst(ctx, item.fonte) };
}
export function tituloItem(ctx, item) {
  const f = fonteDoItem(ctx, item);
  if (item.tipo === "carta") return f.nome;
  return `${item.tipo === "habilidade" ? "Habilidade" : "Efeito"} de ${f.nome}`;
}

export function nomeAlvo(ctx, alvo) {
  if (alvo === undefined || alvo === null) return "";
  if (typeof alvo === "string" && alvo.startsWith("AE")) {
    const j = Number(alvo.slice(2));
    return `${aeDe(ctx, j).name} (${ctx.nome(j)})`;
  }
  if (typeof alvo === "string" && alvo.startsWith("D")) { // DROP: "D<jogador>:<posição>"
    const [j, k] = alvo.slice(1).split(":").map(Number);
    return `DROP ${ctx.v.jogadores[j].drops[k].cor} (${ctx.nome(j)})`;
  }
  if (typeof alvo === "string") {
    const item = ctx.v.pilha.find((x) => x.id === alvo);
    return item ? `${tituloItem(ctx, item)} na pilha` : "item da pilha";
  }
  return `${nomeCarta(ctx, alvo)} (${ctx.nome(ctx.v.cartas[alvo].dono)})`;
}

/** "pagando 1 Azul + 1 Vermelho", quando o jogador escolhe as cores (habilidades, Transpor, gatilhos com custo). */
export const textoPagamento = (pag) => (pag ? `pagando ${Object.entries(pag).map(([c, q]) => `${q} ${c}`).join(" + ")}` : "");

/** Junta as jogadas que só mudam nas cores do pagamento: [[jogada, jogada…], …], na ordem do motor. */
export function agruparPagamentos(lista) {
  const grupos = new Map();
  for (const a of lista) {
    const chave = JSON.stringify([a.tipo, a.carta, a.fonte, a.n, a.alvo, a.alvo2, a.descarta, a.reducao, a.liberada]);
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(a);
  }
  return [...grupos.values()];
}

/** Quantos DROPs uma jogada com escolha de cores desativa. */
export const totalPagamento = (pag) => Object.values(pag).reduce((x, y) => x + y, 0);

export function rotuloJogada(ctx, a) {
  switch (a.tipo) {
    case "passar": return "Passar";
    case "atacar": return "Atacar";
    case "habilidade": {
      let t = `Usar habilidade ${a.n + 1}`;
      if (a.alvo !== undefined) t += ` → ${nomeAlvo(ctx, a.alvo)}`;
      if (a.pagamento) t += `, ${textoPagamento(a.pagamento)}`;
      return t;
    }
    case "jogar": {
      const p = ctx.v.jogadores[ctx.eu], doDescarte = Array.isArray(p.descarte) && p.descarte.includes(a.carta) && !ctx.v.pendente && !a.liberada; // no Exumar e na habilidade do Burnout é "Jogar"
      let t = `${doDescarte ? "Improvisar" : "Jogar"} ${nomeCarta(ctx, a.carta)}`;
      if (a.alvo !== undefined) t += ` → ${nomeAlvo(ctx, a.alvo)}`;
      if (a.alvo2 !== undefined) t += ` e ${nomeAlvo(ctx, a.alvo2)}`;
      if (a.reducao) t += ` (custo −${a.reducao})`;
      if (a.descarta !== undefined) t += `, descartando ${nomeCarta(ctx, a.descarta)}`;
      if (a.pagamento) t += `, ${textoPagamento(a.pagamento)}`;
      return t;
    }
    default: return a.tipo;
  }
}

/** Etapa do combate, para o título da mesa. */
export const ETAPAS = { efeitos: "ao atacar", limpeza: "limpeza, efeitos do final do ataque" };

/** Rótulo de uma opção de escolha pendente. */
export function rotuloOpcao(ctx, tipo, o) {
  if (tipo === "monteDrops") return Object.entries(o.monte).map(([c, q]) => `${q} ${c}`).join(" · ");
  if (tipo === "quemComeca") return o.comeca === ctx.eu ? "Eu começo" : `${ctx.nome(o.comeca)} começa`;
  if (tipo === "drops") return o.cores.length ? o.cores.join(" + ") : "Nenhum";
  if (tipo === "ordemGatilhos") return o.nome; // nome do efeito (da carta ou do Alter Ego) que resolve primeiro
  if (o.usar === true) return o.pagamento ? `Usar, ${textoPagamento(o.pagamento)}` : "Usar";
  if (o.usar === false) return "Não usar";
  if (o.nao) return tipo === "exumar" && new Set(ctx.v.pendente?.opcoes.map((x) => x.carta).filter((x) => x !== undefined)).size > 1 ? "Nenhuma" : "Pular";
  if (o.parar) return "Parar aqui";
  if (o.ae) return "Meu Alter Ego";
  if (o.cor) return `DROP ${o.cor}`;
  if (o.jogador !== undefined) return o.jogador === ctx.eu ? "Meu deck" : `Deck de ${ctx.nome(o.jogador)}`;
  if (o.acao) return o.acao === "manter" ? "Manter no topo" : "Descartar";
  if (o.tipo === "jogar") return rotuloJogada(ctx, o);
  if (o.onde) return o.onde === "topo" ? "No topo do deck" : "No fundo do deck";
  if (o.alvo !== undefined) return nomeAlvo(ctx, o.alvo);
  if (o.carta !== undefined) return nomeCarta(ctx, o.carta);
  return JSON.stringify(o);
}
