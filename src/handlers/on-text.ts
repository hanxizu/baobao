import { Context } from 'hono';
import { WecomTextMessage } from '../types/wecom.js';
import { sessionsDb } from '../db/sessions.js';
import { wecomApi } from '../services/wecom-api.js';
import { advanceStep } from '../services/dialog.js';
import { DialogStep, ComboType, BusinessType } from '../types/task.js';
import { logger } from '../utils/logger.js';

export async function handleText(c: Context, msg: WecomTextMessage): Promise<Response> {
  const userId = msg.FromUserName;
  const content = msg.Content.trim();

  try {
    const session = await sessionsDb.get(userId);
    if (!session) {
      logger.warn('No session found for text message', { userId });
      return c.text('ok');
    }

    logger.info('Processing text', { userId, step: session.step, content });

    // 根据当前步骤处理
    switch (session.step) {
      case DialogStep.ASK_BUSINESS_TYPE:
        await handleBusinessType(userId, content, session);
        break;
      case DialogStep.ASK_COMBO:
        await handleComboSelection(userId, content, session);
        break;
      case DialogStep.WAIT_PHONE:
        await handlePhoneNumber(userId, content, session);
        break;
      default:
        // 其他步骤：可能是上传资料阶段的额外信息
        logger.debug('Text received in non-interactive step', { userId, step: session.step });
    }
  } catch (error) {
    logger.error('Failed to handle text', { userId, error });
  }

  return c.text('ok');
}

async function handleBusinessType(userId: string, content: string, session: any): Promise<void> {
  let businessType: BusinessType | null = null;

  if (content.includes('1') || content.includes('新车')) {
    businessType = BusinessType.NEW;
  } else if (content.includes('2') || content.includes('续保')) {
    businessType = BusinessType.RENEWAL;
  } else if (content.includes('3') || content.includes('过户')) {
    businessType = BusinessType.TRANSFER;
  }

  if (businessType) {
    await sessionsDb.update(userId, { business_type: businessType });
    await advanceStep(userId, { ...session, business_type: businessType });
  } else {
    await wecomApi.sendText(userId, '请回复数字：\n1. 新车\n2. 续保\n3. 过户车');
  }
}

async function handleComboSelection(userId: string, content: string, session: any): Promise<void> {
  // 定义数字到 ComboType 的映射
  const comboMap: Record<string, ComboType> = {
    '1': ComboType.COMBO_1,
    '2': ComboType.COMBO_2,
    '3': ComboType.COMBO_3,
    '4': ComboType.COMBO_4,
    '5': ComboType.COMBO_5,
  };

  // 解析险种选择（支持 1,2,3 或 1 2 3 格式）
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

  if (combos.length > 0) {
    await sessionsDb.update(userId, { combos });
    await advanceStep(userId, { ...session, combos });
  } else {
    await wecomApi.sendText(userId, 
      '请选择报价方案（可多选，如 1,3）：\n1. 全险\n2. 交强+三者\n3. 交强+三者+车损\n4. 仅交强\n5. 单三者'
    );
  }
}

async function handlePhoneNumber(userId: string, content: string, session: any): Promise<void> {
  // 验证手机号格式
  const phonePattern = /^1[3-9]\d{9}$/;
  const match = content.match(phonePattern);

  if (match) {
    const phone = match[0];
    await sessionsDb.update(userId, { phone });
    await advanceStep(userId, { ...session, phone });
  } else {
    await wecomApi.sendText(userId, '手机号格式不正确，请发送11位手机号');
  }
}