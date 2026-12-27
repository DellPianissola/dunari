# ADR 0013 — Orçamento por categoria

- **Status**: aceita (2026-12-26), implementada na web e no app, a validar pelo dono
- **Relacionadas**: 0005 (totais do mês), 0006 (sincroniza como qualquer linha), 0007 (o limite
  é de uma categoria), 0008 (mesma vigência das metas; meta é o que se guarda, orçamento é o
  que se gasta)

## Contexto

O Dunari mostra quanto foi gasto em cada categoria no mês, mas não diz se isso é muito ou
pouco. O dono quer dar um teto a uma categoria e ver, no mês, quanto dele já foi usado.

## Decisão

- **Orçamento é um limite de uma categoria com vigência**: `categoryId`, `fixedCents`,
  `percentBps`, `startMonth` e `endMonth` opcional.
- **O limite do mês é o valor fixo mais a parte das entradas daquele mês**, como o alvo de uma
  meta (ADR 0008): só fixo, só percentual ou os dois somados, com pelo menos um. Mês sem
  entrada deixa o limite percentual em zero, e qualquer gasto passa dele.
- Vale **só no mês em que nasce** (o padrão), **até um mês** escolhido ou **todo mês**, como
  as metas (ADR 0008).
- **As partes das entradas somam no máximo 100% em cada mês**, contando os limites de todas
  as categorias e as metas (ADR 0008). O formulário diz quanto resta; o servidor recusa o que
  passa, com o espaço travado. Os casos ficam em `shared/income-share.json`.
- **Uma categoria tem no máximo um limite vivo por mês**: o servidor recusa vigências que se
  cruzam na mesma categoria, com o espaço travado. Os casos ficam em `shared/budgets.json`.
- **O limite novo cobre os que vinham depois**: um limite que alcança meses de outro, mais à
  frente na mesma categoria, toma o lugar dele nesses meses.
- **Editar vale dali para a frente, nunca para trás**: mudar o valor ou a duração num mês
  fecha o orçamento antigo no mês anterior e nasce outro a partir daquele. Os meses anteriores
  seguem com o limite que tinham.
- **Mês que já passou muda sozinho**: editar ou tirar o limite num mês anterior ao corrente
  vale só para ele, e os outros seguem como estavam.
- Tirar o limite no mês corrente ou num futuro fecha no mês anterior; tirado no mês em que
  nasceu, o orçamento é apagado.
- **Usado no mês** é a soma dos gastos da categoria que pesam naquele mês (ADR 0005), com as
  parcelas e as recorrências. Usado, restante e percentual são derivados no cliente, em conta
  de inteiros, no `packages/core`.
- **Filtro de lançamentos não muda o orçamento**: ele usa os gastos inteiros do mês, como a
  sobra das metas.
- **Onde se define e onde aparece**: na Visão mensal e em Lançamentos, no mês que está na
  tela, num cartão próprio. Cada categoria com limite mostra a barra do usado sobre o limite; passou do limite,
  a barra e o percentual ficam na cor de alerta. O cartão traz a entrada para definir o
  limite de uma categoria que ainda não tem.
- Categoria arquivada mantém os orçamentos que tinha; a tela não oferece um novo para ela.
- **Sem notificação** ao passar do limite. Sem orçamento total do espaço.
- Tabela `budgets`, sincronizada como as demais (ADR 0006) por `budget.put` e
  `budget.delete`, com RLS e na matriz de isolamento (ADR 0002). Os tetos do valor fixo e do
  percentual são os da meta (`shared/ledger.json` e `shared/goals.json`).

## Em aberto

- **Aviso ao chegar perto do limite**, junto do lembrete de lançar gastos.

## Consequências

- Tabela, operação de sincronização e migration novas.
- A vigência, as opções de duração e a regra de fixo mais percentual são as mesmas das metas, de um lugar só no `core` e no
  backend.
- A planilha modelo (ADR 0012) não leva o limite.
