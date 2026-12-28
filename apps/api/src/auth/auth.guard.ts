import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from './auth.service.js';
import { IS_PUBLIC, readSessionToken, type AuthenticatedRequest } from './session.js';

export const CSRF_HEADER = 'x-subtrack-client';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    // Un formulaire tiers ne peut pas envoyer d'en-tête personnalisé sans requête CORS
    // préalable, que l'API n'autorise jamais. Complète l'attribut SameSite du cookie.
    if (!SAFE_METHODS.has(request.method) && !request.headers[CSRF_HEADER]) {
      throw new ForbiddenException(`En-tête ${CSRF_HEADER} manquant.`);
    }

    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const user = await this.auth.findUserByToken(readSessionToken(request));
    if (!user) throw new UnauthorizedException('Connectez-vous pour continuer.');
    request.user = user;
    return true;
  }
}
