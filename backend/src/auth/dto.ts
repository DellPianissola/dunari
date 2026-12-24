import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PASSWORD_REQUIRED } from '../credentials/dto';
import { PASSWORD_POLICY } from './domain/password-policy';
import { LINK_INVALID, NAME_REQUIRED, WRONG_CREDENTIALS } from './messages';

export const ACCOUNT_NAME_MAX_LENGTH = 80;
export const EMAIL_MAX_LENGTH = 254;
export const ACCOUNT_TOKEN_MAX_LENGTH = 128;
const BAD_EMAIL = 'Informe um e-mail válido.';

export class RegisterDto {
  @IsString({ message: NAME_REQUIRED })
  @MinLength(1, { message: NAME_REQUIRED })
  @MaxLength(ACCOUNT_NAME_MAX_LENGTH, {
    message: `O nome aceita no máximo ${ACCOUNT_NAME_MAX_LENGTH} caracteres.`,
  })
  name!: string;

  @IsEmail({}, { message: BAD_EMAIL })
  @MaxLength(EMAIL_MAX_LENGTH, { message: BAD_EMAIL })
  email!: string;

  @IsString({ message: PASSWORD_REQUIRED })
  password!: string;
}

export class LoginDto {
  @IsEmail({}, { message: BAD_EMAIL })
  email!: string;

  @IsString({ message: PASSWORD_REQUIRED })
  @MaxLength(PASSWORD_POLICY.maxLength, { message: WRONG_CREDENTIALS })
  password!: string;

  @IsOptional()
  @IsIn(['body', 'cookie'], { message: 'Modo de sessão inválido.' })
  session?: 'body' | 'cookie';
}

export class EmailDto {
  @IsEmail({}, { message: BAD_EMAIL })
  @MaxLength(EMAIL_MAX_LENGTH, { message: BAD_EMAIL })
  email!: string;
}

export class AccountTokenDto {
  @IsString({ message: LINK_INVALID })
  @MinLength(1, { message: LINK_INVALID })
  @MaxLength(ACCOUNT_TOKEN_MAX_LENGTH, { message: LINK_INVALID })
  token!: string;
}

export class ResetPasswordDto extends AccountTokenDto {
  @IsString({ message: PASSWORD_REQUIRED })
  password!: string;
}

export class RefreshDto {
  @IsOptional()
  @IsString({ message: 'Sessão inválida.' })
  refreshToken?: string;
}
