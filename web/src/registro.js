/**
 * Registro da partida, parte sem tela: transforma as linhas de texto do motor (`visao.historico`) em turnos, com o
 * jogador, o tipo e as cartas de cada linha. As linhas têm formato fixo (`registrar`, em engine/); os eventos
 * estruturados não bastam aqui, porque não trazem habilidades, Vida ganha nem o começo do turno.
 */

/** O primeiro que casar dá o tipo da linha. `grupo` é o filtro em que ela aparece, além de "tudo". */
const TIPOS = [
  ["fim", /^Empate\.$| vence \(|^Jogador \d perde: /, "sempre"],
  ["dano", /^Combate: ataque | perde \d+ de Vida /, "dano"],
  ["vida", / ganha \d+ de Vida /, "dano"],
  ["destruida", / é destruída\.$/, "dano"],
  ["ataque", / declara combate\.$/, "jogadas"],
  ["jogada", / joga /, "jogadas"],
  ["habilidade", / usa a habilidade de | pode jogar do descarte, /, "jogadas"],
  ["cancelada", / é cancelada\.$/, "jogadas"],
  ["anexo", / é anexada a /, "jogadas"],
  ["compra", / compra \d+\.$/],
  ["descarte", / descarta | vai para o descarte /],
  ["volta", / volta para a mão\.$| para o (topo|fundo) do deck\.$| no fundo do deck\.$/],
  ["ativa", / ativa (1 DROP|o Alter Ego)| é ativada\.$| é desativado\.$/],
  ["ponto", / ganha \d+ \(\d+\)\.$/],
];
export const FILTROS = [["tudo", "Tudo"], ["jogadas", "Jogadas"], ["dano", "Dano"]];

const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Leitor de linhas para este catálogo (Map id → dados). `ler(texto)` devolve { tipo, grupo, jogador, partes }:
 * cada parte é um texto, { jogador } ou { carta: id, nome }. `jogador` é o primeiro citado, ou null.
 */
export function leitor(cartas) {
  const porNome = new Map();
  for (const c of cartas.values()) if (c.type !== "Drop" && !porNome.has(c.name)) porNome.set(c.name, c.id);
  const nomes = [...porNome.keys()].sort((a, b) => b.length - a.length).map(escapar).join("|"); // o maior primeiro
  // "Burnout (J1)", "J1 tirou", "Jogador 1 perde" ou o nome inteiro de uma carta.
  const achar = new RegExp(`(?:${nomes}) \\(J([12])\\)|\\bJ([12])(?= tirou)|^Jogador ([12])(?= perde:)|(?<![\\p{L}\\d])(${nomes})(?![\\p{L}\\d])`, "gu");
  return (texto) => {
    const [tipo, , grupo] = TIPOS.find(([, re]) => re.test(texto)) ?? ["outro"];
    const partes = [];
    let fim = 0, jogador = null;
    for (const m of texto.matchAll(achar)) {
      if (m.index > fim) partes.push(texto.slice(fim, m.index));
      const j = m[1] ?? m[2] ?? m[3];
      if (j) { partes.push({ jogador: j - 1 }); jogador ??= j - 1; } else partes.push({ carta: porNome.get(m[4]), nome: m[4] });
      fim = m.index + m[0].length;
    }
    if (fim < texto.length) partes.push(texto.slice(fim));
    return { tipo, grupo, jogador: tipo === "outro" && texto.startsWith("Dado") ? null : jogador, partes };
  };
}

/** Cartas (ids) das habilidades que `j` usou nestas linhas. `alterEgo` é o id do dele. */
export const habilidadesDe = (linhas, ler, j, alterEgo) => linhas.map(ler).filter((l) => l.tipo === "habilidade" && l.jogador === j)
  .map((l) => l.partes.find((p) => p.carta)?.carta ?? alterEgo);

const TURNO = /^Turno (\d+): .+ \(J([12])\)\.$/;

/** Linhas → turnos, do mais antigo ao mais novo: { turno, jogador, linhas: [{ n, ... }] }. O turno 0 é a preparação. */
export function porTurno(historico, ler) {
  const turnos = [{ turno: 0, jogador: null, linhas: [] }];
  historico.forEach((texto, n) => {
    const t = TURNO.exec(texto);
    if (t) turnos.push({ turno: Number(t[1]), jogador: t[2] - 1, linhas: [] });
    else turnos.at(-1).linhas.push({ n, ...ler(texto) });
  });
  return turnos;
}

/** Só as linhas do filtro, sem os turnos que ficarem vazios. O fim da partida aparece em todos. */
export const filtrar = (turnos, filtro) => (filtro === "tudo" ? turnos : turnos
  .map((t) => ({ ...t, linhas: t.linhas.filter((l) => l.grupo === filtro || l.grupo === "sempre") })))
  .filter((t) => t.linhas.length || (filtro === "tudo" && t.turno));
