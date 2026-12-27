import { useEffect, useRef, useState } from "react";
import { api } from "./api.js";

/** Pausa entre um passo e outro ao tocar sozinho, em ms, na velocidade 1. */
const PAUSA = 900;
export const VELOCIDADES = [0.5, 1, 2, 4];
const nada = () => {};

/**
 * Partida gravada, passo a passo. Devolve o mesmo que `useConexao`, para a mesa ser a mesma, e `rever`: os controles.
 * `parada` diz se a mesa terminou de animar o passo atual (só então o próximo entra).
 */
export function useRevisao(endereco, aoReceber) {
  const [geral, setGeral] = useState(null); // { quem, bot, turnos }
  const [passo, setPasso] = useState(0);
  const [visao, setVisao] = useState(null); // 0, 1 ou "todos"
  const [tocando, setTocando] = useState(false);
  const [velocidade, setVelocidade] = useState(1);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const ouvir = useRef(null);
  ouvir.current = aoReceber;
  const { rever: id } = endereco, ultimo = geral ? geral.turnos.length - 1 : 0;
  const lado = visao === "todos" ? geral?.quem ?? 0 : visao;

  useEffect(() => { api.verRevisao(id).then((g) => { setGeral(g); setVisao(g.quem ?? "todos"); }).catch((e) => setErro(e.message)); }, [id]);
  useEffect(() => {
    if (!geral) return;
    let vale = true; // pedido antigo que chega depois não conta
    api.verPasso(id, passo, lado, visao === "todos").then((d) => {
      if (!vale) return;
      setErro(null); setDados({ ...d, versao: `${passo} ${visao}` }); ouvir.current?.(d);
    }).catch((e) => { if (vale) { setErro(e.message); setTocando(false); } });
    return () => { vale = false; };
  }, [id, geral, passo, visao, lado]);

  const ir = (n) => { setTocando(false); setPasso(Math.max(0, Math.min(ultimo, n))); };
  return {
    dados, sala: null, erro, fatal: !dados, conectado: false, enviando: false, setErro,
    enviar: nada, desfazer: nada, desistir: null, parada: nada, passarAte: nada, dropsSozinho: nada, ritmoBot: nada, tapete: nada, revanche: nada,
    rever: geral && {
      ...geral, passo, ultimo, visao, setVisao, tocando, velocidade, setVelocidade, ir, andar: (n) => ir(passo + n),
      tocar: () => { if (!tocando && passo === ultimo) setPasso(0); setTocando(!tocando); },
      /** Chamado pela mesa quando nada mais se mexe: agenda o próximo passo. Devolve como cancelar. */
      parado: () => {
        if (!tocando || !dados || !String(dados.versao).startsWith(`${passo} `)) return undefined;
        if (passo === ultimo) { setTocando(false); return undefined; }
        const t = setTimeout(() => setPasso(passo + 1), PAUSA / velocidade);
        return () => clearTimeout(t);
      },
    },
  };
}
