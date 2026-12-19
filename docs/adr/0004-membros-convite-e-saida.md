# ADR 0004 — Membros, convite e saída

- **Status**: aceita (2026-12-19), a implementar
- **Relacionadas**: 0002 (espaço e papéis), 0003 (conta)

## Contexto

Um espaço começa com uma pessoa e pode receber outras. O pacote de design não desenhou convite,
saída de membro nem exclusão de conta, e as duas lojas exigem exclusão de conta dentro do app.

## Decisão

**Convite**

- O dono gera um convite: código curto + link para a web, validade de 7 dias, uso único.
  Comprimento e alfabeto do código em `shared/invite-code.json`.
- Quem recebe precisa ter conta; resgatar o convite cria a participação como `MEMBER`.
- Teto de **10 membros ativos** por espaço, conferido sob trava por espaço na hora do resgate.
- O cadastro é aberto: o convite vincula, não é porta de entrada.

**Saída**

- Um membro pode sair; o dono pode remover um membro. A participação é encerrada (`left_at`),
  não apagada.
- **Os lançamentos ficam no espaço.** O dado é do espaço, e apagar os gastos de quem saiu
  mudaria os totais de todos os meses passados. O nome de quem saiu continua aparecendo neles,
  marcado como ex-membro.
- Quem sai perde o acesso na hora, inclusive ao que ele mesmo lançou, e o aparelho dele apaga a
  cópia local daquele espaço na sincronização seguinte.
- O último dono não sai: transfere a posse ou exclui o espaço.

**Exclusão**

- **Excluir um espaço** apaga de verdade todo o dado dele. Só o dono, com a senha de novo.
- **Excluir a conta** exige a senha de novo e, na mesma transação: apaga os espaços em que a
  pessoa é o único membro, encerra a participação nos demais (sendo dona, a posse passa ao
  membro mais antigo), revoga as sessões e apaga os dados pessoais. Nos espaços que continuam, o
  nome dela vira "Ex-membro".
- Dado financeiro não tem dever de guarda: a exclusão é **física**, e a tela diz isso.

## Consequências

- Sair de um espaço compartilhado não leva os dados junto. Exportar antes de sair é uma
  funcionalidade futura, não desta ADR.
- O índice único do e-mail não precisa ser parcial: conta excluída não deixa linha.
- A página pública de exclusão de conta (exigência do Google) entra com a ADR 0010.
