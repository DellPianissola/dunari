# ADR 0015 — Importar extrato

- **Status**: proposta (2026-12-27), implementada na web por conta própria e no app a pedido do
  dono, a validar por ele
- **Relacionadas**: 0006 (tudo entra pela fila de operações), 0012 (lote e leitura no navegador),
  0014 (pago com)

## Contexto

Lançar gasto por gasto é o que mais faz alguém largar um controle financeiro. O banco e o cartão
já entregam a lista do mês em Excel, OFX ou CSV; falta trazê-la sem digitar.

## Decisão

- **O extrato preenche a grade de "Novo lançamento"** (ADR 0012), e a pessoa revisa e lança dali. Não há tela
  de revisão nova nem rota nova: é o mesmo lote da ADR 0012.
- **O arquivo é lido no navegador e nunca sai dele**, como a planilha. Sem biblioteca: OFX é
  texto com marcações e CSV é texto separado. Arquivo acima de 2 MB é recusado antes de ser lido, pela mesma regra do `core` na web e no app.
  Texto que não é UTF-8 é lido como Windows-1252, que os bancos ainda usam.
- **No app é igual**: o botão fica no topo de "Novo lançamento", o arquivo é escolhido pelo seletor
  do sistema (`expo-file-system`, que o app já usava) e lido no aparelho. Depois de importar, as
  linhas ficam recolhidas (2026-12-28) e cada uma tem a lixeira no cabeçalho, que pede um
  segundo toque e desarma sozinha em poucos segundos. A leitura dos bytes é pura no `core` (`decodeText.ts`) e serve
  aos dois, porque o motor do app não garante o `TextDecoder` do navegador.
- **OFX**: cada `STMTTRN` é uma linha, com `DTPOSTED`, `TRNAMT` e `MEMO` (ou `NAME`). Valor
  negativo é gasto.
- **CSV**: as colunas são achadas pelo cabeçalho (data, valor e descrição, em português ou
  inglês), com `;`, `,` ou tabulação. Como extrato de conta traz gasto negativo e fatura de
  cartão traz gasto positivo, **o lado com mais linhas é o gasto**; no empate, o negativo. Quando o positivo vira gasto, o
  resumo diz, porque a conta com mais entradas que saídas no arquivo cai na mesma regra e a
  pessoa precisa ver para trocar o tipo das linhas.
- **Excel (.xlsx)** (2026-12-27): há banco que no celular só exporta PDF e planilha. A planilha é
  um zip de XML, lido no `core` sem biblioteca (`workbook.ts`, `inflate.ts`, `xml.ts`), o mesmo
  leitor da importação de planilha da ADR 0012; a web só troca o descompactador pelo do
  navegador. A tabela é achada pelo cabeçalho, como no CSV, depois das linhas que o banco põe em
  cima. Data e valor valem como texto ou como número do Excel.
- **Linha de saldo** ("Saldo Diário") não é lançamento e fica de fora sem contar. Linha sem data
  ou sem valor também, como o rodapé do banco.
- **Quando não lê, diz por quê**: PDF, planilha `.xls` antiga, arquivo que não abriu e arquivo
  sem tabela de data e valor têm cada um a sua frase, com o formato que serve. O tipo é visto
  pelos primeiros bytes, não pelo nome do arquivo.
- **Entram os gastos e as entradas de todos os meses do arquivo** (2026-12-28; antes, só os do
  mês aberto). O que saiu da conta vem como gasto, o que entrou como entrada, e a pessoa troca o tipo ou apaga a linha. Cada linha é
  lançada no mês da própria data, e a de outro mês mostra esse mês na grade antes de lançar; linha esvaziada volta ao mês aberto. O
  que passa de 200 linhas fica de fora, e a grade diz quantas.
- **Não duplica**: gasto que pesa no mês com o mesmo nome, valor e dia já lançado fica de fora,
  inclusive o recorrente e o que foi para a fatura seguinte (ADR 0014). Entrada do mês com o
  mesmo nome e valor também. O que já está na grade também não entra de novo, então importar o
  mesmo arquivo duas vezes não dobra nada. Vale pelo nome como veio do banco: gasto renomeado
  depois de lançado não é reconhecido.
- **Linha que não dá para ler** não entra, e o resumo diz quantas foram.
- **A categoria vem preenchida** (2026-12-28), nesta ordem: a do último gasto com o mesmo nome;
  a de um gasto antigo cujo nome aparece dentro da linha ("Uber" em "UBER *TRIP"); a categoria
  cujo nome aparece na linha; por fim "Outros", se o espaço ainda a tiver. Só entra categoria
  que ainda pode ser escolhida.
- As linhas vêm depois do que já estava digitado e herdam "pago com" e "quem" da última linha,
  como uma linha nova.
- A regra é pura no `core` (`statement.ts`); os limites ficam com os outros.

## Em aberto

- **Compra do mês anterior que cai nesta fatura** é lançada no mês da compra, não no da
  fatura: o arquivo só traz a data da compra.
- **Parcela no extrato do cartão** ("3/10") entra como gasto à vista.
- **Pix e transferência entre contas próprias** entram como gasto ou entrada; a pessoa apaga a
  linha. O pagamento da fatura, no extrato do cartão, vem como entrada.
- **Regra de categoria por texto** ("UBER" é sempre Transporte) e IA ficam para depois.
- **Comprovante de Pix** (imagem ou PDF) é outro problema: pede leitura de imagem.
- **Extrato em PDF** não é lido: cada banco desenha o seu e pede um leitor de PDF no aparelho.
  É o único formato de alguns cartões; fica para uma decisão própria.
- **No app, o seletor mostra qualquer arquivo**: OFX não tem tipo registrado e filtrar esconderia
  o extrato. Arquivo que não é extrato recebe a frase do seu motivo.

## Consequências

- Nenhuma dependência nova, nenhuma rota nova e nenhum dado financeiro em trânsito além do que
  a sincronização já envia.
- Banco com tabela fora do comum (sem cabeçalho, data por extenso) não é lido, e a grade avisa.
- O descompactador próprio é mais lento que o do navegador; por isso o extrato aceita até 2 MB
  de arquivo e 32 MB descompactados.
