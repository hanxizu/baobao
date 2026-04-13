import { Context } from 'hono';
import { WecomMessage } from '../types/wecom.js';
import { sessionsDb } from '../db/sessions.js';
import { wecomApi } from '../services/wecom-api.js';
import { DialogStep } from '../types/task.js';
import { logger } from '../utils/logger.js';

const WELCOME_MESSAGE = `您好！欢迎咨询车险 🚗
请根据您的情况发送以下资料：

【续保 / 过户车】
  · 行驶证图片（正面清晰，含车牌号/所有人/发证日期）
  · 车主身份证图片（正面）
  · 车主手机号

【新车】
  · 购车发票
  · 车辆合格证
  · 车主身份证（正面）
  · 车主手机号

公司户：以上资料 + 营业执照
营运货车：以上资料 + 营运证
网约车：以上资料 + 网约车从业证

📌 发完资料后请告诉我：新车 / 续保 / 过户`;

export async function handleSubscribe(c: Context, msg: WecomMessage): Promise<Response> {
  const userId = msg.FromUserName;

  try {
    // 创建或更新会话
    await sessionsDb.upsert(userId, {
      step: DialogStep.UPLOADING,
    });

    // 发送欢迎语
    await wecomApi.sendText(userId, WELCOME_MESSAGE);

    logger.info('Subscribe handled', { userId });
  } catch (error) {
    logger.error('Failed to handle subscribe', { userId, error });
  }

  return c.text('ok');
}