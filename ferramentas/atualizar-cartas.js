/**
 * Puxa o banco de cartas do repositório do site e mostra o que mudou.
 *   npm run cartas                 atualiza data/modelo_cartas.json
 *   npm run cartas -- --simular    só mostra as diferenças
 *   npm run cartas -- --imagens    baixa também as imagens que faltam em public/cards/
 * Só lê o repositório do site; nunca grava nele.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { implementada } from "../engine/cartas.js";

const BASE = "https://raw.githubusercontent.com/espaicker/Deckbuilder--Alter-ego-2/main";
const raiz = new URL("../", import.meta.url), arq = (p) => new URL(p, raiz);
const baixar = async (p) => {
  const r = await fetch(`${BASE}/${p}`);
  if (!r.ok) throw new Error(`${r.status} ao baixar ${p}`);
  return Buffer.from(await r.arrayBuffer());
};
const simular = process.argv.includes("--simular");
const texto = (await baixar("src/data/modelo_cartas.json")).toString("utf8");
const novo = JSON.parse(texto).cards, antigo = new Map(JSON.parse(readFileSync(arq("data/modelo_cartas.json"), "utf8")).cards.map((c) => [c.id, c]));
const correcoes = JSON.parse(readFileSync(arq("data/correcoes.json"), "utf8")).cartas, ids = new Set(novo.map((c) => c.id));
let mudou = 0;
for (const c of novo) {
  const a = antigo.get(c.id);
  if (!a) { mudou++; console.log(`NOVA      ${c.id} ${c.name}`); continue; }
  const campos = [...new Set([...Object.keys(a), ...Object.keys(c)])].filter((k) => !isDeepStrictEqual(a[k], c[k]));
  if (!campos.length) continue;
  mudou++;
  console.log(`MUDOU     ${c.id} ${c.name}: ${campos.join(", ")}${implementada(c.id) ? "  << já tem código no motor, revisar engine/cartas.js" : ""}`);
}
for (const id of antigo.keys()) if (!ids.has(id)) { mudou++; console.log(`SAIU      ${id}`); }
for (const c of novo) {
  const k = correcoes[c.id];
  if (k && Object.keys(k).filter((f) => !f.startsWith("_")).every((f) => isDeepStrictEqual(k[f], c[f]))) console.log(`CORRIGIDA ${c.id}: o site já está certo, pode sair de data/correcoes.json`);
}
console.log(mudou ? `${mudou} diferença(s).` : "Nenhuma diferença: o simulador está igual ao site.");
if (!simular && mudou) { writeFileSync(arq("data/modelo_cartas.json"), texto); console.log("data/modelo_cartas.json atualizado. Rode npm test."); }
if (!simular && process.argv.includes("--imagens")) {
  mkdirSync(arq("public/cards/"), { recursive: true });
  let n = 0;
  for (const id of ids) if (!existsSync(arq(`public/cards/${id}.jpg`))) { writeFileSync(arq(`public/cards/${id}.jpg`), await baixar(`public/assets/cards/${id}.jpg`)); n++; }
  console.log(`${n} imagem(ns) baixada(s) em public/cards/.`);
}
