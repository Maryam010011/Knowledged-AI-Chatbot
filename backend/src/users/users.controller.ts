import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User } from '../entities';
import { AuditService } from '../audit/audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../auth/decorators/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly auditService: AuditService,
  ) {}

  @Get('admin/members')
  @Roles('admin')
  async listMembers(
    @CurrentUser() user: AuthUserPayload,
    @Query('search') search?: string,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization is required');
    }

    const qb = this.userRepo
      .createQueryBuilder('u')
      .leftJoin('u.conversations', 'conv')
      .select([
        'u.id AS id',
        'u.fullName AS full_name',
        'u.email AS email',
        'u.role AS role',
        'u.createdAt AS created_at',
      ])
      .addSelect('COUNT(conv.id)::int', 'conversation_count')
      .where('u.organizationId = :orgId', { orgId: user.organizationId })
      .groupBy('u.id')
      .orderBy('u.createdAt', 'DESC');

    if (search && search.trim()) {
      qb.andWhere(
        '(LOWER(u.fullName) LIKE :q OR LOWER(u.email) LIKE :q)',
        { q: `%${search.trim().toLowerCase()}%` },
      );
    }

    const rows = await qb.getRawMany<{
      id: string;
      full_name: string | null;
      email: string;
      role: string;
      created_at: Date;
      conversation_count: number;
    }>();

    return {
      members: rows.map((m) => ({
        id: m.id,
        full_name: m.full_name || 'Anonymous',
        email: m.email,
        role: m.role,
        created_at: m.created_at,
        conversationCount: m.conversation_count || 0,
      })),
    };
  }

  @Get('users/profile')
  async getProfile(@CurrentUser() user: AuthUserPayload) {
    const dbUser = await this.userRepo.findOne({
      where: { id: user.userId },
      relations: { organization: true },
    });
    if (!dbUser) {
      throw new NotFoundException('User not found');
    }
    return {
      id: dbUser.id,
      email: dbUser.email,
      fullName: dbUser.fullName,
      role: dbUser.role,
      organizationId: dbUser.organizationId,
      organizationName: dbUser.organization?.name || null,
      createdAt: dbUser.createdAt,
    };
  }

  @Patch('users/profile')
  async updateProfile(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: UpdateProfileDto,
  ) {
    const dbUser = await this.userRepo.findOne({
      where: { id: user.userId },
    });
    if (!dbUser) {
      throw new NotFoundException('User not found');
    }

    const changes: string[] = [];
    if (dto.fullName !== undefined && dto.fullName.trim()) {
      dbUser.fullName = dto.fullName.trim();
      changes.push('fullName');
    }
    if (dto.newPassword) {
      dbUser.passwordHash = await bcrypt.hash(dto.newPassword, 10);
      changes.push('password');
    }

    await this.userRepo.save(dbUser);

    if (changes.length > 0 && dbUser.organizationId) {
      await this.auditService.record({
        actorId: dbUser.id,
        organizationId: dbUser.organizationId,
        action: 'UPDATE',
        entityType: 'User',
        entityId: dbUser.id,
        summary: `Updated profile (${changes.join(', ')}) for ${dbUser.email}`,
      });
    }

    return {
      success: true,
      user: {
        id: dbUser.id,
        email: dbUser.email,
        fullName: dbUser.fullName,
        role: dbUser.role,
        organizationId: dbUser.organizationId,
      },
    };
  }
}
