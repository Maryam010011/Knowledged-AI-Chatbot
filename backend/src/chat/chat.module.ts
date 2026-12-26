import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Conversation, Message } from '../entities';
import { DocumentsModule } from '../documents/documents.module';
import { GroqService } from '../rag/groq.service';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

@Module({
  imports: [TypeOrmModule.forFeature([Conversation, Message]), DocumentsModule],
  controllers: [ChatController],
  providers: [ChatService, GroqService],
})
export class ChatModule {}
