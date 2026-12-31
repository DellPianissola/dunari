# Publicar nas lojas

Estado em 2026-12-26: **nada público**. No Google Play, o app é **gratuito** desde 2026-12-26, e a
1.1.0 (código 3), que saiu da `main`, está no teste interno. Nada foi enviado para revisão. As
declarações e os textos e imagens da página estão salvos. Faltam o teste fechado e a declaração do
status de comerciante, que o Google exige de toda conta até fevereiro de 2027, sob pena de remover os
apps. Na App Store, nada começou. Contas, termos e formulários são do dono.

## Antes

- Produção no ar com domínio, e-mail e backup ([deploy.md](deploy.md), [backup.md](backup.md)).
- Modelo de venda: gratuito (ADR 0010). **No Google Play, app publicado como gratuito nunca vira
  pago**; dá para cobrar dentro dele depois.
- Traçado da marca aprovado (ADR 0009): os ícones em `mobile/assets/` saíram dele.
- App conferido num aparelho Android e num iPhone, inclusive exclusão de conta.
- Contas: Apple Developer Program (anual), Google Play Console (taxa única) e Expo.
- Teste fechado no Google Play, exigido antes da produção: 12 pessoas inscritas por 14 dias seguidos
  ([regra](https://support.google.com/googleplay/android-developer/answer/14151465)). O teste interno
  não conta para as 12. Quem está no interno sai dele antes de entrar no fechado
  ([regra](https://support.google.com/googleplay/android-developer/answer/9845334)).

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

4. No projeto no Expo, em **Credentials**, as chaves das lojas:
   - Google: **feita**. É a mesma do Citria (`citria-play-publisher`), com acesso no Dunari só a
     rascunho e faixas de teste.
   - App Store Connect: **falta**.
5. No GitHub, o segredo `EXPO_TOKEN`: **feito**.

A 1.1.0 subiu à mão; a 1.2.0 (código 4) foi a primeira enviada pelo workflow, em 2026-12-25.

Daí em diante, **todo merge na `main`, depois do deploy, pergunta ao EAS o que a versão de
`mobile/package.json` ainda precisa**:

| No EAS | O que o workflow faz |
| --- | --- |
| Nenhum build dessa versão | Gera o pacote do Android, espera terminar e envia |
| Build em andamento | Nada; o próximo merge envia |
| Build pronto e não enviado | Envia esse build |
| Build pronto e enviado | Nada |

O envio lança direto no teste fechado do Google Play (faixa `alpha`, a mesma do Citria), sem rascunho, em até três tentativas; se não
chegar, o job falha. Antes de gerar ou enviar, o workflow confere que a API em produção é a do commit,
pela variável `WEB_PUBLIC_URL` do repositório ([deploy.md](deploy.md)); sem ela, só avisa. À mão, em
Actions → **App release**, dá para gerar também o do iPhone ou um `preview`. Promover para o público é
sempre manual.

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
- **Descrição curta** (80): Controle os gastos do mês e do ano, sozinho ou em família.
- **Categoria**: Finanças
- **Descrição**:

  > Veja para onde foi o dinheiro do mês.
  >
  > Lance o gasto uma vez: o aluguel volta sozinho todo mês e a compra parcelada ocupa só os meses
  > que faltam. A visão anual mostra os doze meses lado a lado, com o que ainda vem.
  >
  > • Gastos à vista, parcelados e recorrentes
  > • Metas do mês e objetivos com aportes
  > • Espaço para a família, com quem gastou em cada lançamento
  > • Funciona sem internet e sincroniza depois
  > • Tema claro e escuro
  > • Sem anúncios e sem rastreadores
  >
  > O Dunari não se conecta ao seu banco e não movimenta dinheiro.

- **Ícone e banner**: `mobile/store/icon.png` (512 × 512) e `mobile/store/feature.png` (1024 × 500).
- **Capturas de tela**: `mobile/store/phone-1.png` a `phone-6.png` (1080 × 1920), do app 1.1.0 com os
  dados de exemplo; nunca usar dado real. A 2 e a 6 foram refeitas depois do envio: falta trocá-las no
  Console.
- **Refazer as capturas**: numa cópia do repositório, instalar `react-native-web`, tirar o
  `expo-secure-store` e a base local de `mobile/src/runtime.ts` e rodar `npx expo export --platform web`.
  Servir `mobile/dist` com uma API falsa que devolve o `sampleLedger` do backend, e capturar no Edge sem
  janela em 405 × 720 com escala 8/3.
