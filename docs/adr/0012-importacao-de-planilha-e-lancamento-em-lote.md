# ADR 0012 — Importação de planilha e lançamento em lote

- **Status**: aceita (2026-12-20), parcial: implementada na web a pedido do dono, a validar
- **Relacionadas**: 0005 (parcelas), 0006 (tudo entra pela fila de operações), 0007 (categorias),
  0008 (metas)

## Contexto

O dono já controlava as finanças numa planilha `.xlsx`, uma aba por mês, e quer trazer esse
histórico para o Dunari. Também quer lançar vários gastos de uma vez, sem abrir um formulário
por gasto.

## Decisão

**A planilha é lida no navegador e nunca sai dele.**

- O arquivo não vai para a API. O cliente lê, mostra o que achou e, depois da confirmação,
  gera as mesmas operações de sincronização de sempre (ADR 0006). Não há rota nova.
- **Sem biblioteca de planilha.** Um `.xlsx` é um zip de XML: o leitor próprio usa
  `DecompressionStream` e `DOMParser`, que o navegador já tem, e lê o valor em cache das
  fórmulas. Arquivo acima de 20 MB é recusado antes de ser aberto, e também o que descomprime
  para mais de 120 MB. Linha além da 20.000ª e coluna além da 256ª são ignoradas.
- A interpretação da grade é regra pura no `core`, testada com planilha sintética. Os blocos
  são achados **pelo texto do cabeçalho**, não pela posição: "Nome … Valor" com "Parcelas" é
  cartão, com "Data" é débito, com "Pago?" são os fixos; "Entradas" e "Investimentos" são
  listas de nome e valor até a linha "Total". Só "Total" sozinho ou seguido de espaço fecha o
  bloco: um gasto chamado "TotalPass" é um gasto.
- O ano vem das colunas de data. Planilha que só traz o dia não diz o ano: a tela pergunta
  antes de mostrar o que achou (2026-12-31, a pedido do dono), já preenchida com o ano escrito
  no nome do arquivo, quando há um só. Ano fora de 2000 a 2199 (`shared/months.json`) não
  importa: a tela pede a correção.

**Como cada bloco vira dado**

- **Débito e fixos**: um gasto à vista por linha, no mês da aba. O dia vem da coluna de data.
- **Cartão**: a mesma compra `(k/n)` repetida nas abas vira **um** gasto parcelado, começando
  na primeira aba em que aparece, na parcela `k`. Parcelamento fora do limite de 2 a 24 fica
  como um gasto à vista por mês, com `(k/n)` no nome. Duas compras de mesmo nome, mês e `n`
  com valores diferentes continuam duas: as linhas de cada mês são pareadas pelo valor. O
  total é a soma das parcelas quando a planilha mostra todas; senão, a parcela mais comum
  vezes `n`.
- **Entradas**: uma entrada por linha e mês. Valor escrito como texto ("5.000,00") vale.
- **Investimentos** (opcional na tela): uma meta de valor fixo para cada sequência
  de meses com o mesmo valor, com o guardado preenchido até o mês atual (ADR 0008). A meta só
  fica sem fim quando a última aba alcança o mês atual; planilha antiga vira meta encerrada.
- **Categorias**: casadas pelo nome, sem acento nem maiúscula (`shared/names.json`). Grafias
  diferentes da mesma categoria na planilha contam como uma. A que não existe é criada com
  `category.put` (ADR 0007), ou a pessoa escolhe uma existente na tela.
- **Importar duas vezes não duplica**: o que já existe com o mesmo nome, mês, valor, tipo e dia
  fica de fora, e a tela diz quantos ficaram. Parcelado compara pelo mês da primeira parcela,
  para a planilha do ano seguinte não trazer de novo a compra que continua.
- **Meta que mudou de valor**: a meta de mesmo nome que ainda vale no mês em que a importada
  começa dá lugar à nova só nos meses que a nova cobre: segue valendo antes e, se a importada
  já terminou, volta a valer depois. O que foi guardado não se perde: passa para a meta que
  vale naquele mês, e só dá lugar ao guardado da planilha no mês que ela também traz.
- Linha com nome e sem valor legível fica de fora e é contada na tela.
- O valor da célula vira centavos uma única vez, na leitura (ADR 0005).

**Lançamento em lote**

- "Novo lançamento" na web abre uma grade, uma linha por lançamento, que grava todas num lote
  só. O formulário de um gasto ficou só para editar.
- **Gasto ou entrada na mesma grade** (2026-12-27, a pedido do dono). Cada linha tem o tipo. Na
  web o tipo é um seletor no topo (2026-12-28): a grade mostra as linhas de um tipo por vez, com
  as colunas dele, e o rodapé soma os dois. A entrada leva só nome, valor e quem recebeu. O botão
  "Adicionar entrada" do cartão de entradas saiu e o formulário de entrada ficou só para
  editar, como o de gasto. A linha nova herda o tipo da anterior. Gastos e entradas vão no
  mesmo lote.
