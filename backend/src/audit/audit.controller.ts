import { Controller, Get, Query, UseGuards, ForbiddenException } from '@nestjs/common';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser, type AuthUserPayload } from '../auth/decorators/current-user.decorator';

@Controller('audit-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @Roles('admin')
  async listAuditLogs(
    @CurrentUser() user: AuthUserPayload,
    @Query('action') action?: string,
    @Query('search') search?: string,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization is required');
    }
    const logs = await this.auditService.findForOrganization(
      user.organizationId,
      action,
      search,
    );
    return { logs };
  }
}
