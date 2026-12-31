# Plano de construção

Ordem das entregas. Cada fase termina com algo que roda no Docker e passa nos testes. As
decisões estão nas [ADRs](adr/README.md); este arquivo só diz a ordem.

## Fase 0 — Fundação

Feita em 2026-12-19, menos a logo em vetor. As imagens de produção foram construídas e
subidas em 2026-12-19. Falta conferir: o app num development build e o CI rodando no GitHub.
Os perfis de loja entraram na Fase 5.

- Monorepo, `brand/` com os tokens dos dois temas, `shared/`, `packages/contracts`,
  `packages/core` (ADR 0001, 0009).
- Compose de dev e de produção, entrypoints, dois papéis no banco (ADR 0011).
- Hooks de git, prettier, ESLint por pacote e CI.
- CD ligado em 2026-12-25 pela variável `DEPLOY_ENABLED` (`docs/runbooks/deploy.md`); falta o primeiro
  deploy por ele.
- Logo em vetor (pendência da ADR 0009).

## Fase 1 — Conta e espaço

Feita em 2026-12-19; o e-mail entrou em 2026-12-21. Falta conferir o app num aparelho.

- Cadastro, login, refresh com rotação e reuso que encerra a sessão, cookie `httpOnly` na web,
  limite de tentativas (ADR 0003).
- Espaço pessoal criado no cadastro, RLS nas tabelas de espaço e teste de matriz (ADR 0002).
- Casca da web e do app: tema claro e escuro, navegação, login e cadastro.
- Confirmação de e-mail e recuperação de senha pela porta `MailSender` (ADR 0003). Feito em
  2026-12-21, sem conferir no navegador nem num aparelho.
- O remetente de produção entrou na Fase 5.

## Fase 2 — Núcleo financeiro, já offline

Feita em parte em 2026-12-19.

- Regras puras no `core`, com teste: parcelas, recorrência, totais do mês e do ano (ADR 0005).
- As duas rotas de mudanças, fila de saída e base em memória no `core` (ADR 0006).
- Categorias com o conjunto padrão de dez (ADR 0007).
- Telas na web e no app: Visão mensal, Lançamentos, Visão anual, gasto e entrada.
- Base e fila persistidas no aparelho, cifradas (porta `LocalStore`); operação vencida é
  descartada com aviso (ADR 0006). Feito em 2026-12-20, sem conferir num aparelho.
- O app abre sem rede com o usuário e o espaço guardados (ADR 0003 e 0006). Feito em
  2026-12-20, sem conferir num aparelho.
- Filtros na web e no app, valendo para as três telas: nome, pagamento, categoria e pessoa
  (ADR 0005). No app, feito em 2026-12-20, sem conferir num aparelho.

## Fase 3 — Mais de uma pessoa

Feita em parte em 2026-12-21, sem conferir no navegador nem num aparelho.

- Convite, resgate, troca de espaço, saída, remoção de membro e troca de dono (ADR 0004).
- "Quem gastou" por membro e filtro por pessoa; quem saiu vira "Ex-membro".
- Link do convite para a web (ADR 0004). Feito em 2026-12-26.
- **Falta**: canal SSE por espaço (ADR 0006).

## Fase 4 — Metas e horizonte

Adiantada em parte em 2026-12-20, a pedido do dono.

- Metas do mês, com valor fixo e parte das entradas (ADR 0008).
  Feito na web, conferido no navegador. No app, feito em 2026-12-21, sem conferir num
  aparelho.
- Lançar vários gastos de uma vez e importar a planilha `.xlsx` (ADR 0012). Feito na web; a
  importação foi conferida no navegador até a revisão, sem gravar. O lote no app foi feito em
  2026-12-21, sem conferir num aparelho; a importação fica só na web.
- Planilha modelo para baixar na importação (ADR 0012). Feito em 2026-12-26.
- Limite de gasto por categoria, fixo ou em parte das entradas, com vigência, na Visão mensal
  e em Lançamentos (ADR 0013). Feito na web e no app em 2026-12-26; na web, conferido no
  navegador; falta num aparelho.
- Pago com: conta ou cartão no gasto, com dono e dia de fechamento, criados na hora pelo
  próprio campo, total por cada um na Visão mensal e filtro em Lançamentos (ADR 0014). Feito na
  web e no app em 2026-12-27; na web, conferido no navegador; falta num aparelho.
- Importar extrato Excel, OFX ou CSV para a grade de novo lançamento, gastos e entradas (ADR 0015, proposta). Feito na web
  em 2026-12-27, por conta própria, e no app no mesmo dia, a pedido do dono; a validar por ele,
  falta num aparelho.
- Criar, editar e arquivar categorias (ADR 0007). Feito na web e no app em 2026-12-21, sem
  conferir no navegador nem num aparelho.
- Objetivos com aportes e saldo inicial (ADR 0008). Feito na web e no app em 2026-12-21,
  conferido pelo dono.

## Fase 5 — Abrir ao público

Web e API no ar desde 2026-12-24 (`docs/runbooks/deploy.md`); nada público nas lojas, e a 1.1.0 no
teste interno do Google Play.

- Landing pré-renderizada, uma travessia pelas dunas, e páginas legais (ADR 0010). Conferidas no
  navegador em tamanho de desktop, tablet e celular; falta num aparelho.
- Exclusão de conta e de espaço na web e no app (ADR 0004). Conferida no navegador; falta num
  aparelho.
- E-mail de produção por SMTP, com o Resend (ADR 0003).
- Backup cifrado, ensaio de restauração e monitor externo (ADR 0011). Testados com serviços
  descartáveis (`docs/runbooks/backup.md`).
- Perfis de build, ícones e workflow das lojas (`docs/runbooks/lojas.md`). Primeiro build
  Android gerado.
- Guia da Visão mensal na web (ADR 0009). Feito em 2026-12-26. Falta o do app.
- Ocultar valores na web e no app (ADR 0009). Feito em 2026-12-30.
- **Falta, e depende do dono**: bucket e chave do backup, ensaio com backup real, revisão do
  texto legal, aprovação do traçado da marca e a publicação nas lojas. O app é gratuito (ADR 0010).

## Fase 6 — Assistente de IA

Começada em 2026-12-28, a pedido do dono (ADR 0016).

- API: direito `assistant` liberado por conta, aceite, teto mensal de tokens e a rota em fluxo
  que fala com a Anthropic. Feito em 2026-12-28.
- Cliente: as ferramentas de leitura, a proposta que vira operações e o laço da conversa no
  `core`; a conversa, o aceite e o cartão de revisão na web. Feito em 2026-12-28.
  O desfazer vale enquanto a conversa está aberta.
- Revisão de segurança em 2026-12-28: teto que conta sempre, uma resposta por vez, formato
  fechado da conversa, aceite do espaço inteiro e exclusão proposta com limite (ADR 0016).
- A tela no app. Feito em 2026-12-29.
- Assinatura do Khazin, mensal e anual, pelo Asaas (ADR 0017): checkout, aviso de pagamento,
  cancelamento, tela de assinatura na web e o plano na conta do app. Feito em 2026-12-29.
- **Falta**: o desfazer que sobrevive à conversa (`assistant_actions`) e a revisão do texto
  legal pelo dono. Sem a política, a chave não vai para produção.
- **Falta, e depende do dono**: conta no Asaas, as variáveis `ASAAS_*` no servidor e o webhook
  cadastrado ([deploy.md](runbooks/deploy.md)).

## Depois

- Exportação dos dados.
- Lembrete de conta a vencer.
- Persistência local na web.
