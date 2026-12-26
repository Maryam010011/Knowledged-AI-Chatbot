import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { Document, DocumentChunk } from '../entities';
import { chunkText } from '../rag/chunking';
import { EmbeddingsService } from '../rag/embeddings.service';
import { extractTextFromPdfBuffer } from '../rag/pdf';
import { UpdateDocumentDto } from './dto/document.dto';

interface ChunkItem {
  content: string;
  metadata: Record<string, unknown>;
}

interface DocumentJob {
  documentId: string;
  organizationId: string;
  title: string;
  totalPages: number;
  totalChunks: number;
  chunks: ChunkItem[];
}

@Injectable()
export class DocumentsService {
  private readonly uploadsRoot = process.env.VERCEL
    ? path.join(os.tmpdir(), 'uploads')
    : path.join(process.cwd(), 'uploads');
  private readonly jobsRoot = path.join(this.uploadsRoot, '_jobs');

  constructor(
    @InjectRepository(Document)
    private readonly docRepo: Repository<Document>,
    @InjectRepository(DocumentChunk)
    private readonly chunkRepo: Repository<DocumentChunk>,
    private readonly dataSource: DataSource,
    private readonly embeddingsService: EmbeddingsService,
    private readonly auditService: AuditService,
  ) {
    fs.mkdirSync(this.uploadsRoot, { recursive: true });
    fs.mkdirSync(this.jobsRoot, { recursive: true });
  }

