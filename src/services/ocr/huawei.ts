import axios from 'axios';
import { OcrProvider, OcrResult, ImageType } from './types.js';
import { logger } from '../../utils/logger.js';

export class HuaweiOcrProvider implements OcrProvider {
  name = 'huawei';
  private token: string | null = null;
  private tokenExpiry: number = 0;

  private async getToken(): Promise<string> {
    if (this.token && Date.now() < this.tokenExpiry) {
      return this.token;
    }

    const ak = process.env.HUAWEI_AK!;
    const sk = process.env.HUAWEI_SK!;
    const region = process.env.HUAWEI_REGION || 'cn-north-4';

    const response = await axios.post(
      `https://iam.${region}.myhuaweicloud.com/v3/auth/tokens`,
      {
        auth: {
          identity: {
            methods: ['hw_ak_sk'],
            hw_ak_sk: {
              access_key: ak,
              secret_key: sk,
            },
          },
          scope: {
            project: {
              name: region,
            },
          },
        },
      },
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );

    this.token = response.headers['x-subject-token'];
    this.tokenExpiry = Date.now() + 20 * 60 * 1000; // 20 minutes
    return this.token!;
  }

  async recognize(type: ImageType, base64: string): Promise<OcrResult> {
    // 华为云这里主要做通用识别，作为兜底
    const rawText = await this.recognizeGeneral(base64);
    return { provider: this.name, raw_text: rawText };
  }

  async recognizeGeneral(base64: string): Promise<string> {
    try {
      const token = await this.getToken();
      const region = process.env.HUAWEI_REGION || 'cn-north-4';
      const endpoint = `https://ocr.${region}.myhuaweicloud.com/v2/${process.env.HUAWEI_PROJECT_ID}/ocr/general-text`;

      const response = await axios.post(
        endpoint,
        {
          image: base64.replace(/^data:image\/\w+;base64,/, ''),
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-Auth-Token': token,
          },
        }
      );

      const words = response.data.result?.words_block_list?.map((b: { words: string }) => b.words) || [];
      return words.join('\n');
    } catch (error) {
      logger.error('Huawei OCR general failed', { error });
      throw error;
    }
  }
}