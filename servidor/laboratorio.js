/**
 * Laboratório: uma partida que começa numa situação montada pelo autor. O motor é o de sempre; só o estado inicial é
 * arrumado aqui, a partir de uma partida normal levada até a fase principal do turno 2 (em que já se pode atacar).
 *
 * montagem = { ativo: 0 | 1, lados: [lado, lado] }
 * lado = { mao, topo, campo, descarte: [id...], completar: n, drops: { cor: n }, vida }  (tudo opcional)
 *   `topo[0]` é a próxima compra. `completar`: a mão recebe cartas do resto do baralho até ter n.
 * As cartas postas em campo já estavam lá: "ao anexar" e "ao entrar" não acontecem.
 */
import { criarPartida, jogadasLegais, aplicar } from "../engine/jogo.js";
import { CARTAS, implementada } from "../engine/cartas.js";
import { dadosDe, ehDefensiva, ehOfensiva, nomeJ, registrar } from "../engine/nucleo.js";

const ZONAS = { mao: "mão", topo: "topo do baralho", campo: "campo", descarte: "descarte" }, MAXIMO = 60;

/** Onde a carta fica quando está em jogo: "campo" (Tática), "anexos" (ofensiva ou defensiva) ou null. */
export const zonaEmJogo = (c) => (c.type === "Tática" ? "campo" : ehOfensiva(c) || ehDefensiva(c) ? "anexos" : null);

const inteiro = (x, min, max, nome) => { if (!Number.isInteger(x) || x < min || x > max) throw new Error(`${nome}: use um número de ${min} a ${max}.`); return x; };

/** Confere o que veio da tela e preenche o que faltou. */
export function conferirMontagem(m, decks) {
  if (!m || ![0, 1].includes(m.ativo) || !Array.isArray(m.lados) || m.lados.length !== 2) throw new Error("Montagem inválida.");
  return { ativo: m.ativo, lados: m.lados.map((l, j) => {
    const ae = CARTAS.get(decks[j].alterEgoId), quem = `Jogador ${j + 1}`, lado = {};
    for (const [zona, nome] of Object.entries(ZONAS)) {
      const ids = l?.[zona] ?? [];
      if (!Array.isArray(ids) || ids.length > MAXIMO) throw new Error(`${quem}, ${nome}: lista inválida.`);
      for (const id of ids) {
        const c = CARTAS.get(id);
        if (!c || ["Drop", "Alter Ego"].includes(c.type) || !implementada(id)) throw new Error(`${quem}, ${nome}: carta desconhecida (${id}).`);
        if (!c.colors.every((cor) => ae.colors.includes(cor))) throw new Error(`${quem}: ${c.name} não é da identidade de ${ae.name}.`);
        if (zona === "campo" && !zonaEmJogo(c)) throw new Error(`${quem}: ${c.name} não fica em campo.`);
        if (zona === "campo" && c.subtype === "superior" && ids.filter((x) => CARTAS.get(x)?.name === c.name).length > 1) throw new Error(`${quem}: só pode haver uma ${c.name} em campo.`);
      }
      lado[zona] = [...ids];
    }
    lado.completar = inteiro(l?.completar ?? 5, 0, 10, `${quem}, cartas na mão`);
    lado.vida = inteiro(l?.vida ?? ae.attributes.vida, 1, 999, `${quem}, Vida`);
    lado.drops = {};
    for (const [cor, n] of Object.entries(l?.drops ?? {})) {
      if (!ae.colors.includes(cor)) throw new Error(`${quem}: DROP ${cor} não é da identidade de ${ae.name}.`);
      lado.drops[cor] = inteiro(n, 0, decks[j].dropPile ? decks[j].dropPile[cor] ?? 0 : 10, `${quem}, DROPs ${cor}`);
    }
    return lado;
  }) };
}

/** Deck sem a divisão dos DROPs: a mais equilibrada em que cabem os que já estão em jogo. */
function escolherMonte(opcoes, drops) {
  const cabe = opcoes.map((o, k) => ({ k, qs: Object.entries(o.monte) })).filter(({ qs }) => qs.every(([cor, q]) => q >= (drops[cor] ?? 0)));
  if (!cabe.length) throw new Error("DROPs demais em jogo: o monte inteiro tem 10.");
  const desvio = ({ qs }) => Math.abs(qs[0][1] - qs[1][1]);
  return cabe.reduce((a, b) => (desvio(b) < desvio(a) ? b : a)).k;
}

/** Estado inicial da situação. Mesmos decks, semente e montagem = mesmo estado. `m` já conferida. */
export function montar(decks, semente, m) {
  let s = criarPartida(decks, semente);
  while (s.pendente || s.turno < 2) {
    const j = s.pendente?.jogador ?? s.prioridade, { tipo, opcoes } = s.pendente ?? {};
    const opcao = tipo === "monteDrops" ? escolherMonte(opcoes, m.lados[j].drops)
      : tipo === "quemComeca" ? opcoes.findIndex((o) => o.comeca !== m.ativo) // quem começa joga o turno 1; o outro, o 2
      : tipo === "mulligan" ? opcoes.findIndex((o) => !o.trocar.length)
      : tipo === "drops" ? opcoes.findIndex((o) => !o.cores.length) : null;
    s = aplicar(s, j, opcao === null ? jogadasLegais(s, j).find((a) => a.tipo === "passar") : { tipo: "escolher", opcao });
  }
  s = structuredClone(s);
  s.jogadores.forEach((p, j) => {
    const lado = m.lados[j], resto = [...p.mao, ...p.deck];
    /** Uma cópia do deck; se ele não tem (mais) nenhuma, cria outra. */
    const pegar = (id) => {
      const k = resto.findIndex((i) => s.cartas[i].id === id);
      if (k >= 0) return resto.splice(k, 1)[0];
      return s.cartas.push({ id, dono: j, ativo: true, bonus: 0, bonusTurno: 0, dano: 0 }) - 1;
    };
    p.mao = lado.mao.map(pegar);
    const topo = lado.topo.map(pegar), emJogo = lado.campo.map(pegar);
    p.descarte = lado.descarte.map(pegar);
    p.campo = emJogo.filter((i) => zonaEmJogo(dadosDe(s, i)) === "campo");
    p.anexos = emJogo.filter((i) => zonaEmJogo(dadosDe(s, i)) === "anexos");
    p.mao.push(...resto.splice(0, Math.max(0, lado.completar - p.mao.length)));
    p.deck = [...topo, ...resto];
    p.vida = lado.vida;
    for (const [cor, n] of Object.entries(lado.drops)) for (let k = 0; k < n; k++) { p.monteDrops[cor]--; p.drops.push({ cor, ativo: true }); }
  });
  // O caminho até aqui não faz parte da partida: o registro e o resumo começam na situação montada.
  s.eventos = []; s.proximoEvento = 1;
  s.historico = ["Laboratório: situação montada."];
  registrar(s, `Turno ${s.turno}: ${nomeJ(s, s.ativo)}.`);
  return s;
}
