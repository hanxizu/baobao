import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { logger as honoLogger } from 'hono/logger';
import { cors } from 'hono/cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import wecomRoute from './routes/wecom.js';
import channelRoute from './routes/channel.js';
import adminRoute from './routes/admin.js';
import { imageStore } from './services/image-store.js';
import { logger } from './utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = new Hono();

// 中间件
app.use('*', honoLogger());
app.use('*', cors());

// 路由
app.route('/wecom', wecomRoute);
app.route('/channel', channelRoute);
app.route('/admin', adminRoute);

// 管理后台页面
app.get('/admin', async (c) => {
  const htmlPath = path.join(__dirname, '../../admin/index.html');
  try {
    const html = fs.readFileSync(htmlPath, 'utf-8');
    return c.html(html);
  } catch {
    return c.html(`
      <!DOCTYPE html>
      <html>
      <head><title>保险机器人管理后台</title></head>
      <body>
        <h1>管理后台</h1>
        <p>请在项目根目录创建 admin/index.html</p>
      </body>
      </html>
    `);
  }
});

// 根路径
app.get('/', (c) => {
  return c.json({
    name: 'insurance-bot',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
  });
});

// 启动图片存储 GC
imageStore.startGC(30);

// 启动服务器
const port = Number(process.env.PORT) || 3000;

logger.info('Starting insurance bot server', { port });

serve({
  fetch: app.fetch,
  port,
}, (info) => {
  logger.info(`Server running at http://localhost:${info.port}`);
});

export default app;