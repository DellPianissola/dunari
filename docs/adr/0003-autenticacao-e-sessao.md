# ADR 0003 — Autenticação e sessão

- **Status**: aceita (2026-12-19). Implementada; confirmação de e-mail e recuperação de senha
  feitas em 2026-12-21, a validar; remetente SMTP em 2026-12-23, sem provedor escolhido
- **Relacionadas**: 0002 (o usuário autenticado alimenta o RLS), 0006 (o app abre sem rede)

## Contexto

O cadastro é aberto e acontece na web e no app. A mesma conta entra nos dois. O app precisa
abrir sem conexão, e a web não pode guardar credencial onde um script alcance.

## Decisão

- **Cadastro**: nome, e-mail e senha. Nada além disso é pedido para criar a conta.
- **Senha**: argon2id. A política de composição mora em `shared/password-policy.json`, lida pelo
  backend (autoridade) e pelo formulário (checklist ao vivo). Sem campo "confirme a senha": o
  formulário tem botão de revelar.
- **Tokens**: access JWT curto, só em memória; refresh token opaco, guardado como hash, com
  **rotação a cada uso** e revogação. Reuso de refresh já rotacionado revoga a sessão.
- **Duas entregas de sessão**, escolhidas no login (`session: 'body' | 'cookie'`):
  - app: refresh no corpo, guardado no `expo-secure-store`;
  - web: refresh em cookie `httpOnly`, `Secure`, `SameSite=Lax`, `Path=/api/auth`. Nunca
    `localStorage`.
- **Refresh single-flight** no `core`: uma renovação por vez no processo e, na web, entre abas
  (Web Locks). Sem isso a rotação de uso único transforma duas renovações simultâneas em logout.
- **O guard confere a sessão no banco a cada requisição**: sessão viva e conta não excluída.
  Sair e trocar a senha derrubam o access token na hora.
- **Só 401 encerra a sessão no cliente.** Falha de rede, timeout e 5xx mantêm o token: o app
  abre sem conexão com o usuário guardado e confere a sessão quando a rede volta.
- **E-mail**: confirmação que não bloqueia o uso e recuperação de senha, por SMTP atrás da porta
  `MailSender`. O token viaja no fragmento do link. `forgot` responde sempre igual e no mesmo
  tempo mínimo.
- **Rate limiting** por IP e por conta em login, cadastro, recuperação e reenvio.
- **Sair** encerra a sessão no servidor e apaga, no aparelho, tokens, base local e fila de
  escrita (ADR 0006).

Fora da primeira versão: login social, segundo fator, entrar por código.

## Consequências

- Uma consulta de sessão por requisição. Aceito pelo mesmo motivo do Citria: sem ela, sessão
  encerrada continua lendo e escrevendo até o access token vencer.
- Login social adiado significa que a Apple não exige "Sign in with Apple".
- Criar conta e entrar pela primeira vez exigem rede; o offline vale dali em diante.

## Atualização (2026-12-20)

- O cookie usa `Path=/api/auth`, não `/auth/refresh`: sair também precisa lê-lo para encerrar a
  sessão no servidor.
- A sessão tem **prazo absoluto** (`SESSION_MAX_DAYS`): a renovação estende o refresh só até
  esse teto. Sem ele, um refresh roubado renovaria para sempre.
- Perder a corrida da rotação conta como reuso e revoga a sessão.
- O limite por conta usa o e-mail normalizado como chave, em login e cadastro
  (`AUTH_ACCOUNT_THROTTLE_LIMIT`), ao lado do limite por IP.

## Atualização (2026-12-20): abrir sem rede

- O app guarda o usuário (id, nome, e-mail) na base cifrada do aparelho (ADR 0006) ao entrar e a
  cada abertura conferida. Na abertura seguinte entra com ele na hora, sem esperar a rede, e
  confere a sessão em segundo plano.
- 401 apaga o usuário guardado e mantém a base: a mesma conta entra de novo e a fila continua.
  Sair apaga tudo.
- Quem nunca abriu com rede neste aparelho continua parando em "sem conexão". A web não guarda
  nada e não abre sem rede.

## Como ficou o e-mail (2026-12-21)

- Rotas públicas, todas com limite de tentativas: `POST /auth/email/confirm`,
  `POST /auth/email/resend`, `POST /auth/password/forgot` e `POST /auth/password/reset`.
  `resend` e `forgot` respondem 202 igual para qualquer endereço, depois de um tempo mínimo
  (`AUTH_MIN_RESPONSE_MS`).
