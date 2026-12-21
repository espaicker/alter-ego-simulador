/**
 * node ferramentas/marcar-antigas.js
 * Tenta repetir cada partida de partidas/*.json. As que não se repetem mais com o motor atual e foram
 * gravadas numa versão anterior do registro ganham o campo "antiga" (com o motivo). Nada é apagado:
 * o resto do arquivo fica igual, e o aprendizado passa a pular essas partidas com aviso.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { repetir, VERSAO_REGISTRO } from "../engine/registro.js";

const pasta = new URL("../partidas/", import.meta.url);
let marcadas = 0, boas = 0;
for (const nome of readdirSync(pasta).filter((f) => f.endsWith(".json")).sort()) {
  const arquivo = new URL(nome, pasta), r = JSON.parse(readFileSync(arquivo, "utf8"));
  if (r.antiga) { console.log(`${nome}: já marcada.`); continue; }
  try { repetir(r); boas++; }
  catch (e) {
    if ((r.versao ?? 1) >= VERSAO_REGISTRO) { console.log(`${nome}: NÃO se repete, e é da versão atual. Não marquei: ${e.message}`); continue; }
    const jogada = e.message.match(/jogada (\d+)/)?.[1];
    r.antiga = `registro versão ${r.versao ?? 1}; com o motor atual (versão ${VERSAO_REGISTRO}) deixa de se repetir${jogada ? ` na jogada ${jogada}` : ""}.`;
    writeFileSync(arquivo, JSON.stringify(r));
    console.log(`${nome}: marcada como antiga.`);
    marcadas++;
  }
}
console.log(`${boas} partida(s) se repetem; ${marcadas} marcada(s) como antiga(s).`);
