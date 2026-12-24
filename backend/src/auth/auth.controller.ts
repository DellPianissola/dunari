import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { PasswordConfirmationDto } from '../credentials/dto';
import { AccountClosureService } from './account-closure.service';
import {
  AuthService,
  type PublicUser,
  type RefreshedTokens,
  type SessionTokens,
} from './auth.service';
import { type AuthUser, CurrentUser, Public } from './current-user';
import { LoginDto, RefreshDto, RegisterDto } from './dto';
import {
  clearRefreshCookie,
  refreshCookieOf,
  setRefreshCookie,
} from './session-cookie';

type Delivered<T extends RefreshedTokens> = Omit<T, 'refreshToken'> & {
  refreshToken?: string;
};

function deliver<T extends RefreshedTokens>(
  res: Response,
  tokens: T,
  byCookie: boolean,
): Delivered<T> {
  if (!byCookie) return tokens;
  const { refreshToken, ...rest } = tokens;
  setRefreshCookie(res, refreshToken);
  return rest;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly closure: AccountClosureService,
  ) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('register')
  register(@Body() dto: RegisterDto): Promise<PublicUser> {
    return this.auth.register(dto);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Delivered<SessionTokens>> {
    return deliver(res, await this.auth.login(dto), dto.session === 'cookie');
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Delivered<RefreshedTokens>> {
    const fromCookie = refreshCookieOf(req);
    return deliver(
      res,
      await this.auth.refresh(dto.refreshToken || fromCookie),
      !dto.refreshToken && Boolean(fromCookie),
    );
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(dto.refreshToken || refreshCookieOf(req));
    clearRefreshCookie(res);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<PublicUser> {
    return this.auth.me(user.id);
  }

  @UseGuards(ThrottlerGuard)
  @Delete('me')
  @HttpCode(204)
  async close(
    @CurrentUser() user: AuthUser,
    @Body() dto: PasswordConfirmationDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.closure.close(user.id, dto.password);
    clearRefreshCookie(res);
  }
}
