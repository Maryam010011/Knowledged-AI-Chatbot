import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { DocumentsService } from './documents.service';
import {
  ProcessBatchDto,
  RetryDocumentDto,
  UpdateDocumentDto,
} from './dto/document.dto';

@Controller('documents')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUserPayload,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Organization membership required');
    }
    const documents = await this.documentsService.list(
      user.organizationId,
      search,
      status,
    );
    return { documents };
  }

  @Get(':id')
  @Roles('admin')
  async findOne(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization required');
    }
    const document = await this.documentsService.findOne(
      id,
      user.organizationId,
    );
    return { document };
  }

  @Post('upload')
  @Roles('admin')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024 },
    }),
  )
  upload(
    @CurrentUser() user: AuthUserPayload,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization required');
    }
    return this.documentsService.uploadAndPrepare(
      file,
      user.organizationId,
      user.userId,
    );
  }

  @Post('process-batch')
  @Roles('admin')
  processBatch(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: ProcessBatchDto,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization required');
    }
    return this.documentsService.processBatch(
      dto.documentId,
      user.organizationId,
      dto.batchSize ?? 25,
    );
  }

  @Post('retry')
  @Roles('admin')
  retry(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: RetryDocumentDto,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization required');
    }
    return this.documentsService.retry(
      dto.documentId,
      user.organizationId,
      user.userId,
    );
  }

  @Patch(':id')
  @Roles('admin')
  update(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDocumentDto,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization required');
    }
    return this.documentsService.update(
      id,
      user.organizationId,
      user.userId,
      dto,
    );
  }

  @Delete(':id')
  @Roles('admin')
  remove(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    if (!user.organizationId) {
      throw new ForbiddenException('Admin organization required');
    }
    return this.documentsService.remove(id, user.organizationId, user.userId);
  }
}
