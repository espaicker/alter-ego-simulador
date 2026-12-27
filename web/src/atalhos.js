/** Atalhos de teclado da mesa. Para trocar uma tecla, mude só aqui: os selos dos botões e a janela "?" leem esta lista. */
import { useEffect, useRef } from "react";

/** `teclas` são valores de KeyboardEvent.key, em minúsculas; `selo` é o que aparece no botão. */
export const ATALHOS = {
  passar: { teclas: [" "], selo: "Espaço", texto: "Passar prioridade" },
  ateResposta: { teclas: ["enter"], shift: false, selo: "Enter", texto: "Passar até haver resposta" },
  ateTurno: { teclas: ["enter"], shift: true, selo: "⇧ Enter", lista: "Shift+Enter", texto: "Encerrar o turno: passar tudo até ele acabar" },
  atacar: { teclas: ["a"], selo: "A", texto: "Atacar" },
  habilidade: { teclas: ["h"], selo: "H", texto: "Habilidade do Alter Ego" },
  desfazer: { teclas: ["z"], ctrl: true, selo: "Z", lista: "Z ou Ctrl+Z", texto: "Desfazer; no online, pedir ao oponente" },
  opcao: { teclas: ["1", "2", "3", "4", "5", "6", "7", "8", "9"], selo: "1–9", texto: "Escolher a opção com esse número" },
  mao: { teclas: ["arrowleft", "arrowright"], repete: true, selo: "← →", texto: "Percorrer as cartas da mão; Enter abre a carta" },
  registro: { teclas: ["r"], selo: "R", texto: "Abrir ou recolher o registro" },
  frases: { teclas: ["f"], selo: "F", texto: "Frases rápidas (só no online)" },
  som: { teclas: ["m"], selo: "M", texto: "Ligar ou desligar o som" },
  fechar: { teclas: ["escape"], selo: "Esc", texto: "Fechar a janela, cancelar o “passar até” ou pular a animação" },
  atalhos: { teclas: ["?"], selo: "?", texto: "Mostrar esta lista" },
};

/** Ctrl não é uma tecla de ação: vale enquanto está preso. Aqui só para a janela "?". */
export const CTRL = [["Segurar Ctrl", "Controle total enquanto segura: a mesa para em toda prioridade"], ["Ctrl+Shift", "Controle total até o fim do turno; de novo, desliga"]];

/** Ação da tecla: { acao, tecla }, ou null. Combinações do navegador (Ctrl+R, Alt+←…) ficam para ele. */
export function acaoDaTecla({ key, shiftKey, ctrlKey, metaKey, altKey, repeat }) {
  const tecla = String(key ?? "").toLowerCase();
  for (const [acao, a] of Object.entries(ATALHOS)) {
    if (!a.teclas.includes(tecla) || (a.shift !== undefined && a.shift !== !!shiftKey)) continue;
    if (altKey || ((ctrlKey || metaKey) && !a.ctrl) || (repeat && !a.repete)) return null;
    return { acao, tecla };
  }
  return null;
}

/** Com uma janela ou folha aberta, só vale o que é dela. Esc vale sempre. */
export function vale(acao, { campo, anima, janela, folha }) {
  if (acao === "fechar") return true;
  if (campo || anima) return false;
  if (janela) return ["registro", "som", "atalhos"].includes(acao);
  if (folha) return ["opcao", "som", "atalhos"].includes(acao);
  return true;
}

const ehCampo = (el) => !!el?.closest?.("input, textarea, select, [contenteditable]");

/**
 * Liga os atalhos. A mesa põe em `ref.current` = { anima, janela, folha, fazer: { acao: (tecla) => … } } a cada desenho,
 * ou null quando não há mesa na tela (passar o aparelho, esperar o oponente).
 * `segurar(true/false)` avisa do Ctrl preso; `fazer.travar`, do Ctrl+Shift sozinho.
 */
export function useAtalhos(segurar) {
  const ref = useRef(null);
  useEffect(() => {
    let porTab = false;  // quem anda com Tab usa Espaço e Enter para apertar o botão em foco
    let porSeta = false; // carta escolhida com as setas: Enter abre ela
    let armado = false;  // Ctrl+Shift sem mais nenhuma tecla (Ctrl+Shift+R é do navegador)
    const mouse = () => { porTab = porSeta = false; };
    const soltar = () => { armado = false; segurar(false); };
    const solta = (e) => {
      if (armado && (e.key === "Control" || e.key === "Shift")) ref.current?.fazer.travar();
      if (e.key === "Control" || e.key === "Shift") armado = false;
      if (e.key === "Control") segurar(false);
    };
    const tecla = (e) => {
      const m = ref.current;
      if (e.key === "Tab") porTab = true;
      if (!m) return;
      if (e.key === "Control" || e.key === "Shift") {
        if (ehCampo(e.target) || e.altKey) return; // AltGr chega como Ctrl+Alt
        if (e.key === "Control") segurar(true);
        if (!e.repeat) armado = e.ctrlKey && e.shiftKey;
        return;
      }
      armado = false;
      const engolir = () => { e.preventDefault(); e.stopPropagation(); };
      // Janela aberta por cima: Enter e Espaço não chegam à carta que ficou em foco na mesa.
      if ((m.janela || m.folha) && (e.key === "Enter" || e.key === " ") && e.target.closest?.(".tabuleiro, .painel")) return engolir();
      const a = acaoDaTecla(e);
      if (!a) return;
      const passa = ["passar", "ateResposta", "ateTurno"].includes(a.acao);
      if (passa) {
        const botao = e.target.closest?.("button, [role=button]");
        if (ehCampo(e.target) || m.janela || m.folha || (botao && a.acao !== "ateTurno" && (porTab || (porSeta && a.acao === "ateResposta")))) return;
        engolir(); // senão o botão clicado por último seria apertado de novo
        if (e.target.tagName === "BUTTON") e.target.blur();
      }
      if (!vale(a.acao, { ...m, campo: ehCampo(e.target) })) return;
      if (a.acao === "mao") { porTab = false; porSeta = true; }
      if (!passa) e.preventDefault();
      m.fazer[a.acao]?.(a.tecla);
    };
    addEventListener("keydown", tecla, true);
    addEventListener("keyup", solta, true);
    addEventListener("blur", soltar); // trocou de janela com o Ctrl preso
    addEventListener("pointerdown", mouse, true);
    return () => { removeEventListener("keyup", solta, true); removeEventListener("blur", soltar); removeEventListener("keydown", tecla, true); removeEventListener("pointerdown", mouse, true); };
  }, []);
  return ref;
}
