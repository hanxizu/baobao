import { wecomApi } from './wecom-api.js';
import { logger } from '../utils/logger.js';

export async function updateNickname(userId: string, plate: string, ownerName: string): Promise<void> {
  const nickname = `${plate}_${ownerName}`;
  
  try {
    await wecomApi.updateRemark(userId, nickname);
    logger.info('Customer nickname updated', { userId, nickname });
  } catch (error) {
    logger.error('Failed to update customer nickname', { userId, nickname, error });
    // 不抛异常，昵称更新失败不影响主流程
  }
}

// 从会话数据生成昵称
export function generateNickname(plate: string | null, ownerName: string | null): string | null {
  if (!plate || !ownerName) return null;
  return `${plate}_${ownerName}`;
}