/**
 * Frases rápidas do online, no lugar de um chat livre. O servidor repassa só o nome; o texto fica aqui, e nome
 * desconhecido é ignorado. Para mudar uma frase, mude só esta lista (nomes em letras minúsculas, sem acento).
 */
export const FRASES = { ola: "Olá!", boa: "Boa jogada", obrigado: "Obrigado", hmm: "Hmm…", ops: "Ops", partida: "Boa partida" };
/** Quanto o balão fica na tela, em ms. */
export const TEMPO_FRASE = 2000;

/** Texto a mostrar, ou null: nome desconhecido, ou oponente silenciado. */
export const textoDaFrase = ({ de, nome }, eu, mudo) => (Object.hasOwn(FRASES, nome) && !(mudo && de !== eu) ? FRASES[nome] : null);
