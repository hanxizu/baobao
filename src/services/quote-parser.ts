import { ParsedQuote, ComboType } from '../types/task.js';
import { extractDisplayId } from './task-id.js';
import { logger } from '../utils/logger.js';

export function parseQuote(rawText: string, channelName: string, groupId?: string): ParsedQuote | null {
  // 1. 提取任务标识
  const displayId = extractDisplayId(rawText);
  if (!displayId) {
    logger.warn('No displayId found in quote text', { rawText: rawText.slice(0, 200) });
    return null;
  }

  // 2. 识别险种组合
  const combo = detectCombo(rawText);

  // 3. 提取保费金额
  const premium = extractPremium(rawText);

  // 4. 提取三者险保额
  const thirdLimit = extractThirdLimit(rawText);

  // 5. 确定渠道名称
  const channel = channelName || '未知渠道';

  logger.info('Quote parsed', { displayId, combo, premium, thirdLimit, channel });

  return {
    displayId,
    combo,
    premium,
    thirdLimit,
    channel,
  };
}

function detectCombo(rawText: string): ComboType {
  const hasJiaoqiang = /交强险|交强/.test(rawText);
  const hasSanzhe = /三者险|第三者|三责/.test(rawText);
  const hasChesun = /车损险|机动车损失|车损/.test(rawText);
  const hasQuanxian = /全险|全保|全面/.test(rawText);

  if (hasQuanxian) {
    return ComboType.COMBO_1;
  }
  if (hasJiaoqiang && hasSanzhe && hasChesun) {
    return ComboType.COMBO_3;
  }
  if (hasJiaoqiang && hasSanzhe) {
    return ComboType.COMBO_2;
  }
  if (hasJiaoqiang && !hasSanzhe && !hasChesun) {
    return ComboType.COMBO_4;
  }
  if (!hasJiaoqiang && hasSanzhe) {
    return ComboType.COMBO_5;
  }

  // 默认返回 combo_1
  return ComboType.COMBO_1;
}

function extractPremium(rawText: string): number {
  // 匹配：合计、总计、应收保费、保费合计 后面的数字
  const patterns = [
    /(?:合计|总计|应收保费|保费合计|总保费)[：:\s]*[¥￥]?\s*(\d+\.?\d*)/g,
    /[¥￥]\s*(\d+\.?\d*)/g,
    /(\d+\.?\d*)\s*元/g,
  ];

  const amounts: number[] = [];

  for (const pattern of patterns) {
    const matches = rawText.matchAll(pattern);
    for (const match of matches) {
      const num = parseFloat(match[1]);
      if (!isNaN(num) && num > 100 && num < 100000) {
        amounts.push(num);
      }
    }
  }

  if (amounts.length === 0) {
    logger.warn('No premium amount found');
    return 0;
  }

  // 返回最大值
  return Math.max(...amounts);
}

function extractThirdLimit(rawText: string): string | undefined {
  // 匹配：三者险保额，如 100万、200万、300万
  const patterns = [
    /三者险?(?:保额)?[：:\s]*(\d+)\s*万/,
    /第三者(?:责任险)?[：:\s]*(\d+)\s*万/,
    /三责[：:\s]*(\d+)\s*万/,
    /保额[：:\s]*(\d+)\s*万.*三者/,
  ];

  for (const pattern of patterns) {
    const match = rawText.match(pattern);
    if (match) {
      return `${match[1]}万`;
    }
  }

  // 检查常见保额数字
  if (/100\s*万/.test(rawText)) return '100万';
  if (/200\s*万/.test(rawText)) return '200万';
  if (/300\s*万/.test(rawText)) return '300万';

  return undefined;
}

// 从群聊消息中获取渠道身份
export function getChannelFromGroup(groupId: string): string {
  // 可以根据群 ID 映射到渠道名称
  // 这里简化处理，实际可从数据库查询
  const groupMap: Record<string, string> = {
    // 示例映射
  };
  return groupMap[groupId] || '未知渠道';
}