import dayjs from 'dayjs';

export function generateDisplayId(plate: string, ownerName: string): string {
  const date = dayjs().format('YYYYMMDD');
  // 清理姓名中的空格和特殊字符
  const cleanName = ownerName.replace(/\s+/g, '').slice(0, 10);
  const cleanPlate = plate.replace(/\s+/g, '').toUpperCase();
  return `${cleanPlate}_${cleanName}_${date}`;
}

// 从 displayId 解析信息
export function parseDisplayId(displayId: string): { plate: string; name: string; date: string } | null {
  const parts = displayId.split('_');
  if (parts.length !== 3) return null;
  return {
    plate: parts[0],
    name: parts[1],
    date: parts[2],
  };
}

// 验证 displayId 格式
export function isValidDisplayId(displayId: string): boolean {
  // 格式：车牌_姓名_YYYYMMDD
  const pattern = /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤川青藏琼宁][A-Z][A-Z0-9]{5}_[\u4e00-\u9fa5]{2,4}_\d{8}$/;
  return pattern.test(displayId);
}

// 从文本中提取 displayId
export function extractDisplayId(text: string): string | null {
  const pattern = /[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤川青藏琼宁][A-Z][A-Z0-9]{5}_[\u4e00-\u9fa5]{2,4}_\d{8}/g;
  const matches = text.match(pattern);
  return matches?.[0] || null;
}