# ADR 0001 — Stack e monorepo

- **Status**: aceita (2026-12-19), a implementar
- **Relacionadas**: 0006 (o offline decide onde as regras de cálculo moram), 0011 (infra)

## Contexto

O Dunari é uma plataforma de controle financeiro com três peças: app (Android e iOS), web e
API. O dono já decidiu React Native no app e React na web; a API estava em aberto, com dois
requisitos: ser robusta e ser fácil de criar endpoints.

O dono mantém o Citria, com a mesma forma (Expo + web React + API), onde sessão por cookie,
refresh com rotação, spec de contratos, matriz de isolamento, hooks e CI já foram resolvidos e
testados. Reaproveitar esse caminho vale mais que qualquer ganho marginal de outra stack.

## Decisão

- **App**: React Native + Expo, um app só para Android e iOS, desenvolvido em development
  build (nunca Expo Go). O React Compiler fica ligado: a memorização é dele, não escrita à mão.
- **Web**: SPA Vite + React + Mantine. A landing é pré-renderizada no build (ADR 0010).
- **API**: NestJS + TypeScript, REST, módulos por contexto.
- **Banco**: PostgreSQL + Prisma, com Row Level Security desde a primeira migration (ADR 0002).
- **Monorepo npm** com lock único na raiz:

```
brand/                tokens, logo, fontes: a marca, acima de qualquer app
shared/               contratos de regra em JSON, lidos pelas suítes dos dois lados
packages/contracts/   tipos das views e payloads da API; zero dependências
packages/core/        regras puras, cliente HTTP, sessão e motor de sincronização
web/                  Vite + React + Mantine
mobile/               Expo; só camada de tela
backend/              NestJS; fora do workspace, lock próprio
```

- **O backend fica fora do workspace**: o build da imagem dele usa `./backend` como contexto e
  não deve depender da saúde do workspace de frontend. Os tipos da API são declarados dos dois
  lados e um spec de compilação no backend (`contracts.spec.ts`) reprova divergência.
- **`packages/core` é consumido como fonte TypeScript**, por subpath, sem barril e sem etapa de
  build. Tudo que é nativo entra por portas configuradas no boot de cada app (`configureCore`).
- **As regras de cálculo moram no `core`**, puras e escritas test-first. Como o app funciona sem
  rede (ADR 0006), o cliente é quem calcula totais, parcelas e metas; o backend valida e guarda.
- **Idioma**: interface e mensagens em pt-BR; código, nomes e commits em inglês.
- **IA** (ideia futura do dono): entra como contexto próprio atrás de uma porta, lendo os dados
  pelo backend. Nada dela é desenhado agora.

Alternativas descartadas:

- **Supabase ou Firebase**: dão sincronização pronta, mas põem a regra de acesso em política do
  provedor, criam dependência de um serviço pago e não usam a VPS que já existe.
- **Django + Django REST Framework**: o admin pronto ajudaria no suporte, mas os tipos da API
  deixariam de ser conferidos pelo compilador junto com os clientes (viraria geração de código a
  partir de OpenAPI), o CRUD por tabela que ele entrega quase não é usado (ADR 0006: duas rotas
  de sincronização) e nada do que já está resolvido no Citria seria reaproveitado.
- **tRPC**: exigiria o backend dentro do workspace.
- **Next.js**: o único ganho seria SSR da landing, resolvido com pré-renderização.

## Consequências

- Tipos da API escritos duas vezes, com o compilador garantindo que batem.
- Uma só cópia de React no workspace, fixada por `overrides` na raiz; módulos nativos também.
- O backend não calcula dashboards. Se um dia calcular (IA, relatório por e-mail), a regra vira
  contrato em `shared/*.json` verificado pelas duas suítes, nunca duplicação silenciosa.
