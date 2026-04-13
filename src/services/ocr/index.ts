import { OcrProvider, OcrResult, ImageType } from './types.js';
import { TencentOcrProvider } from './tencent.js';
//import { AliyunOcrProvider } from './aliyun.js';
import { HuaweiOcrProvider } from './huawei.js';
import { createQuoteOcrProvider, QuoteOcrProvider } from './quote-ocr.js';
import { logger } from '../../utils/logger.js';

// 行驶证 OCR 供应商工厂
function createPrimaryProvider(): OcrProvider {
  const provider = process.env.OCR_PROVIDER || 'tencent';
  switch (provider) {
   // case 'aliyun':
    //  return new AliyunOcrProvider();
    case 'huawei':
      return new HuaweiOcrProvider();
    case 'tencent':
    default:
      return new TencentOcrProvider();
  }
}

function createFallbackProvider(): OcrProvider | null {
  const fallback = process.env.OCR_FALLBACK;
  if (!fallback) return null;
  switch (fallback) {
 //   case 'aliyun':
     // return new AliyunOcrProvider();
    case 'huawei':
      return new HuaweiOcrProvider();
    case 'tencent':
      return new TencentOcrProvider();
    default:
      return null;
  }
}

const primaryProvider = createPrimaryProvider();
const fallbackProvider = createFallbackProvider();
const quoteOcrProvider = createQuoteOcrProvider();

export const ocr = {
  // 行驶证等专用 OCR（带 fallback）
  async recognize(type: ImageType, base64: string): Promise<OcrResult> {
    try {
      const result = await primaryProvider.recognize(type, base64);
      return result;
    } catch (error) {
      logger.warn(`Primary OCR (${primaryProvider.name}) failed, trying fallback`, { error });

      if (fallbackProvider) {
        try {
          const result = await fallbackProvider.recognize(type, base64);
          return result;
        } catch (fallbackError) {
          logger.error('Fallback OCR also failed', { fallbackError });
          throw fallbackError;
        }
      }
      throw error;
    }
  },

  // 报价单通用 OCR
  async recognizeGeneral(base64: string): Promise<string> {
    try {
      const text = await quoteOcrProvider.recognize(base64);
      logger.info(`Quote OCR (${quoteOcrProvider.name}) success`, { textLength: text.length });
      return text;
    } catch (error) {
      logger.error('Quote OCR failed', { error });
      throw error;
    }
  },

  // 获取当前使用的供应商信息
  getProviderInfo(): { primary: string; fallback: string | null; quote: string } {
    return {
      primary: primaryProvider.name,
      fallback: fallbackProvider?.name || null,
      quote: quoteOcrProvider.name,
    };
  },
};

export * from './types.js';
export * from './classifier.js';