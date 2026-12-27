import { useLayoutEffect, useRef, useState } from "react";
import { FILA_LONGA, avancar, comDestaques, duracaoDe, passosDe, quieto } from "./animacao.js";
import { config, ritmoBase, semMovimento } from "./config.js";
import { habilidadesDe, leitor } from "./registro.js";
import { somDoPasso, tocar } from "./sons.js";
import { ABRE_ESPACO, voosDe, medirOrigem } from "./Voos.jsx";

/** Passos em que a tela já mostra o estado novo: quem se mexe é a própria carta, no lugar dela, ou as vizinhas abrem espaço. */
const NO_LUGAR = new Set(["anexar", "desativar", "reativar", "ataque", "fim", ...ABRE_ESPACO]);
const semAnimacao = () => document.hidden || semMovimento();

/**
 * Recebe os estados do servidor e devolve o que a mesa mostra. Eventos novos entram na fila, um passo de cada vez;
 * o estado do servidor só aparece quando a animação dele termina.
 *
 * Cada passo passa por três desenhos antes de aparecer (o navegador só pinta o último):
 * 0 = estado de antes, para medir de onde a carta sai; 1 = estado de depois, para medir onde ela chega; 2 = a animação.
 */
export function useAnimacao(cartas, nova, velocidade = 1) {
  const [tela, setTela] = useState(null);
  const [segura, setSegura] = useState(false); // mouse sobre a jogada em destaque: ela fica
  const ler = useRef(null);
  const c = useRef({ fila: [], mostrado: null, ultimo: 0, rapido: false, nova, dado: false, anterior: null, linhas: 0, id: null }).current;
  const base = () => ritmoBase() / velocidade; // velocidade: só ao rever uma partida

  /** Partida que começou com a tela aberta: o dado rola quando o resultado dele aparece. */
  const rolarDado = (dados) => {
    if (!c.nova || c.dado || !dados.visao.historico.some((t) => t.startsWith("Dado"))) return;
    c.dado = true;
    tocar("dado");
  };
  const mostrar = (dados) => { rolarDado(dados); c.fila = []; c.rapido = false; c.mostrado = dados; setTela({ dados }); };

  /** Passos do lote com a jogada do oponente em destaque, se a pessoa quer ver. */
  const destacar = (passos, dados, linhas) => {
    const quer = config().destaque;
    if (document.hidden || quer === "nunca" || (quer === "online" && dados.modo !== "online")) return passos;
    const rival = 1 - dados.jogador;
    ler.current ??= leitor(cartas);
    return comDestaques(passos, rival, habilidadesDe(linhas, ler.current, rival, dados.visao.jogadores[rival].alterEgo), dados);
  };

  const proximo = () => {
    setSegura(false);
    while (c.fila.length && !c.fila[0].passos.length) c.mostrado = c.fila.shift().dados;
    if (!c.fila.length) { mostrar(c.mostrado); return; }
    if (c.fila.reduce((t, l) => t + l.passos.reduce((q, p) => q + p.eventos.length, 0), 0) > FILA_LONGA) c.rapido = true;
    const lote = c.fila[0], passo = lote.passos.shift();
    if (passo.tipo === "mostrar") {
      // Nada se move: a mesa espera como está enquanto a jogada aparece grande.
      const item = lote.dados.visao.pilha.find((x) => x.ctrl !== lote.dados.jogador && (passo.jogada.habilidade ? x.tipo === "habilidade" : x.carta === passo.jogada.carta));
      setTela({ etapa: 2, passo: { ...passo, alvo: item?.alvo }, dados: avancar(c.mostrado, [], lote.dados), ritmo: base() });
      return;
    }
    const antes = quieto(c.mostrado), depois = avancar(c.mostrado, passo.eventos, lote.dados);
    c.mostrado = depois;
    const som = somDoPasso(passo, antes.visao.fase, c.anterior);
    if (som) tocar(som);
    c.anterior = passo;
    setTela({ etapa: 0, passo, antes, depois, dados: antes, ritmo: Math.max(0.2, base() * (c.rapido ? 0.5 : 1)) });
  };

  const receber = (dados) => {
    if (!dados) { c.nova = true; return; } // sala esperando o oponente: a partida vai começar com a tela aberta
    if (c.id !== dados.id) {
      // Revanche na mesma sala: outra partida, contada do começo.
      if (c.id !== null) Object.assign(c, { fila: [], mostrado: null, ultimo: 0, linhas: 0, rapido: false, nova: true, dado: false, anterior: null });
      c.id = dados.id;
    }
    const v = dados.visao, anterior = c.ultimo, ate = v.proximoEvento - 1;
    let novos = v.eventos.filter((e) => e.n > anterior);
    c.ultimo = ate;
    const linhas = v.historico.slice(c.linhas);
    c.linhas = v.historico.length;
    if (!c.mostrado) {
      // Entrar numa partida em andamento ou recarregar não toca nada; partida nova mostra os decks embaralhando.
      novos = c.nova ? novos.filter((e) => e.tipo === "embaralhar") : [];
      if (!novos.length || semAnimacao()) return mostrar(dados);
      c.mostrado = dados;
    }
    // Desfazer, troca de jogador no mesmo aparelho ou mensagem perdida: vai direto para o estado atual.
    else if (dados.jogador !== c.mostrado.jogador || ate < anterior || novos.length !== ate - anterior) return mostrar(dados);
    else if (semAnimacao()) {
      // Sem movimento, os sons continuam: cada um uma vez.
      if (!document.hidden) new Set(passosDe(novos).map((p, k, l) => somDoPasso(p, c.mostrado.visao.fase, l[k - 1]))).forEach((s) => s && tocar(s));
      const so = destacar([], dados, linhas).concat(destacar(passosDe(novos), dados, []).filter((p) => p.tipo === "mostrar"));
      if (!so.length && !c.fila.length) return mostrar(dados);
      const parada = !c.fila.length;
      c.fila.push({ dados, passos: so });
      if (parada) proximo();
      return;
    }
    const parada = !c.fila.length;
    c.fila.push({ dados, passos: destacar(passosDe(novos), dados, linhas) });
    if (parada) proximo();
  };

  useLayoutEffect(() => {
    if (!tela?.passo) return;
    const { etapa, passo, antes, depois, ritmo } = tela;
    if (etapa === 0) { setTela({ ...tela, etapa: 1, dados: depois, origens: medirOrigem(passo, antes) }); return; }
    if (etapa === 1) {
      const { voos, escondidos } = voosDe(passo, { antes, depois, origens: tela.origens, cartas });
      const dados = NO_LUGAR.has(passo.tipo) ? { ...depois, atributos: antes.atributos } : antes;
      setTela({ ...tela, etapa: 2, dados, voos, escondidos });
      return;
    }
    if (passo.tipo === "mostrar" && segura) return;
    const t = setTimeout(proximo, duracaoDe(passo) * ritmo);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tela, segura]);

  return { tela, receber, segurar: setSegura, avancarPasso: proximo, pular: () => mostrar(c.fila.at(-1)?.dados ?? c.mostrado) };
}
