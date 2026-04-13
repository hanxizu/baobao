import { channelConfigsDb } from '../db/channel-configs.js';
import { Task, VehicleType, UseNature, BusinessType } from '../types/task.js';
import { logger } from '../utils/logger.js';

export interface RouteResult {
  webhookUrl: string;
  channels: string[];
}

export const router = {
  async route(task: Task): Promise<RouteResult | null> {
    const city = task.city || extractCityFromPlate(task.plate);
    const vehicleType = task.vehicle_type as VehicleType;
    const useNature = task.use_nature as UseNature;
    const businessType = task.business_type as BusinessType;

    if (!city || !vehicleType || !useNature || !businessType) {
      logger.warn('Missing routing dimensions', { city, vehicleType, useNature, businessType });
      return null;
    }

    const config = await channelConfigsDb.find({
      city,
      vehicle_type: vehicleType,
      use_nature: useNature,
      business_type: businessType,
    });

    if (!config) {
      logger.warn('No channel config found', { city, vehicleType, useNature, businessType });
      return null;
    }

    logger.info('Route matched', {
      city,
      vehicleType,
      useNature,
      businessType,
      channels: config.channels,
    });

    return {
      webhookUrl: config.webhook_url,
      channels: config.channels,
    };
  },

  // 尝试降级路由（忽略部分维度）
  async routeWithFallback(task: Task): Promise<RouteResult | null> {
    // 先尝试精确匹配
    const exact = await this.route(task);
    if (exact) return exact;

    const city = task.city || extractCityFromPlate(task.plate);
    if (!city) return null;

    // 降级：忽略 use_nature
    const configs = await channelConfigsDb.listByCity(city);
    const fallback = configs.find(c => 
      c.vehicle_type === task.vehicle_type &&
      c.business_type === task.business_type
    );

    if (fallback) {
      logger.warn('Using fallback route', { original: task, fallback: fallback.id });
      return {
        webhookUrl: fallback.webhook_url,
        channels: fallback.channels,
      };
    }

    return null;
  },
};

// 从车牌提取城市代码
function extractCityFromPlate(plate: string | null): string | null {
  if (!plate || plate.length < 2) return null;
  return plate.slice(0, 2);
}