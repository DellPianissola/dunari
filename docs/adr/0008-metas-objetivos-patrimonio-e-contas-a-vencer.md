# ADR 0008 — Metas, objetivos, patrimônio e contas a vencer

- **Status**: aceita (2026-12-19), a implementar
- **Relacionadas**: 0005 (sobra, recorrência e dia), 0006 (tudo calculado no cliente)

## Contexto

A especificação define uma coisa: a **meta de investimento do mês**. As pranchas do Dunari
mostram mais três, com dados fictícios e sem regra: "Patrimônio do casal", "Meta compartilhada"
e "Próximo pagamento". O dono decidiu que as três entram na primeira versão. Esta ADR propõe o
que cada uma significa; sem isso não há o que implementar.

## Decisão

**Meta de investimento do mês** — como na especificação.

- Uma por espaço por mês: valor fixo, ou percentual (1–100) de uma entrada ou da soma delas.
- Valor da meta, saldo depois da meta, meta batida e percentual coberto são derivados.
- Base removida: usa a soma das entradas.

**Objetivo** (a "Meta compartilhada" das pranchas)

- Linha de `goals`: nome e valor alvo. Um espaço pode ter vários; um é o destacado no painel.
- **Aporte** (`goal_contributions`): valor e mês. O progresso é a soma dos aportes sobre o alvo.
- Aporte não é gasto: não entra em "gastos do mês" nem muda a sobra.
- O nome na tela é "Objetivo" (ou "Meta do espaço"), nunca "do casal".

**Saldo acumulado** (o "Patrimônio" das pranchas)

- Saldo inicial do espaço (opcional, com o mês a partir do qual vale) mais a soma, mês a mês, de
  entradas menos gastos.
- É um número derivado, sem tabela própria além do saldo inicial.

**Contas a vencer** (o "Próximo pagamento")

- Não há cadastro novo: são os gastos parcelados e recorrentes (ADR 0005) **com dia definido**.
- A próxima conta é a de menor data futura entre as que pesam no mês corrente e no seguinte.
- Não há estado "pago" nem lembrete por notificação na primeira versão.

**Fechado com o dono em 2026-12-19**

- A meta de investimento batida **não** vira aporte sozinha: a pessoa registra o aporte.
- Objetivo não tem prazo na primeira versão.
- Lembrete de conta a vencer por notificação fica para depois.

## Em aberto

- **Rótulo na tela: "Patrimônio" ou "Saldo acumulado".** O número não conhece conta bancária,
  investimento nem dívida; chamar de patrimônio promete o que o app não mede. O código usa
  `accumulatedBalance`; o rótulo é um texto só, trocável.

## Consequências

- Saldo acumulado depende de todos os meses estarem lançados; mês vazio conta como zero.
- Sem estado "pago", "Próximo pagamento" é um calendário do que foi combinado, não um controle
  de inadimplência.
- Acompanhamento real de patrimônio (contas, investimentos, dívidas) é outro contexto e outra
  ADR.
