# Segurança

O servidor de prévia escuta apenas em 127.0.0.1. A CSP restringe scripts e Workers, habilita compilação WASM e permite a API pública por HTTPS. Estilos inline servem às posições e aos gráficos. A política permite o WebSocket local do Vite. O service worker só atende caminhos locais enumerados na compilação. Dados PGN não são interpretados como HTML.

O leitor limita a entrada local a 32 MB por lote, 350 mil caracteres por jogo, 800 meios-lances e profundidade de variações de 48. Conteúdo ambíguo ou malformado ainda pode exigir inspeção. A exportação CSV cita os campos e neutraliza prefixos de fórmula. A URL de jogo exige HTTPS, domínio e caminho reconhecidos e sai sem parâmetros. O backup é JSON local sem senha. Validação estrutural e repetição dos lances reduzem o risco de restaurar arquivos corrompidos, mas não garantem autenticidade.

Use somente jogos finalizados. Não há leitura da tela de jogo, pedidos de senha, acesso a cookies da conta, endpoints privados ou revisão ao vivo. A integração pública é isolada, usa chamadas sequenciais sem credenciais e trata falhas de rede, limites e meses incompletos. O teste HTTP substitui as respostas da API. Não cobre alterações do provedor, permissões ou CORS no ambiente real.

As consultas de fotos usam a API pública sem credenciais. Para as imagens do perfil, a aplicação aceita apenas URLs HTTPS de images.chesscomfiles.com e images.chess.com sem login ou porta personalizada. O carregamento usa política sem referenciador. As chamadas para fotos são enfileiradas e pausam após HTTP 429.
