import { useRef, useState } from "react";
import { ESCURECER, IMAGEM, PADRAO, TAPETES, fundoDe, prepararImagem } from "./tapetes.js";

/** Escolha do tapete: galeria, imagem própria, quanto escurecer e se mostra o do oponente. Vale na hora, sem botão de salvar. */
export function EscolhaTapete({ pref, mudar, fechar }) {
  const arquivo = useRef(null);
  const [aviso, setAviso] = useState(null);
  const aplicar = (novo) => setAviso(mudar(novo) ? null : "Este navegador não guardou a escolha: ela vale até você recarregar a página.");
  const enviar = async (e) => {
    const f = e.target.files[0];
    e.target.value = ""; // deixa escolher o mesmo arquivo de novo
    if (!f) return;
    let imagem;
    try { imagem = await prepararImagem(f); }
    catch { setAviso("Não consegui abrir esse arquivo. Use uma imagem JPG, PNG ou WebP."); return; }
    aplicar({ tapete: IMAGEM, imagem });
  };
  const opcoes = [[PADRAO, "Cor do Alter Ego"], ...Object.entries(TAPETES).map(([id, t]) => [id, t.nome]), ...(pref.imagem ? [[IMAGEM, "Sua imagem"]] : [])];
  return (
    <div className="fundo-escuro" onClick={fechar}>
      <div className="folha ajustes tapetes" role="dialog" aria-label="Tapete" onClick={(e) => e.stopPropagation()}>
        <h3>Tapete</h3>
        <div className="galeria">
          {opcoes.map(([id, nome]) => (
            <button key={id} aria-pressed={pref.tapete === id} onClick={() => aplicar({ tapete: id })}>
              <span className="amostra" style={{ background: fundoDe(id, pref.escuro, pref.imagem) }} />{nome}
            </button>
          ))}
        </div>
        <div>
          <button onClick={() => arquivo.current.click()}>{pref.imagem ? "Trocar a sua imagem" : "Enviar uma imagem"}</button>
          <input ref={arquivo} type="file" accept="image/*" hidden onChange={enviar} />
          <p className="dica">De preferência 16:9. Ela fica só neste aparelho: na partida online, o oponente vê a cor do seu Alter Ego.</p>
        </div>
        <fieldset>
          <legend>Escurecer o fundo</legend>
          <div className="segmentos" style={{ "--n": 4 }}>
            {Object.entries(ESCURECER).map(([id, [nome]]) => <button key={id} aria-pressed={pref.escuro === id} onClick={() => aplicar({ escuro: id })}>{nome}</button>)}
          </div>
        </fieldset>
        <label className="chave">
          <input type="checkbox" role="switch" checked={pref.rival} onChange={(e) => aplicar({ rival: e.target.checked })} />
          <span>Mostrar o tapete do oponente<small>Só em partida online. Desligado, aparece a cor do Alter Ego.</small></span>
        </label>
        {aviso && <p className="aviso-erro fixo" role="alert">{aviso}</p>}
        <button className="fechar" onClick={fechar}>Voltar</button>
      </div>
    </div>
  );
}
