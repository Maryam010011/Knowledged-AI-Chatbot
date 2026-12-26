import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserRole } from '../../entities';

export interface AuthUserPayload {
  userId: string;
  email: string;
  role: UserRole;
  organizationId: string | null;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUserPayload => {
    const request = ctx.switchToHttp().getRequest<{ user: AuthUserPayload }>();
    return request.user;
  },
);
