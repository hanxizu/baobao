import { Context } from 'hono';
import { WecomImageMessage } from '../types/wecom.js';
import { sessionsDb } from '../db/sessions.js';
import { wecomApi } from '../services/wecom-api.js';
import { imageStore } from '../services/image-store.js';
import { ocr } from '../services/ocr/index.js';
import { classifyVehicle, classifyBusiness, extractCity, guessImageType } from '../services/ocr/classifier.js';
import { advanceStep } from '../services/dialog.js';
import { OwnerType } from '../types/task.js';
import { logger } from '../utils/logger.js';

export async function handleImage(c: Context, msg: WecomImageMessage): Promise<Response> {
  const userId = msg.FromUserName;
  const mediaId = msg.MediaId;

  try {
    // 1. 下载图片到内存
    logger.info('Downloading image', { userId, mediaId });
    const buffer = await wecomApi.downloadMedia(mediaId);
    const base64 = buffer.toString('base64');

    // 2. 获取会话，判断图片类型
    const session = await sessionsDb.get(userId);
    const imageType = guessImageType(session || { step: 'uploading' });

    // 3. OCR 识别
    logger.info('Starting OCR', { userId, imageType });
    const ocrResult = await ocr.recognize(imageType, base64);

    // 4. 根据图片类型处理识别结果
    const updates: Record<string, any> = { ocr_raw: ocrResult };

    if (imageType === 'license') {
      // 行驶证识别
      const classified = classifyVehicle(ocrResult);
      const bizType = classifyBusiness(ocrResult, imageType);
      const city = extractCity(ocrResult.plate);

      Object.assign(updates, {
        plate: ocrResult.plate,
        owner_name: ocrResult.owner_name,
        vehicle_type: classified.vehicle_type,
        use_nature: classified.use_nature,
        business_type: bizType,
        city,
        owner_type: OwnerType.PERSONAL,
      });

      await wecomApi.sendText(userId, 
        `行驶证已识别：${ocrResult.plate || '未知车牌'}，${ocrResult.vehicle_type_raw || '未知车型'}，${ocrResult.use_nature_raw || '未知使用性质'} ✓`
      );
    } else if (imageType === 'id_card') {
      // 身份证识别
      if (ocrResult.id_name) {
        updates.owner_name = ocrResult.id_name;
      }
      await wecomApi.sendText(userId, `身份证已识别 ✓`);
    } else if (imageType === 'biz_license') {
      // 营业执照
      updates.owner_type = OwnerType.COMPANY;
      updates.owner_name = ocrResult.company_name;
      await wecomApi.sendText(userId, `营业执照已识别 ✓`);
    }

    // 5. 更新会话
    await sessionsDb.update(userId, updates);

    // 6. 暂存图片 Buffer
    imageStore.push(userId, buffer);

    // 7. 尝试推进对话步骤
    const updatedSession = await sessionsDb.get(userId);
    if (updatedSession) {
      await advanceStep(userId, updatedSession);
    }

    logger.info('Image processed', { userId, imageType, plate: ocrResult.plate });
  } catch (error) {
    logger.error('Failed to handle image', { userId, error });
    await wecomApi.sendText(userId, '图片识别失败，请重新发送清晰的图片');
  }

  return c.text('ok');
}