import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, Repository } from 'typeorm';
import { InviteRequest, Organization, User } from '../entities';
import { AuditService } from '../audit/audit.service';
import { JoinRequestDto, LoginDto, SignupCoachDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Organization)
    private readonly orgRepo: Repository<Organization>,
    @InjectRepository(InviteRequest)
    private readonly inviteRepo: Repository<InviteRequest>,
    private readonly jwtService: JwtService,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  private signToken(user: User): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  private sanitizeUser(user: User, organization?: Organization | null) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      organizationId: user.organizationId,
      organization: organization
        ? {
            id: organization.id,
            name: organization.name,
            inviteCode: organization.inviteCode,
          }
        : undefined,
      createdAt: user.createdAt,
    };
  }

  async signupCoach(dto: SignupCoachDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.userRepo.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const inviteCode = Math.random().toString(36).substring(2, 10);

    const { user, org } = await this.dataSource.transaction(async (manager) => {
      const orgEntity = manager.create(Organization, {
        name: dto.academyName.trim(),
        inviteCode,
      });
      const savedOrg = await manager.save(Organization, orgEntity);

      const userEntity = manager.create(User, {
        email,
        passwordHash,
        fullName: dto.fullName.trim(),
        role: 'admin',
        organizationId: savedOrg.id,
      });
      const savedUser = await manager.save(User, userEntity);

      return { user: savedUser, org: savedOrg };
    });

    await this.auditService.record({
      actorId: user.id,
      organizationId: org.id,
      action: 'CREATE',
      entityType: 'Organization',
      entityId: org.id,
      summary: `Coach ${user.fullName} created academy "${org.name}"`,
    });

    const accessToken = this.signToken(user);
    return {
      success: true,
      accessToken,
      user: this.sanitizeUser(user, org),
    };
  }

  async joinRequest(dto: JoinRequestDto) {
    const email = dto.email.trim().toLowerCase();
    const org = await this.orgRepo.findOne({
      where: { inviteCode: dto.inviteCode.trim() },
    });

    if (!org) {
      throw new NotFoundException('Invalid or expired academy invite code');
    }

    let user = await this.userRepo.findOne({ where: { email } });
    if (user && user.organizationId) {
      throw new ConflictException(
        'This email is already registered with an academy',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    if (!user) {
      user = this.userRepo.create({
        email,
        passwordHash,
        fullName: dto.fullName.trim(),
        role: 'member',
        organizationId: null, // assigned when coach approves
      });
      user = await this.userRepo.save(user);
    }

    const existingPending = await this.inviteRepo.findOne({
      where: { email, organizationId: org.id, status: 'pending' },
    });

    if (!existingPending) {
      await this.inviteRepo.save(
        this.inviteRepo.create({
          organizationId: org.id,
          email,
          fullName: dto.fullName.trim(),
          status: 'pending',
        }),
      );
    }

    const accessToken = this.signToken(user);
    return {
      success: true,
      accessToken,
      organizationName: org.name,
      user: this.sanitizeUser(user, null),
    };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userRepo.findOne({
      where: { email },
      relations: { organization: true },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }

    let inviteStatus: string | null = null;
    if (user.role === 'member' && !user.organizationId) {
      const latestReq = await this.inviteRepo.findOne({
        where: { email: user.email },
        order: { requestedAt: 'DESC' },
      });
      inviteStatus = latestReq?.status || 'pending';
    }

    const accessToken = this.signToken(user);
    return {
      accessToken,
      inviteStatus,
      user: this.sanitizeUser(user, user.organization),
    };
  }

  async getMe(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      relations: { organization: true },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    let inviteStatus: string | null = null;
    if (user.role === 'member' && !user.organizationId) {
      const latestReq = await this.inviteRepo.findOne({
        where: { email: user.email },
        order: { requestedAt: 'DESC' },
      });
      inviteStatus = latestReq?.status || 'pending';
    }

    return {
      user: this.sanitizeUser(user, user.organization),
      inviteStatus,
    };
  }

  async getRequestStatus(emailParam: string) {
    if (!emailParam) {
      throw new BadRequestException('Email query parameter is required');
    }

    const email = emailParam.trim().toLowerCase();
    const latestReq = await this.inviteRepo.findOne({
      where: { email },
      relations: { organization: true },
      order: { requestedAt: 'DESC' },
    });

    if (!latestReq) {
      return { status: 'not_found', academyName: null };
    }

    return {
      status: latestReq.status,
      academyName: latestReq.organization?.name || null,
    };
  }
}
