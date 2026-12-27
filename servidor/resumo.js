/**
 * Resumo do fim da partida, tirado dos eventos do motor. Só soma o que já aconteceu e só usa informação pública.
 * O dano de um ataque vem do Alter Ego (as cartas anexadas somam nele), e o motor não separa a parte de cada carta:
 * por isso `melhor` é a carta que mais tirou Vida do oponente com o próprio efeito.
 */
export function resumoDe(s) {
  const lados = s.jogadores.map((p) => ({ vida: Math.max(0, p.vida), dano: 0, danoCartas: 0, cartas: 0, ataques: 0, melhor: null }));
  const porCarta = new Map();
  for (const e of s.eventos) {
    const l = lados[e.jogador];
    if (e.tipo === "jogar" || (e.tipo === "exumar" && e.para === "pilha")) l.cartas++;
    else if (e.tipo === "ataque") l.ataques++;
    else if (e.tipo === "dano") {
      const deCarta = typeof e.fonte === "number", dono = deCarta ? s.cartas[e.fonte].dono : Number(String(e.fonte).slice(2));
      if (dono === e.jogador) continue; // Vida que a pessoa tirou de si mesma
      lados[dono].dano += e.valor;
      if (!deCarta) continue;
      lados[dono].danoCartas += e.valor;
      const chave = `${dono} ${s.cartas[e.fonte].id}`, dano = (porCarta.get(chave) ?? 0) + e.valor;
      porCarta.set(chave, dano);
      if (dano > (lados[dono].melhor?.dano ?? 0)) lados[dono].melhor = { id: s.cartas[e.fonte].id, dano };
    }
  }
  return { turnos: s.turno, lados };
}
