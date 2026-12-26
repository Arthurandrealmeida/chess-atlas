# Métodos do Atlas · versão 2

A população inicial inclui partidas de xadrez comum encerradas, separadas por ritmo e por perfil. Bots e casuais identificados têm recortes próprios. O controle sem classe usa segundos de base mais 40 incrementos. Os limites são 180, 600 e 3.600 segundos para Blitz, Rápidas e Clássicas. Uma barra indica Diárias. Resultados sem data ficam fora dos intervalos civis. Períodos em dias usam a meia-noite local, incluindo hoje. Intervalos personalizados usam limites inclusivos. Em N partidas, o recorte imediatamente anterior tem até N jogos.

Em **Desde a criação da conta**, o intervalo é o histórico importado. A data de criação retornada pelo Chess.com serve de referência. A comparação usa as partidas datadas ordenadas por data. Antes contém a metade antiga e Agora a recente, com o jogo extra em caso de total ímpar. Em Todos os ritmos, o conjunto de habilidades reúne as modalidades selecionadas e cada curva de rating permanece separada. O lote para comparação intercala até dez partidas ainda sem avaliação compatível de cada período, espaçadas pelo respectivo histórico. Os cálculos usam todas as análises completas compatíveis.

As taxas usam n/N. Sem denominador a interface mostra um travessão. Diferenças usam valores antes do arredondamento e saem em pontos percentuais, exceto contagens por partida. Amostras inferiores a 20 jogos distintos são sinalizadas. O intervalo de 95% usa Wilson quando a unidade é uma partida. Em múltiplas oportunidades por jogo, usa-se a aproximação normal com variância por conglomerado de partida, correção G/(G−1) e mínimo de dez jogos, omitida em caso degenerado. Não é um teste causal. Diferenças de oposição, cor, volume ou cobertura afetam a leitura.

| Indicador | Elegibilidade e numerador |
|---|---|
|Conversão|Duas decisões próprias sucessivas com avaliação do jogador de pelo menos +200 centipeões por padrão. Limiar nas preferências. Uma vitória por partida elegível. Só análises completas do orçamento selecionado.|
|Finais|Restam no máximo 13 pontos de peças nos dois lados, sem peões e reis. Dama 9, torre 5, bispo ou cavalo 3. Conta vitórias.|
|Tempo|Perdas por tempo confirmadas sobre términos identificáveis. Desconexão sem confirmação e material insuficiente são excluídos. Menos é melhor.|
|Mate em um|Turnos do jogador com ao menos uma solução legal. Qualquer mate legal conta como acerto. Várias soluções não multiplicam o denominador.|
|Vitórias por cor|Vitórias divididas pelas partidas encerradas daquela cor, incluindo empates.|

A tabela expandida e src/core/stats.ts definem erros de avaliação, erros defensivos, recuperação, conversão material, possíveis sacrifícios, cheques, pressão e fases. Erro grave corresponde a uma queda de 200 centipeões ou à mudança desfavorável de classe de mate. Mate não é convertido em distância de centipeões no gráfico. No cálculo de ordem, mate tem prioridade sobre posição avaliada. Abertura vai até a décima jogada, com o final material tendo precedência. Entregas de material usam persistência por dois meios-lances posteriores e avaliação, como estimativas. A pressão considera relógio do jogador abaixo de 30 segundos fora das diárias. Precisão ausente não entra na média.

O gráfico de habilidade agrupa cronologicamente os dois períodos em até oito blocos, sem inventar dados para lacunas. A curva de rating usa cabeçalhos do mesmo ritmo, último registro por dia ou cada partida. Um registro de cabeçalho não prova o rating depois do resultado. Quando a API fornece o último rating da modalidade, ele é identificado em separado.

## Recorrência e exercícios

No mapa, posição equivale a peças, turno, roque e en passant legal. O universo distingue visitas e partidas. Cada continuação tem frequência por ocorrência e resultados por jogo distinto. Em Estatísticas, o detector examina o mesmo lance na mesma posição, cor e ritmo. Compara com o próprio jogador. Seleciona dois erros ou mates perdidos, ou queda de dez pontos percentuais em pelo menos oito jogos. Considera os primeiros 22 meios-lances e posições com erros posteriores, contando também as ocorrências sem erro da mesma continuação. A ordenação é heurística, ponderando repetição, impacto e n/(n+12). Grupos com 80% de sobreposição do menor conjunto são consolidados. A taxa não determina causalidade.

O treino usa mates perdidos e quedas confirmadas por segunda busca, exigindo melhor lance estável e ao menos cinco níveis de busca na triagem. Lances alternativos são reavaliados com histórico, tolerância de 35 centipeões ou mate vencedor sem aumentar a distância. A busca finita admite erros. As revisões têm prioridade. Questões novas alternam os temas disponíveis. Questões idênticas por posição aparecem uma vez na sessão. Até dez por padrão. Uma falha ou dica volta em um dia. Acertos limpos seguem 3, 7, 14 e 30 dias. O resultado do treino não modifica a taxa observada nas partidas.

## Relógio e estilo

O indicador de erro por tempo considera o relógio observado depois do lance próprio anterior, separa abaixo de 30 segundos de 30 ou mais e ignora relógios ausentes e diárias. O denominador conta decisões cobertas pela análise. Em Hábitos, as perdas confirmadas por tempo são agrupadas por ritmo. As sequências e as sessões de cada ritmo são independentes. Em Estilo, o centro conta peões em d4, e4, d5 e e5 no fim do décimo lance. A quantidade de opções é medida no turno próprio do lance 11. Essas duas medidas são descritivas.
