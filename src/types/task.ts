// ==================== 枚举定义 ====================

// 车辆类型
export const VehicleType = {
  PRIVATE_GAS: 'private_gas',
  PRIVATE_EV: 'private_ev',
  TRUCK_GAS: 'truck_gas',
  TRUCK_EV: 'truck_ev',
} as const;
export type VehicleType = typeof VehicleType[keyof typeof VehicleType];

export const VEHICLE_LABEL: Record<VehicleType, string> = {
  private_gas: '私家油车',
  private_ev: '私家新能源',
  truck_gas: '货车油车',
  truck_ev: '货车新能源',
};

// 营运属性
export const UseNature = {
  NON_COMMERCIAL: 'non_commercial',
  COMMERCIAL: 'commercial',
  RIDESHARE: 'rideshare',
} as const;
export type UseNature = typeof UseNature[keyof typeof UseNature];

export const USE_LABEL: Record<UseNature, string> = {
  non_commercial: '非营运',
  commercial: '营运',
  rideshare: '网约车',
};

// 业务类型
export const BusinessType = {
  NEW: 'new',
  RENEWAL: 'renewal',
  TRANSFER: 'transfer',
} as const;
export type BusinessType = typeof BusinessType[keyof typeof BusinessType];

export const BIZ_LABEL: Record<BusinessType, string> = {
  new: '新车',
  renewal: '续保',
  transfer: '过户车',
};

// 险种组合
// src/types/task.ts

export const ComboType = {
  COMBO_1: 'combo_1', // 全险
  COMBO_2: 'combo_2', // 交强+三者
  COMBO_3: 'combo_3', // 交强+三者+车损
  COMBO_4: 'combo_4', // 仅交强
  COMBO_5: 'combo_5', // 单三者
} as const;

export type ComboType = typeof ComboType[keyof typeof ComboType];

export const COMBO_LABEL: Record<ComboType, string> = {
  combo_1: '全险',
  combo_2: '交强+三者',
  combo_3: '交强+三者+车损',
  combo_4: '仅交强',
  combo_5: '单三者',
};

// 对话步骤
export const DialogStep = {
  UPLOADING: 'uploading',
  ASK_BUSINESS_TYPE: 'ask_business_type',
  ASK_COMBO: 'ask_combo',
  WAIT_PHONE: 'wait_phone',
  DISPATCHING: 'dispatching',
  WAITING_QUOTE: 'waiting_quote',
  DONE: 'done',
} as const;
export type DialogStep = typeof DialogStep[keyof typeof DialogStep];

// 任务状态
export const TaskStatus = {
  PENDING: 'pending',
  QUOTING: 'quoting',
  QUOTED: 'quoted',
  CLOSED: 'closed',
} as const;
export type TaskStatus = typeof TaskStatus[keyof typeof TaskStatus];

// 车主类型
export const OwnerType = {
  PERSONAL: 'personal',
  COMPANY: 'company',
} as const;
export type OwnerType = typeof OwnerType[keyof typeof OwnerType];

// ==================== 数据库实体 ====================

export interface Session {
  user_id: string;
  step: DialogStep;
  plate: string | null;
  owner_name: string | null;
  owner_type: OwnerType | null;
  vehicle_type: VehicleType | null;
  use_nature: UseNature | null;
  business_type: BusinessType | null;
  phone: string | null;
  city: string | null;
  combos: ComboType[] | null;
  ocr_raw: Record<string, unknown> | null;
  updated_at: string;
}

export interface Task {
  id: string;
  display_id: string;
  user_id: string;
  plate: string | null;
  owner_name: string | null;
  owner_type: OwnerType | null;
  phone: string | null;
  city: string | null;
  vehicle_type: VehicleType | null;
  use_nature: UseNature | null;
  business_type: BusinessType | null;
  combos: ComboType[] | null;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
}

export interface Quote {
  id: string;
  task_id: string;
  channel: string;
  combo: ComboType | null;
  premium: number;
  third_limit: string | null;
  raw_text: string | null;
  created_at: string;
}

export interface ChannelConfig {
  id: string;
  city: string;
  vehicle_type: VehicleType;
  use_nature: UseNature;
  business_type: BusinessType;
  webhook_url: string;
  channels: string[];
  note: string | null;
  created_at: string;
}

// ==================== OCR 相关类型 ====================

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

// ==================== 报价解析结果 ====================

export interface ParsedQuote {
  displayId: string;
  combo: ComboType;
  premium: number;
  thirdLimit?: string;
  channel: string;
}