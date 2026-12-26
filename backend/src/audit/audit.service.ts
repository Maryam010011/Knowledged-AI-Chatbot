import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../entities';

export interface RecordAuditParams {
  actorId: string;
  organizationId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async record(params: RecordAuditParams): Promise<AuditLog> {
    const entry = this.auditRepo.create({
      actorId: params.actorId,
      organizationId: params.organizationId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      summary: params.summary,
    });
    return this.auditRepo.save(entry);
  }

  async findForOrganization(
    organizationId: string,
    action?: string,
    search?: string,
  ) {
    const qb = this.auditRepo
      .createQueryBuilder('audit')
      .leftJoinAndSelect('audit.actor', 'actor')
      .where('audit.organizationId = :organizationId', { organizationId })
      .orderBy('audit.createdAt', 'DESC')
      .take(100);

    if (action && action !== 'all') {
      qb.andWhere('audit.action = :action', { action: action.toUpperCase() });
    }

    if (search && search.trim()) {
      qb.andWhere(
        '(LOWER(audit.summary) LIKE :q OR LOWER(audit.entityType) LIKE :q OR LOWER(actor.email) LIKE :q)',
        { q: `%${search.trim().toLowerCase()}%` },
      );
    }

    const logs = await qb.getMany();
    return logs.map((log) => ({
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      summary: log.summary,
      createdAt: log.createdAt,
      actor: log.actor
        ? {
            id: log.actor.id,
            email: log.actor.email,
            fullName: log.actor.fullName,
            role: log.actor.role,
          }
        : null,
    }));
  }
}
