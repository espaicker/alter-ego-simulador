import { useSyncExternalStore } from "react";
import { ATALHOS, CTRL } from "./atalhos.js";
import { config, mudarConfig, ouvirConfig } from "./config.js";
import { tocar } from "./sons.js";

export const useConfig = () => useSyncExternalStore(ouvirConfig, config);

/** Selo com a tecla de um botão. Some no toque e quando as dicas estão desligadas (estilo.css). */
export const Tecla = ({ de, n }) => (n > 9 ? null : <kbd className="tecla" aria-hidden="true">{n ?? ATALHOS[de].selo}</kbd>);

/** Modos de parada, na ordem do botão do painel. */
export const PARADAS = {
  auto: ["Automático", "Para só quando você tem jogada. No online, passa depois de uma espera curta, para não contar ao oponente que você não tem Reação."],
  atento: ["Atento", "Para também em toda jogada do oponente, mesmo sem resposta."],
  total: ["Controle total", "Para sempre que você recebe prioridade."],
};

function Escolher({ nome, valor, opcoes, mudar, dica }) {
  return (
    <fieldset>
      <legend>{nome}</legend>
      <div className="segmentos" style={{ "--n": opcoes.length }}>
        {opcoes.map(([id, texto]) => <button key={id} aria-pressed={valor === id} onClick={() => mudar(id)}>{texto}</button>)}
      </div>
      {dica && <p className="dica">{dica}</p>}
    </fieldset>
  );
}

function Chave({ nome, dica, ligada, mudar }) {
  return (
    <label className="chave">
      <input type="checkbox" role="switch" checked={ligada} onChange={(e) => mudar(e.target.checked)} />
      <span>{nome}{dica && <small>{dica}</small>}</span>
    </label>
  );
}

/** Menu de configurações. Cada escolha vale na hora e fica guardada neste navegador. */
export function Config({ contraBot, abrir, fechar }) {
  const c = useConfig();
  return (
    <div className="fundo-escuro" onClick={fechar}>
      <div className="folha ajustes" role="dialog" aria-label="Ajustes" onClick={(e) => e.stopPropagation()}>
        <h3>Ajustes</h3>
        <Escolher nome="Quando a mesa para para você" valor={c.parada} mudar={(parada) => mudarConfig({ parada })}
          opcoes={Object.entries(PARADAS).map(([id, [nome]]) => [id, nome])} dica={PARADAS[c.parada][1]} />
        <Chave nome="Escolher DROPs sozinho" dica="Repete a sua última escolha de DROPs e só pergunta quando ela não for possível."
          ligada={c.drops} mudar={(drops) => mudarConfig({ drops })} />
        <Escolher nome="Mostrar a jogada do oponente" valor={c.destaque} mudar={(destaque) => mudarConfig({ destaque })}
          opcoes={[["sempre", "Sempre"], ["online", "Só no online"], ["nunca", "Nunca"]]} />
        <Chave nome="Sempre silenciar o oponente" dica="No online, não mostra as frases rápidas de ninguém."
          ligada={c.silenciar} mudar={(silenciar) => mudarConfig({ silenciar })} />
        <Escolher nome="Animações" valor={c.animacoes} mudar={(animacoes) => mudarConfig({ animacoes })}
          opcoes={[["normal", "Normais"], ["rapidas", "Rápidas"], ["desligadas", "Desligadas"]]} />
        {contraBot && <Escolher nome="Velocidade do bot" valor={c.bot} mudar={(bot) => mudarConfig({ bot })} opcoes={[["normal", "Normal"], ["rapido", "Rápido"]]} />}
        <div>
          <Chave nome="Som" ligada={c.som} mudar={(som) => { mudarConfig({ som }); tocar("escolher"); }} />
          <label className="volume">
            <span>Volume <b>{c.volume}</b></span>
            <input type="range" min="0" max="100" step="5" value={c.volume} disabled={!c.som}
              onChange={(e) => mudarConfig({ volume: Number(e.target.value) })} onPointerUp={() => tocar("escolher")} onKeyUp={() => tocar("escolher")} />
          </label>
        </div>
        <div className="so-teclado"><Chave nome="Mostrar as teclas nos botões" ligada={c.dicas} mudar={(dicas) => mudarConfig({ dicas })} /></div>
        <div className="folha-acoes">
          <button onClick={() => abrir("tapete")}>Escolher o tapete</button>
          <button className="so-teclado" onClick={() => abrir("atalhos")}>Ver os atalhos de teclado</button>
        </div>
        <button className="fechar" onClick={fechar}>Voltar</button>
      </div>
    </div>
  );
}

export function Atalhos({ fechar }) {
  return (
    <div className="fundo-escuro" onClick={fechar}>
      <div className="folha ajustes" role="dialog" aria-label="Atalhos de teclado" onClick={(e) => e.stopPropagation()}>
        <h3>Atalhos de teclado</h3>
        <dl className="lista-atalhos">
          {Object.entries(ATALHOS).map(([id, a]) => <div key={id}><dt><kbd>{a.lista ?? a.selo}</kbd></dt><dd>{a.texto}</dd></div>)}
          {CTRL.map(([tecla, texto]) => <div key={tecla}><dt><kbd>{tecla}</kbd></dt><dd>{texto}</dd></div>)}
        </dl>
        <p className="dica">Durante as animações só o Esc funciona.</p>
        <button className="fechar" onClick={fechar}>Voltar</button>
      </div>
    </div>
  );
}
