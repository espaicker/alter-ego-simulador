/**
 * Peças de efeito. Cada operação recebe (estado, contexto, ...args).
 * Para pedir uma escolha, devolve { jogador, texto, opcoes }; quando o jogador
 * responde, a mesma operação roda de novo com a resposta em ctx.resposta.
 * Operações que terminam com "se fizer isso" gravam ctx.mem.fez para a seguinte (seFez).
 */
import {
  comprar, perderVida, mover, atributo, inst, dadosDe, registrar, nomeJ, outro, destruir, anexar,
  devolverMao, descartarTopoDe, alvos, ganharPontos, crescer, virar, ativarDropDaCor, embaralharDeck,
} from "./nucleo.js";

/** Preenchido por jogo.js: formas legais de jogar uma carta (evita importação circular). */
export const ganchos = {};

const pedir = (ctx, texto, opcoes) => ({ jogador: ctx.ctrl, texto, opcoes });
const pegar = (ctx) => { const r = ctx.resposta; ctx.resposta = undefined; return r; };
/** A carta ainda está numa das zonas onde era válida? */
const presente = (s, i, zonas = ["anexos", "campo"]) => {
  if (typeof i !== "number") return false;
  const p = s.jogadores[inst(s, i).dono];
  return zonas.some((z) => p[z].includes(i));
};
const jogadorDoAlvo = (ctx) => Number(ctx.alvo.slice(2));
/** Escolha obrigatória de uma carta: com uma só opção, não pergunta. Devolve { carta } ou { pede }. */
const escolhaObrigatoria = (ctx, texto, lista) => {
  if (lista.length === 1) return { carta: lista[0] };
  if (ctx.resposta) return pegar(ctx);
  return { pede: pedir(ctx, texto, lista.map((carta) => ({ carta }))) };
};
const ganhar = (s, j, n) => {
  const p = s.jogadores[j];
  p.vida += n;
  registrar(s, `${nomeJ(s, j)} ganha ${n} de Vida (${p.vida}).`);
};

