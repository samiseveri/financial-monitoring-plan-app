import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.module';

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async register(email: string, password: string) {
    const normalizedEmail = email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        preferences: { create: {} },
        portfolio: { create: {} },
      },
    });

    return this.createSession(user.id);
  }

  async login(email: string, password: string) {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.createSession(user.id);
  }

  async logout(token: string) {
    const tokenHash = this.hashToken(token);
    await this.prisma.session.deleteMany({ where: { tokenHash } });
  }

  async validateSession(token: string) {
    const tokenHash = this.hashToken(token);
    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session || session.expiresAt < new Date()) {
      if (session) {
        await this.prisma.session.delete({ where: { id: session.id } });
      }
      return null;
    }

    return { id: session.user.id, email: session.user.email };
  }

  getSessionCookieOptions() {
    const webOrigin = this.config.get<string>('WEB_ORIGIN', 'http://localhost:5173');
    const cookieSecureEnv = this.config.get<string>('COOKIE_SECURE');
    const secure =
      cookieSecureEnv !== undefined
        ? cookieSecureEnv === 'true'
        : webOrigin.startsWith('https://');

    return {
      httpOnly: true,
      secure,
      sameSite: 'lax' as const,
      maxAge: SESSION_TTL_MS,
      path: '/',
    };
  }

  private async createSession(userId: string) {
    const token = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await this.prisma.session.create({
      data: { userId, tokenHash, expiresAt },
    });

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    return {
      token,
      user: { id: user.id, email: user.email, createdAt: user.createdAt.toISOString() },
    };
  }

  private hashToken(token: string) {
    const secret = this.config.get<string>('SESSION_SECRET', 'dev-secret');
    return createHash('sha256').update(`${token}:${secret}`).digest('hex');
  }
}
