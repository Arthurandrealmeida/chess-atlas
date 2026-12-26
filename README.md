# Chess Atlas · análise de partidas de xadrez em português

O **Chess Atlas** é um aplicativo local para estudar partidas de xadrez encerradas. Importe arquivos PGN ou seu histórico público do Chess.com, explore suas aberturas e treine posições em que errou. A análise com Stockfish roda no navegador, sem conta no Atlas ou assinatura.

[Instalação](#como-instalar) · [Demonstração](#como-testar-com-320-partidas) · [Perguntas frequentes](#perguntas-frequentes) · [Desenvolvimento](#desenvolvimento)

![Mapa de aberturas do Chess Atlas com a Defesa Siciliana selecionada e o tabuleiro após 1.e4 c5](docs/capturas/universo.png)

*Na demonstração, a posição após 1.e4 c5 aparece em 69 partidas. Selecione a Siciliana no mapa para ver as continuações ou abrir uma dessas partidas.*

## O que posso descobrir com minhas partidas?

| Pergunta | Onde investigar |
| --- | --- |
| Em quais aberturas repito o mesmo erro? | Em **Estatísticas → Aberturas**, procure posições recorrentes e abra os exemplos. |
| Como costumo responder a 1.e4? | Em **Universo → Explorar**, jogue o lance no tabuleiro. Compare a frequência e os resultados de cada resposta. |
| Estou convertendo mais vantagens em vitórias? | Em **Evolução → Habilidades**, compare dois períodos. Confira quantas partidas têm análise suficiente para o indicador. |
| Quais mates deixei passar? | Abra **Treinamento** para resolver posições das suas partidas. Depois, volte ao replay para ver o que jogou. |
| Como um adversário costuma jogar contra mim? | Em **Adversários**, pesquise o nome e examine as respostas nos confrontos disponíveis. |
| Como guardar uma linha para revisar depois? | No replay, jogue uma variante, escreva uma nota e salve a posição na **Biblioteca**. |

| Habilidades | Replay |
| --- | --- |
| ![Comparação de indicadores entre os períodos Antes e Agora](docs/capturas/habilidades.png) | ![Tabuleiro e lista de lances de uma partida da demonstração](docs/capturas/replay.png) |

## Como instalar

Você precisa de Git, Node.js 24 e pnpm 11.25.0. Se ainda não tiver o pnpm, execute `npm install --global pnpm@11.25.0`. A primeira instalação requer internet.

No terminal, baixe o projeto, instale as dependências e inicie o servidor local.

```sh
git clone https://github.com/Arthurandrealmeida/chess-atlas.git
cd chess-atlas
pnpm install --frozen-lockfile
pnpm build
pnpm preview --port 4173 --strictPort
```

Abra [http://127.0.0.1:4173](http://127.0.0.1:4173/) no navegador. Mantenha o terminal aberto enquanto usa o servidor. Para encerrá-lo, pressione `Ctrl+C`.

Nas próximas vezes, entre na pasta `chess-atlas` e execute apenas `pnpm preview --port 4173 --strictPort`. No Windows, você também pode usar `.\Iniciar.ps1` pelo PowerShell.

## Como testar com 320 partidas

O perfil de demonstração usa partidas sintéticas e fica separado dos seus dados. Experimente acompanhar uma abertura do mapa até o replay.

1. Na tela inicial, clique em **Explorar demonstração**.
2. Abra **Universo → Mapa** e selecione **Siciliana**.
3. Clique em **Ver partidas** e abra uma partida da lista. Use as setas ← e → para rever os lances.
4. Abra **Treinamento**, escolha um lance no tabuleiro e consulte a dica se precisar.

### No celular

Estas capturas mostram a interface em uma tela de 390 × 844 pixels. O endereço local abre apenas no dispositivo que executa o servidor. Para acessar em outro aparelho, use uma instalação nesse dispositivo ou uma origem HTTPS adequada.

| Rating por ritmo | Treinamento | Adversários |
| :---: | :---: | :---: |
| ![Gráfico de evolução do rating em partidas rápidas](docs/capturas/rating-mobile.png) | ![Exercício de final com as brancas e opção de dica](docs/capturas/treino-mobile.png) | ![Frequência das respostas de um adversário fictício ao lance e4](docs/capturas/adversarios-mobile.png) |

## Perguntas frequentes

### Como analisar um arquivo PGN com o Stockfish?

PGN é o formato de texto que registra os lances e os dados de uma partida. Selecione **Importar PGN**, cole o texto ou escolha os arquivos. Informe o nome que aparece em `White` ou `Black` e clique em **Importar partidas**.

Em **Perfil → Análise local**, escolha o nível de análise e inicie a fila. Mantenha a aba aberta durante o processamento. Você pode pausar e retomar depois. O tempo depende do computador, do número de lances e do nível escolhido.

### Posso importar partidas do Chess.com sem fornecer minha senha?

Sim. Na aba **Chess.com**, informe o usuário público e selecione **Sincronizar**. A consulta depende da disponibilidade da API pública do Chess.com. Se preferir, [exporte um PGN](https://support.chess.com/en/articles/8705305-how-do-i-get-a-pgn-of-my-game) e importe o arquivo localmente.

Use somente partidas encerradas que você tenha autorização para estudar. O Atlas é independente, sem afiliação com o Chess.com. Consulte os [termos do serviço](https://www.chess.com/legal/user-agreement) e as [orientações sobre a API pública](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it).

### O Chess Atlas funciona offline?

Sim. Após a primeira carga da versão de produção, o navegador mantém o aplicativo, o catálogo de aberturas e o Stockfish em cache. Você pode importar PGNs, analisar partidas e treinar sem internet. A sincronização e a consulta de fotos públicas precisam de conexão.

### Onde ficam minhas partidas e como faço backup?

O navegador guarda partidas, análises, notas e exercícios no IndexedDB. **Use o mesmo navegador, perfil, endereço e porta.** Abrir `localhost` em vez de `127.0.0.1` pode fazer o histórico parecer vazio.

Antes de limpar dados ou trocar de dispositivo, use **Perfil → Backup e dados → Exportar backup JSON**. Guarde o arquivo em local privado. Em **Restaurar backup**, confira o nome antes de confirmar a substituição do perfil. O Atlas não sincroniza dados entre dispositivos.

Ao mostrar partidas importadas do Chess.com, o Atlas pode consultar fotos públicas dos adversários visíveis. A busca por adversário também pode consultar uma foto pelo nome informado. Veja os [detalhes de privacidade](PRIVACY.md).

### Por que um indicador está vazio?

Alguns indicadores exigem relógios no PGN ou avaliações completas com a mesma configuração do Stockfish. Confira a quantidade de casos antes de interpretar uma variação. Os [métodos estatísticos](STATISTICS.md) explicam as 23 métricas, os critérios de inclusão e as limitações.

### Posso usar durante uma partida?

O Chess Atlas serve exclusivamente para análise pós-partida. Ele não acompanha jogos em andamento nem sugere lances durante uma disputa.

## Desenvolvimento

A interface usa React e TypeScript. O projeto usa chessops para validar os lances, Dexie para acessar o IndexedDB e Stockfish em WebAssembly para avaliar posições. Consulte a [arquitetura](ARCHITECTURE.md) para localizar os módulos.

| Comando | Finalidade |
| --- | --- |
| `pnpm dev` | Servidor de desenvolvimento em outra porta |
| `pnpm check` | Formatação, ESLint, tipos e testes unitários |
| `pnpm build` | Compilação de produção e cache offline |
| `pnpm e2e` | Migrações, importação, navegação, análise, treino e backup |
| `pnpm test:loading` | Progresso, recarga e mapa com 10 mil partidas sintéticas |
| `pnpm test:offline` | Cache, importação e mapa com a rede desligada |
| `pnpm scale` | Medições de desempenho no Node e no navegador |
| `pnpm screens` | Capturas da demonstração em seis resoluções |

Para os testes de navegador, inicie a prévia na porta 4173 e rode os comandos em outro terminal. Defina `BRAVE_PATH` para indicar uma instalação do Brave ou execute `pnpm exec playwright install chromium`. Os testes usam perfis temporários, partidas sintéticas e respostas simuladas da API externa.

O [teste de desempenho](PERFORMANCE.md) inclui 10 mil partidas sintéticas curtas. O tempo de processamento pode variar em históricos com partidas mais longas.

## Documentação e licenças

O repositório distribui o código-fonte. A compilação copia a engine e a fonte tipográfica das dependências instaladas. O código próprio ainda não tem licença de reutilização definida. Consulte [componentes e licenças](THIRD_PARTY_LICENSES.md) antes de redistribuir.

[Recursos](FEATURES.md) · [Arquitetura](ARCHITECTURE.md) · [Banco de dados](DATABASE.md) · [Métodos estatísticos](STATISTICS.md) · [Desempenho](PERFORMANCE.md) · [Privacidade](PRIVACY.md) · [Segurança](SECURITY.md) · [Próximos passos](ROADMAP.md)
