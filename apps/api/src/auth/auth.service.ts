import { createHash, randomBytes } from 'node:crypto';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma, type User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ChangePasswordDto, LoginDto, SetupDto } from './auth.dto.js';
import { hashPassword, verifyPassword } from './password.js';

export const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  /** Comparée quand le courriel est inconnu, pour que le temps de réponse ne révèle rien. */
  private readonly decoyHash = hashPassword(randomBytes(16).toString('hex'));

  constructor(private readonly prisma: PrismaService) {}

  async isSetupRequired(): Promise<boolean> {
    return (await this.prisma.user.count()) === 0;
  }

  async setup(dto: SetupDto): Promise<{ user: User; token: string }> {
    if (!(await this.isSetupRequired())) throw this.alreadySetUp();
    const passwordHash = await hashPassword(dto.password);
    try {
      const user = await this.prisma.user.create({
        data: { displayName: dto.displayName, email: dto.email, passwordHash },
      });
      return { user, token: await this.createSession(user.id) };
    } catch (error) {
      // Deux créations simultanées : la contrainte unique ne laisse passer que la première.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw this.alreadySetUp();
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<{ user: User; token: string }> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    const valid = await verifyPassword(dto.password, user?.passwordHash ?? (await this.decoyHash));
    if (!user || !valid) throw new UnauthorizedException('Courriel ou mot de passe incorrect.');
    await this.prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return { user, token: await this.createSession(user.id) };
  }

  async logout(token: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  async findUserByToken(token: string | undefined): Promise<User | null> {
    if (!token) return null;
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    return session && session.expiresAt > new Date() ? session.user : null;
  }

  /** Change le mot de passe et ferme toutes les sessions, puis en ouvre une nouvelle. */
  async changePassword(user: User, dto: ChangePasswordDto): Promise<string> {
    if (!(await verifyPassword(dto.currentPassword, user.passwordHash))) {
      throw new UnauthorizedException('Le mot de passe actuel est incorrect.');
    }
    const passwordHash = await hashPassword(dto.newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      this.prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);
    return this.createSession(user.id);
  }

  private async createSession(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.prisma.session.create({
      data: {
        userId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + SESSION_DURATION_MS),
      },
    });
    return token;
  }

  private alreadySetUp() {
    return new ConflictException('Un compte existe déjà sur cette instance.');
  }
}
