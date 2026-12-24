# Dunari

Controle financeiro para uma pessoa ou um grupo que divide os gastos. App (Android e iOS) e web
sobre a mesma conta, funcionando sem internet no app.

- Decisões de arquitetura: [`docs/adr/`](docs/adr/README.md)
- Ordem de construção: [`docs/plano.md`](docs/plano.md)
- Deploy: [`docs/runbooks/deploy.md`](docs/runbooks/deploy.md) ·
  Backup: [`docs/runbooks/backup.md`](docs/runbooks/backup.md) ·
  Lojas: [`docs/runbooks/lojas.md`](docs/runbooks/lojas.md)

## Conta de exemplo

O ambiente de dev nasce com um espaço de dois membros e um ano de lançamentos
(`backend/prisma/seed.ts`, que recusa rodar em produção). E-mails e senha estão no topo
desse arquivo, em `DEV_ACCOUNTS` e `DEV_PASSWORD`.

## Estrutura

```
brand/                tokens dos dois temas e identidade do app
shared/               contratos de regra lidos pelas suítes do backend e do core
packages/contracts/   tipos das views e payloads da API
packages/core/        regras, cliente HTTP, sessão e sincronização
web/                  Vite + React + Mantine
mobile/               Expo (React Native)
backend/              NestJS + Prisma + PostgreSQL; fora do workspace, lock próprio
infra/                scripts de infraestrutura e backup, com testes
legal/                texto da privacidade, dos termos e da exclusão de conta
```

## Subir em desenvolvimento

Requer Docker.

```sh
./start.sh
```

- Web: http://localhost:5273
- API: http://localhost:3100 (`GET /health`)
- Postgres: `localhost:5532`

O script cria o `.env` a partir do `.env.example` e aponta os hooks de git para `.githooks/`.

## App

```sh
cp mobile/.env.example mobile/.env.local   # ajuste o IP da máquina na rede
npm install
cd mobile && npx expo start
```

O app roda num development build, não no Expo Go. Gere o APK uma vez e instale no celular; ele fica
ao lado do app da loja, como "Dunari (dev)":

```sh
cd mobile && npx eas-cli@28 build --profile development --platform android
```

Refaça só quando entrar um módulo nativo ou mudar o `app.config.ts`.

## Checagens

| Onde | Comandos |
| --- | --- |
| `backend/` | `npm run lint:ci` · `npx tsc --noEmit` · `npm test` · `npm run test:e2e` |
| raiz | `npm run format:check` |
| `@dunari/core` | `npm run lint -w @dunari/core` · `npm run typecheck -w @dunari/core` · `npm test -w @dunari/core` |
| `@dunari/web` | `npm run lint -w @dunari/web` · `npm run typecheck -w @dunari/web` · `npm test -w @dunari/web` · `npm run build -w @dunari/web` |
| `mobile/` | `npm run lint` · `npx tsc --noEmit` · `npm test` · `npx expo export --platform android` |
| raiz, com Docker | `bash infra/tests/start-prod.sh` · `bash infra/tests/web-image.sh` · `bash infra/tests/backup.sh` |

O e2e do backend sobe um Postgres descartável com Testcontainers; o banco de desenvolvimento
nunca é tocado.
