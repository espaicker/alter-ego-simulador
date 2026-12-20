/** Conversa com o servidor. A mesa nunca recebe o estado completo, só a visão do jogador. */
async function pedir(metodo, caminho, corpo, sinal) {
  const r = await fetch(caminho, {
    method: metodo,
    headers: corpo ? { "content-type": "application/json" } : undefined,
    body: corpo && JSON.stringify(corpo),
    signal: sinal,
  });
  const dados = await r.json().catch(() => ({ erro: `Erro ${r.status}` }));
  if (!r.ok) {
    const e = new Error(dados.erro ?? `Erro ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return dados;
}

export const api = {
  decks: () => pedir("GET", "/decks"),
  importar: (texto) => pedir("POST", "/decks/importar", { texto }),
  cartas: () => pedir("GET", "/cartas"),
  criar: (corpo) => pedir("POST", "/partidas", corpo),
  ver: (id, jogador, esperar, sinal) =>
    pedir("GET", `/partidas/${id}?jogador=${jogador}${esperar === undefined ? "" : `&esperar=${esperar}`}`, undefined, sinal),
  jogar: (id, jogador, versao, jogada) => pedir("POST", `/partidas/${id}/jogada`, { jogador, versao, jogada }),
  desfazer: (id, jogador) => pedir("POST", `/partidas/${id}/desfazer`, { jogador }),
  criarSala: (deck, relogio) => pedir("POST", "/salas", { deck, relogio }),
  verSala: (codigo) => pedir("GET", `/salas/${encodeURIComponent(codigo)}`),
  entrarSala: (codigo, deck) => pedir("POST", `/salas/${encodeURIComponent(codigo)}/entrar`, { deck }),
};
