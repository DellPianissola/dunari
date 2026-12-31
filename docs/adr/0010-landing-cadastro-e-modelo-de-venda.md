# ADR 0010 — Landing, cadastro e modelo de venda

- **Status**: aceita (2026-12-19). Landing, páginas legais e `Entitlements` implementadas em
  2026-12-23, a validar; tudo gratuito desde 2026-12-26, IA por assinatura depois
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

**Escolhido em 2026-12-24: A, app pago para baixar.** Criado assim no Google Play. De pago para
gratuito ainda dá para voltar; o contrário, nunca. A web segue gratuita, com o problema descrito na
tabela.

**Revisto em 2026-12-26: C, tudo gratuito agora, IA por assinatura depois.** O dono não vai investir
em divulgação, e pagar antes de testar fecharia a busca da loja e o boca a boca. No Google Play o
app passou a gratuito nesse dia.

**Tom, no mesmo dia**: a landing, a entrada e a ficha da loja dizem "sozinho ou em família", e que
ninguém fica devendo a ninguém: não há acerto de contas entre membros. Dentro do app o nome segue
"espaço" (ADR 0008).

## Como ficou (2026-12-23)

- O build da web gera cinco páginas: a landing (`/`), as três legais (`/privacidade`, `/termos`,
  `/excluir-conta`) e a casca do app, que o nginx entrega em qualquer outro endereço. A landing e
  as legais são componentes React renderizados em HTML por um plugin do Vite, em dev e no build.
- A landing é uma **travessia pelas dunas**: a rolagem leva a câmera para o lado, para baixo da
  areia e de volta à superfície, até a paisagem virar a marca. Um viajante de manto
  atravessa o cenário e um verme da areia faz o papel da parcela, que anda por baixo e reaparece.
- O **dia passa com a rolagem**: no tema claro, manhã, tarde, pôr do sol e noite. O sol começa no alto e
  só desce; a lua nasce depois que ele se põe. No tema escuro é uma noite só, com a lua descendo.
- O verme **só vira fora da tela**. À vista, quem volta o vê dar ré; fora dela, ele passa a acompanhar
  o sentido do viajante.
- A paisagem conta a história e não carrega dado. Os números ficam em cartões de HTML com a cara do
  app (o mês, as parcelas, o ano, os gastos da casa), um por parada, ao lado do texto.
- O texto continua em HTML e na ordem de leitura; a paisagem é um canvas desenhado por
  `web/src/landing/journey/`, com as cores de `brand/` e sem biblioteca (cerca de 13 KB
  comprimidos, com as cores e a marca). Rolagem, setas do teclado, roda lateral, dedo para o lado e
  os links do topo levam a qualquer parte.
- Quem pede menos movimento vê as mesmas cenas como quadros parados, uma por seção. Sem script,
  sobra a página comum, com todo o texto.
- O tema segue o aparelho, e o botão no topo troca entre claro e escuro. A escolha vale também para
  as páginas legais e para o app, que leem a mesma chave.
- Os valores e os nomes da landing são inventados, e cada cartão diz isso.
- Antes de qualquer desenho, um script curto vê se há sessão. O cookie de sessão é `httpOnly` e não
  dá para lê-lo; o app deixa a marca `dunari.session` no `localStorage`, sem dado pessoal, e com
  ela `/` abre o app direto. Sem a marca, quem tem sessão vê a landing e entra por "Entrar", sem
  digitar a senha de novo.
- O texto legal mora em `legal/`. O responsável e o contato vêm de `LEGAL_CONTROLLER_NAME` e
  `LEGAL_CONTACT_EMAIL`; o `./start.sh prod` recusa subir sem eles.
- **O texto legal é um rascunho fiel ao que o código faz, sem revisão jurídica.** O dono precisa
  revisar antes de abrir.
- A porta `Entitlements` guarda a escrita de lançamentos (`RequiresEntitlement('ledger')`). A
  implementação em uso é o caminho C: tudo liberado.

## Em aberto

- O que a IA faz e quanto custa, quando existir.

## Consequências

- No Google Play, app publicado como gratuito não vira pago depois: cobrar no futuro é só por compra
  ou assinatura dentro do app.
- Uma compra feita na loja precisa valer para a conta, não para o aparelho; isso exige
  validação de recibo no servidor quando a IA for cobrada.
- Venda dentro do app passa pela loja, que fica com a comissão dela.
- A IA, quando existir, é a primeira coisa que a porta `Entitlements` restringe.

## Atualização (2026-12-29): a IA passou a ser cobrada

O "IA por assinatura depois" chegou: o Khazin é vendido por assinatura mensal ou anual, só na web,
pelo Asaas ([ADR 0017](0017-assinatura-do-khazin.md)). A pergunta em aberto sobre o que a IA faz e
quanto custa está respondida lá e na 0016. O app segue gratuito na loja e não vende nada.
