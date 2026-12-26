# Desempenho local

Medições de desenvolvimento no Windows com Node 24.24.0 e Brave em modo headless, usando Playwright. Dados sintéticos legais e curtos, com aberturas repetidas e finais construídos. O lote maior tem 101.592 meios-lances. Isso favorece o cache de posições. Não extrapole os tempos para torneios extensos ou históricos reais longos. Não houve uso de dados pessoais. Scripts e JSON em tests/scale.ts, tests/performance.mjs, docs/escala.json e docs/brave.json.

|Jogos|Leitura e regras no Node|Mapa no Node|Filtro e 5 indicadores|Heap do processo|Índice bruto|40 varreduras|40 buscas com índice|
|---:|---:|---:|---:|---:|---:|---:|---:|
|100|46 ms|64 ms|0,68 ms|27 MiB|9 KiB|1,08 ms|0,63 ms|
|1.000|140 ms|68 ms|1,43 ms|38 MiB|88 KiB|6,46 ms|3,57 ms|
|5.000|440 ms|90 ms|2,06 ms|66 MiB|435 KiB|19,56 ms|14,34 ms|
|10.000|731 ms|151 ms|1,5 ms|121 MiB|872 KiB|48,63 ms|19,03 ms|

Os 40 alvos distintos foram selecionados entre as posições finais das primeiras 100 partidas. As contagens de visitas coincidiram nas duas consultas. A busca usa um índice ordenado por jogo e confere a FEN de cada candidato. A medida exclui construção e leitura inicial do índice. Os 8 bytes por posição incluem a posição inicial e todas as repetições. Campos da tabela e custos internos do IndexedDB ocupam espaço adicional.

O filtro calcula até 1.000 rápidas. Testes em série reutilizam o processo e aquecem o cache. Os valores de memória são amostras instantâneas. O teste do Node mantém o teto de 430 nós em 12 meios-lances para comparar versões. No navegador, Universo abre no Mapa com profundidade automática e um orçamento de 55 a 205 posições na visão geral. A seleção completa a linha em foco. O zoom libera mais três níveis de detalhe.

|Brave 1366 × 768|Primeira tabela|Importação até o aviso|Recarga|Entrada no Mapa|Troca para Explorar|Volta ao Mapa|Intervalo médio no zoom|Heap aproximado|
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|1.000|434 ms|449 ms|821 ms|832 ms|31 ms|31 ms|7,07 ms|13 MiB|
|10.000|821 ms|1.845 ms|1.344 ms|834 ms|39 ms|33 ms|6,82 ms|52 MiB|

Os tempos incluem agendamento, clique e espera pelo primeiro elemento visível. O carregamento do perfil ainda lê todas as partidas e índices. O leitor aguarda a confirmação do lote anterior antes de iniciar o seguinte. O cache offline mantém uma cópia do catálogo de aberturas. A migração inicial de perfis existentes é feita uma vez por banco, em grupos de 250 jogos.

Em ambos os lotes do Brave a visão geral exibiu 103 posições, 102 conexões, oito nomes e um cruzamento de curvas. Não houve sobreposição de pontos nem interferência nos rótulos. A ocupação foi de 84,4% e 85,1%. Após sete ampliações com câmera centralizada, o SVG continha 5 dos 618 pontos calculados. A quantidade depende da região visível. A margem, o foco e a seleção também contam.

O teste tests/map-metrics.mjs mede os traçados por segmentos de até 4 px na visão inicial e conta cada par de curvas sem extremidade comum no máximo uma vez. A ocupação é a área do retângulo delimitado pelos centros em relação à área útil abaixo do cabeçalho. O teste de quadros injeta 70 eventos de roda alternados e mede a espera até o quadro seguinte. Os maiores intervalos observados foram 23 ms e 9 ms.

A integração em tests/flows.mjs monitora leituras de jogos no IndexedDB ao concluir uma análise real. Registrou um único identificador de partida e nenhuma leitura em lote. O progresso intermediário a cada dez posições continua em uma tabela separada. Os perfis do Stockfish usam 4 mil, 18 mil e 80 mil nós com uma thread e 16 MB de hash. A verificação crítica dobra o orçamento com piso de 18 mil. Ainda faltam medições com partidas longas e variadas e em computadores modestos.
