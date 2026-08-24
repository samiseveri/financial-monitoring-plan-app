import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.module';
import { UpdatePreferencesDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const prefs = user.preferences;

    return {
      id: user.id,
      email: user.email,
      preferences: {
        baseCurrency: prefs?.baseCurrency ?? 'EUR',
        timezone: prefs?.timezone ?? 'Europe/Helsinki',
        theme: (prefs?.theme ?? 'system') as 'system' | 'light' | 'dark',
        notificationEmail: prefs?.notificationEmail ?? user.email,
        emailEnabled: prefs?.emailEnabled ?? false,
      },
    };
  }

  async updatePreferences(userId: string, dto: UpdatePreferencesDto) {
    await this.prisma.userPreferences.upsert({
      where: { userId },
      create: {
        userId,
        baseCurrency: dto.baseCurrency ?? 'EUR',
        timezone: dto.timezone ?? 'Europe/Helsinki',
        theme: dto.theme ?? 'system',
        notificationEmail: dto.notificationEmail,
        emailEnabled: dto.emailEnabled ?? false,
      },
      update: {
        ...(dto.baseCurrency !== undefined && { baseCurrency: dto.baseCurrency }),
        ...(dto.timezone !== undefined && { timezone: dto.timezone }),
        ...(dto.theme !== undefined && { theme: dto.theme }),
        ...(dto.notificationEmail !== undefined && { notificationEmail: dto.notificationEmail }),
        ...(dto.emailEnabled !== undefined && { emailEnabled: dto.emailEnabled }),
      },
    });

    return this.getMe(userId);
  }
}
