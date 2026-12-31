# ADR 0016 — Assistente de IA que lê o espaço e propõe mudanças

- **Status**: aceita (2026-12-28). API e web feitas no mesmo dia, app em 2026-12-29; faltam o
  desfazer persistido e a política de privacidade; há perguntas em aberto
- **Relacionadas**: 0002 (o assistente só alcança o espaço do membro), 0006 (toda escrita passa
  pela fila do cliente), 0005 (quem soma é o `core`), 0010 (`Entitlements` e a política de
  privacidade), 0008 e 0013 (metas e limites que ele pode propor)

## Contexto

O dono quer um assistente dentro da web e do app que entenda o que o espaço movimentou
(lançamentos, categorias, metas, limites, objetivos), aponte onde dá para economizar e também
aja: criar meta, lançar gasto ou entrada. Toda ação precisa de confirmação antes de gravar e de
um jeito de desfazer.

Três coisas forçam uma decisão escrita: é o primeiro serviço de terceiro em tempo de execução,
dado financeiro sai do servidor do Dunari, e cada conversa custa dinheiro ao dono.

A assinatura Claude Max não serve de motor do produto. Ela traz um crédito mensal de API, que o
dono resgata no claude.ai e liga a uma organização do Console; serve para desenvolver e para os
primeiros usuários. O produto fala com a API da Anthropic por chave, cobrada por token.

## Decisão

**Onde roda**

- Módulo `assistant` na API. A chave fica só no backend, em `ANTHROPIC_API_KEY`; o modelo, em
  `ASSISTANT_MODEL`. Web e app nunca falam com a Anthropic.
- Messages API com o laço de ferramentas escrito no backend, pelo SDK oficial. Sem Managed
  Agents: ele guardaria a conversa do lado da Anthropic e não há nada a executar em sandbox.
- `POST /spaces/:spaceId/assistant/messages`, com resposta em fluxo (SSE). Exige rede: o
  assistente é a única parte do Dunari que não funciona offline, e a tela diz isso.
- A conversa vive na memória do cliente e vai inteira em cada pedido. O servidor não a guarda.

**Leitura**

- O modelo não recebe o espaço inteiro: ele chama ferramentas de leitura, e cada uma roda no
  servidor com a sessão do membro, pelas mesmas consultas e RLS de sempre (ADR 0002).
- Total, saldo, parcela e recorrência vêm calculados pelo `core` (ADR 0005). O modelo nunca soma
  centavos; ele recebe o número pronto, o mesmo que a tela mostra.
- Ferramentas: resumo do mês, resumo do ano, lançamentos com filtro, categorias e limites, metas
  e objetivos, formas de pagamento.
- Nome de membro não sai do servidor: o modelo vê "membro 1", "membro 2", e o cliente troca de
  volta ao mostrar. E-mail nunca entra.

**Escrita: o assistente só propõe**

- Não existe ferramenta que grave. Existe `propose_changes`, que devolve uma lista de operações
  no formato de `POST /spaces/:spaceId/changes` (ADR 0006). O servidor valida a lista com as
  regras de cada tipo de linha e a devolve ao cliente como proposta.
- O cliente mostra a proposta num cartão de revisão, linha a linha, com valor, mês e categoria.
  Confirmar aplica as operações na base local e na fila de saída, como qualquer edição feita à
  mão. Recusar não grava nada.
- Com isso a escrita do assistente herda sem código novo: isolamento, validação, `Entitlements`,
  idempotência por `opId` e sincronização entre aparelhos.
- Primeira versão: criar e editar `expense`, `income`, `goal`, `budget`, `objective` e
  `deposit`; criar `category`. **Sem excluir**: o assistente não propõe `delete`.

**Desfazer**

- Ao confirmar, o cliente monta o inverso de cada operação: criação vira `delete`, edição vira
  `put` com os valores de antes. O lote e o inverso ficam em `assistant_actions`, linha do
  espaço, sincronizada como as outras, para o desfazer valer na web e no app.
- Desfazer aplica o inverso pela mesma fila. Vale a regra de conflito da ADR 0006: se outra
  pessoa editou a linha depois, o desfazer sobrescreve; se excluiu, a exclusão vence.
- É por isso que não há `delete` proposto: `put` em linha com lápide não escreve (ADR 0006), e
  uma exclusão não teria como ser desfeita.

**Custo e acesso**

- `Entitlements` ganha `assistant`. Sem o direito, a rota recusa e a tela não aparece.
- Teto mensal de tokens por conta, em variável de ambiente, contado no servidor. Estourou, a
  rota recusa com o motivo e a data em que volta.
- Modelo: Claude Haiku 5.5 (`claude-haiku-5-5`), o mais barato, escolhido pelo dono em
  2026-12-28. Trocar é mudar `ASSISTANT_MODEL`.
- Cache de prompt no prefixo fixo (instruções e ferramentas) e teto de voltas do laço por
  pedido, em `shared/assistant.json`.

**Privacidade**

- Antes da primeira conversa, a pessoa aceita que os dados do espaço vão para a Anthropic. Sem
  aceite, nada sai. Em espaço com mais de um membro, o aceite é de quem usa, e o assistente vê o
  que esse membro já vê.
- A política de privacidade e os formulários das lojas mudam no mesmo commit (ADR 0010).
- Nada da conversa vai para o log: nem pergunta, nem resposta, nem argumento de ferramenta.
  Loga-se só contagem de tokens e duração.
