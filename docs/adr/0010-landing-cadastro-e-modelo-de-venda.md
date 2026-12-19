# ADR 0010 — Landing, cadastro e modelo de venda

- **Status**: aceita (2026-12-19), a implementar
- **Relacionadas**: 0001 (web), 0003 (cadastro), 0004 (exclusão de conta)

## Contexto

O Dunari é uma plataforma pública: precisa de landing e de cadastro. O dono pensa em vender o
app nas lojas por um preço baixo (cerca de R$ 5) e, no futuro, em uma IA paga que ajude a
entender os gastos. Nada disso está decidido, e a decisão tem prazo: ela precisa existir antes
da primeira publicação nas lojas.

## Decisão

**Landing**

- Mora no pacote `web`, na rota `/`, para quem não tem sessão. Qualquer outro endereço sem
  sessão é o login.
- É **pré-renderizada em HTML no build**: buscador e prévia de link leem o conteúdo sem
  executar script. Continua sem servidor Node em produção.
- Carregada à parte do app logado, para quem só quer entrar não baixar a landing.

**Cadastro**

- Rotas `/cadastro` e `/entrar` na web e telas equivalentes no app, sobre o mesmo hook do
  `core`. Cadastrar já entra.
- Links de e-mail (confirmar, redefinir senha, convite) abrem na web.

**Páginas legais**

- Privacidade, termos e exclusão de conta são HTML estático em `legal/`, servidos em URL
  pública pelo mesmo host. As lojas exigem as três.
- Mudou o que o app coleta, a política e os formulários das lojas mudam no mesmo commit.

**Venda**

- A API nasce com a porta **`Entitlements`**, que responde o que uma conta pode usar. Na
  primeira versão ela libera tudo. Cobrar depois é trocar a implementação, não abrir as telas.
- O modelo fica em aberto, com três caminhos:

| Caminho | Como funciona | Problema |
| --- | --- | --- |
| A. App pago na loja | Paga-se para baixar | A web usa a mesma conta sem ter pago; não há como exigir a compra na web sem validar recibo |
| B. App gratuito + compra única dentro do app | A compra é validada pelo servidor e libera a conta, inclusive na web | Mais trabalho: compra dentro do app nas duas lojas e validação de recibo |
| C. Tudo gratuito agora, IA por assinatura depois | Sem cobrança na primeira versão | Sem receita no início |

Recomendação: **C agora, com a porta pronta para B**.

## Em aberto

- Qual dos três caminhos, e o preço.
- **Restrição do Google Play**: app publicado como gratuito não pode virar pago depois; o
  contrário pode. Se o caminho A for uma possibilidade real, a decisão vem antes da primeira
  publicação.
- A web é gratuita para sempre, ou acompanha o que for cobrado no app?

## Consequências

- Uma compra feita na loja precisa valer para a conta, não para o aparelho; isso exige
  validação de recibo no servidor em qualquer caminho pago.
- Venda dentro do app passa pela loja, que fica com a comissão dela.
- A IA, quando existir, é a primeira coisa que a porta `Entitlements` restringe.
