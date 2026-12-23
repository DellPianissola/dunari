# Deploy

Estado em 2026-12-19: **nenhum deploy feito**. O caminho abaixo está escrito e as imagens de
produção sobem localmente; nada dele foi exercitado numa VPS.

## Como o código chega à produção

1. O trabalho acontece na `develop`. O `pre-push` roda as checagens do que o push toca.
2. PR `develop → main` roda `checks.yml` (seis jobs: segurança, backend, backend e2e, core, web,
   mobile).
3. O merge na `main` dispara `deploy.yml`: roda os checks de novo e, se a variável
   `DEPLOY_ENABLED` do repositório for `true`, entra na VPS por SSH e roda `infra/deploy.sh`.

Os checks rodam duas vezes de propósito: sem proteção de branch o GitHub deixa mergear PR
vermelha, e o que impede código sem verificação de chegar à produção é o `needs: [checks]`.

`infra/deploy.sh` faz `git pull --ff-only origin main`, `./start.sh prod` e limpa imagens
soltas. Rollback é voltar o código na `main` e deixar o deploy rodar.

## Primeiro deploy

### 1. Na VPS

Requer Docker com Compose, git e um proxy no host com TLS (Caddy ou nginx).

```bash
sudo mkdir -p /opt/dunari && sudo chown "$USER" /opt/dunari
git clone <url do repositório> /opt/dunari    # com uma deploy key só de leitura
cd /opt/dunari
cp .env.example .env
./infra/gen-secrets.sh                         # imprime os segredos; cole no .env à mão
chmod 600 .env
```

No `.env` de produção: `TRUST_PROXY_HOPS=1`, `API_BIND`/`WEB_BIND` em loopback e
`WEB_PUBLIC_URL` com o endereço público em `https://`, que os links de e-mail abrem. O
`./start.sh prod` recusa subir com segredo de exemplo, bind fora do loopback,
`TRUST_PROXY_HOPS` abaixo de 1 ou `WEB_PUBLIC_URL` local ou sem `https://`.

```bash
./start.sh prod
```

### 2. Proxy do host

Acrescentar `infra/reverse-proxy/dunari.caddy` ao Caddyfile do host, trocando o domínio, e
recarregar. `/api/*` vai para a API com o prefixo removido; o resto vai para a web.

### 3. Chave do deploy automático

Na VPS, uma chave só para o CD, presa a um comando:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/dunari_cd -N '' -C dunari-cd
echo "command=\"bash /opt/dunari/infra/deploy.sh\",no-port-forwarding,no-agent-forwarding,no-pty $(cat ~/.ssh/dunari_cd.pub)" >> ~/.ssh/authorized_keys
cat ~/.ssh/dunari_cd      # vai para o segredo VPS_SSH_KEY; apague o arquivo depois
```

Com `command=` a chave só consegue rodar o deploy: vazada, não abre shell.

No GitHub, em Settings → Secrets and variables → Actions:

| Tipo | Nome | Valor |
| --- | --- | --- |
| Secret | `VPS_SSH_KEY` | a chave privada inteira, com as linhas BEGIN/END |
| Secret | `VPS_HOST` | endereço da VPS |
| Secret | `VPS_USER` | usuário dono de `/opt/dunari` |
| Variable | `DEPLOY_ENABLED` | `true` |

Sem `DEPLOY_ENABLED`, o merge na `main` só roda os checks.

### 4. Conferir

- `docker ps`: `dunari-api`, `dunari-web` e `dunari-db` saudáveis.
- A página abre em HTTPS e `/api/health` responde pelo proxy.

## O que falta antes de abrir ao público

- **Backup** fora da máquina, criptografado, com ensaio de restauração (ADR 0011).
- **Monitor externo** de `/api/health` e alerta de disco.
- **App nas lojas**: perfis `preview` e `production` no `mobile/eas.json` com
  `EXPO_PUBLIC_API_URL` do domínio, e o job de release no `deploy.yml`.
- **Páginas legais** (`legal/`), exigidas pelas lojas.
