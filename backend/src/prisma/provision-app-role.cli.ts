import { appRoleFromEnv, provisionAppRole } from './app-role';
import { databaseClient } from './database-client';

async function main(): Promise<void> {
  const prisma = databaseClient();
  try {
    await provisionAppRole(prisma, appRoleFromEnv());
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('[app-role] falhou ao preparar o usuário da API:', error);
  process.exit(1);
});
