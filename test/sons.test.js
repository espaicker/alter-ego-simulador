/** Sons e ícones da mesa: nomes, arquivos e qual som cada passo toca. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SONS, somDoPasso } from "../web/src/sons.js";

const web = (p) => fileURLToPath(new URL(`../web/${p}`, import.meta.url));
const passo = (tipo, resto) => ({ tipo, eventos: [{ tipo, jogador: 0, ...resto }] });

test("todo som e todo ícone usado pela mesa tem arquivo", () => {
  for (const nome of Object.values(SONS)) assert.ok(existsSync(web(`public/sons/${nome}.ogg`)), nome);
  const nomes = [...readFileSync(web("src/Icone.jsx"), "utf8").matchAll(/: \["(\w+)", "/g)].map((m) => m[1]);
  assert.equal(nomes.length, 15);
  for (const nome of nomes) {
    const png = readFileSync(web(`public/icones/${nome}.png`));
    assert.equal(png[25], 6, `${nome} deve estar em RGBA, não em paleta`);
  }
  assert.equal(readdirSync(web("public/sons")).filter((f) => f.endsWith(".ogg")).length, new Set(Object.values(SONS)).size, "sem arquivo sobrando");
});

test("som de cada passo", () => {
  for (const t of ["embaralhar", "comprar", "jogar", "anexar", "tatica", "drop", "ataque", "dano", "exumar", "fim"]) assert.equal(somDoPasso(passo(t), "principal"), t);
  for (const t of ["descartar", "desanexar", "desativar", "reativar"]) assert.equal(somDoPasso(passo(t), "principal"), null);
  assert.equal(somDoPasso(passo("descartar", { destruida: true }), "combate"), "destruida");
});

test("mão inicial: um som por jogador, não um por carta", () => {
  const a = passo("comprar"), b = passo("comprar", { jogador: 1 });
  assert.deepEqual([a, a, b, b].map((p, k, l) => somDoPasso(p, "inicio", l[k - 1])), ["maoInicial", null, "maoInicial", null]);
  assert.equal(somDoPasso(a, "compra", a), "comprar");
});
