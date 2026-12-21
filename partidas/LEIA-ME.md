Partidas gravadas pela mesa, uma por arquivo `.json`. O comando `npm run aprender` lê esta pasta.

Quando uma mudança no motor faz partidas antigas deixarem de se repetir, `node ferramentas/marcar-antigas.js` marca essas partidas com o campo `antiga` (o arquivo não é apagado) e o aprendizado passa a pulá-las com aviso. A versão do registro fica em `engine/registro.js` (`VERSAO_REGISTRO`).
