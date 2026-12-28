import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { CookieOptions, Request } from 'express';
import type { User } from '../generated/prisma/client.js';

export const SESSION_COOKIE = 'subtrack_session';

export type AuthenticatedRequest = Request & { user: User };

export const IS_PUBLIC = 'isPublic';
/** Exempte une route de l'authentification. Toutes les autres l'exigent. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);

export function readSessionToken(request: Request): string | undefined {
  for (const part of request.headers.cookie?.split(';') ?? []) {
    const separator = part.indexOf('=');
    if (part.slice(0, separator).trim() === SESSION_COOKIE) return part.slice(separator + 1).trim();
  }
  return undefined;
}

export const sessionCookieOptions = (secure: boolean): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  secure,
  path: '/',
});
