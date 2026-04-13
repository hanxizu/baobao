import crypto from 'crypto';
import { Session, Task, ComboType, COMBO_LABEL, VEHICLE_LABEL, USE_LABEL, BIZ_LABEL } from '../types/task.js';
import { sessionsDb } from '../db/sessions.js';
import { tasksDb } from '../db/tasks.js';
import { wecomApi } from './wecom-api.js';
import { imageStore } from './image-store.js';
import { generateDisplayId } from './task-id.js';
import { updateNickname } from './nickname.js';
import { router } from './router.js';
import { DialogStep } from '../types/task.js';
import { logger } from '../utils/logger.js';

export const dispatcher = {
  async dispatch(userId: string, session: Session): Promise<void> {
    logger.info('Starting dispatch', { userId });

    // 1. 生成任务标识
    const displayId = generateDisplayId(session.plate!, session.owner_name!);

    // 2. 创建任务记录
    const task = await tasksDb.create({
      display_id: displayId,
      user_id: userId,
      plate: session.plate,
      owner_name: session.owner_name,
      owner_type: session.owner_type,
      phone: session.phone,
      city: session.city,
      vehicle_type: session.vehicle_type,
      use_nature: session.use_nature,
      business_type: session.business_type,
      combos: session.combos,
    });

    logger.info('Task created', { taskId: task.id, displayId });

    // 3. 更新客户昵称
    await updateNickname(userId, session.plate!, session.owner_name!);

    // 4. 路由引擎找目标渠道群
    const route = await router.routeWithFallback(task);
    if (!route) {
      logger.error('No route found for task', { taskId: task.id });
      await wecomApi.sendText(userId, '抱歉，暂时没有匹配的报价渠道，请稍后再试');
      return;
    }

    // 5. 更新任务状态
    await tasksDb.updateStatus(task.id, 'quoting');

    // 6. 发文字报价需求到渠道群
    const taskMsg = formatTaskMessage(task);
    await wecomApi.sendTextToWebhook(route.webhookUrl, taskMsg);

    // 7. 发图片到渠道群
    const images = imageStore.pop(userId);
    for (const buf of images) {
      const base64 = buf.toString('base64');
      const md5 = crypto.createHash('md5').update(buf).digest('hex');
      await wecomApi.sendImageToWebhook(route.webhookUrl, base64, md5);
    }

    // 8. 更新状态，通知客户
    await sessionsDb.updateStep(userId, DialogStep.WAITING_QUOTE);
    await wecomApi.sendText(userId, 
      `✅ 已收到！正在为您安排报价，请稍候…\n任务编号：${displayId}`
    );

    logger.info('Dispatch completed', { userId, taskId: task.id, imagesSent: images.length });
  },
};

function formatTaskMessage(task: Task): string {
  const comboLabels = task.combos?.map(c => COMBO_LABEL[c as ComboType]).join('、') || '未选择';
  const vehicleLabel = task.vehicle_type ? VEHICLE_LABEL[task.vehicle_type] : '未知';
  const useLabel = task.use_nature ? USE_LABEL[task.use_nature] : '未知';
  const bizLabel = task.business_type ? BIZ_LABEL[task.business_type] : '未知';

  return `【报价需求 ${task.display_id}】
车牌：${task.plate || '未知'}　车主：${task.owner_name || '未知'}
车型：${vehicleLabel}　${useLabel}
业务：${bizLabel}
险种：${comboLabels}
手机：${task.phone || '未知'}
━━━━━━━━━━━━━━━━
请发报价单图片，图片上标注：${task.display_id}`;
}