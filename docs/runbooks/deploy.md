# Deploy

Estado em 2026-12-24: **1.0.0 no ar** em https://dunari.pianissola.tech, atualizada à mão com
`bash /opt/dunari/infra/deploy.sh`. Backup desligado (`BACKUP_DISABLED=yes`): falta ligar antes de
abrir a outras pessoas.

## Como o código chega à produção

1. O trabalho acontece na `develop`. O `pre-push` roda as checagens do que o push toca.
2. PR `develop → main` roda `checks.yml` (sete jobs: segurança, backend, backend e2e, core, web,
   mobile, infra).
3. O merge na `main` dispara `deploy.yml`: roda os checks de novo e, se a variável
   `DEPLOY_ENABLED` do repositório for `true`, entra na VPS por SSH e roda `infra/deploy.sh`.
4. Na mesma execução, depois do deploy, `release-app.yml` pergunta ao EAS o que a versão do app
   ainda precisa e gera ou envia o pacote do Android ([lojas.md](lojas.md)).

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

Também são obrigatórios, e o script recusa subir sem eles:

- **E-mail**: `MAIL_TRANSPORT=smtp`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_USER` e `SMTP_PASSWORD`. Porta
  587 usa STARTTLS; 465, TLS direto. `MAIL_FROM` com o endereço de exemplo também é recusado.
- **Páginas legais**: `LEGAL_CONTROLLER_NAME` (entre aspas) e `LEGAL_CONTACT_EMAIL`. Ficam
  públicos e entram no build da web: mudou, suba de novo.
- **Backup**: as variáveis `BACKUP_*` ([backup.md](backup.md)).

Para vender o Khazin (ADR 0017), no `.env`: `ASAAS_API_KEY='<chave de produção>'` (entre aspas
simples: ela começa com `$`), `ASAAS_API_URL=https://api.asaas.com/v3` e `ASAAS_WEBHOOK_TOKEN`
com um segredo de `./infra/gen-secrets.sh`. No painel do Asaas, em Integrações > Webhooks, cadastre
`https://<domínio>/api/subscription/webhooks/asaas` com esse mesmo segredo como token de
autenticação, API v3, e os eventos de cobrança, assinatura e checkout. Sem a chave, o Dunari
sobe igual e a assinatura responde que ainda não está disponível.

A conta de teste das lojas ([lojas.md](lojas.md)) já vem ligada em `compose.prod.yaml`;
o fim do `./start.sh prod` diz se ela está pronta.

O `.env` é lido pelo shell: valor com espaço, `<`, `$` ou `#` vai entre aspas simples.

```bash
./start.sh prod
```

### 2. Proxy do host

Acrescentar `infra/reverse-proxy/dunari.caddy` ao Caddyfile do host, trocando o domínio, e
recarregar. `/api/*` vai para a API com o prefixo removido; o resto vai para a web.

Exige **Caddy 2.11 ou mais novo**: o `roll_at` fecha o registro de acesso todo dia, e é isso que
apaga os endereços IP em até 6 meses, como a política de privacidade promete. O nginx da web não
registra acessos. Com outro proxy, configurar a mesma rotação diária por 180 dias.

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
| Secret | `VPS_KNOWN_HOSTS` | a saída de `ssh-keyscan -t ed25519 <o mesmo valor de VPS_HOST>` |
| Variable | `DEPLOY_ENABLED` | `true` |

Sem `DEPLOY_ENABLED`, o merge na `main` só roda os checks.

O deploy só entra na máquina cuja chave está em `VPS_KNOWN_HOSTS`, e falha sem o segredo. Antes de
gravar, compare a impressão digital com a da VPS (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`).
Trocou a chave do host ou o endereço, o segredo muda junto.

### 4. Conferir

- `docker ps`: `dunari-api`, `dunari-web` e `dunari-db` saudáveis e `dunari-backup` de pé.
- A página abre em HTTPS e `/api/health` responde pelo proxy.
- A tela de entrada mostra a versão da web e a da API que acabaram de subir.

## Monitor externo

No GitHub, a variável `WEB_PUBLIC_URL` (`https://<domínio>`, sem barra no fim) liga o
`uptime.yml`: a cada 15 minutos ele confere `/api/health`, a landing e a validade do certificado.
Falhou, o GitHub manda e-mail a quem criou o agendamento.

O GitHub atrasa agendamentos em horário de pico. Para saber em minutos, aponte também um serviço
dedicado (UptimeRobot, Better Stack ou parecido) para `https://<domínio>/api/health`.

## Antes de abrir ao público

- [ ] Domínio com HTTPS e `/api/health` respondendo.
- [ ] Provedor SMTP configurado, com SPF, DKIM e DMARC no domínio, e um e-mail de confirmação e um
      de recuperação recebidos de verdade.
- [ ] Texto de `legal/` revisado e `LEGAL_CONTROLLER_NAME` e `LEGAL_CONTACT_EMAIL` conferidos nas
      três páginas publicadas.
- [ ] Backup rodando e restauração ensaiada com um backup real ([backup.md](backup.md)).
- [ ] Monitor ligado e testado: parar a API e ver o alerta chegar.
- [ ] Conta criada, usada e excluída em produção, na web e no app.
- [ ] Lojas ([lojas.md](lojas.md)).
