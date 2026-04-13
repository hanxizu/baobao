import { supabase } from './client.js';
import { Task, TaskStatus, ComboType } from '../types/task.js';
import { logger } from '../utils/logger.js';

export interface CreateTaskInput {
  display_id: string;
  user_id: string;
  plate: string | null;
  owner_name: string | null;
  owner_type: string | null;
  phone: string | null;
  city: string | null;
  vehicle_type: string | null;
  use_nature: string | null;
  business_type: string | null;
  combos: ComboType[] | null;
}

export const tasksDb = {
  async create(input: CreateTaskInput): Promise<Task> {
    const { data, error } = await supabase
      .from('tasks')
      .insert({
        ...input,
        status: 'pending',
      })
      .select()
      .single();

    if (error) {
      logger.error('Failed to create task', { input, error: error.message });
      throw error;
    }
    return data as Task;
  },

  async get(id: string): Promise<Task | null> {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      logger.error('Failed to get task', { id, error: error.message });
      throw error;
    }
    return data as Task;
  },

  async getByDisplayId(displayId: string): Promise<Task | null> {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('display_id', displayId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      logger.error('Failed to get task by displayId', { displayId, error: error.message });
      throw error;
    }
    return data as Task;
  },

  async update(id: string, updates: Partial<Omit<Task, 'id' | 'created_at'>>): Promise<Task> {
    const { data, error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      logger.error('Failed to update task', { id, error: error.message });
      throw error;
    }
    return data as Task;
  },

  async updateStatus(id: string, status: TaskStatus): Promise<void> {
    await supabase
      .from('tasks')
      .update({ status })
      .eq('id', id);
  },

  async listByUser(userId: string): Promise<Task[]> {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      logger.error('Failed to list tasks by user', { userId, error: error.message });
      throw error;
    }
    return data as Task[];
  },

  async listPending(limit: number = 50): Promise<Task[]> {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .in('status', ['pending', 'quoting'])
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      logger.error('Failed to list pending tasks', { error: error.message });
      throw error;
    }
    return data as Task[];
  },
};