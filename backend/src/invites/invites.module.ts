import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InviteRequest, User } from '../entities';
import { InvitesController } from './invites.controller';

@Module({
  imports: [TypeOrmModule.forFeature([InviteRequest, User])],
  controllers: [InvitesController],
})
export class InvitesModule {}