export const OPERACOES = {
  comprar(s, ctx, n) { comprar(s, ctx.ctrl, n, true); },

  perderVida(s, ctx, quem, n) {
    const j = quem === "voce" ? ctx.ctrl : quem === "oponentes" ? outro(ctx.ctrl) : jogadorDoAlvo(ctx);
    perderVida(s, j, n, ctx.ctrl, ctx.fonte);
  },
  ganharVida(s, ctx, n) { ganhar(s, ctx.ctrl, n); },
  ganharVidaIgualAtributo(s, ctx) {
    if (presente(s, ctx.fonte)) ganhar(s, ctx.ctrl, atributo(s, ctx.fonte));
  },
  /** Reação em Cadeia: soma as duas mãos; a cada `cada` cartas, o Alter Ego alvo perde 1. */
  perderVidaPorMaos(s, ctx, cada) {
    const n = Math.floor((s.jogadores[ctx.ctrl].mao.length + s.jogadores[outro(ctx.ctrl)].mao.length) / cada);
    if (n) perderVida(s, jogadorDoAlvo(ctx), n, ctx.ctrl, ctx.fonte);
  },
  /** Sifão de Vida: soma os dois descartes; a cada `cada`, o alvo perde 1 e você ganha 1. */
  sifao(s, ctx, cada) {
    const n = Math.floor((s.jogadores[ctx.ctrl].descarte.length + s.jogadores[outro(ctx.ctrl)].descarte.length) / cada);
    if (!n) return;
    perderVida(s, jogadorDoAlvo(ctx), n, ctx.ctrl, ctx.fonte);
    ganhar(s, ctx.ctrl, n);
  },
  /** Senda da Navalha: escolhe uma carta anexada ao Alter Ego alvo; ele perde Vida igual ao atributo dela. */
  perderVidaAtributoAnexo(s, ctx) {
    const j = jogadorDoAlvo(ctx), lista = s.jogadores[j].anexos;
    if (!lista.length) return;
    const r = escolhaObrigatoria(ctx, "Escolha a carta anexada", lista);
    if (r.pede) return r.pede;
    const n = atributo(s, r.carta);
    if (n) perderVida(s, j, n, ctx.ctrl, ctx.fonte);
  },

  perderResistencia(s, ctx, n) {
    if (presente(s, ctx.alvo)) inst(s, ctx.alvo).dano += n;
  },
  ganharAtributo(s, ctx, n, prazo) {
    if (presente(s, ctx.alvo)) ganharPontos(s, ctx.alvo, n, prazo, ctx.ctrl);
  },
  /** A própria carta ganha n. */
  fonteGanha(s, ctx, n, prazo) {
    if (presente(s, ctx.fonte)) ganharPontos(s, ctx.fonte, n, prazo, ctx.ctrl);
  },
  /** Força Verde: +1 para cada `cada` cartas no seu descarte. */
  fonteGanhaPorDescarte(s, ctx, cada) {
    const n = Math.floor(s.jogadores[ctx.ctrl].descarte.length / cada);
    if (n && presente(s, ctx.fonte)) ganharPontos(s, ctx.fonte, n, "permanente", ctx.ctrl);
  },
  /** Fenrir: uma carta anexada ao seu Alter Ego (você escolhe) ganha n. */
  ganharAnexoSeu(s, ctx, n) {
    const lista = s.jogadores[ctx.ctrl].anexos;
    if (!lista.length) return;
    const r = escolhaObrigatoria(ctx, `Escolha a carta anexada que ganha ${n}`, lista);
    if (r.pede) return r.pede;
    ganharPontos(s, r.carta, n, "permanente", ctx.ctrl);
    registrar(s, `${dadosDe(s, r.carta).name} ganha ${n} (${atributo(s, r.carta)}).`);
  },
  danoBaseProximoCombate(s, ctx, n) { s.jogadores[ctx.ctrl].danoBaseExtra += n; },

  devolverParaMao(s, ctx) { if (presente(s, ctx.alvo)) devolverMao(s, ctx.alvo, ctx.ctrl); },
  paraFundoAlvo(s, ctx) {
    if (!presente(s, ctx.alvo)) return;
    mover(s, ctx.alvo, "deck");
    registrar(s, `${dadosDe(s, ctx.alvo).name} vai para o fundo do deck.`);
  },
  /** Explosão Temporal: a própria Tática vai para o fundo do deck. */
  fonteParaFundo(s, ctx) {
    ctx.mem.fez = presente(s, ctx.fonte);
    if (ctx.mem.fez) mover(s, ctx.fonte, "deck");
  },
  /** `qual` = "alvo2" para o segundo alvo (Crematório). */
  destruirAlvo(s, ctx, qual = "alvo") { if (presente(s, ctx[qual])) destruir(s, ctx[qual]); },
  /** Destrói uma carta que passa no filtro, escolhida na resolução (sem alvo). */
  destruirEscolha(s, ctx, f) {
    const lista = alvos(s, f, ctx.ctrl, ctx.fonte);
    if (!lista.length) return;
    const r = escolhaObrigatoria(ctx, "Escolha a carta que vai ser destruída", lista);
    if (r.pede) return r.pede;
    destruir(s, r.carta);
  },
  /** Planejar Emboscada: destrua uma carta do seu campo ou anexada ao seu Alter Ego. */
  destruirSeu(s, ctx) {
    const p = s.jogadores[ctx.ctrl], lista = [...p.campo, ...p.anexos];
    ctx.mem.fez = false;
    if (!lista.length) return;
    const r = escolhaObrigatoria(ctx, "Destrua uma carta sua", lista);
    if (r.pede) return r.pede;
    destruir(s, r.carta);
    ctx.mem.fez = true;
  },
  diluvio(s) {
    for (const p of s.jogadores) for (const i of [...p.anexos, ...p.campo]) if (p.anexos.includes(i) || p.campo.includes(i)) destruir(s, i);
  },

  descarteParaMao(s, ctx) { if (presente(s, ctx.alvo, ["descarte"])) mover(s, ctx.alvo, "mao"); },
  /** Põe na mão uma carta do seu descarte que passa no filtro, escolhida na resolução. */
  escolherDescarteParaMao(s, ctx, f) {
    const lista = alvos(s, { zona: "descarte", de: "seu", ...f }, ctx.ctrl, ctx.fonte);
    if (!lista.length) return;
    const r = escolhaObrigatoria(ctx, "Escolha a carta do descarte que vai para a mão", lista);
    if (r.pede) return r.pede;
    mover(s, r.carta, "mao");
  },
  /** Fenrir: n cartas do seu descarte vão para o fundo do deck, na ordem em que você escolher. */
  descarteParaFundo(s, ctx, n) {
    ctx.mem.fundo ??= 0;
    const desc = s.jogadores[ctx.ctrl].descarte;
    if (ctx.resposta) { mover(s, pegar(ctx).carta, "deck"); ctx.mem.fundo++; }
    if (ctx.mem.fundo < n && desc.length) {
      if (desc.length > 1) return pedir(ctx, `Escolha a carta do descarte que vai para o fundo do deck (${ctx.mem.fundo + 1} de ${n})`, desc.map((carta) => ({ carta })));
      mover(s, desc[0], "deck"); ctx.mem.fundo++;
    }
    ctx.mem.fez = ctx.mem.fundo >= n;
    if (ctx.mem.fundo) registrar(s, `${nomeJ(s, ctx.ctrl)} põe ${ctx.mem.fundo} carta(s) do descarte no fundo do deck.`);
    delete ctx.mem.fundo;
  },
  /** Garganta do Diabo: uma carta do seu descarte vai para o topo do deck. */
  descarteParaTopo(s, ctx) {
    const lista = s.jogadores[ctx.ctrl].descarte;
    if (!lista.length) return;
    const r = escolhaObrigatoria(ctx, "Escolha a carta do descarte que vai para o topo do deck", lista);
    if (r.pede) return r.pede;
    mover(s, r.carta, "deck", true);
    registrar(s, `${dadosDe(s, r.carta).name} vai para o topo do deck.`);
  },
  anexarDoDescarte(s, ctx) { if (presente(s, ctx.alvo, ["descarte"])) anexar(s, ctx.ctrl, ctx.alvo); },
  /** Investida Feroz: anexa cartas do descarte até a soma dos custos chegar ao limite. */
  investida(s, ctx, total) {
    ctx.mem.resto ??= total;
    if (ctx.resposta) {
      const r = pegar(ctx);
      if (r.parar) { delete ctx.mem.resto; return; }
      ctx.mem.resto -= dadosDe(s, r.carta).cost;
      anexar(s, ctx.ctrl, r.carta);
    }
    const lista = alvos(s, { zona: "descarte", de: "seu", anexavel: true, custoMax: ctx.mem.resto }, ctx.ctrl);
    if (!lista.length) { delete ctx.mem.resto; return; }
    return pedir(ctx, `Anexe cartas do descarte (custo restante: ${ctx.mem.resto})`, [{ parar: true }, ...lista.map((carta) => ({ carta }))]);
  },
  /** Embaralha no deck cartas do descarte. `ate` = pode parar antes (até N). */
  embaralharDoDescarte(s, ctx, f, max, ate) {
    ctx.mem.emb ??= [];
    if (ctx.resposta) { const r = pegar(ctx); if (r.parar) ctx.mem.embFim = true; else ctx.mem.emb.push(r.carta); }
    const lista = alvos(s, { zona: "descarte", de: "seu", ...f }, ctx.ctrl, ctx.fonte).filter((i) => !ctx.mem.emb.includes(i));
    if (!ctx.mem.embFim && ctx.mem.emb.length < max && lista.length) {
      const opcoes = lista.map((carta) => ({ carta }));
      return pedir(ctx, "Escolha a carta do descarte que vai ser embaralhada no deck", ate ? [{ parar: true }, ...opcoes] : opcoes);
    }
    const p = s.jogadores[ctx.ctrl], lev = ctx.mem.emb;
    lev.forEach((i) => mover(s, i, "deck"));
    if (lev.length) { embaralharDeck(s, ctx.ctrl); registrar(s, `${nomeJ(s, ctx.ctrl)} embaralha ${lev.length} carta(s) do descarte no deck.`); }
    ctx.mem.fez = lev.length > 0;
    delete ctx.mem.emb; delete ctx.mem.embFim;
  },

  /** Tira o alvo da pilha. Carta cancelada vai para o descarte ou, com "topo", para o topo do deck. */
  cancelar(s, ctx, destino) {
    ctx.mem.fez = false;
    const k = s.pilha.findIndex((x) => x.id === ctx.alvo);
    if (k < 0) return; // já resolveu ou já foi cancelado
    const [item] = s.pilha.splice(k, 1);
    if (item.tipo === "carta") mover(s, item.carta, destino === "topo" ? "deck" : "descarte", destino === "topo");
    registrar(s, `${item.tipo === "carta" ? dadosDe(s, item.carta).name : "Habilidade"} é cancelada.`);
    ctx.mem.fez = true;
    ctx.mem.custoCancelada = item.tipo === "carta" ? dadosDe(s, item.carta).cost : 0;
  },
  /** A qualquer custo: você perde Vida igual ao custo da carta cancelada. */
  perderVidaCustoCancelada(s, ctx) {
    if (ctx.mem.fez && ctx.mem.custoCancelada) perderVida(s, ctx.ctrl, ctx.mem.custoCancelada, ctx.ctrl, ctx.fonte);
  },

  premeditar(s, ctx, x) {
    const mao = s.jogadores[ctx.ctrl].mao;
    if (ctx.mem.faltam === undefined) {
      comprar(s, ctx.ctrl, x, true);
      ctx.mem.faltam = Math.min(x, mao.length);
    }
    if (ctx.resposta) {
      const { carta, onde } = pegar(ctx);
      mover(s, carta, "deck", onde === "topo");
      ctx.mem.faltam--;
    }
    if (ctx.mem.faltam > 0)
      return pedir(ctx, "Premeditar: devolva uma carta ao deck", mao.flatMap((carta) => ["topo", "fundo"].map((onde) => ({ carta, onde }))));
    delete ctx.mem.faltam;
  },
  maoParaFundo(s, ctx) {
    const mao = s.jogadores[ctx.ctrl].mao;
    ctx.mem.fez = false;
    if (!mao.length) return;
    if (!ctx.resposta) return pedir(ctx, "Coloque uma carta da mão no fundo do deck", mao.map((carta) => ({ carta })));
    mover(s, pegar(ctx).carta, "deck");
    ctx.mem.fez = true;
  },
  maoParaTopo(s, ctx) {
    const mao = s.jogadores[ctx.ctrl].mao;
    if (!mao.length) return;
    if (!ctx.resposta) return pedir(ctx, "Coloque uma carta da mão no topo do deck", mao.map((carta) => ({ carta })));
    mover(s, pegar(ctx).carta, "deck", true);
  },
  /** Punir Ganância: o jogador j escolhe uma carta da própria mão para o fundo do deck (C3). */
  maoParaFundoDe(s, ctx, j) {
    const mao = s.jogadores[j].mao;
    if (!mao.length) return;
    if (!ctx.resposta) return { jogador: j, texto: "Coloque uma carta da sua mão no fundo do deck", opcoes: mao.map((carta) => ({ carta })) };
    mover(s, pegar(ctx).carta, "deck");
    registrar(s, `${nomeJ(s, j)} põe uma carta da mão no fundo do deck.`);
  },
  /** Extorção: o jogador alvo escolhe e descarta uma carta da própria mão (C3). */
  descartarDaMaoDoAlvo(s, ctx) {
    const j = jogadorDoAlvo(ctx), mao = s.jogadores[j].mao;
    if (!mao.length) return;
    if (!ctx.resposta) return { jogador: j, texto: "Descarte uma carta da sua mão", opcoes: mao.map((carta) => ({ carta })) };
    mover(s, pegar(ctx).carta, "descarte");
    registrar(s, `${nomeJ(s, j)} descarta uma carta da mão.`);
  },
  descartarDaMao(s, ctx) {
    const mao = s.jogadores[ctx.ctrl].mao;
    ctx.mem.fez = false;
    if (!mao.length) return;
    if (!ctx.resposta) return pedir(ctx, "Descarte uma carta da mão", mao.map((carta) => ({ carta })));
    mover(s, pegar(ctx).carta, "descarte");
    ctx.mem.fez = true;
  },
  seFez(s, ctx, [op, ...args]) { if (ctx.mem.fez) return OPERACOES[op](s, ctx, ...args); },
  seDescartouTopo(s, ctx, min, [op, ...args]) { if (s.jogadores[ctx.ctrl].descartouTopo >= min) return OPERACOES[op](s, ctx, ...args); },
  seAeAtivado(s, ctx, [op, ...args]) { if (s.jogadores[ctx.ctrl].aeAtivadoPorEfeito) return OPERACOES[op](s, ctx, ...args); },

  olharTopoEscolher(s, ctx, n) {
    const topo = s.jogadores[ctx.ctrl].deck.slice(0, n);
    if (!topo.length) return;
    if (!ctx.resposta) return pedir(ctx, "Escolha a carta que vai para a mão; o resto vai para o descarte", topo.map((carta) => ({ carta })));
    const { carta } = pegar(ctx);
    topo.forEach((i) => mover(s, i, i === carta ? "mao" : "descarte"));
  },
  /** Enfermidade Pulsante: olha o topo do deck do oponente; uma vai para o fundo, a outra volta ao topo. */
  olharTopoRival(s, ctx, n) {
    const topo = s.jogadores[outro(ctx.ctrl)].deck.slice(0, n);
    if (!topo.length) return;
    if (!ctx.resposta) return pedir(ctx, "Escolha a carta que vai para o fundo do deck do oponente", topo.map((carta) => ({ carta })));
    mover(s, pegar(ctx).carta, "deck");
  },
  /** Dra. Nebula: olha a carta do topo e mantém ou descarta. */
  olharTopoDescartar(s, ctx) {
    const topo = s.jogadores[ctx.ctrl].deck[0];
    if (topo === undefined) return;
    if (!ctx.resposta) return pedir(ctx, "Carta do topo do seu deck", [{ carta: topo, acao: "manter" }, { carta: topo, acao: "descartar" }]);
    if (pegar(ctx).acao === "descartar") descartarTopoDe(s, ctx.ctrl, 1, ctx.ctrl);
  },
  descartarTopo(s, ctx, n) {
    ctx.mem.descartadas = descartarTopoDe(s, ctx.ctrl, n, ctx.ctrl);
    ctx.mem.fez = ctx.mem.descartadas.length > 0;
  },
  /** O jogador alvo descarta n do topo (Cerimônia Fúnebre, Busca Oculta). */
  descartarTopoAlvo(s, ctx, n) { descartarTopoDe(s, jogadorDoAlvo(ctx), n, ctx.ctrl); },
  /** Troca Equivalente: cada jogador descarta n do topo, começando por quem jogou. */
  descartarTopoTodos(s, ctx, n) { [ctx.ctrl, outro(ctx.ctrl)].forEach((j) => descartarTopoDe(s, j, n, ctx.ctrl)); },
  /** Descarte de Amostras: um jogador (escolhido) descarta a carta do topo. */
  descartarTopoDeJogador(s, ctx) {
    if (!ctx.resposta) return pedir(ctx, "Qual jogador descarta a carta do topo do deck?", [{ jogador: ctx.ctrl }, { jogador: outro(ctx.ctrl) }]);
    descartarTopoDe(s, pegar(ctx).jogador, 1, ctx.ctrl);
  },
  jogarDescartada(s, ctx) {
    if (!ctx.resposta) {
      const opcoes = ctx.mem.descartadas.flatMap((i) => ganchos.formasLivres(s, ctx.ctrl, i));
      return opcoes.length ? pedir(ctx, "Você pode jogar uma das cartas descartadas, pagando o custo", [{ nao: true }, ...opcoes]) : undefined;
    }
    const r = pegar(ctx);
    if (!r.nao) ctx.mem.jogar = r;
  },

  /**
   * Retomar (C12): a carta alvo, escolhida ao jogar Retomar, é jogada na resolução sem pagar o custo.
   * É obrigatório; se ela pedir alvo, quem jogou Retomar escolhe. Sem forma de jogá-la, nada acontece.
   */
  jogarAlvoGratis(s, ctx) {
    if (!presente(s, ctx.alvo, ["descarte"])) return;
    const formas = ganchos.formasGratis(s, ctx.ctrl, ctx.alvo);
    if (!formas.length) return;
    let r = formas[0];
    if (formas.length > 1) {
      if (!ctx.resposta) return pedir(ctx, `Como jogar ${dadosDe(s, ctx.alvo).name}?`, formas);
      r = pegar(ctx);
    }
    ctx.mem.jogar = r;
    ctx.mem.jogarGratis = true;
  },
  /**
   * Torre Bélica, Neutralizar o Alvo: logo depois de resolver, você pode jogar da mão uma carta
   * que passe no filtro com o custo reduzido (C9). Se não jogar agora, a redução se perde.
   */
  jogarDaMaoReduzida(s, ctx, f, valor) {
    if (!ctx.resposta) {
      const mao = alvos(s, { zona: "mao", de: "seu", ...f }, ctx.ctrl);
      const opcoes = mao.flatMap((i) => ganchos.formasDeJogar(s, ctx.ctrl, i, valor));
      return opcoes.length ? pedir(ctx, `Você pode jogar agora uma carta com o custo reduzido em ${valor}`, [{ nao: true }, ...opcoes]) : undefined;
    }
    const r = pegar(ctx);
    if (!r.nao) ctx.mem.jogar = r;
  },
  /**
   * Sexto Sentido: revela n do topo; escolha uma e você pode jogá-la com o custo reduzido.
   * As outras, e a escolhida se não for jogada (C11), são embaralhadas no deck.
   */
  sextoSentido(s, ctx, n, valor) {
    const p = s.jogadores[ctx.ctrl];
    if (ctx.mem.revelou === undefined) {
      ctx.mem.revelou = p.deck.slice(0, n);
      if (!ctx.mem.revelou.length) { delete ctx.mem.revelou; return; }
      registrar(s, `${nomeJ(s, ctx.ctrl)} revela: ${ctx.mem.revelou.map((i) => dadosDe(s, i).name).join(", ")}.`);
    }
    if (ctx.mem.escolhida === undefined) {
      if (!ctx.resposta) return pedir(ctx, "Escolha uma carta revelada", ctx.mem.revelou.map((carta) => ({ carta })));
      ctx.mem.escolhida = pegar(ctx).carta;
      const opcoes = ganchos.formasDeJogar(s, ctx.ctrl, ctx.mem.escolhida, valor);
      if (opcoes.length) return pedir(ctx, `Jogar ${dadosDe(s, ctx.mem.escolhida).name} com o custo reduzido em ${valor}?`, [{ nao: true }, ...opcoes]);
    } else {
      const r = pegar(ctx);
      if (r && !r.nao) ctx.mem.jogar = r; // sai do deck quando for jogada, no fim da resolução
    }
    embaralharDeck(s, ctx.ctrl);
    registrar(s, `${nomeJ(s, ctx.ctrl)} embaralha o deck.`);
    delete ctx.mem.revelou; delete ctx.mem.escolhida;
  },

  /* ---- DROPs, ativar e efeitos com prazo ---- */
  ativarDrop(s, ctx, cor) {
    const p = s.jogadores[ctx.ctrl], inativos = p.drops.filter((d) => !d.ativo && (!cor || d.cor === cor));
    if (!inativos.length) return;
    const cores = [...new Set(inativos.map((d) => d.cor))];
    let escolhida = cores[0];
    if (cores.length > 1) {
      if (!ctx.resposta) return pedir(ctx, "Escolha o DROP que vai ser ativado", cores.map((c) => ({ cor: c })));
      escolhida = pegar(ctx).cor;
    }
    ativarDropDaCor(s, ctx.ctrl, escolhida);
    registrar(s, `${nomeJ(s, ctx.ctrl)} ativa 1 DROP ${escolhida}.`);
    if (ctx.mem.ativados === undefined) crescer(s, ctx.ctrl, "ativou"); // Manto do Caçador
    else ctx.mem.ativouAlgum = true;
  },
  ativarDrops(s, ctx, n) {
    ctx.mem.ativados ??= 0;
    while (ctx.mem.ativados < n) {
      const antes = s.jogadores[ctx.ctrl].drops.filter((d) => !d.ativo).length;
      const pede = OPERACOES.ativarDrop(s, ctx);
      if (pede) return pede;
      ctx.mem.ativados++;
      if (!antes) break;
    }
    if (ctx.mem.ativouAlgum) crescer(s, ctx.ctrl, "ativou"); // "uma ou mais cartas" no mesmo efeito: uma vez
    delete ctx.mem.ativados; delete ctx.mem.ativouAlgum;
  },
  ativarAE(s, ctx) {
    const p = s.jogadores[ctx.ctrl];
    if (p.ativo) return;
    virar(s, ctx.ctrl, `AE${ctx.ctrl}`, true);
    p.aeAtivadoPorEfeito = true;
    registrar(s, `${nomeJ(s, ctx.ctrl)} ativa o Alter Ego.`);
    crescer(s, ctx.ctrl, "ativou");
  },
  /** Ordem do Caçador: ative n cartas desativadas do seu campo (Tática, Alter Ego ou DROP), uma de cada vez. */
  ativarVarias(s, ctx, n) {
    ctx.mem.varias ??= 0;
    const p = s.jogadores[ctx.ctrl];
    if (ctx.resposta) {
      const r = pegar(ctx);
      if (r.ae) { virar(s, ctx.ctrl, `AE${ctx.ctrl}`, true); p.aeAtivadoPorEfeito = true; registrar(s, `${nomeJ(s, ctx.ctrl)} ativa o Alter Ego.`); }
      else if (r.cor) { ativarDropDaCor(s, ctx.ctrl, r.cor); registrar(s, `${nomeJ(s, ctx.ctrl)} ativa 1 DROP ${r.cor}.`); }
      else { virar(s, ctx.ctrl, r.carta, true); registrar(s, `${dadosDe(s, r.carta).name} é ativada.`); }
      ctx.mem.varias++;
    }
    const opcoes = [
      ...p.campo.filter((i) => !inst(s, i).ativo).map((carta) => ({ carta })),
      ...(p.ativo ? [] : [{ ae: true }]),
      ...[...new Set(p.drops.filter((d) => !d.ativo).map((d) => d.cor))].map((cor) => ({ cor })),
    ];
    if (ctx.mem.varias < n && opcoes.length) return pedir(ctx, `Escolha a carta desativada que vai ser ativada (${ctx.mem.varias + 1} de ${n})`, opcoes);
    if (ctx.mem.varias) crescer(s, ctx.ctrl, "ativou"); // um efeito só: Manto ganha 1
    delete ctx.mem.varias;
  },
  /**
   * Reativar: ative uma carta desativada no seu campo. Vale Tática, Alter Ego e DROP (C8).
   * `exceto` = id que não pode ser escolhido (Serenidade do Predador).
   */
  reativar(s, ctx, exceto) {
    const p = s.jogadores[ctx.ctrl];
    const opcoes = [
      ...p.campo.filter((i) => !inst(s, i).ativo && s.cartas[i].id !== exceto).map((carta) => ({ carta })),
      ...(p.ativo ? [] : [{ ae: true }]),
      ...[...new Set(p.drops.filter((d) => !d.ativo).map((d) => d.cor))].map((cor) => ({ cor })),
    ];
    if (!opcoes.length) return;
    let r = opcoes[0];
    if (opcoes.length > 1) {
      if (!ctx.resposta) return pedir(ctx, "Reativar: escolha a carta desativada que vai ser ativada", opcoes);
      r = pegar(ctx);
    }
    if (r.ae) { OPERACOES.ativarAE(s, ctx); return; }
    if (r.cor) { ativarDropDaCor(s, ctx.ctrl, r.cor); registrar(s, `${nomeJ(s, ctx.ctrl)} ativa 1 DROP ${r.cor}.`); }
    else { virar(s, ctx.ctrl, r.carta, true); registrar(s, `${dadosDe(s, r.carta).name} é ativada.`); }
    crescer(s, ctx.ctrl, "ativou");
  },
  /** Liberdade Condicional: a Tática escolhida não ativa na próxima Fase de Ativação do dono. */
  prenderTatica(s, ctx) {
    const lista = alvos(s, { zona: "campo", desativada: true }, ctx.ctrl);
    if (!lista.length) return;
    const r = escolhaObrigatoria(ctx, "Escolha a Tática desativada que não vai ativar", lista);
    if (r.pede) return r.pede;
    const { carta } = r;
    inst(s, carta).presa = true;
    registrar(s, `${dadosDe(s, carta).name} não ativará na próxima Fase de Ativação.`);
  },
  /** Efeito que dura até o começo do próximo turno de quem jogou. */
  efeitoAteSeuTurno(s, ctx, tipo) {
    s.efeitos.push({ tipo, ctrl: ctx.ctrl, fonte: ctx.fonte, ate: "inicioTurno" });
    registrar(s, `${dadosDe(s, ctx.fonte).name}: vale até o começo do próximo turno de ${nomeJ(s, ctx.ctrl)}.`);
  },
  /** A próxima carta jogada da mão que passar no filtro custa `valor` a menos. prazo "turno" = só neste turno. */
  reduzirProxima(s, ctx, filtro, valor, prazo) {
    s.jogadores[ctx.ctrl].reducoes.push({ ...filtro, valor, ate: prazo });
  },
  /** Carga Seletiva: até uma carta anexada a um Alter Ego (seu ou de um oponente) volta para a mão do dono. */
  devolverAnexoAte(s, ctx, de) {
    const lista = s.jogadores[de === "seu" ? ctx.ctrl : outro(ctx.ctrl)].anexos;
    if (!lista.length) return;
    if (!ctx.resposta) return pedir(ctx, `Você pode devolver para a mão uma carta anexada ${de === "seu" ? "ao seu Alter Ego" : "ao Alter Ego do oponente"}`, [{ nao: true }, ...lista.map((carta) => ({ carta }))]);
    const r = pegar(ctx);
    if (!r.nao) devolverMao(s, r.carta, ctx.ctrl);
  },
  /** Kimera: pode devolver uma carta anexada ao seu Alter Ego para a mão. */
  devolverAnexoSeu(s, ctx) {
    const lista = s.jogadores[ctx.ctrl].anexos;
    ctx.mem.fez = false;
    if (!lista.length) return;
    if (!ctx.resposta) return pedir(ctx, "Você pode devolver uma carta anexada para a mão", [{ nao: true }, ...lista.map((carta) => ({ carta }))]);
    const r = pegar(ctx);
    if (r.nao) return;
    devolverMao(s, r.carta, ctx.ctrl);
    ctx.mem.fez = true;
  },
};
