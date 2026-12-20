# shared

Regras que precisam existir no backend **e** nos clientes. O backend não compartilha código com
o workspace, então cada regra vira um arquivo JSON aqui (limites, listas fechadas, casos com o
resultado esperado) e **as duas suítes se verificam contra ele**: mudar a regra de um lado só
deixa a outra vermelha.

Arquivos só de teste e de leitura em build; nenhuma imagem Docker de produção depende deles em
tempo de execução.

- `ledger.json`: limites de gasto e entrada e o teto de operações por lote de sincronização.
- `offline.json`: por quantos dias uma operação espera na fila antes de ser descartada. Só os
  clientes leem.
- `categories.json`: as dez categorias padrão.
- `password-policy.json`: composição da senha e casos com o resultado esperado.
