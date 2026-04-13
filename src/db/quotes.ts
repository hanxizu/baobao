import { supabase } from './client.js';
import { Quote, ParsedQuote } from '../types/task.js';
import { logger } from '../utils/logger.js';

export const quotesDb = {
  async save(taskId: string, parsed: ParsedQuote): Promise<Quote> {
    const { data, error } = await supabase
      .from('quotes')
      .insert({
        task_id: taskId,
        channel: parsed.channel,
        combo: parsed.combo,
        premium: parsed.premium,
        third_limit: parsed.thirdLimit || null,
      })
      .select()
      .single();

    if (error) {
      logger.error('Failed to save quote', { taskId, parsed, error: error.message });
      throw error;
    }
    return data as Quote;
  },

  async listByTask(taskId: string): Promise<Quote[]> {
    const { data, error } = await supabase
      .from('quotes')
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', { ascending: true });

    if (error) {
      logger.error('Failed to list quotes by task', { taskId, error: error.message });
      throw error;
    }
    return data as Quote[];
  },

  async getByTaskAndChannel(taskId: string, channel: string): Promise<Quote | null> {
    const { data, error } = await supabase
      .from('quotes')
      .select('*')
      .eq('task_id', taskId)
      .eq('channel', channel)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      logger.error('Failed to get quote by task and channel', { taskId, channel, error: error.message });
      throw error;
    }
    return data as Quote;
  },

  async deleteByTask(taskId: string): Promise<void> {
    const { error } = await supabase
      .from('quotes')
      .delete()
      .eq('task_id', taskId);

    if (error) {
      logger.error('Failed to delete quotes by task', { taskId, error: error.message });
      throw error;
    }
  },
};