- O token é opaco, guardado só como hash (tabela `account_tokens`), de uso único: usar apaga a
  linha, e pedir outro invalida os anteriores do mesmo tipo. Validade em
  `EMAIL_CONFIRM_TTL_HOURS` e `PASSWORD_RESET_TTL_MINUTES`.
- Os links abrem na web (ADR 0010), em `/confirmar-email` e `/redefinir-senha`, com o token no
  fragmento (`shared/account-links.json`). A base vem de `WEB_PUBLIC_URL`.
- Redefinir a senha encerra todas as sessões da conta. Senha fraca não gasta o token.
- `register`, `login` e `me` devolvem `emailVerified`. Conta sem confirmar usa tudo; o cliente
  só lembra de confirmar.
- A resposta não espera o envio: o tempo dele revelaria se a conta existe. Falha no envio não
  derruba o cadastro e é registrada só com o código do erro, sem endereço, nome nem token. Um
  envio em andamento quando a API reinicia se perde; a pessoa pede outro.
- **Remetente**: `MAIL_TRANSPORT=memory` em dev e nos testes; com `NODE_ENV=production` a API se
  recusa a subir com ele. `MAIL_TRANSPORT=smtp` (2026-12-23) envia por qualquer provedor com
  usuário e senha (`SMTP_*`, `MAIL_FROM`), sempre com TLS: sem ele o envio falha em vez de ir
  aberto. Usa `nodemailer`, que não traz dependências. Em produção, Resend (2026-12-24).
- **Aparência** (2026-12-24): todo e-mail sai de `backend/src/mail/layout.ts`, em HTML e em texto
  puro. A imagem do topo é servida pela própria web (`/mail/header.png`), sem rastreamento; com
  imagens bloqueadas aparece o nome Dunari. O nome do arquivo é fixo: e-mail enviado aponta para ele.
- No cliente: a web tem `/recuperar-senha` (pedir o link), `/confirmar-email` e
  `/redefinir-senha`, as três abertas com ou sem sessão; o token é lido do fragmento e apagado
  do endereço em seguida. O app pede o link em "Esqueci minha senha" e não trata link nenhum.
- Conta sem confirmar vê um aviso discreto com "Reenviar e-mail", na web e no app. O aviso some
  onde a confirmação aconteceu; nos outros aparelhos, na próxima abertura.

**Em aberto**

- Como ler o link em dev: o remetente de memória não mostra a mensagem fora da suíte.
- Redefinir a senha deve também confirmar o e-mail? Hoje não confirma.

## Atualização (2026-12-24): conta de teste das lojas

- O revisor da Play e da App Store precisa entrar sem ler e-mail nenhum. O entrypoint de produção
  roda `dist/sample-data/seed-review-account.cli.js`, ligado por `REVIEW_EMAIL` e
  `REVIEW_PASSWORD`. Falhar não derruba a API.
- O login é fixo e público, em `compose.prod.yaml` (2026-12-25, a pedido do dono): a conta só alcança
  o próprio espaço de exemplo e não troca de senha. O risco aceito é alguém mexer nela ou excluí-la.
- A conta nasce confirmada e com um espaço de exemplo: gastos e entradas do ano corrente e do
  seguinte, aportes da meta e do objetivo só até o mês da criação. O exemplo entra uma vez só: o que
  o revisor mudar fica.
- `users.review_account` marca a conta, e só esse comando liga a marca. Ele recusa o e-mail de uma
  conta sem ela, então um erro de digitação nunca troca a senha de uma pessoa.
- A senha segue a configuração: mudou, troca e encerra as sessões. Com as variáveis vazias, ou com outro
  e-mail, a conta antiga é excluída.
- Conta marcada não recebe e-mail, nem o de recuperar a senha: o endereço pode não existir, e a
  devolução pesaria na reputação do domínio.
- O comando usa o usuário restrito da API, sob as mesmas regras de linha, e a senha sai do ambiente
  antes de a API subir.

## Atualização (2026-12-24): e-mail sem o nome

- Nenhum e-mail leva o nome da conta. Qualquer um cadastra o endereço de outra pessoa e escreve um
  link no nome; o Dunari enviaria o golpe pelo próprio domínio.
