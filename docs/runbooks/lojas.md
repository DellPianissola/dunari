# Publicar nas lojas

Estado em 2026-12-23: **nada publicado**. Os perfis de build, os ícones e o workflow estão prontos;
nenhum build de loja foi gerado. Contas, termos e formulários são do dono.

## Antes

- Produção no ar com domínio, e-mail e backup ([deploy.md](deploy.md), [backup.md](backup.md)).
- Modelo de venda decidido (ADR 0010). **No Google Play, app publicado como gratuito nunca vira
  pago**; dá para cobrar dentro dele depois.
- Traçado da marca aprovado (ADR 0009): os ícones em `mobile/assets/` saíram dele.
- App conferido num aparelho Android e num iPhone, inclusive exclusão de conta.
- Contas: Apple Developer Program (anual), Google Play Console (taxa única) e Expo. Conta pessoal
  nova no Google Play exige teste fechado antes da produção; conferir a regra atual no Console.

## Configurar o EAS

1. Em `mobile/`, `npx eas-cli@28 login` e `npx eas-cli@28 init`. O `init` mostra o `projectId`, que
   entra em `extra.eas.projectId` no `app.config.ts`.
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

As duas lojas pedem uma **conta de teste** para a revisão: criar em produção, com lançamentos
inventados.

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

- **Capturas de tela**: faltam. Tirar de um aparelho com a conta de teste, nunca com dado real.