- Linha nova entra pelo botão "Adicionar lançamento" ou pelo teclado, e herda a categoria, o dia e
  quem gastou da anterior. Dia digitado depois também desce para as linhas em branco logo abaixo.
- **Tudo pelo teclado** (2026-12-25, a pedido do dono). Enter segue pelo obrigatório (nome, valor,
  categoria) e abre a próxima linha; numa linha vazia no fim, leva ao botão de lançar; Ctrl+Enter
  lança. Tab passa por todos os campos e, no último, abre outra linha. As setas andam entre
  campos e linhas quando o cursor está na ponta do texto e a lista está fechada, e entre a grade e os botões. Nas listas,
  digitar filtra pelo começo do nome e Enter, Tab ou seta para o lado ficam com a opção marcada.
- Parcelamento que já começou: `3/10` na coluna de parcelas lança a partir da parcela 3.
- Colar linhas copiadas de uma planilha preenche a grade: o valor, o nome, a categoria pelo
  nome e o dia são reconhecidos em qualquer ordem de coluna. O único número da linha é o
  valor, mesmo parecendo dia; data (`15/03/2026`) vira o dia; `3/10` vira parcelado.
- **"Hoje" na lista de dias do gasto** (2026-12-31, a pedido do dono): um atalho escolhe o dia
  de hoje. No app fica acima da grade, ao lado de "Sem dia"; na web, depois dela, para o Enter
  do teclado não cair nele. Só aparece quando o mês aberto é o mês atual. A entrada segue sem dia.
- A grade leva até 200 linhas por vez, o teto de um lote de sincronização.
- No app, "Novo lançamento" abre a mesma regra em outro desenho (2026-12-24): cada linha é um
  cartão que abre e recolhe pelo cabeçalho, com o mesmo tamanho nos dois estados; recolhido,
  mostra nome e valor, o da entrada na cor de entrada. "Outro" abre o próximo. O dia é escolhido numa
  lista (2026-12-28): gasto à vista oferece os dias do mês aberto; parcelado e de todo mês, 1 a
  31, porque o dia vale nos outros meses. A lista é uma grade de sete colunas, na web e no app,
  a mesma do dia de fechamento. Não há fluxo separado para lançar vários. Não há colar da planilha nem a escrita
  `3/10`: a parcela inicial tem campo próprio.

**Quem vê a importação** (2026-12-24)

- Todas as contas, por decisão do dono. O leitor continua entendendo só o formato da planilha
  dele; outra planilha recebe o aviso de que não há abas de mês.

**Planilha modelo** (2026-12-26, a pedido do dono)

- A tela de importação oferece "Baixar planilha modelo": um `.xlsx` vazio, com uma aba por mês,
  no desenho da planilha de origem e nos cabeçalhos que o leitor procura.
- Cada aba traz o mês em destaque, os totais e o saldo por fórmula, os blocos de fixos, cartão,
  débito, entradas e investimentos, e o gasto por categoria. As colunas de categoria oferecem
  as categorias do espaço numa lista.
- As cores vêm de `brand/`, no tema claro.
- O arquivo é montado no navegador, sem biblioteca: o desenho é regra pura no `core` e a web o
  grava como zip sem compressão. O teste lê de volta, com o leitor, o que foi gravado.

## Em aberto

- **Fixos como recorrentes?** Vieram como um gasto à vista por mês, fiel ao histórico. Juntar
  os que se repetem num gasto recorrente economiza linhas, mas muda de valor mês a mês. Enquanto
  isso, a tela de Lançamentos já os mostra como "Todo mês" (ADR 0009).
- **Investimento que também está nos fixos** contaria duas vezes na planilha; aqui a meta não
  mexe no saldo, mas o gasto fixo continua valendo. O dono confere depois de importar.
- **Outros formatos de planilha** não são reconhecidos: o leitor conhece os cabeçalhos desta.
- **App**: a importação existe só na web, por decisão do dono (2026-12-21).
- **Categoria criada em dois aparelhos**: o segundo `category.put` de mesmo nome é recusado
  (ADR 0007) e os gastos do lote que apontavam para ele caem junto. Importar depois de
  sincronizar evita; remapear para a categoria que já existe fica por fazer.

## Consequências

- Nenhuma dependência nova e nenhum dado financeiro em trânsito além do que a sincronização
  já envia.
- Um ano de planilha vira centenas de operações na fila; elas sobem em lotes de 200.
- O leitor próprio só entende o que esta planilha usa. Formato novo é código novo.
