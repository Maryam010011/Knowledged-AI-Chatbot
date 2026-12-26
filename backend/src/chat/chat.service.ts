import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Conversation, Message } from '../entities';
import { EmbeddingsService } from '../rag/embeddings.service';
import { GroqService } from '../rag/groq.service';

const SIMILARITY_THRESHOLD = 0.5;
const TOP_K = 5;

function sanitizeAssistantReply(reply: string): string {
  if (!reply) return reply;
  const disclaimerPattern =
    /(?:\n\n|\s)*(?:Note:?\s*)?(?:I can only answer questions using|I couldn't find (?:additional|more|relevant) coaching materials|Please ask something related to cricket)[\s\S]*$/i;
  const match = reply.match(disclaimerPattern);
  if (match && match.index && match.index > 50) {
    return reply.slice(0, match.index).trim();
  }
  return reply.trim();
}

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(Conversation)
    private readonly convRepo: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly msgRepo: Repository<Message>,
    private readonly dataSource: DataSource,
    private readonly embeddingsService: EmbeddingsService,
    private readonly groqService: GroqService,
  ) {}

  async listConversations(userId: string) {
    return this.convRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async getMessages(conversationId: string, userId: string) {
    const conv = await this.convRepo.findOne({
      where: { id: conversationId, userId },
    });
    if (!conv) {
      throw new NotFoundException('Conversation not found');
    }
    return this.msgRepo.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
  }

  async renameConversation(
    conversationId: string,
    userId: string,
    title: string,
  ) {
    const conv = await this.convRepo.findOne({
      where: { id: conversationId, userId },
    });
    if (!conv) {
      throw new NotFoundException('Conversation not found');
    }
    conv.title = title.trim();
    const saved = await this.convRepo.save(conv);
    return { success: true, conversation: saved };
  }

  async deleteConversation(conversationId: string, userId: string) {
    const conv = await this.convRepo.findOne({
      where: { id: conversationId, userId },
    });
    if (!conv) {
      throw new NotFoundException('Conversation not found');
    }
    await this.convRepo.remove(conv);
    return { success: true };
  }

  async sendMessage(
    userId: string,
    organizationId: string | null,
    message: string,
    conversationId?: string,
  ) {
    if (!organizationId) {
      throw new ForbiddenException(
        'You are not assigned to an academy. Please contact your coach.',
      );
    }

    let activeConversationId = conversationId;
    if (!activeConversationId) {
      const title =
        message.slice(0, 40) + (message.length > 40 ? '...' : '');
      const conv = await this.convRepo.save(
        this.convRepo.create({
          userId,
          organizationId,
          title,
        }),
      );
      activeConversationId = conv.id;
    } else {
      const existing = await this.convRepo.findOne({
        where: { id: activeConversationId, userId },
      });
      if (!existing) {
        throw new NotFoundException('Conversation not found');
      }
    }

    const rawHistory = await this.msgRepo.find({
      where: { conversationId: activeConversationId },
      order: { createdAt: 'ASC' },
      take: 6,
    });
    const historyMessages = rawHistory.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    let searchTargetQuery = message;
    if (historyMessages.length > 0) {
      searchTargetQuery = await this.groqService.reformulateFollowUpQuery({
        message,
        history: historyMessages,
      });
    }

    await this.msgRepo.save(
      this.msgRepo.create({
        conversationId: activeConversationId,
        role: 'user',
        content: message,
      }),
    );

    const queryEmbedding = await this.embeddingsService
      .generateEmbedding(searchTargetQuery)
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        throw new InternalServerErrorException(`Embedding error: ${msg}`);
      });
    const vectorLiteral = `[${queryEmbedding.join(',')}]`;

    const matchingChunks = (await this.dataSource.query(
      `SELECT
         dc.id,
         dc.document_id,
         dc.content,
         dc.metadata,
         1 - (dc.embedding <=> $1::vector) AS similarity
       FROM document_chunks dc
       WHERE dc.organization_id = $2
         AND dc.embedding IS NOT NULL
         AND (1 - (dc.embedding <=> $1::vector)) >= $3
       ORDER BY dc.embedding <=> $1::vector ASC
       LIMIT $4`,
      [vectorLiteral, organizationId, SIMILARITY_THRESHOLD, TOP_K],
    )) as Array<{
      id: string;
      document_id: string;
      content: string;
      metadata: Record<string, unknown>;
      similarity: number;
    }>;

    const validChunks = matchingChunks.filter(
      (c) => Number(c.similarity) >= SIMILARITY_THRESHOLD,
    );
    const bestSimilarity =
      validChunks.length > 0 ? Number(validChunks[0].similarity) : 0;

    let assistantReply = '';
    let sources: Array<{
      documentTitle: string;
      chunkIndex?: number;
      similarity: string;
      excerpt: string;
    }> = [];

    if (validChunks.length === 0 || bestSimilarity < SIMILARITY_THRESHOLD) {
      const lastAssistantMsg = historyMessages
        .filter((m) => m.role === 'assistant')
        .pop();
      const lower = message.toLowerCase();
      const isRefiningPriorAnswer =
        lastAssistantMsg &&
        !lastAssistantMsg.content.includes(
          'I can only answer questions using the cricket coaching articles',
        ) &&
        (lower.includes('summarize') ||
          lower.includes('bullet point') ||
          lower.includes('simplify') ||
          lower.includes('explain further') ||
          lower.includes('clarify'));

      if (isRefiningPriorAnswer) {
        const rawReply = await this.groqService.callChatCompletion({
          messages: [
            ...historyMessages,
            { role: 'user', content: message },
          ],
          contextChunks: [],
        });
        assistantReply = sanitizeAssistantReply(rawReply);
      } else {
        assistantReply =
          await this.groqService.generateFallbackWithCounterQuestion({
            message,
            history: [
              ...historyMessages,
              { role: 'user', content: message },
            ],
          });
      }
    } else {
      const contextTexts = validChunks.map((c) => c.content);
      const rawReply = await this.groqService.callChatCompletion({
        messages: [
          ...historyMessages,
          { role: 'user', content: message },
        ],
        contextChunks: contextTexts,
      });
      assistantReply = sanitizeAssistantReply(rawReply);

      sources = validChunks.map((c) => ({
        documentTitle:
          (c.metadata?.documentTitle as string) || 'Coaching Document',
        chunkIndex: c.metadata?.chunkIndex as number | undefined,
        similarity: (Number(c.similarity) * 100).toFixed(1),
        excerpt: c.content.slice(0, 160) + '...',
      }));
    }

    await this.msgRepo.save(
      this.msgRepo.create({
        conversationId: activeConversationId,
        role: 'assistant',
        content: assistantReply,
      }),
    );

    return {
      reply: assistantReply,
      conversationId: activeConversationId,
      sources,
      similarity: bestSimilarity,
    };
  }
}