  async list(organizationId: string, search?: string, status?: string) {
    const qb = this.docRepo
      .createQueryBuilder('doc')
      .leftJoin('doc.chunks', 'chunk')
      .select([
        'doc.id AS id',
        'doc.title AS title',
        'doc.status AS status',
        'doc.storagePath AS storage_path',
        'doc.createdAt AS created_at',
      ])
      .addSelect('COUNT(chunk.id)::int', 'chunk_count')
      .where('doc.organizationId = :organizationId', { organizationId })
      .groupBy('doc.id')
      .orderBy('doc.createdAt', 'DESC');

    if (status && status !== 'all') {
      qb.andWhere('doc.status = :status', { status });
    }

    if (search && search.trim()) {
      qb.andWhere('LOWER(doc.title) LIKE :q', {
        q: `%${search.trim().toLowerCase()}%`,
      });
    }

    const rows = await qb.getRawMany<{
      id: string;
      title: string;
      status: string;
      storage_path: string;
      created_at: Date;
      chunk_count: number;
    }>();

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      status: r.status,
      storage_path: r.storage_path,
      created_at: r.created_at,
      chunkCount: r.chunk_count || 0,
    }));
  }

  async findOne(id: string, organizationId: string) {
    const doc = await this.docRepo.findOne({
      where: { id, organizationId },
      relations: { uploader: true },
    });
    if (!doc) {
      throw new NotFoundException('Document not found');
    }
    const chunkCount = await this.chunkRepo.count({ where: { documentId: id } });
    return {
      id: doc.id,
      title: doc.title,
      status: doc.status,
      storage_path: doc.storagePath,
      created_at: doc.createdAt,
      chunkCount,
      uploadedBy: doc.uploader
        ? { id: doc.uploader.id, fullName: doc.uploader.fullName, email: doc.uploader.email }
        : null,
    };
  }

  async uploadAndPrepare(
    file: Express.Multer.File,
    organizationId: string,
    actorId: string,
  ) {
    if (!file) {
      throw new BadRequestException('No PDF file provided');
    }
    if (!file.originalname.toLowerCase().endsWith('.pdf')) {
      throw new BadRequestException('Only PDF documents are supported');
    }

    const orgDir = path.join(this.uploadsRoot, organizationId);
    fs.mkdirSync(orgDir, { recursive: true });

    const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${organizationId}/${Date.now()}_${sanitizedName}`;
    const fullDiskPath = path.join(this.uploadsRoot, storagePath);
    fs.writeFileSync(fullDiskPath, file.buffer);

    const doc = await this.docRepo.save(
      this.docRepo.create({
        organizationId,
        title: file.originalname,
        storagePath,
        uploadedBy: actorId,
        status: 'processing',
      }),
    );

    await this.auditService.record({
      actorId,
      organizationId,
      action: 'CREATE',
      entityType: 'Document',
      entityId: doc.id,
      summary: `Uploaded coaching PDF "${doc.title}"`,
    });

    try {
      const job = await this.prepareDocumentJob(doc.id, file.buffer);
      return {
        success: true,
        document: {
          id: doc.id,
          title: doc.title,
          status: 'processing' as const,
          totalChunks: job.totalChunks,
          processedChunks: 0,
          done: false,
          totalPages: job.totalPages,
        },
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      doc.status = 'failed';
      await this.docRepo.save(doc);
      throw new BadRequestException(`Failed to process PDF: ${message}`);
    }
  }

  private async prepareDocumentJob(
    documentId: string,
    pdfBuffer?: Buffer,
  ): Promise<DocumentJob> {
    const doc = await this.docRepo.findOne({ where: { id: documentId } });
    if (!doc) {
      throw new NotFoundException('Document record not found');
    }

    let buffer = pdfBuffer;
    if (!buffer) {
      const diskPath = path.join(this.uploadsRoot, doc.storagePath);
      const fallbackDataPath = path.join(process.cwd(), '..', 'data', doc.title);
      if (fs.existsSync(diskPath)) {
        buffer = fs.readFileSync(diskPath);
      } else if (fs.existsSync(fallbackDataPath)) {
        buffer = fs.readFileSync(fallbackDataPath);
      }
    }

    if (!buffer || buffer.length === 0) {
      throw new NotFoundException(`Could not locate PDF file for ${doc.title}`);
    }

    const extracted = await extractTextFromPdfBuffer(buffer);
    if (!extracted.text || extracted.text.trim().length === 0) {
      throw new BadRequestException(
        'No readable text found in PDF (file may contain only scanned images).',
      );
    }

    const rawChunks = chunkText(extracted.text, 220, 40);
    if (rawChunks.length === 0) {
      throw new BadRequestException('Could not create chunks from extracted text.');
    }

    const job: DocumentJob = {
      documentId: doc.id,
      organizationId: doc.organizationId,
      title: doc.title,
      totalPages: extracted.numpages,
      totalChunks: rawChunks.length,
      chunks: rawChunks.map((c, index) => ({
        content: c.content,
        metadata: {
          ...c.metadata,
          chunkIndex: index,
          documentTitle: doc.title,
          totalPages: extracted.numpages,
        },
      })),
    };

    const jobFile = path.join(this.jobsRoot, `${doc.id}.json`);
    fs.writeFileSync(jobFile, JSON.stringify(job), 'utf-8');
    return job;
  }

  async processBatch(
    documentId: string,
    organizationId: string,
    batchSize = 25,
  ) {
    const doc = await this.docRepo.findOne({ where: { id: documentId } });
    if (!doc) {
      throw new NotFoundException('Document not found');
    }
    if (doc.organizationId !== organizationId) {
      throw new ForbiddenException('Cross-tenant document access denied');
    }

    const jobFile = path.join(this.jobsRoot, `${documentId}.json`);
    let job: DocumentJob;
    if (fs.existsSync(jobFile)) {
      job = JSON.parse(fs.readFileSync(jobFile, 'utf-8')) as DocumentJob;
    } else {
      job = await this.prepareDocumentJob(documentId);
    }

    const existingCount = await this.chunkRepo.count({ where: { documentId } });
    if (existingCount >= job.totalChunks) {
      doc.status = 'ready';
      await this.docRepo.save(doc);
      if (fs.existsSync(jobFile)) fs.unlinkSync(jobFile);
      return {
        done: true,
        totalChunks: job.totalChunks,
        processedChunks: existingCount,
        status: 'ready' as const,
      };
    }

    const batch = job.chunks.slice(existingCount, existingCount + batchSize);
    for (const chunk of batch) {
      const embedding = await this.embeddingsService.generateEmbedding(
        chunk.content,
      );
      const vectorLiteral = `[${embedding.join(',')}]`;
      await this.dataSource.query(
        `INSERT INTO document_chunks (document_id, organization_id, content, embedding, metadata)
         VALUES ($1, $2, $3, $4::vector, $5::jsonb)`,
        [
          documentId,
          organizationId,
          chunk.content,
          vectorLiteral,
          JSON.stringify(chunk.metadata),
        ],
      );
    }

    const newTotal = existingCount + batch.length;
    const isDone = newTotal >= job.totalChunks;
    if (isDone) {
      doc.status = 'ready';
      await this.docRepo.save(doc);
      if (fs.existsSync(jobFile)) fs.unlinkSync(jobFile);
    }

    return {
      done: isDone,
      totalChunks: job.totalChunks,
      processedChunks: newTotal,
      status: isDone ? ('ready' as const) : ('processing' as const),
    };
  }

  async retry(documentId: string, organizationId: string, actorId: string) {
    const doc = await this.docRepo.findOne({
      where: { id: documentId, organizationId },
    });
    if (!doc) {
      throw new NotFoundException('Document not found');
    }

    await this.chunkRepo.delete({ documentId });
    doc.status = 'processing';
    await this.docRepo.save(doc);

    await this.prepareDocumentJob(documentId);
    const result = await this.processBatch(documentId, organizationId, 25);

    await this.auditService.record({
      actorId,
      organizationId,
      action: 'UPDATE',
      entityType: 'Document',
      entityId: doc.id,
      summary: `Re-triggered ingestion for "${doc.title}"`,
    });

    return {
      success: true,
      documentId: doc.id,
      ...result,
    };
  }

  async update(
    id: string,
    organizationId: string,
    actorId: string,
    dto: UpdateDocumentDto,
  ) {
    const doc = await this.docRepo.findOne({
      where: { id, organizationId },
    });
    if (!doc) {
      throw new NotFoundException('Document not found');
    }

    const prevTitle = doc.title;
    if (dto.title !== undefined) {
      doc.title = dto.title.trim();
    }
    if (dto.status !== undefined) {
      doc.status = dto.status;
    }

    const saved = await this.docRepo.save(doc);

    await this.auditService.record({
      actorId,
      organizationId,
      action: 'UPDATE',
      entityType: 'Document',
      entityId: saved.id,
      summary: `Updated document "${prevTitle}" → "${saved.title}" (status: ${saved.status})`,
    });

    return { success: true, document: saved };
  }

  async remove(id: string, organizationId: string, actorId: string) {
    const doc = await this.docRepo.findOne({
      where: { id, organizationId },
    });
    if (!doc) {
      throw new NotFoundException('Document not found');
    }

    const title = doc.title;
    const diskPath = path.join(this.uploadsRoot, doc.storagePath);
    if (fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }
    const jobFile = path.join(this.jobsRoot, `${id}.json`);
    if (fs.existsSync(jobFile)) {
      fs.unlinkSync(jobFile);
    }

    await this.docRepo.remove(doc);

    await this.auditService.record({
      actorId,
      organizationId,
      action: 'DELETE',
      entityType: 'Document',
      entityId: id,
      summary: `Deleted coaching document "${title}"`,
    });

    return { success: true };
  }
}
