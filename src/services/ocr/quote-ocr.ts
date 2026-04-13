import axios from 'axios';
import { logger } from '../../utils/logger.js';

export interface QuoteOcrProvider {
  name: string;
  recognize(base64: string): Promise<string>;
}

// 腾讯云通用 OCR（用于报价单）
export class TencentGeneralOcrProvider implements QuoteOcrProvider {
  name = 'tencent_general';

  async recognize(base64: string): Promise<string> {
    // 复用腾讯云的通用识别能力
    // 这里简化实现，实际可复用 TencentOcrProvider 的 recognizeGeneral 方法
    const { TencentOcrProvider } = await import('./tencent.js');
    const provider = new TencentOcrProvider();
    return provider.recognizeGeneral(base64);
  }
}

// 本地 PaddleOCR 服务
export class PaddleOcrProvider implements QuoteOcrProvider {
  name = 'paddle';
  private url: string;

  constructor() {
    this.url = process.env.PADDLE_OCR_URL || 'http://localhost:8866/predict/ocr_system';
  }

  async recognize(base64: string): Promise<string> {
    try {
      const response = await axios.post(this.url, {
        images: [base64],
      });
      const results = response.data.results?.[0] || [];
      return results.map((r: { text: string }) => r.text).join('\n');
    } catch (error) {
      logger.error('PaddleOCR failed', { error });
      throw error;
    }
  }
}

// UniOCR 本地服务
export class UniOcrProvider implements QuoteOcrProvider {
  name = 'uniocr';
  private url: string;

  constructor() {
    this.url = process.env.UNIOCR_URL || 'http://localhost:9527/api/ocr';
  }

  async recognize(base64: string): Promise<string> {
    try {
      const response = await axios.post(this.url, {
        base64,
        options: { language: 'ch' },
      });
      return response.data.text || '';
    } catch (error) {
      logger.error('UniOCR failed', { error });
      throw error;
    }
  }
}

// 工厂函数
export function createQuoteOcrProvider(): QuoteOcrProvider {
  const provider = process.env.QUOTE_OCR_PROVIDER || 'tencent_general';

  switch (provider) {
    case 'paddle':
      return new PaddleOcrProvider();
    case 'uniocr':
      return new UniOcrProvider();
    case 'tencent_general':
    default:
      return new TencentGeneralOcrProvider();
  }
}