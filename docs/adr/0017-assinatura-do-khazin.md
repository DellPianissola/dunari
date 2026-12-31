# ADR 0017 — Assinatura do Khazin: mensal e anual, pelo Asaas

- **Status**: aceita (2026-12-29). API, web e app feitos; conta, chave e webhook do Asaas
  criados e chaves no servidor em 2026-12-30; falta o deploy e revisar o texto legal
- **Relacionadas**: 0010 (modelo de venda e a porta `Entitlements`), 0016 (o Khazin, que é o que
  se vende), 0003 (sessão que as rotas exigem), 0005 (preço em centavos)

## Contexto

O Khazin custa dinheiro ao dono a cada conversa (ADR 0016), e a decisão de produto é que só quem
paga fala com ele. Todo o resto do Dunari segue gratuito. O dono já resolveu o mesmo problema
no Citria e pediu a mesma solução aqui: o desenho abaixo é o do Citria, trocando o plano único
por dois ciclos.

## Decisão

**O que se vende**

- Dois planos, com o mesmo direito e ciclos diferentes: `MONTHLY`, R$ 5,90 por mês, e `YEARLY`,
  R$ 49,90 por ano. Sem linha em `subscriptions` a conta está no `FREE`.
- Planos, preços, ciclos e caminhos de volta do checkout moram em `shared/plans.json`; a API e o
  `core` se verificam contra ele.
- O direito `assistant` vale para quem tem um plano pago em vigor. A liberação à mão
  (`users.assistant_access`) continua valendo, para o dono dar acesso sem cobrar. Nessa conta,
  sem plano pago, `GET /subscription` responde `courtesy: true` e a tela mostra "Passe livre",
  sem oferta de plano.

**Como se paga**

- Provedor: Asaas, checkout hospedado, só cartão de crédito, cobrança recorrente. O cartão
  nunca passa pelo Dunari. O Asaas aceita CPF, então não depende de empresa aberta.
- A API fala com o Asaas pela porta `PaymentGateway`. Sem `ASAAS_API_KEY` entra um provedor
  vazio e o checkout responde 409: o resto do Dunari sobe igual.
- `POST /subscription/checkout` abre o checkout e guarda quem o abriu em
  `subscription_checkouts`. Quem já tem assinatura renovando recebe 409.
- Quem assina de novo dentro de um período já pago só é cobrado no fim dele.

**Como o plano muda**

- Só o aviso do Asaas muda o plano: `POST /subscription/webhooks/asaas`, pública, com o segredo
  `ASAAS_WEBHOOK_TOKEN` no cabeçalho `asaas-access-token`, comparado em tempo constante.
- Cada aviso vale uma vez: o id entra em `payment_events` na mesma transação que muda a
  assinatura, sob trava por conta. Aviso desconhecido responde 200 e não muda nada.
- Pagamento confirmado estende `paid_through` por um ciclo. Cobrança vencida, estorno ou
  contestação tiram o plano na hora. Assinatura encerrada no Asaas vale até `paid_through`.
- A regra é pura, em `subscriptions/domain/billing.ts`.

**Cancelar e excluir**

- `DELETE /subscription` cancela primeiro no Asaas e só então marca o fim: o plano vale até o
  fim do período pago. Se o Asaas falhar, nada muda e dá para tentar de novo.
- Conta com assinatura renovando não é excluída: 409 pedindo o cancelamento antes.
- Checkout aberto não impede a exclusão. A linha em `subscription_checkouts` fica sem dono
  (`ON DELETE SET NULL`), e o pagamento que chegar depois cancela a assinatura no Asaas.
- O checkout tem limite de requisições por endereço, o mesmo das rotas de entrada. Falha do
  Asaas no checkout ou no cancelamento responde 503 com mensagem em pt-BR.

**Onde se vende**

- Só na web. O app mostra o plano e como ele renova, sem preço nem botão: venda dentro do app
  passaria pela loja (ADR 0010). Quem não assina vê o Khazin no app: ele abre o que a assinatura
  traz e o endereço do site em texto, sem link. A
  [política de pagamentos do Google Play](https://support.google.com/googleplay/android-developer/answer/10281818)
  proíbe link ou botão para pagamento fora da loja e aceita o texto num app que só consome.
- O checkout abre em outra aba, aberta no próprio clique. A tela de assinatura pergunta à API
  até o plano mudar, e a aba que volta do checkout se fecha sozinha.

## Alternativas descartadas

| Alternativa                          | Por que não                                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------------------------- |
| Compra dentro do app pelas lojas     | Comissão da loja, validação de recibo nas duas e a web ficaria sem como vender                |
| Cartão digitado no Dunari            | Traria o dado do cartão para dentro do servidor                                               |
| Liberar o plano na volta do checkout | A volta é um endereço que qualquer um abre; só o aviso assinado do provedor prova o pagamento |
| Um plano só, mensal                  | O dono pediu os dois; o anual reduz o cancelamento e a taxa por cobrança                      |

## Consequências

- O Dunari deixa de ser "tudo gratuito": termos de uso e política de privacidade mudam no mesmo
  commit e o dono os revisa antes de ligar a chave.
- O Asaas recusa endereço de volta em `localhost`: checkout de verdade só com `WEB_PUBLIC_URL`
  público.
- O aviso do Asaas precisa alcançar a API: o webhook é cadastrado no painel do Asaas
  ([deploy.md](../runbooks/deploy.md)).
- Mudar preço é mudar `shared/plans.json` e as duas constantes; quem já assina segue no preço
  antigo até o dono tratar isso no Asaas.

## Em aberto

- Reembolso a pedido e direito de arrependimento em 7 dias: hoje o dono faz pelo painel do
  Asaas, e o estorno derruba o plano sozinho.
- Nota fiscal, quando houver empresa.
