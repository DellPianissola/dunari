# ADR 0004 — Membros, convite e saída

- **Status**: aceita (2026-12-19). Convite e saída implementados em 2026-12-21 e exclusões em
  2026-12-23, a validar pelo dono
- **Relacionadas**: 0002 (espaço e papéis), 0003 (conta)

## Contexto

Um espaço começa com uma pessoa e pode receber outras. O pacote de design não desenhou convite,
saída de membro nem exclusão de conta, e as duas lojas exigem exclusão de conta dentro do app.

## Decisão

**Convite**

- O dono gera um convite: código curto + link para a web, validade de 24 horas (7 dias até
  2026-12-26), uso único.
  Comprimento e alfabeto do código em `shared/invite-code.json`.
- Quem recebe precisa ter conta; resgatar o convite cria a participação como `MEMBER`.
- Teto de **10 membros ativos** por espaço, conferido sob trava por espaço na hora do resgate.
- O cadastro é aberto: o convite vincula, não é porta de entrada.

Como ficou (2026-12-21):

- O código tem 8 caracteres sem `0`, `1`, `I` e `O`; espaço, hífen e minúscula são aceitos na
  digitação. O teto de membros está em `shared/members.json`.
- O servidor guarda só o hash do código (tabela `space_invites`). O código aparece uma vez, ao
  ser gerado; perdeu, o dono cancela e gera outro. A lista de convites em aberto não o mostra.
- A API deixa o dono cancelar um convite em aberto. Convite cancelado, usado ou vencido
  responde 410.
- Resgatar é limitado por IP, como o login. Quem já participa recebe 409 e o convite não é
  gasto. Quem saiu volta por um convite novo, como `MEMBER`.
- **Link** (2026-12-26): `/convite#codigo=…` na web, com o código no fragmento, que não chega a
  servidor nem a log. A web copia o link; o app o compartilha junto do código. Quem abre o link
  entra ou se cadastra e cai em "Entrar com um convite" com o código escrito: entrar no espaço
  ainda pede um clique. O link só abre a web: o app continua recebendo o código digitado.
- **Sem lista de convites** (2026-12-26, a pedido do dono): web e app só geram o código e o
  mostram; não listam os convites em aberto nem cancelam um. Por isso a validade caiu para 24
  horas: código perdido vence sozinho. As rotas de listar e cancelar continuam na API, sem
  cliente, e os testes de posse e exclusão as usam para conferir o que foi cancelado.
- O código de um link aberto sem sessão fica só na memória da página: recarregar antes de
  entrar o perde, e a pessoa abre o link de novo.

**Saída**

- Um membro pode sair; o dono pode remover um membro. A participação é encerrada (`left_at`),
  não apagada.
- **Os lançamentos ficam no espaço.** O dado é do espaço, e apagar os gastos de quem saiu
  mudaria os totais de todos os meses passados. O nome de quem saiu continua aparecendo neles,
  marcado como ex-membro.
- Quem sai perde o acesso na hora, inclusive ao que ele mesmo lançou, e o aparelho dele apaga a
  cópia local daquele espaço na sincronização seguinte.
- O último dono não sai: transfere a posse ou exclui o espaço.

Como ficou (2026-12-21):

- Passar a posse troca os papéis: quem era dono vira membro. Há sempre um dono só. Os convites
  em aberto são cancelados: o antigo dono conhece os códigos.
- Sair e remover são a mesma rota (`DELETE /spaces/:id/members/:userId`); o próprio usuário
  sai, o dono remove outro.
- Para quem saiu, qualquer rota do espaço responde 404, igual a um espaço alheio (ADR 0002).
  O cliente que recebe 404 na sincronização de um espaço conhecido relê a lista de espaços, e
  a cópia local do que não está mais nela é apagada. Espaço que continua na lista fica na tela
  com o aviso de falha, sem recarregar sozinho.
- Membro que saiu continua na lista do espaço como inativo: os lançamentos dele aparecem como
  "Ex-membro" e ele deixa de ser oferecido em "quem gastou" e nos filtros.
- A pessoa abre um espaço por vez; a escolha fica guardada no aparelho (na web, só até
  recarregar a página).
- **Em aberto**: uma pessoa pode ficar sem espaço nenhum (passa a posse do espaço pessoal e
  sai). Hoje o cliente mostra a tela de falha. Bloquear a saída do último espaço ou criar outro
  na hora é decisão do dono.

**Exclusão**

- **Excluir um espaço** apaga de verdade todo o dado dele. Só o dono, com a senha de novo.
- **Excluir a conta** exige a senha de novo e, na mesma transação: apaga os espaços em que a
  pessoa é o único membro, encerra a participação nos demais (sendo dona, a posse passa ao
  membro mais antigo), revoga as sessões e apaga os dados pessoais. Nos espaços que continuam, o
  nome dela vira "Ex-membro".
- Dado financeiro não tem dever de guarda: a exclusão é **física**, e a tela diz isso.

Como ficou (2026-12-23):

- `DELETE /spaces/:id` e `DELETE /auth/me`, com a senha no corpo e limite de tentativas por IP e
  por conta. Senha errada responde 403: 401 faria o cliente encerrar a sessão.
- **Toda conta tem um espaço.** `GET /spaces` cria um pessoal, vazio, para quem ficou sem nenhum: por
  excluir o último, por sair, por ser removido ou porque o dono excluiu o espaço dividido.
- A participação (`space_members`) não aponta mais para `users`: nos espaços que continuam, a
  linha encerrada sobrevive só com o identificador, que mantém "quem gastou" separado de "todos".
  Gastos e entradas passam a apontar para a participação. A API devolve "Ex-membro" no nome.
- Espaço em que só restariam pessoas que já saíram também é apagado.
- As cópias de segurança guardam o dado por até 35 dias (ADR 0011); a política de privacidade diz.

## Consequências

- Sair de um espaço compartilhado não leva os dados junto. Exportar antes de sair é uma
  funcionalidade futura, não desta ADR.
- O índice único do e-mail não precisa ser parcial: conta excluída não deixa linha.
- A página pública de exclusão de conta (exigência do Google) é `/excluir-conta` (ADR 0010).
- Restaurar um backup traz de volta quem se excluiu depois dele: não há registro de exclusões.
  O que fazer está no `docs/runbooks/backup.md`.
