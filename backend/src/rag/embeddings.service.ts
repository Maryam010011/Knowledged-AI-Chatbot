import { Injectable } from '@nestjs/common';

@Injectable()
export class EmbeddingsService {
  private extractorPromise: Promise<any> | null = null;

  private async getExtractor() {
    if (!this.extractorPromise) {
      this.extractorPromise = (async () => {
        const { pipeline, env } = await import('@xenova/transformers');
        env.useBrowserCache = false;
        env.allowLocalModels = false;
        return pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
      })();
    }
    return this.extractorPromise;
  }

  /**
   * Generates a 384-dimensional normalized embedding vector using all-MiniLM-L6-v2.
   */
  async generateEmbedding(text: string): Promise<number[]> {
    const extractor = await this.getExtractor();
    const cleanedText = text.replace(/\n+/g, ' ').trim();

    if (!cleanedText) {
      return Array.from({ length: 384 }, () => 0);
    }

    const output = await extractor(cleanedText, {
      pooling: 'mean',
      normalize: true,
    });

    return Array.from(output.data as Float32Array);
  }
}
