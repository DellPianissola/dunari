# ADR 0006 — Offline primeiro e sincronização entre aparelhos

- **Status**: aceita (2026-12-19), em implementação: falta o canal SSE
- **Relacionadas**: 0002 (sincroniza-se por espaço), 0003 (sair apaga a base local), 0005 (o
  que é calculado no cliente)

## Contexto

Três requisitos do dono se encontram aqui: o app funciona sem internet, app e web mostram o
mesmo dado, e vários membros escrevem no mesmo espaço. Fazer o app online e acrescentar o
offline depois obriga a reescrever toda tela, porque muda de onde a tela lê.

O volume ajuda: um espaço tem alguns milhares de linhas por ano.

## Decisão

**A tela lê e escreve numa base local; a rede só sincroniza.** Vale para o app e para a web, com
o mesmo motor no `core`.

**Base local**

- O `core` mantém, por espaço, as coleções em memória e as persiste pela porta `LocalStore`.
- App: armazenamento cifrado no aparelho, com a chave no `expo-secure-store`.
- Web: só memória na primeira versão. A web recarrega do servidor a cada abertura e não promete
  funcionar sem rede.
- Todo cálculo (ADR 0005) roda sobre a base local. Nenhuma tela espera o servidor para somar.

**Linhas sincronizáveis** têm: `id` UUID **gerado no cliente**, `space_id`,
`deleted_at` (lápide, nunca `DELETE` físico enquanto o espaço existir) e `change_seq`.

**Escrita**

- Toda mudança vai para a base local e para uma **fila de saída** persistida, na ordem.
- Envio: `POST /spaces/:spaceId/changes`, em lote e em ordem. Cada operação é idempotente pelo
  `id` da linha e por um id de operação: reenviar não duplica.
- O servidor valida cada operação com as mesmas regras de sempre. Operação recusada volta com o
  motivo; o cliente desfaz a mudança local e avisa a pessoa.
- Operação que esperou mais que o prazo de `shared/offline.json` é descartada com aviso.
- Operações: `expense`, `income`, `goal`, `contribution`, `budget`, `objective`, `deposit` e
  `opening` com `put` e `delete`; `category` e `paymentMethod` só com `put` (ADRs 0007, 0008,
  0013 e 0014).

**Leitura**

- `GET /spaces/:spaceId/changes?since=<cursor>` devolve as linhas alteradas depois do cursor,
  lápides incluídas, e o cursor novo.
- `change_seq` é um **contador por espaço**, guardado na linha do espaço (`spaces.change_seq`).
  Cada escrita o incrementa com um `UPDATE`, que trava a linha até o commit: duas escritas no
  mesmo espaço entram em fila. Sem isso, uma transação com número menor poderia confirmar
  depois de um cliente já ter lido além dela, e a linha nunca chegaria. (Atualização de
  2026-12-19: era uma sequência do banco com `pg_advisory_xact_lock`; o contador na linha dá
  a mesma garantia com uma peça a menos.)
- O cliente puxa ao abrir, ao voltar para a frente, ao reconectar e depois de cada envio.

**Conflito**

- Por linha, **vale a última escrita a chegar ao servidor**. Não há tela de resolução.
- Exclusão vence edição.
- Categoria arquivada ou membro que saiu enquanto o gasto esperava na fila: o gasto entra assim
  mesmo, porque a referência continua existindo (ADRs 0004 e 0007).

**Tempo real** (fase 2): um canal SSE por espaço que só diz "há mudança"; quem ouve puxa.
Sem WebSocket e sem Redis.

**Sair, ser removido ou outra conta entrar** apaga a base local e a fila daquele espaço. Sair
com operação pendente avisa antes.

## Consequências

- Duas pessoas editando o mesmo gasto ao mesmo tempo: uma das edições some sem aviso. Aceito
  para lançamento de gasto doméstico; se doer, a saída é mesclar por campo.
- O servidor guarda lápides. Limpeza de lápide antiga é tarefa futura, por gatilho de volume.
- A API de dado financeiro são duas rotas por espaço, não um CRUD por tabela. Regra de
  validação de cada tipo de linha continua em módulo próprio.
- Carregar o espaço inteiro em memória tem teto. Gatilho para carregar por ano: espaço com mais
  de ~50 mil linhas ou abertura do app acima de 1 s.
- A web sem persistência local perde o que estava na fila se a aba fechar sem rede. A tela
  avisa enquanto houver pendência.

## Atualização (2026-12-20)

- Caiu a coluna `version`: com "vale a última escrita" e o id de operação, nada a lia.
- O id de operação (`opId`, UUID gerado ao enfileirar) fica em `applied_operations` por espaço.
  Operação repetida responde `applied` sem escrever: um reenvio não desfaz a edição que outro
  aparelho fez no meio. A tabela cresce como as lápides e entra na mesma limpeza futura.
- `put` em linha com lápide responde `applied` e não escreve: é assim que a exclusão vence.
- O lote tem teto (`maxOperations` em `shared/ledger.json`); o cliente envia a fila em fatias.
- Operação que o banco recusa volta como `rejected` sozinha; o resto do lote entra.
- A web e o app avisam enquanto houver pendência e pedem confirmação para sair com fila.

## Atualização (2026-12-20): base no aparelho

- Porta `LocalStore` no `core`: ler, gravar, remover e limpar por chave. A web não a configura e
  segue só em memória.
- Por espaço ficam dois registros: a base (cursor e linhas confirmadas) e a fila, com a hora em
  que cada operação entrou. Lançar grava só a fila; a base só é regravada quando o servidor
  traz algo novo. Todo registro é versionado: versão desconhecida vale como nada salvo. A base
  tem versão própria, que sobe quando entra um tipo de linha novo; a fila sobrevive.
- App: um arquivo por chave na pasta de documentos, cifrado com AES-GCM (`expo-crypto`); a chave
  de 256 bits fica no `expo-secure-store`. Arquivo que não abre (chave perdida, gravação
  interrompida) vale como nada salvo. As gravações saem uma de cada vez, na ordem pedida.
- A fila é gravada antes de a rede responder.
- **Abre do aparelho primeiro**: havendo espaço e base salvos, a tela aparece na hora e o
  servidor é consultado em segundo plano, a partir do cursor salvo. Servidor fora do ar ou com
  erro não tira a pessoa da tela.
- A lista de espaços da última resposta fica salva. Espaço que sai dela (a pessoa foi removida)
  tem base e fila apagadas na hora em que a nova lista chega.
- Operação parada há mais de `queueMaxAgeDays` (`shared/offline.json`, 30 dias) sai da fila na
  próxima tentativa de sincronizar, com aviso de quantas foram. O prazo usa o relógio do
  aparelho: data adiantada por engano descarta operação válida. Aceito; não há hora confiável
  sem rede.
- Sair apaga tudo. Conta diferente da que gravou também apaga, ao entrar. Sessão que expira não
  apaga: a mesma conta entra de novo e a fila continua.
- Falha ao gravar no aparelho avisa uma vez e o app segue em memória.
