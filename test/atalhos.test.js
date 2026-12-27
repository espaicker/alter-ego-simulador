/** Configurações guardadas e atalhos de teclado. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ATALHOS, acaoDaTecla, vale } from "../web/src/atalhos.js";
import { PADRAO, config, lerGuardada, limpar, mudarConfig, ouvirConfig } from "../web/src/config.js";

const acao = (key, resto) => acaoDaTecla({ key, ...resto })?.acao ?? null;

test("cada tecla leva a uma ação só", () => {
  const todas = Object.values(ATALHOS).flatMap((a) => a.teclas);
  assert.equal(new Set(todas).size, todas.length - 1, "só o Enter se repete: muda com Shift");
  assert.equal(acao("Enter"), "ateResposta");
  assert.equal(acao("Enter", { shiftKey: true }), "ateTurno");
  assert.equal(acao("Enter", { ctrlKey: true }), null);
  assert.equal(acao(" ", { repeat: true }), null);
  assert.deepEqual([" ", "a", "A", "h", "z", "7", "ArrowLeft", "r", "m", "Escape", "?"].map((k) => acao(k)),
    ["passar", "atacar", "atacar", "habilidade", "desfazer", "opcao", "mao", "registro", "som", "fechar", "atalhos"]);
  for (const k of ["0", "b", "Control", "Tab", undefined]) assert.equal(acao(k), null);
});

test("combinações do navegador e tecla presa não jogam", () => {
  assert.equal(acao("z", { ctrlKey: true }), "desfazer");
  assert.equal(acao("z", { metaKey: true }), "desfazer");
  for (const k of ["r", "a", "h", "1"]) assert.equal(acao(k, { ctrlKey: true }), null);
  assert.equal(acao("ArrowLeft", { altKey: true }), null);
  assert.equal(acao(" ", { repeat: true }), null, "segurar Espaço não passa várias vezes");
  assert.equal(acao("ArrowRight", { repeat: true }), "mao");
});

test("o que vale em cada situação: Esc sempre, nada de jogar com janela, campo ou animação", () => {
  const quais = (s) => Object.keys(ATALHOS).filter((a) => vale(a, s));
  assert.deepEqual(quais({}), Object.keys(ATALHOS));
  assert.deepEqual(quais({ anima: true }), ["fechar"]);
  assert.deepEqual(quais({ campo: true }), ["fechar"]);
  assert.deepEqual(quais({ janela: "ajustes" }), ["registro", "som", "fechar", "atalhos"]);
  assert.deepEqual(quais({ folha: true }), ["opcao", "som", "fechar", "atalhos"]);
});

test("configuração: valor estranho volta ao padrão e mudança avisa quem ouve", (t) => {
  assert.deepEqual(limpar(null), PADRAO);
  assert.deepEqual(limpar({ animacoes: "voando", som: "sim", volume: 900, dicas: false, bot: "rapido", outro: 1 }), { ...PADRAO, volume: 100, dicas: false, bot: "rapido" });
  assert.equal(limpar({ volume: NaN }).volume, 0);
  const antes = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => (antes ? Object.defineProperty(globalThis, "localStorage", antes) : delete globalThis.localStorage));
  const m = new Map([["alterego-som", "0"]]);
  Object.defineProperty(globalThis, "localStorage", { value: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, configurable: true });
  assert.equal(lerGuardada().som, false, "quem já tinha desligado o som continua sem som");
  let avisos = 0;
  const parar = ouvirConfig(() => { avisos++; });
  mudarConfig({ volume: 35 }); parar(); mudarConfig({ animacoes: "rapidas" });
  assert.equal(avisos, 1);
  assert.deepEqual(lerGuardada(), config());
  assert.deepEqual([config().volume, config().animacoes], [35, "rapidas"]);
  m.set("alterego-config", "{estragado");
  assert.equal(lerGuardada().volume, PADRAO.volume);
});
