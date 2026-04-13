import { supabase } from './client.js';
import { ChannelConfig, VehicleType, UseNature, BusinessType } from '../types/task.js';
import { logger } from '../utils/logger.js';

export const channelConfigsDb = {
  async find(params: {
    city: string;
    vehicle_type: VehicleType;
    use_nature: UseNature;
    business_type: BusinessType;
  }): Promise<ChannelConfig | null> {
    const { data, error } = await supabase
      .from('channel_configs')
      .select('*')
      .eq('city', params.city)
      .eq('vehicle_type', params.vehicle_type)
      .eq('use_nature', params.use_nature)
      .eq('business_type', params.business_type)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      logger.error('Failed to find channel config', { params, error: error.message });
      throw error;
    }
    return data as ChannelConfig;
  },

  async listByCity(city: string): Promise<ChannelConfig[]> {
    const { data, error } = await supabase
      .from('channel_configs')
      .select('*')
      .eq('city', city);

    if (error) {
      logger.error('Failed to list channel configs by city', { city, error: error.message });
      throw error;
    }
    return data as ChannelConfig[];
  },

  async listAll(): Promise<ChannelConfig[]> {
    const { data, error } = await supabase
      .from('channel_configs')
      .select('*')
      .order('city', { ascending: true });

    if (error) {
      logger.error('Failed to list all channel configs', { error: error.message });
      throw error;
    }
    return data as ChannelConfig[];
  },
};