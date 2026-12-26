import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SendChatMessageDto {
  @IsString()
  @IsNotEmpty({ message: 'Message content is required' })
  message!: string;

  @IsOptional()
  @IsUUID()
  conversationId?: string;
}

export class RenameConversationDto {
  @IsString()
  @IsNotEmpty({ message: 'Conversation title is required' })
  @MaxLength(120)
  title!: string;
}
