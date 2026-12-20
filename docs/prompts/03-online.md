# Etapa 5: partidas online entre pessoas

Leia CLAUDE.md e docs/. A mesa local (etapa 2) precisa estar pronta.

1. Trocar as consultas da mesa por WebSocket (biblioteca `ws`, nada mais pesado). O servidor envia a cada jogador só a `visaoDe` dele sempre que o estado muda.
2. **Salas por código**: quem cria recebe um código de 6 letras e um link; o outro entra pelo link. Sem conta, por enquanto: cada jogador recebe um token secreto da sala, guardado no navegador, para reconectar.
3. **Reconexão**: se a conexão cair, a partida espera 2 minutos. Depois disso, quem caiu perde. Mostrar ao outro jogador "Aguardando oponente".
4. **Relógio** opcional por jogador (ex.: 15 minutos), configurado na criação da sala.
5. **Segurança**: o servidor valida toda jogada; nunca envia mão, deck ou sorteio do oponente; limita salas abertas por endereço; salas paradas há 1 hora são apagadas.
6. Gravar a partida em `partidas/` com as duas pessoas marcadas.
7. Publicar no Render como serviço separado do site da Forja, com `render.yaml` próprio. Ligação com as contas do site fica para depois.

Pronto quando: duas pessoas em computadores diferentes terminam uma partida, uma delas recarrega a página no meio e volta, e um teste confere que nenhuma mensagem enviada a um jogador contém cartas escondidas do outro.
