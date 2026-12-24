import { IsString, Length } from 'class-validator';
import { PASSWORD_POLICY } from '../auth/domain/password-policy';

export const PASSWORD_REQUIRED = 'Informe a senha.';

export class PasswordConfirmationDto {
  @IsString({ message: PASSWORD_REQUIRED })
  @Length(1, PASSWORD_POLICY.maxLength, { message: PASSWORD_REQUIRED })
  password!: string;
}
