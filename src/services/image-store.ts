import { logger } from '../utils/logger.js';
import { sessionsDb } from '../db/sessions.js';

interface StoredImage {
  buffer: Buffer;
  timestamp: number;
}

const store = new Map<string, StoredImage[]>();

// 清理过期图片（默认 2 小时）
const EXPIRY_MS = 2 * 60 * 60 * 1000;

export const imageStore = {
  // 添加图片
  push(userId: string, buffer: Buffer): void {
    const list = store.get(userId) || [];
    list.push({ buffer, timestamp: Date.now() });
    store.set(userId, list);
    logger.debug('Image stored in memory', { userId, totalImages: list.length });
  },

  // 取出所有图片并清空
  pop(userId: string): Buffer[] {
    const list = store.get(userId) || [];
    store.delete(userId);
    logger.debug('Images popped from memory', { userId, count: list.length });
    return list.map(item => item.buffer);
  },

  // 获取图片数量（不取出）
  count(userId: string): number {
    return store.get(userId)?.length || 0;
  },

  // 删除指定用户的图片
  clear(userId: string): void {
    store.delete(userId);
    logger.debug('Images cleared', { userId });
  },

  // 获取存储状态（调试用）
  getStats(): { totalUsers: number; totalImages: number } {
    let totalImages = 0;
    for (const list of store.values()) {
      totalImages += list.length;
    }
    return { totalUsers: store.size, totalImages };
  },

  // GC：清理过期图片和无效会话
  async gc(): Promise<void> {
    const now = Date.now();
    const expiredUsers: string[] = [];

    // 1. 清理过期图片
    for (const [userId, images] of store.entries()) {
      const validImages = images.filter(img => now - img.timestamp < EXPIRY_MS);
      if (validImages.length === 0) {
        expiredUsers.push(userId);
      } else if (validImages.length !== images.length) {
        store.set(userId, validImages);
        logger.debug('Expired images removed', { userId, removed: images.length - validImages.length });
      }
    }

    // 2. 清理已过期会话对应的图片
    try {
      const expiredSessions = await sessionsDb.listExpired(2);
      for (const session of expiredSessions) {
        if (store.has(session.user_id)) {
          store.delete(session.user_id);
          logger.debug('Images cleared for expired session', { userId: session.user_id });
        }
      }
    } catch (error) {
      logger.error('Failed to clean expired sessions images', { error });
    }

    // 删除没有图片的用户条目
    for (const userId of expiredUsers) {
      store.delete(userId);
    }

    const stats = this.getStats();
    logger.debug('Image store GC completed', stats);
  },

  // 启动定时 GC
  startGC(intervalMinutes: number = 30): void {
    setInterval(async () => {
      await this.gc();
    }, intervalMinutes * 60 * 1000);
    logger.info('Image store GC started', { intervalMinutes });
  },
};