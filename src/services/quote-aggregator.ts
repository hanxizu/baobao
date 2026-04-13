import { Quote, Task, ComboType, COMBO_LABEL } from '../types/task.js';
import { quotesDb } from '../db/quotes.js';
import { tasksDb } from '../db/tasks.js';
import { wecomApi } from './wecom-api.js';
import { sessionsDb } from '../db/sessions.js';
import { DialogStep } from '../types/task.js';
import { logger } from '../utils/logger.js';

export interface AggregatedQuote {
  combo: ComboType;
  quotes: {
    channel: string;
    premium: number;
    thirdLimit?: string;
  }[];
}

export async function tryAggregateAndPush(task: Task): Promise<boolean> {
  const quotes = await quotesDb.listByTask(task.id);
  const receivedChannels = [...new Set(quotes.map(q => q.channel))];

  logger.info('Checking quote aggregation', {
    taskId: task.id,
    displayId: task.display_id,
    receivedCount: quotes.length,
    channels: receivedChannels,
  });

  // 获取期望的渠道列表（从路由配置）
  // 这里简化：只要收到至少 1 条报价就可以推送
  // 实际可以配置最少渠道数或超时机制
  const minQuotes = 1;
  if (quotes.length < minQuotes) {
    return false;
  }

  // 检查是否已经推送过
  if (task.status === 'quoted') {
    logger.info('Task already quoted', { taskId: task.id });
    return true;
  }

  // 汇总并推送
  const summary = formatSummary(quotes);
  
  try {
    await wecomApi.sendText(task.user_id, summary);
    
    // 更新状态
    await tasksDb.updateStatus(task.id, 'quoted');
    await sessionsDb.updateStep(task.user_id, DialogStep.DONE);
    
    logger.info('Quote summary sent to customer', { taskId: task.id, userId: task.user_id });
    return true;
  } catch (error) {
    logger.error('Failed to send quote summary', { taskId: task.id, error });
    return false;
  }
}

export function formatSummary(quotes: Quote[]): string {
  // 按险种组合分组
  const grouped: Record<string, Quote[]> = {};
  for (const q of quotes) {
    const combo = q.combo || 'unknown';
    if (!grouped[combo]) grouped[combo] = [];
    grouped[combo].push(q);
  }

  const lines: string[] = ['您好，以下是各家报价汇总：'];
  lines.push('');

  for (const [combo, qs] of Object.entries(grouped)) {
    const comboLabel = COMBO_LABEL[combo as ComboType] || combo;
    lines.push(`【${comboLabel}】`);
    
    // 按保费排序
    const sorted = [...qs].sort((a, b) => a.premium - b.premium);
    
    for (const q of sorted) {
      const thirdInfo = q.third_limit ? `（三者${q.third_limit}）` : '';
      const premiumStr = q.premium > 0 ? `¥${q.premium.toFixed(2)}` : '待确认';
      lines.push(`  ${q.channel}：${premiumStr}${thirdInfo}`);
    }
    lines.push('');
  }

  lines.push('如有疑问请直接回复，我们为您进一步解答。');

  return lines.join('\n');
}

export function aggregateByCombo(quotes: Quote[]): AggregatedQuote[] {
  const map = new Map<ComboType, AggregatedQuote['quotes']>();

  for (const q of quotes) {
    if (!q.combo) continue;
    
    const list = map.get(q.combo) || [];
    list.push({
      channel: q.channel,
      premium: q.premium,
      thirdLimit: q.third_limit || undefined,
    });
    map.set(q.combo, list);
  }

  return Array.from(map.entries()).map(([combo, quotes]) => ({
    combo,
    quotes: quotes.sort((a, b) => a.premium - b.premium),
  }));
}

// 超时处理：超过指定时间未收齐报价，直接推送已有报价
export async function checkTimeoutAndPush(taskId: string, timeoutMinutes: number = 60): Promise<void> {
  const task = await tasksDb.get(taskId);
  if (!task || task.status !== 'quoting') return;

  const createdAt = new Date(task.created_at);
  const elapsedMinutes = (Date.now() - createdAt.getTime()) / 1000 / 60;

  if (elapsedMinutes >= timeoutMinutes) {
    logger.info('Quote timeout, pushing available quotes', { taskId, elapsedMinutes });
    await tryAggregateAndPush(task);
  }
}