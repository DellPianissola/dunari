import { Module } from '@nestjs/common';
import { PasswordCheckService } from './password-check.service';

@Module({
  providers: [PasswordCheckService],
  exports: [PasswordCheckService],
})
export class CredentialsModule {}
