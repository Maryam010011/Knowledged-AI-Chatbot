import { IsIn, IsUUID } from 'class-validator';

export class ReviewInviteDto {
  @IsUUID()
  requestId!: string;

  @IsIn(['accept', 'reject'])
  action!: 'accept' | 'reject';
}
