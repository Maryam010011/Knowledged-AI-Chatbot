import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Not, Repository } from 'typeorm';
import { InviteRequest, User } from '../entities';
import { AuditService } from '../audit/audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../auth/decorators/current-user.decorator';
import { ReviewInviteDto } from './dto/review-invite.dto';

@Controller('admin/invites')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class InvitesController {
  constructor(
    @InjectRepository(InviteRequest)
    private readonly inviteRepo: Repository<InviteRequest>,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  async listInvites(
    @CurrentUser() user: AuthUserPayload,
    @Query('status') status?: string,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization is required');
    }

    const where: Record<string, unknown> = {
      organizationId: user.organizationId,
    };

    if (status === 'pending') {
      where.status = 'pending';
    } else if (status === 'history') {
      where.status = Not('pending');
    }

    const requests = await this.inviteRepo.find({
      where,
      order: { requestedAt: 'DESC' },
    });

    return { requests };
  }

  @Post('review')
  async reviewInvite(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: ReviewInviteDto,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization is required');
    }

    const inviteReq = await this.inviteRepo.findOne({
      where: { id: dto.requestId, organizationId: user.organizationId },
    });

    if (!inviteReq) {
      throw new NotFoundException('Invite request not found');
    }

    const newStatus = dto.action === 'accept' ? 'accepted' : 'rejected';

    await this.dataSource.transaction(async (manager) => {
      inviteReq.status = newStatus;
      inviteReq.reviewedAt = new Date();
      inviteReq.reviewedBy = user.userId;
      await manager.save(InviteRequest, inviteReq);

      if (dto.action === 'accept') {
        const targetUser = await manager.findOne(User, {
          where: { email: inviteReq.email.toLowerCase() },
        });
        if (targetUser) {
          targetUser.organizationId = user.organizationId;
          targetUser.role = 'member';
          if (inviteReq.fullName && !targetUser.fullName) {
            targetUser.fullName = inviteReq.fullName;
          }
          await manager.save(User, targetUser);
        }
      }
    });

    await this.auditService.record({
      actorId: user.userId,
      organizationId: user.organizationId,
      action: dto.action === 'accept' ? 'APPROVE' : 'REJECT',
      entityType: 'InviteRequest',
      entityId: inviteReq.id,
      summary: `${dto.action === 'accept' ? 'Approved' : 'Rejected'} join request for ${inviteReq.email}`,
    });

    return {
      success: true,
      status: newStatus,
      requestId: inviteReq.id,
    };
  }
}
