// 对话状态机（所有步骤逻辑集中在这里）

import { Session, DialogStep, BusinessType, ComboType } from '../types/task.js';
import { sessionsDb } from '../db/sessions.js';
import { wecomApi } from './wecom-api.js';
import { dispatcher } from './dispatcher.js';
import { logger } from '../utils/logger.js';

const MESSAGES = {
  askBusinessType: '请问是：\n1. 新车（未上牌）\n2. 续保\n3. 过户车',
  askCombo: '请选择报价方案（可多选，如 1,3）：\n1. 全险\n2. 交强+三者\n3. 交强+三者+车损\n4. 仅交强\n5. 单三者',
  askPhone: '请发送车主手机号（11位）：',
};

export async function advanceStep(userId: string, session: Session): Promise<void> {
  logger.info('Advancing step', { userId, step: session.step });

  // 有车牌，但业务类型未知 → 补问
  if (session.plate && !session.business_type && session.step !== DialogStep.ASK_BUSINESS_TYPE) {
    await sessionsDb.update(userId, { step: DialogStep.ASK_BUSINESS_TYPE });
    await wecomApi.sendText(userId, MESSAGES.askBusinessType);
    return;
  }

  // 业务类型已知，没选险种 → 问险种
  if (session.business_type && (!session.combos || session.combos.length === 0)) {
    await sessionsDb.update(userId, { step: DialogStep.ASK_COMBO });
    await wecomApi.sendText(userId, MESSAGES.askCombo);
    return;
  }

  // 险种已选，手机号未收 → 问手机
  if (session.combos && session.combos.length > 0 && !session.phone) {
    await sessionsDb.update(userId, { step: DialogStep.WAIT_PHONE });
    await wecomApi.sendText(userId, MESSAGES.askPhone);
    return;
  }

  // 一切齐全 → 分发
  if (session.plate && session.business_type && session.combos && session.phone) {
    await dispatcher.dispatch(userId, session);
    return;
  }

  // 资料不全，继续等待
  logger.debug('Waiting for more info', { userId, missing: getMissingFields(session) });
}

function getMissingFields(session: Session): string[] {
  const missing: string[] = [];
  if (!session.plate) missing.push('plate');
  if (!session.business_type) missing.push('business_type');
  if (!session.combos || session.combos.length === 0) missing.push('combos');
  if (!session.phone) missing.push('phone');
  return missing;
}

// 手动触发步骤（用于用户主动回复时）
export async function handleStep(userId: string, content: string, session: Session): Promise<void> {
  switch (session.step) {
    case DialogStep.ASK_BUSINESS_TYPE:
      const bizType = parseBusinessType(content);
      if (bizType) {
        await sessionsDb.update(userId, { business_type: bizType });
        await advanceStep(userId, { ...session, business_type: bizType });
      } else {
        await wecomApi.sendText(userId, MESSAGES.askBusinessType);
      }
      break;

    case DialogStep.ASK_COMBO:
      const combos = parseCombos(content);
      if (combos.length > 0) {
        await sessionsDb.update(userId, { combos });
        await advanceStep(userId, { ...session, combos });
      } else {
        await wecomApi.sendText(userId, MESSAGES.askCombo);
      }
      break;

    case DialogStep.WAIT_PHONE:
      const phone = parsePhone(content);
      if (phone) {
        await sessionsDb.update(userId, { phone });
        await advanceStep(userId, { ...session, phone });
      } else {
        await wecomApi.sendText(userId, MESSAGES.askPhone);
      }
      break;
  }
}

// 解析业务类型
function parseBusinessType(content: string): BusinessType | null {
  const trimmed = content.trim();
  if (trimmed === '1' || trimmed.includes('新车')) return BusinessType.NEW;
  if (trimmed === '2' || trimmed.includes('续保')) return BusinessType.RENEWAL;
  if (trimmed === '3' || trimmed.includes('过户')) return BusinessType.TRANSFER;
  return null;
}

// 解析险种组合 - 返回 ComboType[] 类型
function parseCombos(content: string): ComboType[] {
  // 定义数字到 ComboType 的映射
  const comboMap: Record<string, ComboType> = {
    '1': ComboType.COMBO_1,
    '2': ComboType.COMBO_2,
    '3': ComboType.COMBO_3,
    '4': ComboType.COMBO_4,
    '5': ComboType.COMBO_5,
  };

  // 分割用户输入（支持逗号、中文逗号、空格）
  const numbers = content.split(/[,，\s]+/).map(s => s.trim()).filter(s => s.length > 0);
  
  // 转换为 ComboType 并去重
  const combos: ComboType[] = [];
  const seen = new Set<string>();

  for (const num of numbers) {
    const combo = comboMap[num];
    if (combo && !seen.has(combo)) {
      seen.add(combo);
      combos.push(combo);
    }
  }

  logger.debug('Parsed combos', { content, combos });
  return combos;
}

// 解析手机号
function parsePhone(content: string): string | null {
  // 清理内容，提取手机号
  const cleaned = content.replace(/\s+/g, '');
  const match = cleaned.match(/1[3-9]\d{9}/);
  return match ? match[0] : null;
}