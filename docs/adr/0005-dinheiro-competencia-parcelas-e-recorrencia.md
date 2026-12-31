# ADR 0005 — Dinheiro, competência, parcelas e recorrência

- **Status**: aceita (2026-12-19), a implementar
- **Relacionadas**: 0006 (o cliente calcula), 0008 (contas a vencer usam o dia e a recorrência)

## Contexto

A especificação do protótipo guarda o valor de cada parcela (`v = total ÷ n`) como número de
ponto flutuante, o mês como `0–11` de um único ano e a pessoa como uma letra fixa. Os três
quebram num produto real: a divisão perde centavos, a parcela não cruza dezembro e as pessoas
são membros de um espaço (ADR 0002). O painel do Dunari mostra ainda "Próximo pagamento:
Aluguel", que pede um gasto que se repete todo mês.

## Decisão

**Dinheiro**

- Todo valor é **inteiro em centavos**, do banco à tela. Ponto flutuante não aparece em conta
  nenhuma; a formatação é o único ponto que divide por 100.
- Moeda única, real. Não há coluna de moeda.
- O campo de valor enche a partir dos centavos: cada dígito digitado empurra os outros para a
  esquerda ("1", "2", "3" dá 1,23) e apagar tira o último. O que chega de uma vez (colagem,
  preenchimento automático) é lido como está escrito: "89,9" dá 89,90. O que não vira inteiro
  maior que zero mantém o botão desabilitado. Só o saldo inicial aceita o sinal de menos.

**Competência**

- Mês é **ano-mês civil** (`"2026-12"` no contrato, `date` no dia 1 no banco). Dia é `1–31`
  opcional. São valores digitados, não instantes: nenhum fuso entra na conta.
- Dia maior que o último dia do mês cai no último dia.

**Gasto** (`expenses`): nome, categoria, quem gastou, mês de início, dia, e um de três tipos.

| Tipo | Campos | Pesa no mês `m` quando |
| --- | --- | --- |
| À vista | `total_cents` | `m` = mês de início |
| Parcelado | `total_cents`, `installments` (2–24), `first_installment` | `m ≥ início` e `first_installment + (m − início) ≤ installments` |
| Recorrente | `total_cents` por mês, `end_month` opcional | `início ≤ m ≤ end_month` (sem fim: sempre) |

- **Parcela**: valor base `floor(total ÷ n)`; o resto em centavos vai para as primeiras
  parcelas, um centavo cada. A soma das parcelas é sempre o total.
- `first_installment` existe para a compra que já estava em andamento quando foi lançada.
- Parcela e recorrência são **derivadas**, nunca materializadas em linhas por mês. Um gasto é
  uma linha, e a mesma regra pura (`weighsIn(expense, month)`) responde por lista, mês e ano.
- Editar um parcelado troca total e número de parcelas, mantendo o mês de início.
- Mudar o valor de um recorrente a partir de um mês encerra o atual no mês anterior e cria
  outro. O passado não é reescrito.

**Entrada** (`incomes`): mês, nome, valor em centavos e, opcionalmente, de qual membro.

**Derivados** (todos puros, no `core`): gastos do mês, entradas do mês, sobra, parcelas que
continuam no mês seguinte, totais por categoria, por pessoa, por forma de pagamento e o ano.

## Consequências

- Não existe estado "pago" de uma parcela ou de uma conta. Se entrar, é campo novo por mês e
  ADR nova.
- Recorrente sem fim entra no cálculo de todo mês futuro; a visão anual o conta nos doze meses.
- Outra moeda exigiria coluna e conversão: fora de escopo, declarado.

## Atualização (2026-12-20)

- Parcelado exige pelo menos um centavo por parcela (`total_cents ≥ installments`); antes, o
  resto gerava parcelas de zero que sumiam da lista.
- Na edição de um parcelado o campo da parcela inicial não aparece: ela vale para o mês de
  início, não para o mês em tela.
- O recorrente só é dividido em dois quando o **valor** muda num mês depois do início. Trocar
  nome, categoria ou pessoa continua valendo para a série inteira.
- O servidor aceita meses de 2000 a 2199.

## Atualização (2026-12-20): filtros

- O filtro é do cliente e vale para as três telas ao mesmo tempo: nome, tipo de pagamento,
  categoria e pessoa. Dentro de uma dimensão basta bater com uma opção; entre dimensões, todas
  precisam bater.
- Nome ignora maiúsculas e acentos e procura em gastos e em entradas.
- Pessoa bate só com o que é creditado a ela: "Os dois" e ex-membro são opções à parte. Vale
  para gastos e para entradas.
- Tipo de pagamento e categoria só existem em gasto: sozinhos, não mexem nas entradas. O saldo
  em tela passa a ser entradas menos os gastos filtrados.
- Totais, gráficos, próximo pagamento e acumulado são calculados sobre o que sobrou do filtro.
