export type ImageType = 'license' | 'id_card' | 'biz_license' | 'invoice' | 'general';

export interface OcrResult {
  // 行驶证字段
  plate?: string;
  owner_name?: string;
  license_issue_date?: string;
  vehicle_type_raw?: string;
  use_nature_raw?: string;
  // 身份证字段
  id_name?: string;
  id_number?: string;
  // 营业执照字段
  company_name?: string;
  credit_code?: string;
  // 通用 OCR 返回
  raw_text?: string;
  // 元数据
  provider: string;
  confidence?: number;
}

export interface OcrProvider {
  name: string;
  recognize(type: ImageType, base64: string): Promise<OcrResult>;
  recognizeGeneral?(base64: string): Promise<string>;
}