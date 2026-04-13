// src/services/ocr/tencent.ts
// 腾讯云 OCR - 行驶证识别（基于官方 API 文档）

import * as tencentcloud from 'tencentcloud-sdk-nodejs-ocr';
import { OcrProvider, OcrResult, ImageType } from './types.js';
import { logger } from '../../utils/logger.js';

const OcrClient = tencentcloud.ocr.v20181119.Client;

export class TencentOcrProvider implements OcrProvider {
  name = 'tencent';
  private client: InstanceType<typeof OcrClient>;

  constructor() {
    const clientConfig = {
      credential: {
        secretId: process.env.TENCENT_SECRET_ID!,
        secretKey: process.env.TENCENT_SECRET_KEY!,
      },
      region: process.env.TENCENT_REGION || 'ap-guangzhou',
      profile: {
        httpProfile: {
          endpoint: 'ocr.tencentcloudapi.com',
          reqTimeout: 30,
        },
      },
    };
    this.client = new OcrClient(clientConfig);
  }

  async recognize(type: ImageType, base64: string): Promise<OcrResult> {
    if (type === 'license') {
      return this.recognizeLicense(base64);
    }
    if (type === 'id_card') {
      return this.recognizeIdCard(base64);
    }
    if (type === 'biz_license') {
      return this.recognizeBizLicense(base64);
    }
    const rawText = await this.recognizeGeneral(base64);
    return { provider: this.name, raw_text: rawText };
  }

  async recognizeLicense(base64: string): Promise<OcrResult> {
    try {
      const pureBase64 = base64.replace(/^data:image\/\w+;base64,/, '');

      const params = {
        ImageBase64: pureBase64,
        CardSide: 'FRONT',
      };

      const response = await this.client.VehicleLicenseOCR(params);

      // 修复：将 (number | bigint)[] 转换为 number[]
      const warnCodes = response.RecognizeWarnCode?.map(code => Number(code));
      const warnings = this.parseWarnings(warnCodes, response.RecognizeWarnMsg);

      if (warnings.length > 0) {
        logger.warn('Tencent OCR license warnings', { warnings });
      }

      const frontInfo = response.FrontInfo;

      const result: OcrResult = {
        provider: this.name,
        plate: frontInfo?.PlateNo || undefined,
        owner_name: frontInfo?.Owner || undefined,
        license_issue_date: frontInfo?.IssueDate || undefined,
        vehicle_type_raw: frontInfo?.VehicleType || undefined,
        use_nature_raw: frontInfo?.UseCharacter || undefined,
        confidence: warnings.length === 0 ? 1.0 : 0.8,
      };

      logger.info('Tencent OCR license success', {
        plate: result.plate,
        owner: result.owner_name,
        vehicleType: result.vehicle_type_raw,
        useNature: result.use_nature_raw,
        warnings: warnings.length,
      });

      return result;
    } catch (error: any) {
      logger.error('Tencent OCR license failed', {
        error: error.message,
        code: error.code,
      });
      throw error;
    }
  }

  async recognizeIdCard(base64: string): Promise<OcrResult> {
    try {
      const pureBase64 = base64.replace(/^data:image\/\w+;base64,/, '');

      const params = {
        ImageBase64: pureBase64,
        CardSide: 'FRONT',
      };

      const response = await this.client.IDCardOCR(params);

      return {
        provider: this.name,
        id_name: response.Name || undefined,
        id_number: response.IdNum || undefined,
      };
    } catch (error: any) {
      logger.error('Tencent OCR id_card failed', {
        error: error.message,
        code: error.code,
      });
      throw error;
    }
  }

  async recognizeBizLicense(base64: string): Promise<OcrResult> {
    try {
      const pureBase64 = base64.replace(/^data:image\/\w+;base64,/, '');

      const params = {
        ImageBase64: pureBase64,
      };

      const response = await this.client.BizLicenseOCR(params);

      // 修复：营业执照返回的字段名不同
      // 根据腾讯云文档，营业执照识别返回的字段在 response 中
      const responseAny = response as any;

      return {
        provider: this.name,
        company_name: responseAny.CompanyName || responseAny.Name || undefined,
        credit_code: responseAny.CreditCode || responseAny.RegNum || undefined,
      };
    } catch (error: any) {
      logger.error('Tencent OCR biz_license failed', {
        error: error.message,
        code: error.code,
      });
      throw error;
    }
  }

  async recognizeGeneral(base64: string): Promise<string> {
    try {
      const pureBase64 = base64.replace(/^data:image\/\w+;base64,/, '');

      const params = {
        ImageBase64: pureBase64,
      };

      const response = await this.client.GeneralBasicOCR(params);

      const texts = response.TextDetections?.map((d) => d.DetectedText).join('\n') || '';
      return texts;
    } catch (error: any) {
      logger.error('Tencent OCR general failed', {
        error: error.message,
        code: error.code,
      });
      throw error;
    }
  }

  private parseWarnings(
    warnCodes?: number[],
    warnMsgs?: string[]
  ): string[] {
    const warnings: string[] = [];

    const warnMap: Record<number, string> = {
      [-9102]: '复印件告警',
      [-9103]: '翻拍件告警',
      [-9104]: '反光告警',
      [-9105]: '模糊告警',
      [-9106]: '边框不完整告警',
    };

    if (warnCodes) {
      for (const code of warnCodes) {
        const msg = warnMap[code] || `未知告警: ${code}`;
        warnings.push(msg);
      }
    }

    if (warnMsgs) {
      const msgMap: Record<string, string> = {
        'WARN_DRIVER_LICENSE_COPY_CARD': '复印件告警',
        'WARN_DRIVER_LICENSE_SCREENED_CARD': '翻拍件告警',
        'WARN_DRIVER_LICENSE_REFLECTION': '反光告警',
        'WARN_DRIVER_LICENSE_BLUR': '模糊告警',
        'WARN_DRIVER_LICENSE_BORDER_INCOMPLETE': '边框不完整告警',
      };

      for (const msg of warnMsgs) {
        const translated = msgMap[msg] || msg;
        if (!warnings.includes(translated)) {
          warnings.push(translated);
        }
      }
    }

    return warnings;
  }
}