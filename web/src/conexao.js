/**
 * Conexão da mesa com o servidor por WebSocket. O servidor manda só a visão deste jogador.
 *   endereco = { sala, token }          partida online
 *   endereco = { partida, jogador }     partida local ou contra o bot
 * Se a conexão cair, tenta de novo sozinha (o servidor espera alguns minutos antes de dar a derrota).
 */
import { useEffect, useRef, useState } from "react";

const urlDe = (e) => {
  const q = e.sala ? `sala=${encodeURIComponent(e.sala)}&token=${encodeURIComponent(e.token)}` : `partida=${encodeURIComponent(e.partida)}&jogador=${e.jogador}`;
  return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws?${q}`;
};

/**
 * Token secreto de cada lado da sala, guardado neste navegador para voltar à partida.
 * Fica por sala e por lado: o link de convite (#sala=X, sem lado) nunca abre a sala como quem a criou.
 */
export const tokens = {
  ler: (codigo, j) => localStorage.getItem(`alterego-sala-${codigo}-${j}`),
  guardar: (codigo, j, token) => localStorage.setItem(`alterego-sala-${codigo}-${j}`, token),
};

/** `aoReceber(dados)` é chamado a cada estado, na ordem (a tela pode juntar dois num desenho só; a fila de animações não pode). */
export function useConexao(endereco, aoReceber) {
  const [dados, setDados] = useState(null);
  const [sala, setSala] = useState(null);
  const [erro, setErro] = useState(null);
  const [fatal, setFatal] = useState(false);     // sala ou partida que não existe mais: não adianta tentar de novo
  const [conectado, setConectado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [frases, setFrases] = useState([null, null]); // última frase rápida de cada lado
  const ws = useRef(null);
  const ouvir = useRef(null);
  ouvir.current = aoReceber;
  const chave = JSON.stringify(endereco);

  useEffect(() => {
    let vivo = true, tentativas = 0, timer;
    const abrir = () => {
      const s = new WebSocket(urlDe(endereco));
      ws.current = s;
      s.onopen = () => { tentativas = 0; setConectado(true); };
      s.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.tipo === "estado") {
          setDados(msg.dados);
          ouvir.current?.(msg.dados);
          if (msg.sala) setSala({ ...msg.sala, recebido: Date.now() });
          setEnviando(false);
          setErro(null);
        } else if (msg.tipo === "frase") {
          setFrases((l) => l.map((x, j) => (j === msg.de ? { ...msg, n: `${j} ${Date.now()}` } : x)));
        } else if (msg.tipo === "erro") {
          setErro(msg.mensagem);
          setEnviando(false);
          if (msg.status === 404 || msg.status === 403) setFatal(true);
        }
      };
      s.onclose = (ev) => {
        setConectado(false);
        setEnviando(false);
        if (!vivo || ev.code === 4003 || ev.code === 4004 || ev.code === 4000) return;
        timer = setTimeout(abrir, Math.min(8000, 500 * 2 ** tentativas++));
      };
    };
    abrir();
    return () => { vivo = false; clearTimeout(timer); ws.current?.close(); ws.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const mandar = (msg) => {
    if (ws.current?.readyState !== 1) { setErro("Sem conexão com o servidor. Tentando de novo…"); return false; }
    ws.current.send(JSON.stringify(msg));
    return true;
  };

  return {
    dados, sala, frases, erro, fatal, conectado, enviando, setErro,
    enviar: (jogada) => { if (!enviando && dados && mandar({ tipo: "jogada", versao: dados.versao, jogada })) setEnviando(true); },
    desfazer: () => mandar({ tipo: "desfazer" }),
    responderDesfazer: (aceita) => mandar({ tipo: "responderDesfazer", aceita }),
    dizer: (nome) => mandar({ tipo: "frase", nome }),
    desistir: () => mandar({ tipo: "desistir" }),
    parada: (modo) => mandar({ tipo: "parada", modo }),
    passarAte: (ate) => mandar({ tipo: "passarAte", ate, versao: dados?.versao }),
    dropsSozinho: (ligado) => mandar({ tipo: "dropsSozinho", ligado }),
    ritmoBot: (rapido) => mandar({ tipo: "ritmoBot", rapido }),
    revanche: (quer) => mandar({ tipo: "revanche", quer }),
    tapete: (nome) => mandar({ tipo: "tapete", nome }),
  };
}
