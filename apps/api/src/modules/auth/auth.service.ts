import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { MailService } from '../../infrastructure/mail/mail.service.js';
import {
  PASSWORD_RESET_TTL_MINUTES,
  SESSION_CACHE_TTL_MS,
} from './auth.constants.js';
import { SessionCache } from './session-cache.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';
import type { PublicUser, SessionCredentials } from './auth.types.js';

const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$PKJDm0B2dr5n80EFH0XlgA$/rua341RXDf3M8EnPsiM5Ft3SOPNnjjvJ1nLsS8ncms';

const PERSONAL_WORKSPACE_NAME = 'Personal';

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  timezone: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class AuthService {
  private readonly sessionTtlMilliseconds: number;
  private readonly webUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly mailService: MailService,
    configService: ConfigService,
  ) {
    this.sessionTtlMilliseconds =
      configService.getOrThrow<number>('SESSION_TTL_HOURS') * 60 * 60 * 1000;
    this.webUrl = configService.getOrThrow<string>('WEB_URL').replace(/\/$/, '');
  }

  private readonly sessionCache = new SessionCache(SESSION_CACHE_TTL_MS);

  async register(input: RegisterDto): Promise<SessionCredentials> {
    const passwordHash = await this.passwordService.hash(input.password);
    const expiresAt = this.getSessionExpiration();
    const sessionId = randomUUID();
    const refreshToken = this.tokenService.createRefreshToken(sessionId);

    try {
      const result = await this.prisma.$transaction(async (transaction) => {
        const user = await transaction.user.create({
          data: { email: input.email, name: input.name, passwordHash },
          select: publicUserSelect,
        });
        // Every account starts with a private workspace so the app is usable
        // immediately without any organization setup.
        const organization = await transaction.organization.create({
          data: {
            name: PERSONAL_WORKSPACE_NAME,
            slug: `personal-${user.id.replaceAll('-', '').slice(0, 12)}`,
          },
        });
        await transaction.organizationMember.create({
          data: {
            organizationId: organization.id,
            userId: user.id,
            role: 'OWNER',
          },
        });
        const session = await transaction.session.create({
          data: {
            id: sessionId,
            userId: user.id,
            refreshTokenHash: this.tokenService.hashRefreshToken(refreshToken),
            expiresAt,
          },
        });
        return { user, sessionId: session.id, refreshToken };
      });

      return this.createCredentials(
        result.user,
        result.sessionId,
        result.refreshToken,
      );
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException({
          code: 'EMAIL_ALREADY_REGISTERED',
          message: 'An account with this email already exists.',
        });
      }
      throw error;
    }
  }

  async login(input: LoginDto): Promise<SessionCredentials> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
    });
    const passwordIsValid = await this.passwordService.verify(
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
      input.password,
    );

    if (!user || !passwordIsValid) this.throwInvalidCredentials();

    const sessionId = randomUUID();
    const refreshToken = this.tokenService.createRefreshToken(sessionId);
    const session = await this.prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        refreshTokenHash: this.tokenService.hashRefreshToken(refreshToken),
        expiresAt: this.getSessionExpiration(),
      },
    });

    return this.createCredentials(
      this.toPublicUser(user),
      session.id,
      refreshToken,
    );
  }

  async refresh(refreshToken: string | undefined): Promise<SessionCredentials> {
    if (!refreshToken) this.throwInvalidSession();
    const sessionId = this.tokenService.getRefreshTokenSessionId(refreshToken);
    if (!sessionId) this.throwInvalidSession();

    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      relationLoadStrategy: 'join',
      include: { user: true },
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      this.throwInvalidSession();
    }

    const presentedHash = this.tokenService.hashRefreshToken(refreshToken);
    if (
      !this.tokenService.refreshTokenMatches(
        refreshToken,
        session.refreshTokenHash,
      )
    ) {
      await this.prisma.session.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.sessionCache.invalidateSession(sessionId);
      this.throwInvalidSession();
    }

    const nextRefreshToken = this.tokenService.createRefreshToken(session.id);
    const updated = await this.prisma.session.updateMany({
      where: {
        id: session.id,
        refreshTokenHash: presentedHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: {
        refreshTokenHash: this.tokenService.hashRefreshToken(nextRefreshToken),
      },
    });
    if (updated.count !== 1) this.throwInvalidSession();

    return this.createCredentials(
      this.toPublicUser(session.user),
      session.id,
      nextRefreshToken,
    );
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    const sessionId = refreshToken
      ? this.tokenService.getRefreshTokenSessionId(refreshToken)
      : null;
    if (!sessionId) return;

    this.sessionCache.invalidateSession(sessionId);
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    this.sessionCache.invalidateSession(sessionId);
  }

  /**
   * Always resolves the same way whether or not the account exists, so the
   * endpoint cannot be used to discover registered emails.
   */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    });
    if (!user) return;

    const tokenId = randomUUID();
    const token = this.tokenService.createPasswordResetToken(tokenId);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      }),
      this.prisma.passwordResetToken.create({
        data: {
          id: tokenId,
          userId: user.id,
          tokenHash: this.tokenService.hashPasswordResetToken(token),
          expiresAt: new Date(
            now.getTime() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000,
          ),
        },
      }),
    ]);

    // Fragment keeps the token out of server logs and Referer headers.
    const resetUrl = `${this.webUrl}/reset-password#token=${encodeURIComponent(token)}`;
    this.mailService.sendInBackground({
      to: user.email,
      subject: 'Reset your SyncFlow password',
      text: [
        `Hi ${user.name},`,
        '',
        `Open this link to choose a new password: ${resetUrl}`,
        '',
        `The link works once and expires in ${PASSWORD_RESET_TTL_MINUTES} minutes.`,
        'If you did not ask for this, you can ignore this email.',
      ].join('\n'),
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const tokenId = this.tokenService.getPasswordResetTokenId(token);
    if (!tokenId) this.throwInvalidResetToken();

    const record = await this.prisma.passwordResetToken.findUnique({
      where: { id: tokenId },
    });
    if (
      !record ||
      record.usedAt ||
      record.expiresAt <= new Date() ||
      !this.tokenService.passwordResetTokenMatches(token, record.tokenHash)
    ) {
      this.throwInvalidResetToken();
    }

    const passwordHash = await this.passwordService.hash(newPassword);
    await this.prisma.$transaction(async (transaction) => {
      const now = new Date();
      // The conditional update makes the token single-use even under races.
      const claimed = await transaction.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) this.throwInvalidResetToken();

      await transaction.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });
      await transaction.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });
      await transaction.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });
    this.sessionCache.invalidateUser(record.userId);
  }

  async changePassword(
    userId: string,
    currentSessionId: string,
    input: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true },
    });
    const currentIsValid = await this.passwordService.verify(
      user.passwordHash,
      input.currentPassword,
    );
    if (!currentIsValid) {
      throw new BadRequestException({
        code: 'CURRENT_PASSWORD_INCORRECT',
        message: 'The current password is incorrect.',
      });
    }
    if (input.currentPassword === input.newPassword) {
      throw new BadRequestException({
        code: 'PASSWORD_UNCHANGED',
        message: 'Choose a password different from the current one.',
      });
    }

    const passwordHash = await this.passwordService.hash(input.newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      // Sign out every other device; keep this one.
      this.prisma.session.updateMany({
        where: { userId, id: { not: currentSessionId }, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    this.sessionCache.invalidateUser(userId);
  }

  async updateProfile(
    userId: string,
    input: UpdateProfileDto,
  ): Promise<PublicUser> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.name === undefined ? {} : { name: input.name }),
        ...(input.timezone === undefined ? {} : { timezone: input.timezone }),
      },
      select: publicUserSelect,
    });
    this.sessionCache.invalidateUser(userId);
    return updated;
  }

  async authenticate(accessToken: string): Promise<{
    user: PublicUser;
    sessionId: string;
  } | null> {
    const payload = await this.tokenService.verifyAccessToken(accessToken);
    if (!payload) return null;

    const cachedUser = this.sessionCache.get(payload.sessionId, payload.userId);
    if (cachedUser) return { user: cachedUser, sessionId: payload.sessionId };

    const session = await this.prisma.session.findFirst({
      where: {
        id: payload.sessionId,
        userId: payload.userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      relationLoadStrategy: 'join',
      include: { user: true },
    });
    if (!session) return null;

    const user = this.toPublicUser(session.user);
    this.sessionCache.set(session.id, user, session.expiresAt);
    return { user, sessionId: session.id };
  }

  private async createCredentials(
    user: PublicUser,
    sessionId: string,
    refreshToken: string,
  ): Promise<SessionCredentials> {
    return {
      user,
      accessToken: await this.tokenService.signAccessToken(user.id, sessionId),
      refreshToken,
    };
  }

  private getSessionExpiration(): Date {
    return new Date(Date.now() + this.sessionTtlMilliseconds);
  }

  private toPublicUser(
    user: PublicUser & { passwordHash?: string },
  ): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      timezone: user.timezone,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }

  private throwInvalidCredentials(): never {
    throw new UnauthorizedException({
      code: 'AUTH_INVALID_CREDENTIALS',
      message: 'Invalid email or password.',
    });
  }

  private throwInvalidResetToken(): never {
    throw new BadRequestException({
      code: 'PASSWORD_RESET_TOKEN_INVALID',
      message: 'This password reset link is invalid or has expired.',
    });
  }

  private throwInvalidSession(): never {
    throw new UnauthorizedException({
      code: 'AUTH_SESSION_INVALID',
      message: 'Your session is invalid or has expired.',
    });
  }
}
