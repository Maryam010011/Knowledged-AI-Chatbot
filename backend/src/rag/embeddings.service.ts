import { Injectable } from '@nestjs/common';
import * as os from 'os';
import * as path from 'path';
import { pathToFileURL } from 'url';

@Injectable()
export class EmbeddingsService {
  private extractorPromise: Promise<any> | null = null;

  private async getExtractor() {
    if (!this.extractorPromise) {
      this.extractorPromise = (async () => {
        const dynamicImport = new Function(
          'specifier',
          'return import(specifier)',
        ) as (specifier: string) => Promise<any>;
        const resolved = pathToFileURL(
          require.resolve('@xenova/transformers'),
        ).href;
        const { pipeline, env } = await dynamicImport(resolved);
        env.useBrowserCache = false;
        env.allowLocalModels = false;
        env.cacheDir =
          process.env.TRANSFORMERS_CACHE ||
          path.join(os.tmpdir(), 'transformers-cache');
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
