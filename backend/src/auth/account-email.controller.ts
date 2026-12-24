import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AccountEmailService } from './account-email.service';
import { Public } from './current-user';
import { AccountTokenDto, EmailDto, ResetPasswordDto } from './dto';

@Public()
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AccountEmailController {
  constructor(private readonly accountEmail: AccountEmailService) {}

  @Post('email/confirm')
  @HttpCode(204)
  confirm(@Body() dto: AccountTokenDto): Promise<void> {
    return this.accountEmail.confirmEmail(dto.token);
  }

  @Post('email/resend')
  @HttpCode(202)
  resend(@Body() dto: EmailDto): Promise<void> {
    return this.accountEmail.resendConfirmation(dto.email);
  }

  @Post('password/forgot')
  @HttpCode(202)
  forgot(@Body() dto: EmailDto): Promise<void> {
    return this.accountEmail.forgotPassword(dto.email);
  }

  @Post('password/reset')
  @HttpCode(204)
  reset(@Body() dto: ResetPasswordDto): Promise<void> {
    return this.accountEmail.resetPassword(dto.token, dto.password);
  }
}
