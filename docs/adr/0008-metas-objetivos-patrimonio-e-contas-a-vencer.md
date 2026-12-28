# ADR 0008 — Metas, objetivos, patrimônio e contas a vencer

- **Status**: aceita (2026-12-19). Metas do mês revistas e implementadas em 2026-12-20, a
  validar pelo dono; objetivos e saldo inicial implementados em 2026-12-21, a validar.
  Duração, sobra e mês passado das metas revistos em 2026-12-25 a pedido do dono
- **Relacionadas**: 0005 (sobra, recorrência e dia), 0006 (tudo calculado no cliente)

## Contexto

A especificação define uma coisa: a **meta de investimento do mês**. As pranchas do Dunari
mostram mais três, com dados fictícios e sem regra: "Patrimônio do casal", "Meta compartilhada"
e "Próximo pagamento". O dono decidiu que as três entram na primeira versão. Esta ADR propõe o
que cada uma significa; sem isso não há o que implementar.

## Decisão

**Metas do mês** — revisto em 2026-12-20 a pedido do dono; substitui a meta única da
especificação.

- Um espaço tem **várias metas**. Investir e guardar são a mesma coisa para a conta: não há
  tipo de meta, só o nome que a pessoa dá.
- Cada meta vale **só no mês em que nasce** (o padrão), **até um mês** escolhido ou **todo mês**:
  `startMonth` e `endMonth` opcional.
- **Toda meta é "se der"**: é intenção, não dívida. A tela mostra o planejado e o percentual, sem
  dizer quanto falta. **Da sobra sai o planejado** (2026-12-28, a pedido do dono), guardado ou
  não: a sobra conta com a meta desde o começo do mês. Onde o guardado passou do planejado, sai
  o guardado.
- O valor do mês é **fixo + parte das entradas**: `fixedCents` mais `percentBps` (pontos-base,
  0 a 10000) da soma das entradas do mês. Vale um, o outro ou os dois; pelo menos um é maior
  que zero. A parte das entradas arredonda para o centavo mais próximo, em conta de inteiros.
  As partes das metas e dos limites por categoria somam no máximo 100% em cada mês (ADR 0013).
- Mudar o valor a partir de um mês **não reescreve o passado**: a meta antiga
  termina no mês anterior e nasce outra a partir dali, levando o que já foi guardado daquele mês
  em diante. Mudar só o nome reescreve a mesma linha. Encurtar a duração apaga o que foi
  guardado depois do novo fim.
- **Mês que já passou muda sozinho**: editar o valor ou tirar a meta num mês
  anterior ao corrente vale só para ele. A meta se divide em até três linhas, e os outros meses
  seguem com o que tinham, guardado incluído. A duração só muda do mês corrente em diante.
- Encerrar uma meta no mês corrente ou num futuro fecha no mês anterior e apaga o que foi
  guardado daquele mês em diante; encerrada no mês em que nasceu, ela é apagada com tudo o que foi guardado nela.
- **Guardado** (`goal_contributions`): quanto a pessoa separou para aquela meta naquele mês.
  Há **um valor por meta e mês**: o servidor enterra o anterior quando chega outro, então dois
  aparelhos offline não somam em dobro. Guardado em mês fora da vigência da meta é recusado.
- Planejado, guardado, percentual coberto e "sobra depois das metas" (saldo do mês menos o
  planejado de cada meta, ou o guardado nela quando é maior) são derivados no cliente. No total do mês,
  o que passou do valor numa meta não cobre a falta de outra.
- A Visão mensal mostra o saldo do mês (antes das metas) e, ao lado, a sobra depois das metas.
  Filtro de lançamentos não muda o valor das metas nem a sobra: ela usa o saldo inteiro.
- **Guardar não é gasto**: não entra em "gastos do mês" nem muda o saldo do mês.
- Tabelas `goals` e `goal_contributions`, sincronizadas como as demais (ADR 0006), limites em
  `shared/goals.json`.

**Objetivo** (a "Meta compartilhada" das pranchas)

- Nome e valor alvo. Um espaço pode ter vários; **no máximo um** é o destacado na Visão
  mensal. Destacar um tira o destaque do outro, no servidor e na base local; o formulário
  do primeiro objetivo do espaço já vem com o destaque marcado. Sem destacado, o painel não aparece.
- **Aporte**: valor (maior que zero) e mês. Um objetivo aceita vários aportes no mesmo mês; o
  progresso é a soma de todos sobre o alvo. Aporte em objetivo apagado ou de outro espaço é
  recusado.
- Apagar o objetivo apaga os aportes dele.
- Tabelas `objectives` e `objective_deposits`, sincronizadas como as demais (ADR 0006). As
  telas ficam em Metas; o aporte é lançado no mês que está na tela.
- Aporte não é gasto: não entra em "gastos do mês" nem muda a sobra.
- O nome na tela é "Objetivo" (ou "Meta do espaço"), nunca "do casal".

**Saldo acumulado** (o "Patrimônio" das pranchas)

- Saldo inicial do espaço (opcional, com o mês a partir do qual vale) mais a soma, mês a mês, de
  entradas menos gastos.
- É um número derivado, sem tabela própria além do saldo inicial (`opening_balances`).
- Há **um saldo inicial vivo por espaço**: o servidor enterra o anterior quando chega outro.
  Pode ser negativo (dívida) ou zero.
- O acumulado **recomeça** do saldo inicial no mês dele: o que foi lançado antes desse mês
  deixa de contar dali em diante. Os meses anteriores seguem mostrando a soma simples.
- Com filtro de lançamentos ligado, o saldo inicial não entra: ele não tem pessoa, categoria
  nem forma de pagamento.
- Trocar o valor mantém o mês; para mudar o mês, remover e definir de novo.

**Contas a vencer** (o "Próximo pagamento")

- Não há cadastro novo: são os gastos parcelados e recorrentes (ADR 0005) **com dia definido**.
- A próxima conta é a de menor data futura entre as que pesam no mês corrente e no seguinte.
- Não há estado "pago" nem lembrete por notificação na primeira versão.

**Fechado com o dono em 2026-12-19**

- A meta de investimento batida **não** vira aporte sozinha: a pessoa registra o aporte.
- Objetivo não tem prazo na primeira versão.
- Lembrete de conta a vencer por notificação fica para depois.

## Em aberto

- **O que foi guardado deve baixar o saldo do mês?** Na planilha do dono, investimento é saída
  e reduz o saldo. Aqui ficou como a decisão de 2026-12-19: não reduz, e a tela mostra a
  "sobra depois das metas" ao lado. Trocar é mudar uma conta no cliente.
- **Parte das entradas sobre quais entradas?** Hoje, a soma de todas as do mês. A versão
  anterior desta ADR previa escolher uma entrada como base.

- **Rótulo na tela: "Patrimônio" ou "Saldo acumulado".** O número não conhece conta bancária,
  investimento nem dívida; chamar de patrimônio promete o que o app não mede. O código usa
  `accumulatedBalance`; o rótulo é um texto só, trocável.

## Consequências

- Saldo acumulado depende de todos os meses estarem lançados; mês vazio conta como zero.
- Sem estado "pago", "Próximo pagamento" é um calendário do que foi combinado, não um controle
  de inadimplência.
- Acompanhamento real de patrimônio (contas, investimentos, dívidas) é outro contexto e outra
  ADR.
