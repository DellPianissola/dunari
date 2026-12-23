import { IsString, IsUUID, MaxLength } from 'class-validator';

export const INVITE_CODE_INPUT_MAX_LENGTH = 32;
const CODE_REQUIRED = 'Informe o código do convite.';
const MEMBER_REQUIRED = 'Informe a pessoa.';

export class RedeemInviteDto {
  @IsString({ message: CODE_REQUIRED })
  @MaxLength(INVITE_CODE_INPUT_MAX_LENGTH, { message: CODE_REQUIRED })
  code!: string;
}

export class TransferOwnershipDto {
  @IsUUID(undefined, { message: MEMBER_REQUIRED })
  userId!: string;
}
