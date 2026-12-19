# Plano de construção

Ordem das entregas. Cada fase termina com algo que roda no Docker e passa nos testes. As
decisões estão nas [ADRs](adr/README.md); este arquivo só diz a ordem.

## Fase 0 — Fundação

Feita em 2026-12-19, menos a logo em vetor. As imagens de produção foram construídas e
subidas em 2026-12-19. Falta conferir: o app num development build e o CI rodando no GitHub.
O `eas.json` só tem o perfil `development`: `preview` e `production` entram quando houver o
endereço público da API, que o app exige no build.

- Monorepo, `brand/` com os tokens dos dois temas, `shared/`, `packages/contracts`,
  `packages/core` (ADR 0001, 0009).
- Compose de dev e de produção, entrypoints, dois papéis no banco (ADR 0011).
- Hooks de git, prettier, ESLint por pacote e CI.
- CD escrito e desligado: `deploy.yml` só entra na VPS com a variável `DEPLOY_ENABLED`
  (`docs/runbooks/deploy.md`).
- Logo em vetor (pendência da ADR 0009).

## Fase 1 — Conta e espaço

- Cadastro, login, refresh com rotação, sessão por cookie na web, e-mail de confirmação e de
  recuperação (ADR 0003).
- Espaço pessoal criado no cadastro, RLS e teste de matriz (ADR 0002).
- Casca da web e do app: tema claro e escuro, navegação, login e cadastro.

## Fase 2 — Núcleo financeiro, já offline

- Regras puras no `core`, test-first: parcelas, recorrência, totais do mês e do ano (ADR 0005).
- Motor de sincronização, base local e fila de saída; as duas rotas de mudanças (ADR 0006).
- Categorias com o conjunto padrão (ADR 0007).
- Telas: Lançamentos (formulário e lista), Visão mensal, Visão anual, entradas.

## Fase 3 — Mais de uma pessoa

- Convite, resgate, troca de espaço, saída e remoção de membro (ADR 0004).
- "Quem gastou" por membro e filtro por pessoa.
- Canal SSE por espaço (ADR 0006).

## Fase 4 — Metas e horizonte

- Meta de investimento do mês, objetivos e aportes, saldo acumulado, contas a vencer
  (ADR 0008, depois de fechadas as perguntas em aberto).
- Criar, editar e arquivar categorias.

## Fase 5 — Abrir ao público

- Landing pré-renderizada, páginas legais, exclusão de conta e de espaço (ADR 0004, 0010).
- Backup com ensaio de restauração, monitor externo (ADR 0011).
- Decisão do modelo de venda (ADR 0010) e publicação nas lojas.

## Depois

- IA para entender os gastos.
- Exportação dos dados.
- Lembrete de conta a vencer.
- Persistência local na web.
