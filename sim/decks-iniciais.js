/**
 * Propostas de decks iniciais, uma por Alter Ego, montadas em torno da estratégia de cada um.
 * Não são oficiais: servem para ver o potencial de cada Alter Ego no simulador e para o autor ajustar.
 * 50 cartas, no máximo 4 cópias, só as cores do Alter Ego; o monte de DROPs paga a carta mais cara de cada cor.
 */
const monta = (nome, alterEgoId, dropPile, lista) => ({ nome, alterEgoId, dropPile, mainDeck: Object.fromEntries(lista) });

/** Burnout: o oponente perde Vida por efeitos (Bola de Fogo, Zona de Explosão, Segundo Sol), o que liga a 2ª habilidade e o Parasita Voraz. */
export const INICIAL_BURNOUT = monta("Burnout · Queima", "AE-0001", { Vermelho: 7, Verde: 3 }, [
  ["ACE-0001", 4], ["REE-0001", 4], ["RED-0001", 4], ["ACO-0001", 4], ["TAB-0001", 3], ["ACO-0017", 3], ["REO-0001", 3],
  ["ACD-0001", 2], ["ACE-0002", 2], ["TAS-0002", 2], ["TAS-0001", 2], ["ACA-0002", 2],
  ["REA-0006", 3], ["ACD-0011", 3], ["ACO-0008", 3], ["ACO-0007", 3], ["ACD-0012", 3],
]);

/** Spark: cada compra por efeito vira 1 de dano. Muitas compras baratas, Sobrecarga com a mão cheia e respostas azuis. */
export const INICIAL_SPARK = monta("Spark · Sobrecarga de compras", "AE-0003", { Azul: 6, Vermelho: 4 }, [
  ["ACO-0003", 4], ["ACO-0004", 4], ["ACD-0002", 4], ["ACD-0003", 4], ["REA-0004", 4], ["TAS-0003", 3], ["ACD-0004", 3],
  ["ACO-0005", 3], ["REE-0003", 2], ["REE-0009", 2], ["REE-0011", 2],
  ["ACE-0001", 4], ["REE-0001", 3], ["ACA-0001", 3], ["REO-0001", 3], ["REE-0002", 2],
]);

/** Kimera: devolver os próprios anexos para a mão reativa a Kimera; Disparo Sequenciado e Armadilha aproveitam os ataques extras. */
export const INICIAL_KIMERA = monta("Kimera · Ataques em sequência", "AE-0004", { Amarelo: 6, Azul: 4 }, [
  ["ACO-0011", 4], ["ACO-0010", 4], ["ACD-0014", 4], ["ACO-0020", 4], ["RED-0002", 3], ["ACO-0012", 3], ["ACO-0015", 3],
  ["TAS-0008", 2], ["ACD-0013", 2], ["ACO-0014", 2],
  ["REE-0004", 4], ["ACO-0003", 4], ["ACO-0018", 4], ["ACO-0004", 3], ["ACD-0005", 2], ["ACD-0002", 2],
]);

/** Dra. Nebula: descartar do topo (habilidade, Adentrar o Oculto, Compra Abissal) para exumar de graça e encher o descarte, que encarece as Especiais do oponente. */
export const INICIAL_NEBULA = monta("Dra. Nebula · Exumar", "AE-0005", { Roxo: 7, Amarelo: 3 }, [
  ["ACA-0008", 4], ["ACD-0020", 4], ["ACO-0016", 4], ["ACE-0007", 3], ["ACD-0021", 3], ["ACO-0024", 3], ["ACA-0005", 3],
  ["ACO-0023", 3], ["TAS-0007", 2], ["TAS-0010", 2], ["REA-0009", 2], ["ACE-0006", 2], ["ACD-0019", 2], ["REA-0011", 2],
  ["ACD-0014", 4], ["RED-0002", 3], ["TAS-0006", 2], ["REE-0005", 2],
]);

/**
 * Fenrir: o pacote Roxo de Exumar enche o descarte, que alimenta Retomar e Ursa Maior; a habilidade dá +2 num anexo por
 * turno, que também vira Vida. Reforçar e Olhos de Tigre seguram o jogo. Foi a versão que melhor se saiu no simulador:
 * uma lista só de Reforçar (mais Verde) perdeu bem mais.
 */
export const INICIAL_FENRIR = monta("Fenrir · Exumar e Reforçar", "AE-0002", { Verde: 4, Roxo: 6 }, [
  ["ACD-0011", 4], ["ACD-0012", 4], ["ACD-0008", 3], ["ACD-0010", 3], ["RED-0003", 2],
  ["ACO-0016", 4], ["ACO-0024", 4], ["ACA-0008", 4], ["ACD-0020", 4], ["ACD-0021", 4], ["TAS-0007", 2],
  ["REA-0009", 3], ["ACA-0005", 3], ["ACE-0007", 3], ["ACO-0022", 3],
]);
