-- =====================================================
-- 翻牌记忆游戏 升级脚本：关卡图片配置 + 产品点文案
-- 在 Supabase 控制台 SQL Editor 中执行本脚本
-- =====================================================

-- 1. flipcard_images 表增加 level 字段（1-4 标记关卡归属，NULL 表示通用）
ALTER TABLE flipcard_images
ADD COLUMN IF NOT EXISTS level INTEGER;

-- 为 level 字段创建索引（按关卡筛选图片）
CREATE INDEX IF NOT EXISTS idx_flipcard_images_level
  ON flipcard_images (level);

-- 2. 关卡配置表（存储每关产品点文案，按站点隔离）
CREATE TABLE IF NOT EXISTS flipcard_level_config (
  id             TEXT PRIMARY KEY,              -- 站点标识：site_a / site_b
  product_desc1  TEXT DEFAULT '',               -- 第1关产品点文案
  product_desc2  TEXT DEFAULT '',               -- 第2关产品点文案
  product_desc3  TEXT DEFAULT '',               -- 第3关产品点文案
  product_desc4  TEXT DEFAULT '',               -- 第4关产品点文案
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 初始化两个站点的配置行
INSERT INTO flipcard_level_config (id, product_desc1, product_desc2, product_desc3, product_desc4)
VALUES ('site_a', '', '', '', '')
ON CONFLICT (id) DO NOTHING;

INSERT INTO flipcard_level_config (id, product_desc1, product_desc2, product_desc3, product_desc4)
VALUES ('site_b', '', '', '', '')
ON CONFLICT (id) DO NOTHING;

-- RLS 策略
ALTER TABLE flipcard_level_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public select on flipcard_level_config"
  ON flipcard_level_config;
CREATE POLICY "Allow public select on flipcard_level_config"
  ON flipcard_level_config FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow public insert on flipcard_level_config"
  ON flipcard_level_config;
CREATE POLICY "Allow public insert on flipcard_level_config"
  ON flipcard_level_config FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update on flipcard_level_config"
  ON flipcard_level_config;
CREATE POLICY "Allow public update on flipcard_level_config"
  ON flipcard_level_config FOR UPDATE
  USING (true) WITH CHECK (true);

-- 3. 为 flipcard_images 表补充 UPDATE 策略（设置关卡归属需要）
DROP POLICY IF EXISTS "Allow public update on flipcard_images"
  ON flipcard_images;
CREATE POLICY "Allow public update on flipcard_images"
  ON flipcard_images FOR UPDATE
  USING (true) WITH CHECK (true);

-- =====================================================
-- 完成
-- =====================================================
