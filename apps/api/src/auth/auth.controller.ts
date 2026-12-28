import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import type { User } from '../generated/prisma/client.js';
import { AuthStatusDto, ChangePasswordDto, LoginDto, SetupDto, UserDto } from './auth.dto.js';
import { AuthService, SESSION_DURATION_MS } from './auth.service.js';
import {
  CurrentUser,
  Public,
  readSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from './session.js';

const toUserDto = ({ displayName, email }: User): UserDto => ({ displayName, email });
/** Freine les essais de mots de passe : 10 tentatives par minute. */
const SENSITIVE = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('Authentification')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Public()
  @Get('status')
  @ApiOperation({ summary: "État de l'instance et utilisateur connecté" })
  @ApiOkResponse({ type: AuthStatusDto })
  async status(@Req() request: Request): Promise<AuthStatusDto> {
    const user = await this.auth.findUserByToken(readSessionToken(request));
    if (user) return { setupRequired: false, user: toUserDto(user) };
    return { setupRequired: await this.auth.isSetupRequired(), user: null };
  }

  @Public()
  @Throttle(SENSITIVE)
  @Post('setup')
  @ApiOperation({ summary: 'Crée le compte propriétaire (une seule fois)' })
  async setup(@Body() dto: SetupDto, @Res({ passthrough: true }) res: Response): Promise<UserDto> {
    const { user, token } = await this.auth.setup(dto);
    this.setCookie(res, token);
    return toUserDto(user);
  }

  @Public()
  @Throttle(SENSITIVE)
  @HttpCode(200)
  @Post('login')
  @ApiOperation({ summary: 'Ouvre une session' })
  @ApiOkResponse({ type: UserDto })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<UserDto> {
    const { user, token } = await this.auth.login(dto);
    this.setCookie(res, token);
    return toUserDto(user);
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  @ApiOperation({ summary: 'Ferme la session courante' })
  @ApiNoContentResponse()
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const token = readSessionToken(req);
    if (token) await this.auth.logout(token);
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions(this.config.cookieSecure));
  }

  @Throttle(SENSITIVE)
  @HttpCode(204)
  @Post('password')
  @ApiOperation({ summary: 'Change le mot de passe et ferme les autres sessions' })
  @ApiNoContentResponse()
  async changePassword(
    @CurrentUser() user: User,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    this.setCookie(res, await this.auth.changePassword(user, dto));
  }

  private setCookie(res: Response, token: string): void {
    res.cookie(SESSION_COOKIE, token, {
      ...sessionCookieOptions(this.config.cookieSecure),
      maxAge: SESSION_DURATION_MS,
    });
  }
}
