import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ChatService } from './chat.service';
import { RenameConversationDto, SendChatMessageDto } from './dto/chat.dto';

@Controller()
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('conversations')
  async getConversations(
    @CurrentUser() user: AuthUserPayload,
    @Query('conversationId') conversationId?: string,
  ) {
    if (conversationId) {
      const messages = await this.chatService.getMessages(
        conversationId,
        user.userId,
      );
      return { messages };
    }
    const conversations = await this.chatService.listConversations(user.userId);
    return { conversations };
  }

  @Patch('conversations/:id')
  renameConversation(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RenameConversationDto,
  ) {
    return this.chatService.renameConversation(id, user.userId, dto.title);
  }

  @Delete('conversations/:id')
  deleteConversation(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.chatService.deleteConversation(id, user.userId);
  }

  @Post('chat')
  sendMessage(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chatService.sendMessage(
      user.userId,
      user.organizationId,
      dto.message,
      dto.conversationId,
    );
  }
}
