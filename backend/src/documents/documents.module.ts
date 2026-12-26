import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Document, DocumentChunk } from '../entities';
import { EmbeddingsService } from '../rag/embeddings.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';

@Module({
  imports: [TypeOrmModule.forFeature([Document, DocumentChunk])],
  controllers: [DocumentsController],
  providers: [DocumentsService, EmbeddingsService],
  exports: [EmbeddingsService],
})
export class DocumentsModule {}
