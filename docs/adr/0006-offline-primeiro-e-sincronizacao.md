# ADR 0006 — Offline primeiro e sincronização entre aparelhos

- **Status**: aceita (2026-12-19), a implementar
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

**Linhas sincronizáveis** têm: `id` UUID **gerado no cliente**, `space_id`, `version`,
`deleted_at` (lápide, nunca `DELETE` físico enquanto o espaço existir) e `change_seq`.

**Escrita**

- Toda mudança vai para a base local e para uma **fila de saída** persistida, na ordem.
- Envio: `POST /spaces/:spaceId/changes`, em lote e em ordem. Cada operação é idempotente pelo
  `id` da linha e por um id de operação: reenviar não duplica.
- O servidor valida cada operação com as mesmas regras de sempre. Operação recusada volta com o
  motivo; o cliente desfaz a mudança local e avisa a pessoa.
- Operação que esperou mais que o prazo de `shared/offline.json` é descartada com aviso.

**Leitura**

- `GET /spaces/:spaceId/changes?since=<cursor>` devolve as linhas alteradas depois do cursor,
  lápides incluídas, e o cursor novo.
- `change_seq` sai de uma sequência do banco, e **toda escrita num espaço roda sob trava por
  espaço** (`pg_advisory_xact_lock`). Sem a trava, uma transação com número menor poderia
  confirmar depois de um cliente já ter lido além dela, e a linha nunca chegaria.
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
