# Backup e restauração

O serviço `backup` (`compose.prod.yaml`, código em `infra/backup/`) roda uma vez por dia em
produção: `pg_dump`, cifra com chave pública ([age](https://age-encryption.org)), copia para um
bucket S3 e avisa o monitor. Se qualquer passo falhar, ou se o disco passar de
`BACKUP_DISK_MAX_PERCENT`, o aviso não sai, e é a falta dele que gera o alerta.

O servidor só tem a chave pública e uma credencial que só escreve: quem invadir a VPS não lê nem
apaga os backups antigos.

## Configurar

1. **Chaves.** No seu computador, nunca na VPS:

   ```bash
   docker run --rm alpine sh -c 'apk add -q age && age-keygen' > dunari-backup.key
   ```

   A linha `# public key: age1...` vai para `BACKUP_AGE_RECIPIENT`. Guarde o arquivo em dois
   lugares fora da VPS (gerenciador de senhas e uma cópia offline). **Sem ele nenhum backup
   abre.**

2. **Bucket.** Em qualquer provedor compatível com S3, fora da Hostinger:
   - privado, com versionamento ligado: a credencial de escrita consegue sobrescrever;
   - regra de ciclo de vida que apaga os objetos em **30 dias** e as versões antigas em até 5 dias
     depois. A política de privacidade promete 35 dias no total; mudou um, muda o outro;
   - credencial só com `s3:PutObject` nesse bucket.

3. **Monitor da rotina.** Um serviço do tipo "heartbeat" (Healthchecks.io ou parecido), período de
   1 dia e tolerância de 2 horas. O endereço vai para `BACKUP_HEARTBEAT_URL`.

4. **`.env` da VPS.** Preencher as variáveis `BACKUP_*`. O `./start.sh prod` recusa subir sem
   elas; `BACKUP_DISABLED=yes` dispensa o backup, com aviso, e só serve para testar a VPS vazia.

5. **Conferir na hora**, sem esperar o horário:

   ```bash
   docker exec dunari-backup bash /usr/local/bin/backup.sh
   ```

   O objeto aparece no bucket e o monitor registra o aviso.

## Ensaiar a restauração

Antes de abrir ao público e depois a cada três meses. No seu computador, com um backup baixado do
bucket e a chave privada:

```bash
./infra/rehearse-restore.sh dunari-AAAAMMDDTHHMMSSZ.dump.age dunari-backup.key
```

Sobe um Postgres descartável, restaura e mostra a contagem de usuários, espaços, gastos e
entradas. Não toca em banco nenhum que já exista. Compare as contagens com o esperado e anote:

| Data | Backup | Resultado | Tempo |
| --- | --- | --- | --- |
| | | | |

O CI faz o mesmo ciclo a cada PR com dados de teste (`infra/tests/backup.sh`). Ele prova os
scripts; só o ensaio com o backup real prova a chave, o bucket e os dados.

## Restaurar de verdade

Numa máquina nova, ou depois de perder o banco. O banco de destino precisa estar **vazio**.

1. Clonar o repositório e recuperar o `.env` (ou gerar segredos novos; quem estava logado entra de
   novo).
2. Subir só o banco:

   ```bash
   docker compose -f compose.yaml -f compose.prod.yaml up -d --wait db
   ```

3. Restaurar. A chave privada é copiada para a máquina só para isto:

   ```bash
   docker compose -f compose.yaml -f compose.prod.yaml --profile backup run --rm --no-deps -T \
     -v "$PWD/dunari-backup.key:/identity:ro" backup \
     bash /usr/local/bin/restore.sh /identity < dunari-AAAAMMDDTHHMMSSZ.dump.age
   shred -u dunari-backup.key
   ```

   Roda numa transação só: ou entra tudo, ou nada.

4. `./start.sh prod`. A API recria o papel restrito do banco e aplica as migrations que faltarem.

O que foi lançado depois do backup se perde no servidor. **Contas e espaços excluídos depois dele
voltam a existir**: o sistema não guarda registro de quem saiu. Avise os usuários da data restaurada
e refaça as exclusões que pedirem.