- Nome de gasto é texto de terceiro (vem de extrato importado) e chega ao modelo como dado. Uma
  instrução escondida ali não consegue gravar nada: o pior caso é uma proposta estranha na tela
  de revisão.

## Consequências

- Dado financeiro passa a sair do servidor. É a primeira exceção à regra de nenhum terceiro em
  tempo de execução, e fica restrita ao backend.
- O dono paga por uso antes de existir cobrança. O teto por conta é o que segura a fatura.
- O assistente não funciona offline, ao contrário do resto.
- Entra um tipo de linha novo (`assistant_actions`): migration, matriz de isolamento e versão da
  base local sobem.
- Conversa não sobrevive a fechar o app. Aceito na primeira versão, em troca de não guardar mais
  dado pessoal.
- Excluir pelo assistente entrou em 2026-12-28 (ver a atualização abaixo).

## Atualização (2026-12-28): a leitura roda no cliente

- Caiu a leitura no servidor. O backend não importa o `core` (ADR 0001), e as somas do mês e do
  ano só existem lá: ler no servidor obrigaria a copiar regra de negócio.
- As ferramentas de leitura são executadas pela web e pelo app, com o `core`, sobre a base
  local. O número é o da tela e inclui o que ainda espera na fila. O cliente conduz o laço: cada
  pedido ao servidor é uma chamada ao modelo, e o resultado da ferramenta volta no pedido
  seguinte.
- O servidor não lê o banco para o assistente. Ele guarda a chave, as instruções e a definição
  das ferramentas, confere o direito, o aceite e o teto, e repassa o fluxo. A rota deixa de ser
  do espaço: `POST /assistant/messages`, mais `GET /assistant` e `PUT /assistant/consent`.
- O nome das ferramentas e o formato de entrada moram em `shared/assistant.json`: o servidor os
  declara ao modelo e o cliente os executa.
- O servidor não valida a proposta. Quem valida é a rota de mudanças, quando a pessoa confirma.
- Trocar nome de membro por "membro 1" passa a ser trabalho do cliente.
- O acesso é liberado à mão, por conta (`users.assistant_access`), até o dono decidir o
  contrário. Sem `ANTHROPIC_API_KEY` o assistente fica desligado para todos.
- O aceite fica em `users.assistant_consent_at`; o uso do mês, em `assistant_usage`.

## Em aberto

- Quem pode usar antes de existir assinatura. Por ora, só contas liberadas à mão.
- Valor do teto mensal por conta. Por ora, 1 milhão de tokens (`ASSISTANT_MONTHLY_TOKENS`).
- Confirmar a retenção de dado da API da Anthropic antes de escrever o texto da política.

## Atualização (2026-12-28): o assistente propõe exclusão

A pedido do dono, `propose_changes` aceita `delete` para `expense`, `income`, `goal`, `budget`,
`objective` e `deposit`. Categoria continua sem exclusão.

- A exclusão passa pelo mesmo cartão de revisão e só vale depois de confirmada.
- Excluir meta leva junto as contribuições; excluir objetivo, os aportes. As linhas filhas entram
  no lote como `delete` próprios, para o inverso saber o que recriar.
- O desfazer recria cada linha excluída com **id novo**, porque `put` em linha com lápide não
  escreve (ADR 0006), e reaponta as filhas para o id novo do pai.
- Consequência: depois de desfazer uma exclusão, a linha é outra para o servidor. Quem a tinha
  aberta em outro aparelho vê a antiga sumir e a nova aparecer.

## Atualização (2026-12-28): revisão de segurança

Rotas, todas do espaço e todas na matriz de isolamento: `GET /spaces/:spaceId/assistant`,
`POST /spaces/:spaceId/assistant/messages`, `PUT` e `DELETE /spaces/:spaceId/assistant/consent`.

- **O teto conta sempre.** A chamada ao modelo não é abortada quando o cliente desconecta, e
  uma chamada que falha grava o que já gastou.
- **Uma resposta por vez por conta**, e `ASSISTANT_CALLS_PER_MINUTE` chamadas por minuto. Os
  dois vivem na memória do processo: com mais de uma instância da API, passam a ser por
  instância e precisam ir para o banco.
- **A conversa tem formato fechado**: só texto da pessoa, resultado de ferramenta e os blocos
  que o modelo devolveu. Imagem, documento, papel desconhecido e ferramenta que não é do
  assistente são recusados antes de chegar à Anthropic. Os tamanhos estão em
  `shared/assistant.json`.
- **O aceite é do espaço inteiro**: o assistente só responde quando todos os membros ativos
  aceitaram. Quem retira o aceite desliga o assistente para o espaço. O aceite fica em
  `space_members.assistant_consent_at`, e não na conta: aceitar num espaço não vale para outro.
- **A conversa cabe no corpo da requisição**: o cliente para em `maxConversationChars`, abaixo do
  limite de corpo da API, e pede uma conversa nova.
- **O cartão é remontado na confirmação**: se os dados mudaram desde a proposta, nada é gravado.
- **O cartão não confia no modelo**: o resumo é contado pelo cliente a partir das operações, e
  uma proposta leva no máximo 30 mudanças e 10 exclusões.
- Fica aceito: quem tem acesso ainda pode forjar a própria conversa dentro desse formato. O
  dano é o próprio teto de tokens.

## Atualização (2026-12-29): quem pode usar

Responde a primeira pergunta em aberto: fala com o Khazin quem tem um plano pago em vigor
([ADR 0017](0017-assinatura-do-khazin.md)). A liberação à mão por conta continua valendo.
