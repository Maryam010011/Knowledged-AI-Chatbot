export interface DocumentChunk {
  content: string;
  metadata: {
    chunkIndex: number;
    estimatedTokens: number;
    charLength: number;
    pageNumber?: number;
  };
}

function estimateTokens(text: string): number {
  return Math.ceil(text.trim().split(/\s+/).length * 1.33);
}

/**
 * Split text into semantic chunks for all-MiniLM-L6-v2 embedding generation.
 */
export function chunkText(
  text: string,
  targetTokenSize = 220,
  tokenOverlap = 40,
): DocumentChunk[] {
  if (!text || !text.trim()) return [];

  const rawParagraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const chunks: DocumentChunk[] = [];
  let currentChunkParagraphs: string[] = [];
  let currentTokenCount = 0;
  let chunkIndex = 0;

  for (const paragraph of rawParagraphs) {
    const paraTokens = estimateTokens(paragraph);

    if (paraTokens > targetTokenSize * 1.2) {
      const sentences = paragraph.split(/(?<=[.?!])\s+/);
      for (const sentence of sentences) {
        const sentenceTokens = estimateTokens(sentence);
        if (
          currentTokenCount + sentenceTokens > targetTokenSize &&
          currentChunkParagraphs.length > 0
        ) {
          const chunkStr = currentChunkParagraphs.join('\n\n');
          chunks.push({
            content: chunkStr,
            metadata: {
              chunkIndex: chunkIndex++,
              estimatedTokens: estimateTokens(chunkStr),
              charLength: chunkStr.length,
            },
          });
          currentChunkParagraphs = keepOverlap(
            currentChunkParagraphs,
            tokenOverlap,
          );
          currentTokenCount = estimateTokens(
            currentChunkParagraphs.join('\n\n'),
          );
        }
        currentChunkParagraphs.push(sentence);
        currentTokenCount += sentenceTokens;
      }
      continue;
    }

    if (
      currentTokenCount + paraTokens > targetTokenSize &&
      currentChunkParagraphs.length > 0
    ) {
      const chunkStr = currentChunkParagraphs.join('\n\n');
      chunks.push({
        content: chunkStr,
        metadata: {
          chunkIndex: chunkIndex++,
          estimatedTokens: estimateTokens(chunkStr),
          charLength: chunkStr.length,
        },
      });
      currentChunkParagraphs = keepOverlap(
        currentChunkParagraphs,
        tokenOverlap,
      );
      currentTokenCount = estimateTokens(currentChunkParagraphs.join('\n\n'));
    }

    currentChunkParagraphs.push(paragraph);
    currentTokenCount += paraTokens;
  }

  if (currentChunkParagraphs.length > 0) {
    const chunkStr = currentChunkParagraphs.join('\n\n');
    chunks.push({
      content: chunkStr,
      metadata: {
        chunkIndex: chunkIndex++,
        estimatedTokens: estimateTokens(chunkStr),
        charLength: chunkStr.length,
      },
    });
  }

  return chunks;
}

function keepOverlap(
  paragraphs: string[],
  targetOverlapTokens: number,
): string[] {
  const overlap: string[] = [];
  let tokens = 0;

  for (let i = paragraphs.length - 1; i >= 0; i--) {
    const pTokens = estimateTokens(paragraphs[i]);
    if (tokens + pTokens <= targetOverlapTokens || overlap.length === 0) {
      overlap.unshift(paragraphs[i]);
      tokens += pTokens;
    } else {
      break;
    }
  }

  return overlap;
}
