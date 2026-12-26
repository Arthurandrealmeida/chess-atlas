# Interface
Fundo #0C0F15, texto #F1F3F5, apoio #B6BDCA, seleção #88EAC1, perda #F18C76, fios #434956. Inter local com números tabulares. Alinhamento à esquerda, exceto a busca de adversários e a entrada. A tabela responde à pergunta, o mapa desenha caminhos reais e o treino dá espaço ao tabuleiro. Descartei cartões de resumo para manter a hierarquia das capturas.
```
♘ | Chess Atlas / seção                    filtros
↗ | Rating    Habilidades ________________________
  | Pergunta
  | indicador             antes    agora    Δ    >
  | ação
```
No celular a barra vai à base. A gaveta de posição e os filtros preservam o contexto. As ilustrações ficam na biblioteca.

O Universo abre no mapa. Parte do espaço inicial fica reservada para sequências compartilhadas até a bifurcação. A seleção mostra as respostas e mantém a partida de referência ao avançar e voltar. Na aba Explorar cada linha liga o lance à frequência e ao placar por partidas distintas. A lista de partidas fica logo abaixo. Avatares sem fotografia usam iniciais. Adversários começa com um único formulário sem sugestão de jogador.

## Por que o mapa usa setores

O grafo de partidas tem transposições e repetições. Uma árvore visual conserva os ancestrais comuns. O tamanho das subárvores determina a maior parte da abertura angular e a frequência entra em escala logarítmica. A raiz central usa #FFF2D5 sobre #0D1015. Uma única linha antes da primeira bifurcação mantém o círculo inteiro disponível para distribuir as continuações. Com vários lances iniciais, o setor mais amplo fica limitado a 61% da volta.

|Alternativa considerada|Decisão para o Universo|
|---|---|
|Árvore radial simples|Fornece a origem e a ordem angular. A progressão radial variável evita anéis rígidos.|
|[Tidy tree de Reingold–Tilford e projeção radial](https://d3js.org/d3-hierarchy/tree)|O arranjo compacto e a preservação da ordem são úteis. Preferimos dimensionar explicitamente cada setor pelo repertório e usar a proporção da tela.|
|Radial ponderado|Base escolhida. Potências fracionárias e limites de ramificação dão espaço também a famílias menores.|
|[Balloon tree](https://helpopenvision.nevron.com/diagram-balloon-tree-layout.html)|Os discos locais separam grupos. Uma sequência de ancestrais únicos pode deixar espaço excessivo entre eles.|
|Forças limitadas e [correção de colisões](https://d3js.org/d3-force/collide)|Uma grade espacial localiza vizinhos. Até 16 passagens afastam pontos e até 12 corrigem interferências com curvas. Há limites de deslocamento. A simulação termina antes do desenho.|
|[Agrupamento hierárquico de arestas](https://www.win.tue.nl/~dholten/papers/bundles_infovis.pdf)|Agrupar ligações alternativas poderia sugerir uma sequência falsa de lances. Tracejados opcionais mantêm as extremidades originais.|

Curvas quadráticas permitem um só controle. A [interpolação radial do D3](https://d3js.org/d3-shape/link) serve bem a ângulos e raios regulares. As Bézier cúbicas aqui controlam separadamente a saída a partir do ramo anterior e a chegada ao próximo ponto. A orientação varia de forma reprodutível com a chave da posição. Os nomes em Inter usam #EDF0F5 e buscam um retângulo livre nas duas laterais. Sem espaço, a informação continua disponível por foco e no painel.

A visão inicial tem um orçamento de 55 a 205 posições, conforme a tela. A partir de 1,65×, 2,8× e 4,6×, os limites sobem para 2,1, 3,75 e 6 vezes o orçamento. As posições adicionais entram em áreas livres próximas ao pai sem mover o conjunto anterior. O ponteiro destaca o caminho e o clique fixa a seleção. O painel mantém as chegadas mesmo quando alguma posição fica fora do nível atual.

A seleção pode acrescentar posições ao conjunto inicial. Se a linha continua além dos limites da visão geral, os pontos seguem para fora e a câmera acompanha a posição. O mapa mostra os lances recentes ao longo desse trecho. Durante o zoom, só entram no SVG os pontos e textos na região visível com margem, a seleção, o foco e as curvas que podem atravessar a região. O SVG oferece foco por teclado, textos nativos e eventos por posição. O Worker separa o cálculo do desenho. Canvas ou WebGL com Sigma exigiriam tratamento adicional para textos, seleção e acessibilidade. D3 e Graphology duplicariam parte do modelo e dos cálculos existentes. A grade tem raio de busca fixo e evita manter uma quadtree. O mapa em repouso dispensa um ciclo contínuo de renderização.
