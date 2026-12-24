import { ForbiddenException, Injectable } from '@nestjs/common';
import { verify } from '@node-rs/argon2';
import { PrismaService } from '../prisma/prisma.service';

export const WRONG_PASSWORD = 'Senha incorreta.';

@Injectable()
export class PasswordCheckService {
  constructor(private readonly prisma: PrismaService) {}

  async require(userId: string, password: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!user || !(await verify(user.passwordHash, password))) {
      throw new ForbiddenException(WRONG_PASSWORD);
    }
  }
}
