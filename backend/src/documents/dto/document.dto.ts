import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class UpdateDocumentDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Title cannot be empty' })
  title?: string;

  @IsOptional()
  @IsIn(['processing', 'ready', 'failed'])
  status?: 'processing' | 'ready' | 'failed';
}

export class ProcessBatchDto {
  @IsUUID()
  documentId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  batchSize?: number;
}

export class RetryDocumentDto {
  @IsUUID()
  documentId!: string;
}
