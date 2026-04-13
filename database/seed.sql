-- ============================================================
-- 渠道配置初始数据
-- 将 webhook_url 的 KEY_* 替换为真实的企微群机器人地址
-- ============================================================

-- 苏U 私家车（非营运）
INSERT INTO channel_configs (city, vehicle_type, use_nature, business_type, webhook_url, channels) VALUES
('苏U', 'private_gas', 'non_commercial', 'renewal', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_1', '["人保","平安","太平洋"]'),
('苏U', 'private_gas', 'non_commercial', 'new', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_2', '["人保","平安"]'),
('苏U', 'private_gas', 'non_commercial', 'transfer', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_3', '["太平洋","大地"]'),
('苏U', 'private_ev', 'non_commercial', 'renewal', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_4', '["平安","太平洋","人保"]'),
('苏U', 'private_ev', 'non_commercial', 'new', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_5', '["平安","太平洋"]'),
('苏U', 'private_ev', 'non_commercial', 'transfer', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_6', '["平安","大地"]')
ON CONFLICT (city, vehicle_type, use_nature, business_type) DO NOTHING;

-- 苏U 货车（非营运）
INSERT INTO channel_configs (city, vehicle_type, use_nature, business_type, webhook_url, channels) VALUES
('苏U', 'truck_gas', 'non_commercial', 'renewal', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_7', '["大地","中华联合","太平洋"]'),
('苏U', 'truck_gas', 'non_commercial', 'new', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_8', '["大地","中华联合"]'),
('苏U', 'truck_ev', 'non_commercial', 'renewal', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_10', '["大地","平安"]')
ON CONFLICT (city, vehicle_type, use_nature, business_type) DO NOTHING;

-- 苏U 货车（营运）
INSERT INTO channel_configs (city, vehicle_type, use_nature, business_type, webhook_url, channels) VALUES
('苏U', 'truck_gas', 'commercial', 'renewal', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_13', '["中华联合","太平洋","大地"]'),
('苏U', 'truck_gas', 'commercial', 'new', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_14', '["中华联合","太平洋"]')
ON CONFLICT (city, vehicle_type, use_nature, business_type) DO NOTHING;

-- 苏U 网约车
INSERT INTO channel_configs (city, vehicle_type, use_nature, business_type, webhook_url, channels) VALUES
('苏U', 'private_gas', 'rideshare', 'renewal', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_19', '["网约车专属渠道"]')
ON CONFLICT (city, vehicle_type, use_nature, business_type) DO NOTHING;

-- 苏A 示例
INSERT INTO channel_configs (city, vehicle_type, use_nature, business_type, webhook_url, channels) VALUES
('苏A', 'private_gas', 'non_commercial', 'renewal', 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=YOUR_KEY_SA_1', '["人保南京","平安南京"]')
ON CONFLICT (city, vehicle_type, use_nature, business_type) DO NOTHING;