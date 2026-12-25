# Publicar nas lojas

Estado em 2026-12-25: **nada publicado**. No Google Play, o app está criado como **pago**, com nada
enviado para revisão. Faltam o login de teste, o público-alvo (18+), a segurança dos dados (em
rascunho), as capturas de tela, a conta do comerciante e o preço. O build Android 1.1.0 (código 3)
saiu da `main`. Na App Store, nada começou. Contas, termos e formulários são do dono.

## Antes

- Produção no ar com domínio, e-mail e backup ([deploy.md](deploy.md), [backup.md](backup.md)).
- Modelo de venda: pago para baixar (ADR 0010). **No Google Play, app publicado como gratuito nunca vira
  pago**; dá para cobrar dentro dele depois.
- Traçado da marca aprovado (ADR 0009): os ícones em `mobile/assets/` saíram dele.
- App conferido num aparelho Android e num iPhone, inclusive exclusão de conta.
- Contas: Apple Developer Program (anual), Google Play Console (taxa única) e Expo. Conta pessoal
  nova no Google Play exige teste fechado antes da produção; conferir a regra atual no Console.

## Configurar o EAS

1. Em `mobile/`, `npx eas-cli@28 login`. O projeto `@dellpianissola/dunari` já existe e está ligado
   em `app.config.ts`.
2. Nos ambientes `preview` e `production` do projeto no Expo:

   | Variável | Valor |
   | --- | --- |
   | `EXPO_PUBLIC_API_URL` | `https://<domínio>/api` |
   | `EXPO_PUBLIC_WEB_URL` | `https://<domínio>` |

   O build desses perfis falha se faltar uma delas ou se não for `https://`. São embutidas no app:
   trocar de domínio exige build novo.
3. O primeiro build de cada plataforma é feito à mão, para criar as credenciais:

   ```bash
   npx eas-cli@28 build --profile production --platform android
   npx eas-cli@28 build --profile production --platform ios
   ```

4. O primeiro envio ao Google Play também é manual, pelo Console. Depois, `eas credentials` guarda
   a chave de serviço do Google e a chave da App Store Connect.
5. No GitHub, o segredo `EXPO_TOKEN`.

Daí em diante: Actions → **App release** → `production`, na `main`. Com `submit`, o build vai para o
TestFlight e para a faixa interna do Google Play, como rascunho. Promover para o público é sempre
manual.

## Formulários

Têm de dizer o mesmo que `legal/privacidade.html`. Mudou a coleta, mudam os três no mesmo dia.

| Pergunta | Resposta |
| --- | --- |
| Dados coletados | Nome, e-mail, ID de usuário, informações financeiras digitadas pela pessoa |
| Finalidade | Funcionamento do app e gestão da conta |
| Ligados à identidade | Sim |
| Usados para rastrear | Não |
| Compartilhados com terceiros | Não (fornecedores que processam em nosso nome não contam) |
| Cifrados em trânsito | Sim |
| Dá para pedir a exclusão | Sim, dentro do app e em `https://<domínio>/excluir-conta` |
| Política de privacidade | `https://<domínio>/privacidade` |
| Recursos financeiros (Google) | Organização de finanças pessoais; sem empréstimo, pagamento ou investimento |
| Anúncios | Não |
| Criptografia (Apple) | Só a isenta; já declarado no `app.config.ts` |

As duas lojas pedem uma **conta de teste** para a revisão. O deploy cria (ADR 0003), com
lançamentos inventados. O e-mail e a senha são fixos e públicos, em `compose.prod.yaml`
(`REVIEW_EMAIL` e `REVIEW_PASSWORD`); quem definir as duas no `.env` da VPS usa outros.

O endereço não precisa existir: nenhum e-mail é enviado para ele. Depois de `bash ./start.sh prod`,
a última linha
`[review-account]` diz `created`, `password-changed` ou `unchanged`; se a conta não ficou pronta, sai
um `WARNING` com o motivo. São esses dois valores que vão em Detalhes do login.

**Trocar o e-mail, ou deixar as duas variáveis vazias no `.env`, exclui a conta** no próximo deploy.

Como o login é público, qualquer pessoa pode mexer nos lançamentos ou excluir a conta: confira se ela
entra antes de enviar para revisão. Se tiver sido excluída, um deploy a recria.

## Ficha

- **Nome**: Dunari
- **Subtítulo** (30): Gastos, entradas e metas
- **Descrição curta** (80): Controle os gastos do mês e do ano, sozinho ou com quem divide as contas.
- **Categoria**: Finanças
- **Descrição**:

  > Veja para onde foi o dinheiro do mês.
  >
  > Lance o gasto uma vez: o aluguel volta sozinho todo mês e a compra parcelada ocupa só os meses
  > que faltam. A visão anual mostra os doze meses lado a lado, com o que ainda vem.
  >
  > • Gastos à vista, parcelados e recorrentes
  > • Metas do mês e objetivos com aportes
  > • Espaço dividido, com quem gastou em cada lançamento
  > • Funciona sem internet e sincroniza depois
  > • Tema claro e escuro
  > • Sem anúncios e sem rastreadores
  >
  > O Dunari não se conecta ao seu banco e não movimenta dinheiro.

- **Ícone e banner**: `mobile/store/icon.png` (512 × 512) e `mobile/store/feature.png` (1024 × 500).
- **Capturas de tela**: faltam. Tirar de um aparelho com a conta de teste, nunca com dado real.
