# ADR 0011 — Infra, deploy e backup

- **Status**: aceita (2026-12-19). Backup, ensaio e monitor escritos em 2026-12-23, testados com
  serviços descartáveis. Em produção desde 2026-12-24, ainda sem backup
- **Relacionadas**: 0001 (stack), 0002 (papel do banco sem `BYPASSRLS`)

## Contexto

O que existe hoje é uma VPS na Hostinger, dividida com outros projetos do dono, com o proxy
rodando no host. O Dunari guarda a vida financeira das pessoas: perder o banco é perder o
produto.

## Decisão

- **Tudo roda em Docker.** Subir o projeto é um comando, sem passo manual fora do container.
- **Três arquivos de compose**: `compose.yaml` (o que são os serviços, nada de ambiente),
  `compose.override.yaml` (dev, carregado pelo nome) e `compose.prod.yaml`. `ports` e `restart`
  só nos arquivos de ambiente.
- **Serviços**: `api`, `db` e `web`, mais o `backup` em produção. Sem armazenamento de objetos na primeira versão: não há
  foto nem anexo.
- **Host único**, com `/api/*` indo para a API (prefixo removido pelo proxy) e o resto para a
  web. Sem CORS e sem endereço de API embutido no bundle da web.
- **Web em imagem de dois estágios** (Node builda, nginx serve); as regras de rota, cache e
  cabeçalhos de segurança moram no `nginx.conf` da imagem.
- **API e web publicadas só em loopback** na VPS; o proxy do host encaminha. O script de subida
  recusa produção com valor de exemplo no `.env` ou porta fora do loopback.
- **Dois papéis no banco**: o dono roda migrations e seeds no entrypoint; a API conecta com um
  papel que só lê e escreve linhas.
- **Segredos** só em variável de ambiente; `.env` fora do git e `.env.example` em dia. A API
  recebe por lista explícita apenas o que lê.
- **Backup desde o primeiro deploy**: `pg_dump` diário, cifrado, copiado para fora da máquina
  com credencial que só escreve; alerta se a rotina parar; ensaio de restauração antes de abrir
  para o público.
- **Logs** com limite de tamanho em produção e sem valor financeiro nem dado pessoal.
- **CI** (GitHub Actions): lint, tipos, testes e build de cada pacote; e2e do backend com
  Postgres efêmero (Testcontainers); auditoria de dependências e de segredos.
- **Fluxo**: trabalho na `develop`; a `main` só anda por PR e cada merge nela publica.
- **App**: EAS Build e EAS Submit, disparados pelo merge que troca a versão do
  app; o endereço da API de produção é embutido no build.
- **`GET /health`** confere o banco e é o que o monitor externo consulta.
- **`GET /version`** diz a versão da API, sem sessão. A web mostra a dela ao lado: as duas sobem
  separadas, e um deploy pela metade aparece na tela.

## Como ficou (2026-12-23)

- O `backup` é um container que dorme até `BACKUP_HOUR_UTC`, faz o `pg_dump`, cifra com `age`
  (chave pública na VPS, privada fora dela) e envia por S3 com credencial só de escrita. Guarda 7
  dias na máquina; no bucket, a retenção é uma regra do próprio bucket.
- O alerta é por ausência: cada backup bom avisa um serviço externo de heartbeat. Falha, disco
  cheio ou máquina fora do ar calam o aviso.
- `infra/rehearse-restore.sh` ensaia a restauração num Postgres descartável.
- `infra/tests/` cobre as recusas do `start.sh`, as rotas e cabeçalhos da imagem web e o ciclo
  backup → S3 → restauração. Roda no CI.
- Monitor externo: `.github/workflows/uptime.yml`, a cada 15 minutos, confere `/api/health`, a
  landing e a validade do certificado. O GitHub atrasa agendamentos e os desliga após 60 dias sem
  atividade em repositório público; um serviço dedicado é o reforço recomendado.

## Consequências

- A disponibilidade é a de uma VPS dividida. Migrar para máquina própria é o mesmo roteiro da
  restauração do backup.
- Recuperação a um ponto no tempo (WAL) fica por gatilho: primeira conta pagante ou primeiro
  espaço com mais de um membro em produção.
- Nenhuma checagem cobre arquivo de proxy do host; mexer nele se confere subindo a imagem.
