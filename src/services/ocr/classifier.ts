import { OcrResult, ImageType } from './types.js';
import { VehicleType, UseNature, BusinessType } from '../../types/task.js';
import dayjs from 'dayjs';

export interface ClassifiedVehicle {
  vehicle_type: VehicleType;
  use_nature: UseNature;
}

// 车辆类型 + 营运属性（全部从行驶证自动识别）
export function classifyVehicle(ocr: OcrResult): ClassifiedVehicle {
  const vt = ocr.vehicle_type_raw || '';
  const un = ocr.use_nature_raw || '';

  const isEV = /电动|纯电|混动|新能源/i.test(vt);
  const isTruck = /货车|卡车|牵引|重型|轻型|厢式|栏板/i.test(vt);
  const isCommercial = /营运/.test(un) && !/非营运/.test(un);
  const isRideshare = /预约出租客运|网约车/.test(un);

  const vehicle_type: VehicleType =
    isTruck && isEV ? VehicleType.TRUCK_EV :
    isTruck ? VehicleType.TRUCK_GAS :
    isEV ? VehicleType.PRIVATE_EV : VehicleType.PRIVATE_GAS;

  const use_nature: UseNature =
    isRideshare ? UseNature.RIDESHARE :
    isCommercial ? UseNature.COMMERCIAL : UseNature.NON_COMMERCIAL;

  return { vehicle_type, use_nature };
}

// 业务类型（从资料类型 + 发证日期自动判断）
export function classifyBusiness(ocr: OcrResult, imageType: ImageType): BusinessType | null {
  // 新车：识别到购车发票
  if (imageType === 'invoice') {
    return BusinessType.NEW;
  }

  // 续保 / 过户：从发证日期判断
  const issueDate = ocr.license_issue_date;
  if (!issueDate) {
    return null; // 无法判断 → 补问
  }

  // 解析日期（支持多种格式）
  const parsed = dayjs(issueDate, ['YYYY-MM-DD', 'YYYYMMDD', 'YYYY年MM月DD日']);
  if (!parsed.isValid()) {
    return null;
  }

  const monthsDiff = dayjs().diff(parsed, 'month');
  return monthsDiff > 12 ? BusinessType.RENEWAL : BusinessType.TRANSFER;
}

// 从车牌提取城市代码
export function extractCity(plate: string | undefined): string | null {
  if (!plate || plate.length < 2) return null;
  // 车牌前两位：如 苏A、沪A、粤B
  return plate.slice(0, 2);
}

// 猜测图片类型（根据会话状态）
export function guessImageType(session: {
  plate?: string | null;
  owner_name?: string | null;
  step?: string;
}): ImageType {
  if (!session.plate) return 'license';
  if (!session.owner_name) return 'id_card';
  return 'general';
}