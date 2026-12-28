export const MAX_MESSAGES = 120;
export const MAX_USER_CHARS = 2000;
export const MAX_TOOL_RESULT_CHARS = 60_000;

export const ASSISTANT_TOOLS = [
  {
    name: 'get_month_summary',
    description:
      'Resumo de um mês do espaço: entradas, gastos, saldo, total por categoria com o limite de cada uma, total por forma de pagamento e situação das metas. Valores em centavos. Sem `month`, usa o mês atual.',
    input_schema: {
      type: 'object',
      properties: {
        month: {
          type: 'string',
          description: 'Ano-mês, AAAA-MM.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_year_summary',
    description:
      'Resumo de um ano do espaço, mês a mês: entradas, gastos e saldo, e o total do ano por categoria. Valores em centavos. Sem `year`, usa o ano atual.',
    input_schema: {
      type: 'object',
      properties: {
        year: {
          type: 'integer',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'list_entries',
    description:
      'Lançamentos de um mês, um por linha, com id, nome, valor em centavos no mês, categoria, quem gastou, forma de pagamento e, se for parcela, qual parcela. Use para olhar gasto a gasto antes de sugerir corte ou propor edição.',
    input_schema: {
      type: 'object',
      properties: {
        month: {
          type: 'string',
          description: 'Ano-mês, AAAA-MM.',
        },
        kind: {
          type: 'string',
          enum: ['expense', 'income'],
        },
        categoryId: {
          type: 'string',
        },
        text: {
          type: 'string',
          description: 'Trecho do nome do lançamento.',
        },
      },
      required: ['month'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_categories',
    description:
      'Categorias ativas do espaço, com id, nome e o limite de gasto vigente, se houver.',
    input_schema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'list_goals',
    description:
      'Metas do mês (valor fixo e parte das entradas, com vigência) e objetivos (alvo, quanto já foi guardado), com id.',
    input_schema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'list_payment_methods',
    description:
      'Contas e cartões ativos do espaço, com id, nome e dia de fechamento.',
    input_schema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'propose_changes',
    description:
      'Propõe mudanças para a pessoa revisar e confirmar na tela. Nada é gravado por esta chamada. Chame uma vez, com todas as mudanças do pedido. Em `create`, não envie `id`. Em `update`, envie o `id` da linha e só os campos que mudam. Em `delete`, envie só o `id`, com `fields` vazio; excluir um gasto parcelado ou recorrente remove todos os meses dele, excluir uma meta ou um objetivo remove também os aportes, e categoria não se exclui. Dinheiro sempre em centavos inteiros; mês sempre AAAA-MM. Campos por tipo: expense {name, categoryId, startMonth, day?, kind: ONE_OFF | INSTALLMENT | RECURRING, totalCents, installments? (só INSTALLMENT), endMonth? (só RECURRING), paidWithId?}; income {name, month, amountCents}; goal {name, fixedCents, percentBps, startMonth, endMonth?}; budget {categoryId, fixedCents, percentBps, startMonth, endMonth?}; objective {name, targetCents}; deposit {objectiveId, month, amountCents}; category {name} (só create). Em expense, totalCents é o total da compra, e a parcela é calculada pelo app. percentBps é a parte das entradas em pontos-base (1000 = 10%); use 0 quando o valor for fixo.',
    input_schema: {
      type: 'object',
      properties: {
        changes: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              action: {
                type: 'string',
                enum: ['create', 'update', 'delete'],
              },
              type: {
                type: 'string',
                enum: [
                  'expense',
                  'income',
                  'goal',
                  'budget',
                  'objective',
                  'deposit',
                  'category',
                ],
              },
              id: {
                type: 'string',
              },
              fields: {
                type: 'object',
              },
            },
            required: ['action', 'type', 'fields'],
            additionalProperties: false,
          },
        },
      },
      required: ['changes'],
      additionalProperties: false,
    },
  },
];
