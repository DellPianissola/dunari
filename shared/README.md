# shared

Regras que precisam existir no backend **e** nos clientes. O backend não compartilha código com
o workspace, então cada regra vira um arquivo JSON aqui (limites, listas fechadas, casos com o
resultado esperado) e **as duas suítes se verificam contra ele**: mudar a regra de um lado só
deixa a outra vermelha.

Arquivos só de teste e de leitura em build; nenhuma imagem Docker de produção depende deles em
tempo de execução.

- `ledger.json`: limites de valor e de nome de gasto, entrada e meta, e o teto de operações por
  lote de sincronização.
- `offline.json`: por quantos dias uma operação espera na fila antes de ser descartada. Só os
  clientes leem.
- `categories.json`: as dez categorias padrão, as cores, os ícones, o tamanho do nome e quando
  uma categoria pode ser arquivada.
- `objectives.json`: sequências de escrita e o que sobra destacado ou vivo, para "um objetivo
  destacado" e "um saldo inicial" por espaço.
- `budgets.json`: pares de vigências de limite que se cruzam e que não se cruzam.
- `payment-methods.json`: o tamanho do nome de uma conta ou cartão, os dias de fechamento
  aceitos e casos de quando a compra cai na fatura seguinte.
- `goals.json`: o teto da parte das entradas de uma meta, em pontos-base.
- `income-share.json`: casos do maior total de partes das entradas que outras metas e limites
  já tomam nos meses de uma vigência.
- `months.json`: o primeiro e o último ano que um mês pode ter.
- `names.json`: pares de nomes que contam como o mesmo (sem acento, maiúscula nem espaço nas
  pontas) e pares que não.
- `password-policy.json`: composição da senha e casos com o resultado esperado.
- `invite-code.json`: tamanho, alfabeto e validade em horas do código de convite, e entradas com
  o código que resulta delas (ou nenhum).
- `account-links.json`: os caminhos da web que os links de e-mail abrem, o nome do parâmetro
  do token no fragmento e casos com o link que resulta.
- `assistant.json`: as ferramentas que o assistente pode chamar, com o formato de entrada de cada
  uma, e os tetos de uma conversa e de uma proposta. O servidor as declara ao modelo; o cliente as
  executa.
- `members.json`: o teto de membros ativos de um espaço.
- `plans.json`: os planos, o preço em centavos e o ciclo de cada um, os caminhos da web para onde
  o checkout volta e casos de até quando um pagamento cobre.
