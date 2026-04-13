import { Context } from 'hono';
import { WecomImageMessage } from '../types/wecom.js';
import { wecomApi } from '../services/wecom-api.js';
import { ocr } from '../services/ocr/index.js';
import { parseQuote, getChannelFromGroup } from '../services/quote-parser.js';
import { tasksDb } from '../db/tasks.js';
import { quotesDb } from '../db/quotes.js';
import { tryAggregateAndPush } from '../services/quote-aggregator.js';
import { logger } from '../utils/logger.js';

export async function handleQuoteImage(c: Context, msg: WecomImageMessage): Promise<Response> {
  const mediaId = msg.MediaId;
  const groupId = msg.GroupId;
  const fromUser = msg.FromUserName;

  try {
    // 1. 下载报价图片
    logger.info('Downloading quote image', { fromUser, groupId, mediaId });
    const buffer = await wecomApi.downloadMedia(mediaId);
    const base64 = buffer.toString('base64');

    // 2. 报价单 OCR
    const rawText = await ocr.recognizeGeneral(base64);

    // 3. 确定渠道名称
    const channelName = groupId ? getChannelFromGroup(groupId) : fromUser;

    // 4. 解析报价单
    const parsed = parseQuote(rawText, channelName, groupId);
    if (!parsed) {
      logger.warn('Failed to parse quote', { fromUser, groupId });
      return c.text('ok');
    }

    // 5. 根据 displayId 查找任务
    const task = await tasksDb.getByDisplayId(parsed.displayId);
    if (!task) {
      logger.warn('Task not found for displayId', { displayId: parsed.displayId });
      return c.text('ok');
    }

    // 6. 存储报价记录
    await quotesDb.save(task.id, parsed);

    // 7. 更新任务状态为 quoting（如果还不是）
    if (task.status === 'pending') {
      await tasksDb.updateStatus(task.id, 'quoting');
    }

    // 8. 检查是否可以汇总推送
    await tryAggregateAndPush(task);

    logger.info('Quote image processed', { taskId: task.id, channel: parsed.channel });
  } catch (error) {
    logger.error('Failed to handle quote image', { error });
  }

  return c.text('ok');
}