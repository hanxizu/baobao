// Supabase 客户端单例

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// 确保环境变量已加载
const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.join(__dirname, '../../.env') });

let supabaseInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!supabaseInstance) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_KEY;

    if (!url || !key) {
      console.error('❌ Supabase 配置缺失！');
      console.error('请确保 .env 文件中配置了以下变量：');
      console.error('  - SUPABASE_URL');
      console.error('  - SUPABASE_SERVICE_KEY');
      console.error('');
      console.error('当前环境变量状态：');
      console.error(`  SUPABASE_URL: ${url ? '✓ 已配置' : '✗ 未配置'}`);
      console.error(`  SUPABASE_SERVICE_KEY: ${key ? '✓ 已配置' : '✗ 未配置'}`);
      throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in environment variables');
    }

    supabaseInstance = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    console.log('✓ Supabase client initialized');
    console.log(`  URL: ${url}`);
  }
  return supabaseInstance;
}

// 延迟初始化，避免在模块加载时就报错
export const supabase = new Proxy({} as SupabaseClient, {
  get(_, prop) {
    const client = getSupabaseClient();
    return client[prop as keyof SupabaseClient];
  },
});