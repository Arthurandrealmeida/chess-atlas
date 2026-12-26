# Componentes e licenças

As licenças dos componentes distribuídos no navegador estão em [public/licencas](public/licencas/), copiadas para dist/licencas pelo build. Versões exatas no arquivo pnpm-lock.yaml.

|Componente|Uso|Licença|
|---|---|---|
|React 19.3.1, React DOM e Scheduler|Interface|MIT|
|Dexie 4.4.7 e dexie-react-hooks 4.4.0|IndexedDB|Apache-2.0|
|Lucide React 1.96.0|Ícones|ISC e avisos dos ícones derivados no arquivo de licença|
|Inter variável via Fontsource 5.3.2|Fonte WOFF2 local|OFL-1.1|
|[chessops 0.15.2](https://github.com/niklasf/chessops)|Regras e PGN|GPL-3.0-or-later|
|@badrap/result 0.3.1|Dependência do chessops|MIT|
|[Stockfish](https://github.com/official-stockfish/Stockfish) e [stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2|Worker Lite single, WASM e rede embutida|GPL-3.0 para a engine|
|[lichess-org/chess-openings](https://github.com/lichess-org/chess-openings)|Dados TSV transformados em 3.865 posições|[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)|

O cavalo da marca, tabuleiro, peças SVG, identificadores com iniciais e desenho do mapa foram produzidos para este projeto. As fotos públicas exibidas a partir das URLs do Chess.com não são incluídas no pacote e pertencem aos respectivos titulares. A arte das quatro capas foi gerada para o Atlas. As referências do usuário não compõem o produto.

### Código-fonte e distribuição

Este repositório contém o código-fonte do Atlas e os avisos das dependências. O pacote de produção, o executável WebAssembly do Stockfish e a fonte Inter são gerados localmente e ficam fora do Git. O arquivo [scripts/assets.mjs](scripts/assets.mjs) mostra quais arquivos são copiados das versões fixadas em [pnpm-lock.yaml](pnpm-lock.yaml).

Antes de redistribuir um build, confira os termos das dependências, em especial chessops e Stockfish. Para a engine, consulte [stockfish.js](https://github.com/nmrugg/stockfish.js) e as [orientações do Stockfish](https://github.com/official-stockfish/Stockfish#the-stockfish-engine). O pacote npm contém binários e este repositório não inclui a árvore C++ completa, os insumos de rede e os scripts correspondentes a esses binários.

O titular ainda não definiu uma licença para o código próprio do Atlas. As licenças de terceiros estão identificadas acima.
