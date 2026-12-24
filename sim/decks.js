/** Decks só para teste do motor, montados com as cartas já implementadas. Não são os decks iniciais do jogo. */
const monta = (alterEgoId, dropPile, quatro, dois, tres = [], extra = {}) => ({
  alterEgoId, dropPile,
  mainDeck: Object.fromEntries([...quatro.map((i) => [i, 4]), ...tres.map((i) => [i, 3]), ...dois.map((i) => [i, 2])]),
  ...extra,
});

export const BURNOUT = monta("AE-0001", { Vermelho: 5, Verde: 5 },
  ["ACE-0001", "ACO-0017", "ACO-0007", "ACO-0008", "ACD-0011", "ACD-0012", "TAB-0001", "REE-0001"],
  ["REO-0001", "RED-0001", "ACD-0001", "ACD-0015", "ACD-0008", "REA-0006", "TAB-0003", "TAS-0004", "ACA-0002"]);
export const SPARK = monta("AE-0003", { Azul: 6, Vermelho: 4 },
  ["ACO-0003", "ACO-0004", "ACD-0002", "ACD-0003", "REA-0004", "TAS-0003", "REE-0001", "ACE-0001"],
  ["ACO-0005", "REA-0005", "ACA-0001", "REE-0003", "REE-0011", "ACD-0001", "TAS-0001", "REE-0009", "REO-0001"]);

/** Burnout com as cartas verdes e vermelhas da etapa 3. */
export const BURNOUT_2 = monta("AE-0001", { Vermelho: 3, Verde: 7 },
  ["ACE-0001", "ACO-0017", "ACD-0016", "ACO-0006"],
  ["REE-0006", "TAS-0002", "ACD-0009", "ACO-0009", "ACO-0019", "REA-0007", "ACD-0011", "ACO-0001"],
  ["REE-0002", "ACE-0002", "ACD-0006", "ACD-0007", "REA-0008", "REA-0010"],
  { nome: "Burnout (cartas novas)" });
/** Spark com as cartas azuis e vermelhas da etapa 3. */
export const SPARK_2 = monta("AE-0003", { Azul: 3, Vermelho: 7 },
  ["ACO-0003", "ACO-0004", "ACD-0002", "ACD-0003"],
  ["ACE-0005", "ACE-0001"],
  ["REA-0002", "REA-0003", "REE-0004", "REE-0010", "TAB-0002", "REE-0002", "REE-0006", "REE-0007", "TAS-0002", "REA-0004"],
  { nome: "Spark (cartas novas)" });
export const KIMERA = monta("AE-0004", { Amarelo: 6, Azul: 4 },
  ["ACA-0003", "ACD-0014", "ACO-0011", "ACO-0013", "RED-0002", "ACO-0003", "ACD-0002", "REE-0004"],
  ["REE-0005", "TAB-0004", "TAS-0006"],
  ["ACO-0014", "ACO-0015", "REE-0010", "REA-0002"]);
export const NEBULA = monta("AE-0005", { Roxo: 6, Amarelo: 4 },
  ["ACA-0004", "ACO-0016", "ACO-0023", "ACD-0014", "RED-0002"],
  ["ACE-0006", "REE-0012", "REE-0013"],
  ["ACA-0007", "ACD-0019", "ACO-0021", "REA-0011", "TAS-0010", "ACO-0013", "ACA-0003", "TAS-0006"]);
export const FENRIR = monta("AE-0002", { Verde: 4, Roxo: 6 },
  ["ACD-0011", "ACD-0012", "ACO-0024", "ACA-0008", "ACD-0020", "ACD-0021", "ACO-0016"],
  ["RED-0003", "TAS-0007"],
  ["REA-0009", "ACD-0008", "ACD-0010", "ACA-0005", "ACE-0007", "ACO-0022"]);
/** Kimera com as cartas amarelas e azuis respondidas pelo autor (C1, C2, C8 a C10). */
export const KIMERA_2 = monta("AE-0004", { Amarelo: 6, Azul: 4 },
  ["ACO-0010", "ACO-0012", "ACO-0020", "ACO-0011", "ACD-0014", "ACD-0004"],
  ["ACA-0006", "TAS-0005", "TAS-0008", "ACE-0003"],
  ["ACD-0013", "ACD-0018", "ACD-0017", "ACO-0015", "ACD-0005", "ACO-0018"],
  { nome: "Kimera (Reativar)" });
export * from "./decks-iniciais.js";
