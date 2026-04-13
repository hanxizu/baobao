-- ============================================================
-- 车险自动报价系统 — 数据库建表脚本
-- 在 Supabase SQL 编辑器中执行
-- ============================================================

-- 会话状态
CREATE TABLE IF NOT EXISTS sessions (
  user_id          TEXT PRIMARY KEY,
  step             TEXT NOT NULL DEFAULT 'uploading',
  plate            TEXT,
  owner_name       TEXT,
  owner_type       TEXT,
  vehicle_type     TEXT,
  use_nature       TEXT,
  business_type    TEXT,
  phone            TEXT,
  city             TEXT,
  combos           JSONB,
  ocr_raw          JSONB,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 报价任务
CREATE TABLE IF NOT EXISTS tasks (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_id       TEXT UNIQUE NOT NULL,
  user_id          TEXT NOT NULL,
  plate            TEXT,
  owner_name       TEXT,
  owner_type       TEXT,
  phone            TEXT,
  city             TEXT,
  vehicle_type     TEXT,
  use_nature       TEXT,
  business_type    TEXT,
  combos           JSONB,
  status           TEXT NOT NULL DEFAULT 'pending',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_display_id ON tasks(display_id);

-- 报价记录
CREATE TABLE IF NOT EXISTS quotes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id          UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  channel          TEXT NOT NULL,
  combo            TEXT,
  premium          NUMERIC(10,2),
  third_limit      TEXT,
  raw_text         TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quotes_task_id ON quotes(task_id);

-- 渠道路由配置
CREATE TABLE IF NOT EXISTS channel_configs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city             TEXT NOT NULL,
  vehicle_type     TEXT NOT NULL,
  use_nature       TEXT NOT NULL DEFAULT 'non_commercial',
  business_type    TEXT NOT NULL,
  webhook_url      TEXT NOT NULL,
  channels         JSONB NOT NULL,
  note             TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(city, vehicle_type, use_nature, business_type)
);

-- 自动更新 updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tasks_updated_at ON tasks;
CREATE TRIGGER tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();