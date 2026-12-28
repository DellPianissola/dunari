# ADR 0015 — Importar extrato

- **Status**: proposta (2026-12-27), implementada na web por conta própria e no app a pedido do
  dono, a validar por ele
- **Relacionadas**: 0006 (tudo entra pela fila de operações), 0012 (lote e leitura no navegador),
  0014 (pago com)

## Contexto

Lançar gasto por gasto é o que mais faz alguém largar um controle financeiro. O banco e o cartão
já entregam a lista do mês em OFX ou CSV; falta trazê-la sem digitar.

## Decisão

- **O extrato preenche a grade de "Novos gastos"**, e a pessoa revisa e lança dali. Não há tela
  de revisão nova nem rota nova: é o mesmo lote da ADR 0012.
- **O arquivo é lido no navegador e nunca sai dele**, como a planilha. Sem biblioteca: OFX é
  texto com marcações e CSV é texto separado. Arquivo acima de 2 MB é recusado antes de ser lido.
  Texto que não é UTF-8 é lido como Windows-1252, que os bancos ainda usam.
- **No app é igual**: o botão fica no topo de "Novos gastos", o arquivo é escolhido pelo seletor
  do sistema (`expo-file-system`, que o app já usava) e lido no aparelho. Depois de importar, abre
  a primeira linha sem categoria. A leitura dos bytes é pura no `core` (`decodeText.ts`) e serve
  aos dois, porque o motor do app não garante o `TextDecoder` do navegador.
- **OFX**: cada `STMTTRN` é uma linha, com `DTPOSTED`, `TRNAMT` e `MEMO` (ou `NAME`). Valor
  negativo é gasto.
- **CSV**: as colunas são achadas pelo cabeçalho (data, valor e descrição, em português ou
  inglês), com `;`, `,` ou tabulação. Como extrato de conta traz gasto negativo e fatura de
  cartão traz gasto positivo, **o lado com mais linhas é o gasto**; no empate, o negativo.
- **Só entram os gastos do mês aberto.** Entrada, linha de outro mês e o que passa de 200 linhas
  ficam de fora, e a grade diz quantos de cada.
- **Não duplica**: gasto que pesa no mês com o mesmo nome, valor e dia já lançado fica de fora,
  inclusive o recorrente e o que foi para a fatura seguinte (ADR 0014).
- **Linha que não dá para ler** não entra, e o resumo diz quantas foram.
- **A categoria vem do histórico**: a do último gasto com o mesmo nome, se ainda puder ser
  escolhida. O resto fica em branco para a pessoa preencher. Nada é adivinhado pelo texto.
- As linhas vêm depois do que já estava digitado e herdam "pago com" e "quem" da última linha,
  como uma linha nova.
- A regra é pura no `core` (`statement.ts`); os limites ficam com os outros.

## Em aberto

- **Compra do mês anterior que cai nesta fatura** fica de fora: a grade lança no mês aberto e só
  empurra para a frente (ADR 0014).
- **Parcela no extrato do cartão** ("3/10") entra como gasto à vista.
- **Entradas do extrato** não viram entrada.
- **Pix e transferência entre contas próprias** entram como gasto; a pessoa apaga a linha.
- **Regra de categoria por texto** ("UBER" é sempre Transporte) e IA ficam para depois.
- **Comprovante de Pix** (imagem ou PDF) é outro problema: pede leitura de imagem.
- **No app, o seletor mostra qualquer arquivo**: OFX não tem tipo registrado e filtrar esconderia
  o extrato. Arquivo que não é extrato cai em "Não achei lançamentos nesse arquivo".

## Consequências

- Nenhuma dependência nova, nenhuma rota nova e nenhum dado financeiro em trânsito além do que
  a sincronização já envia.
- Banco com CSV fora do comum (sem cabeçalho, data por extenso) não é lido, e a grade avisa.
