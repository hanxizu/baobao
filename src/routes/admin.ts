// 管理后台 API

import { Hono } from 'hono';
import { tasksDb } from '../db/tasks.js';
import { sessionsDb } from '../db/sessions.js';
import { quotesDb } from '../db/quotes.js';
import { channelConfigsDb } from '../db/channel-configs.js';
import { imageStore } from '../services/image-store.js';
import { ocr } from '../services/ocr/index.js';
import { supabase } from '../db/client.js';
import { logger } from '../utils/logger.js';

const admin = new Hono();

// 认证中间件
admin.use('/*', async (c, next) => {
  const token = c.req.header('Authorization')?.replace('Bearer ', '');
  const adminToken = process.env.ADMIN_TOKEN;

  if (!adminToken || token !== adminToken) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  await next();
});

// 获取系统状态
admin.get('/status', async (c) => {
  const pendingTasks = await tasksDb.listPending(100);
  const imageStats = imageStore.getStats();
  const providerInfo = ocr.getProviderInfo();

  return c.json({
    timestamp: new Date().toISOString(),
    pendingTasks: pendingTasks.length,
    imageStore: imageStats,
    ocrProviders: providerInfo,
  });
});

// 获取任务列表
admin.get('/tasks', async (c) => {
  const limit = parseInt(c.req.query('limit') || '50');
  const status = c.req.query('status');

  let tasks;
  if (status) {
    // 修复：直接使用 supabase 客户端查询
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('status', status)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      logger.error('Failed to fetch tasks by status', { error: error.message });
      return c.json({ error: error.message }, 500);
    }
    tasks = data;
  } else {
    tasks = await tasksDb.listPending(limit);
  }

  return c.json(tasks);
});

// 获取单个任务详情
admin.get('/tasks/:id', async (c) => {
  const id = c.req.param('id');
  const task = await tasksDb.get(id);

  if (!task) {
    return c.json({ error: 'Task not found' }, 404);
  }

  const quotes = await quotesDb.listByTask(id);
  const session = await sessionsDb.get(task.user_id);

  return c.json({ task, quotes, session });
});

// 手动触发报价汇总
admin.post('/tasks/:id/aggregate', async (c) => {
  const id = c.req.param('id');
  const task = await tasksDb.get(id);

  if (!task) {
    return c.json({ error: 'Task not found' }, 404);
  }

  const { tryAggregateAndPush } = await import('../services/quote-aggregator.js');
  const success = await tryAggregateAndPush(task);

  return c.json({ success, taskId: id });
});

// 获取渠道配置
admin.get('/channel-configs', async (c) => {
  const configs = await channelConfigsDb.listAll();
  return c.json(configs);
});

// 获取会话列表
admin.get('/sessions', async (c) => {
  // 修复：直接使用 supabase 客户端查询
  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(50);

  if (error) {
    logger.error('Failed to fetch sessions', { error: error.message });
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// 获取报价列表
admin.get('/quotes', async (c) => {
  const taskId = c.req.query('taskId');
  const limit = parseInt(c.req.query('limit') || '100');

  let query = supabase
    .from('quotes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (taskId) {
    query = query.eq('task_id', taskId);
  }

  const { data, error } = await query;

  if (error) {
    logger.error('Failed to fetch quotes', { error: error.message });
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// 清理图片缓存
admin.post('/image-store/clear', async (c) => {
  const userId = c.req.query('userId');

  if (userId) {
    imageStore.clear(userId);
    logger.info('Cleared image cache for user', { userId });
  } else {
    await imageStore.gc();
    logger.info('GC completed for all image cache');
  }

  const stats = imageStore.getStats();
  return c.json({ message: 'Cleared', stats });
});

// 获取统计信息
admin.get('/stats', async (c) => {
  try {
    // 任务统计
    const { data: taskStats, error: taskError } = await supabase
      .from('tasks')
      .select('status');

    if (taskError) throw taskError;

    const statusCounts: Record<string, number> = {};
    for (const task of taskStats) {
      statusCounts[task.status] = (statusCounts[task.status] || 0) + 1;
    }

    // 会话统计
    const { count: sessionCount, error: sessionError } = await supabase
      .from('sessions')
      .select('*', { count: 'exact', head: true });

    if (sessionError) throw sessionError;

    // 报价统计
    const { count: quoteCount, error: quoteError } = await supabase
      .from('quotes')
      .select('*', { count: 'exact', head: true });

    if (quoteError) throw quoteError;

    // 今日任务
    const today = new Date().toISOString().split('T')[0];
    const { count: todayTaskCount, error: todayError } = await supabase
      .from('tasks')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', today);

    if (todayError) throw todayError;

    return c.json({
      tasks: statusCounts,
      totalSessions: sessionCount || 0,
      totalQuotes: quoteCount || 0,
      todayTasks: todayTaskCount || 0,
      imageStore: imageStore.getStats(),
    });
  } catch (error: any) {
    logger.error('Failed to get stats', { error: error.message });
    return c.json({ error: error.message }, 500);
  }
});

// 健康检查
admin.get('/health', (c) => {
  return c.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

export default admin;