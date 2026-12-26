import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Organization } from '../entities';
import { AuditService } from '../audit/audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../auth/decorators/current-user.decorator';

@Controller()
export class OrganizationsController {
  constructor(
    @InjectRepository(Organization)
    private readonly orgRepo: Repository<Organization>,
    private readonly auditService: AuditService,
  ) {}

  @Get('academy/:inviteCode')
  async findByInviteCode(@Param('inviteCode') inviteCode: string) {
    const org = await this.orgRepo.findOne({
      where: { inviteCode: inviteCode.trim() },
    });
    if (!org) {
      throw new NotFoundException('Invalid or expired academy invite code');
    }
    return { id: org.id, name: org.name, inviteCode: org.inviteCode };
  }

  @Get('admin/invite-code')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  async getAdminInviteCode(@CurrentUser() user: AuthUserPayload) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization is required');
    }
    const org = await this.orgRepo.findOne({
      where: { id: user.organizationId },
    });
    if (!org) {
      throw new NotFoundException('Organization not found');
    }
    return { id: org.id, name: org.name, inviteCode: org.inviteCode };
  }

  @Post('admin/invite-code/regenerate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  async regenerateInviteCode(@CurrentUser() user: AuthUserPayload) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization is required');
    }
    const org = await this.orgRepo.findOne({
      where: { id: user.organizationId },
    });
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const newCode = Math.random().toString(36).substring(2, 10);
    org.inviteCode = newCode;
    await this.orgRepo.save(org);

    await this.auditService.record({
      actorId: user.userId,
      organizationId: org.id,
      action: 'REGENERATE_CODE',
      entityType: 'Organization',
      entityId: org.id,
      summary: `Regenerated academy invite code for "${org.name}"`,
    });

    return { inviteCode: org.inviteCode };
  }
}
