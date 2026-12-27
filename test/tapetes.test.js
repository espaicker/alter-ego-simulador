/** Tapetes: fundo de cada um, escurecimento e o que pode sair do aparelho. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ESCURECER, IMAGEM, PADRAO, TAPETES, fundoDe, guardarTapete, lerTapete, nomePublico } from "../web/src/tapetes.js";

test("galeria do plano, com o preto escolhido por cima", () => {
  assert.deepEqual(Object.values(TAPETES).map((t) => t.nome), ["Brasa", "Matilha", "Corrente", "Quimera", "Nebulosa"]);
  for (const id of Object.keys(TAPETES)) {
    assert.match(id, /^[a-z]{1,20}$/, "o servidor só aceita nomes assim");
    for (const [e, [, q]] of Object.entries(ESCURECER)) assert.ok(fundoDe(id, e).startsWith(`linear-gradient(rgb(0 0 0 / ${q})`));
  }
});

test("padrão, nome desconhecido e imagem que falta caem no fundo da mesa", () => {
  for (const t of [PADRAO, "xadrez", "constructor", null, undefined, IMAGEM]) assert.equal(fundoDe(t, "leve", null), undefined);
  assert.match(fundoDe(IMAGEM, "forte", "data:image/jpeg;base64,AA"), /0\.65.*url\("data:image/);
});

test("a imagem própria não sai do aparelho: o oponente só recebe nome da galeria", () => {
  assert.equal(nomePublico("brasa"), "brasa");
  for (const t of [IMAGEM, PADRAO, "xadrez"]) assert.equal(nomePublico(t), null);
});

test("guarda e lê a escolha; sem armazenamento, avisa e usa o padrão", (t) => {
  const antes = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => (antes ? Object.defineProperty(globalThis, "localStorage", antes) : delete globalThis.localStorage));
  const por = (value) => Object.defineProperty(globalThis, "localStorage", { value, configurable: true, writable: true });
  const m = new Map();
  por({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) });
  assert.deepEqual(lerTapete(), { tapete: PADRAO, escuro: "leve", rival: true, imagem: null });
  const escolha = { tapete: IMAGEM, escuro: "medio", rival: false, imagem: "data:x" };
  assert.equal(guardarTapete(escolha), true);
  assert.deepEqual(lerTapete(), escolha);
  por({ getItem: () => null, setItem: () => { throw new Error("cheio"); } });
  assert.equal(guardarTapete(escolha), false);
});
