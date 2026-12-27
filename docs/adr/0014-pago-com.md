# ADR 0014 — Pago com

- **Status**: aceita (2026-12-27), implementada na web e no app, a validar pelo dono
- **Relacionadas**: 0005 (em que mês um gasto pesa), 0006 (sincroniza como qualquer linha),
  0007 (mesmo ciclo de vida das categorias), 0012 (planilha modelo)

## Contexto

O Dunari sabe quanto foi gasto e em quê, mas não por onde o dinheiro saiu. Quem divide a casa
quer ver quanto foi em cada cartão no mês, para conferir com a fatura e saber quem paga o quê.
O que importa é de qual banco ou cartão saiu, não se foi Pix ou débito.

## Decisão

- **"Pago com" aponta para uma conta ou um cartão do espaço** ("Nubank", "Itaú crédito",
  "Dinheiro"), na interface "Contas e cartões". É do espaço, como a categoria: nome, cor,
  arquivada e, se quiser, o membro dono e o dia de fechamento. No código e no banco o nome é
  `paymentMethod`.
- **Não há lista pronta**: o espaço nasce sem nenhuma e cada um cadastra as suas. Dá para criar
  na hora, pela própria lista do campo, sem sair do lançamento; o mesmo vale para a categoria.
- **Conta e cartão de crédito do mesmo banco são dois cadastros**, e só o cartão leva dia de
  fechamento. Não há chave "no crédito" por gasto.
- **O gasto ganha `paidWithId`, opcional.** Gasto sem ele segue valendo, e os que já existem
  ficam assim.
- **Arquivar** tira das escolhas e mantém os gastos que já a usam; nada se apaga.
- **Onde se gerencia**: num modal próprio, no mesmo lugar das categorias.
- **Onde aparece**: no formulário do gasto e no lançamento em lote, sempre; na Visão mensal, um
  cartão com o total de cada uma no mês e de quem ela é, só quando algum gasto do mês diz com o
  que foi pago; em Lançamentos, na linha do gasto e nos filtros.
- **Mês da fatura: o dia de fechamento do cartão é a configuração.** Não há chave à parte, nem
  por pessoa: o mês de um gasto é o mesmo para todos os membros (ADR 0002). Sem dia de
  fechamento, nada muda.
- **O deslocamento acontece ao gravar, não ao somar.** Gasto com dia depois do fechamento é
  gravado com `startMonth` no mês seguinte ao da tela, e as parcelas seguem dali. A resposta à
  pergunta "caiu depois do fechamento?" fica gravada no gasto (`afterClosing`). Ao editar, ela
  só é refeita se o dia ou o cartão mudarem, e o gasto só muda de mês se ela mudar. A conta
  de em que mês um gasto pesa (ADR 0005) fica como está. Os casos estão em
  `shared/payment-methods.json`.
- **Mudar o dia de fechamento não move os gastos já lançados.**
- **O dia do gasto num cartão com fechamento é o dia da compra**, não do vencimento: o rótulo
  do campo muda e o gasto sai do "Próximo pagamento". O formulário avisa quando o gasto vai
  para outro mês.
- Tabela `payment_methods`, sincronizada (ADR 0006) pela operação `paymentMethod.put`, com RLS
  e na matriz de isolamento (ADR 0002). O dono precisa ser membro do espaço, o que o banco
  garante por chave estrangeira. A regra de nome
  repetido é a das categorias.

## Em aberto

- **Fatura que vence no mês seguinte ao fechamento**: hoje a fatura conta no mês em que fecha.
- **Planilha modelo e importação** levarem a conta ou o cartão.
- **Vencimento da fatura** no "Próximo pagamento".

## Consequências

- Tabela, operação de sincronização e migration novas; duas colunas novas em `expenses`.
- Mais um filtro em Lançamentos e mais um cartão na Visão mensal.
- Orçamento (ADR 0013) e metas não mudam: seguem por categoria e por entradas.
- App antigo, que não manda `paidWithId` nem `afterClosing`, grava o gasto sem conta nem
  cartão e como não deslocado.
