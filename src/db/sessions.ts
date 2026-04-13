import { supabase } from './client.js';
import { Session, DialogStep } from '../types/task.js';
import { logger } from '../utils/logger.js';

export const sessionsDb = {
  async get(userId: string): Promise<Session | null> {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      logger.error('Failed to get session', { userId, error: error.message });
      throw error;
    }
    return data as Session;
  },

  async upsert(
    userId: string,
    updates: Partial<Omit<Session, 'user_id' | 'updated_at'>>
  ): Promise<Session> {
    const { data, error } = await supabase
      .from('sessions')
      .upsert({
        user_id: userId,
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      logger.error('Failed to upsert session', { userId, error: error.message });
      throw error;
    }
    return data as Session;
  },

  async update(
    userId: string,
    updates: Partial<Omit<Session, 'user_id' | 'updated_at'>>
  ): Promise<Session> {
    return sessionsDb.upsert(userId, updates);
  },

  async updateStep(userId: string, step: DialogStep): Promise<void> {
    await supabase
      .from('sessions')
      .update({ step, updated_at: new Date().toISOString() })
      .eq('user_id', userId);
  },

  async delete(userId: string): Promise<void> {
    const { error } = await supabase
      .from('sessions')
      .delete()
      .eq('user_id', userId);

    if (error) {
      logger.error('Failed to delete session', { userId, error: error.message });
      throw error;
    }
  },

  async listExpired(hoursAgo: number = 2): Promise<Session[]> {
    const cutoff = new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .lt('updated_at', cutoff);

    if (error) {
      logger.error('Failed to list expired sessions', { error: error.message });
      throw error;
    }
    return data as Session[];
  },
};