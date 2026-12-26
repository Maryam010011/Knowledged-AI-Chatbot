import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { ChatModule } from './chat/chat.module';
import { DocumentsModule } from './documents/documents.module';
import {
  AuditLog,
  Conversation,
  Document,
  DocumentChunk,
  InviteRequest,
  Message,
  Organization,
  User,
} from './entities';
import { InvitesModule } from './invites/invites.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('DATABASE_URL');
        return {
          type: 'postgres',
          url,
          ssl:
            url && !url.includes('localhost')
              ? { rejectUnauthorized: false }
              : false,
          entities: [
            Organization,
            User,
            InviteRequest,
            Document,
            DocumentChunk,
            Conversation,
            Message,
            AuditLog,
          ],
          synchronize: false,
          retryAttempts: 1,
          retryDelay: 1000,
          extra: {
            connectionTimeoutMillis: 8000,
          },
        };
      },
    }),
    AuditModule,
    AuthModule,
    OrganizationsModule,
    InvitesModule,
    UsersModule,
    DocumentsModule,
    ChatModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
