# Mudanças

## Revisão para publicação do código-fonte

- A importação aguarda a gravação de cada lote antes de solicitar o próximo. O cancelamento interrompe a espera entre consultas à API.
- O leitor preserva comentários PGN com ponto e vírgula e identifica o tipo de partida pelo caminho da URL.
- A restauração confere estrutura, duplicidades, posições e avaliações antes de substituir um perfil.
- A navegação usa rotas tipadas e recupera preferências inválidas. O catálogo de aberturas é compartilhado no pacote offline.
- A suíte inclui testes de recarga com 10 mil partidas sintéticas, da demonstração offline e do mapa em telas pequenas.

## 0.1.0 · versão local

- Implementadas as sete áreas, PGN em Worker, perfis IndexedDB e demonstração isolada.
- Catálogo CC0 e mapa por posição com transposições, busca, filtros, modos e navegação até o lance.
- Comparação de habilidades, rating, evidências, estatísticas, indícios de recorrência e treino.
- Stockfish Lite sob demanda com fila local, interrupção e conferência adicional de exercícios.
- Biblioteca de posições, favoritos, anotações, coleções, exportação e restauração.
- Integração HTTP com a API pública. Manifesto, cache offline, CSP, testes, CI e capturas.
- Ajustados o processamento de grandes lotes, a seleção de peças por toque, o isolamento de raízes do mapa e a largura das barras de adversários após testes no Brave.

## Revisão local

- Busca explícita e fotos públicas em Adversários. Comparação de respostas entre perfis isolados.
- Universo abre pelo tabuleiro, com lances, resultados e partidas. Mapa sob demanda.
- Histórico desde a criação, todos os ritmos, contagens por indicador e análise intercalada.
- Relógios por decisão, recortes de oposição e ritmo, centro, lances legais e treino variado.
- Índice em memória, histórico paginado, gráficos com menos elementos e progresso da análise em tabela separada.

## Evolução e mapa

- Evolução inicia com Todos os ritmos e Desde a criação da conta. As escolhas posteriores ficam salvas por perfil.
- O mapa adapta o desenho ao tamanho disponível, mantém a raiz marfim e propaga a cor da abertura. As transposições ficam acessíveis na seleção e nos filtros.
- Os detalhes aparecem em etapas. O Worker reutiliza o grafo e a posição dos pontos da visão geral. Os testes agora medem a geometria e conferem se o zoom e a câmera permanecem estáveis.

## Continuação das partidas no Universo

- Mapa passa a ser a primeira aba. A profundidade automática acompanha as sequências comuns até a separação e permite avançar pela partida individual até o último lance.
- Controles de avanço e volta no Mapa e em Explorar. Selecionar uma resposta fixa a partida de referência ao voltar.
- O banco v3 cria um índice de posições por partida e acompanha mudanças por perfil. Concluir uma análise atualiza só o jogo correspondente.
- A câmera limita os elementos SVG desenhados durante o zoom. O teclado mantém o foco e curvas que podem atravessar a tela continuam visíveis.
