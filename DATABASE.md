# Dados locais

Banco IndexedDB chess-atlas, versão 3. O esquema está em src/services/db.ts. A versão 2 acrescentou o progresso parcial. Na atualização de v1 ou v2, a versão 3 cria os resumos e as revisões na transação de migração. Os jogos são lidos em grupos de até 250.

|Tabela|Chave e campos|
|---|---|
|profiles|id, nome, data de criação e URL da foto pública quando disponíveis, configuração, fila, meses sincronizados, exclusões recentes e sessão diária|
|checkpoints|id da partida, perfil e análise parcial a cada dez posições. Removida ao concluir ou cancelar a fila. Fora do backup, que preserva a fila e as análises concluídas.|
|games|id com prefixo do perfil, índices por perfil, perfil/data e perfil/abertura. PGN de origem, anexos, resultado, rating, precisão, tempo e análise|
|summaries|id da partida, perfil, data, revisão e índice de posições. A chave composta perfil/revisão permite ler apenas mudanças.|
|revisions|perfil, identificador da geração do histórico e última revisão gravada|
|notes|partida@ply, −1 para a partida toda, 0 para a posição inicial. Texto, tags, variantes, vínculos, coleções e favorito|
|collections|id, perfil, nome, ordem e capa|
|attempts|partida@ply, acertos, tentativas, dicas, tempo, eventos e revisão agendada|

Cada partida contém uma sequência ordenada de Steps com SAN, UCI e FEN. A posição inicial tem número zero. O índice de cada jogo armazena pares de inteiros de 32 bits ordenados por assinatura da posição e número do meio-lance. As repetições ocupam entradas diferentes. A busca binária localiza candidatos e a comparação dos quatro primeiros campos da FEN confirma cada ocorrência. Transições e totais são derivados em memória. Ao salvar uma anotação o restante do jogo permanece intacto. Uma coleção referencia uma partida através das notas. A exclusão de uma coleção remove a associação e preserva os jogos.

A identidade combina perfil com o ID da URL canônica quando disponível. Sem URL, uma assinatura de jogadores, data, hora, evento, local, rodada, controle, resultado, FEN e linha principal evita unir apenas pelos movimentos. Conflitos de jogadores, resultado ou movimentos são rejeitados. PGNs sem identificador com cabeçalhos completamente iguais e a mesma linha não podem ser distinguidos. Há possibilidade de duplicação se o exportador alterar os cabeçalhos ou adicionar uma URL. O recurso Anexar PGN serve para conferir um jogo selecionado.

Backup JSON v1 de um perfil. O importador valida formato, referências, PGN, sequência, variantes e URL antes da substituição confirmada em transação. A restauração reconstrói os índices a partir das partidas e inicia uma nova geração do histórico. Limite atual de 256 MB. Não use arquivos de origem desconhecida.
