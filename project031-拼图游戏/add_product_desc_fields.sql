-- ============================================================
-- 添加产品点文案字段到 puzzle_level_config 表
-- 在 Supabase 控制台 SQL Editor 中执行本脚本
-- ============================================================

-- 添加产品点文案字段（每关一个）
ALTER TABLE puzzle_level_config
ADD COLUMN IF NOT EXISTS product_desc1 TEXT,
ADD COLUMN IF NOT EXISTS product_desc2 TEXT,
ADD COLUMN IF NOT EXISTS product_desc3 TEXT;

-- 为已存在的多站点配置添加字段
-- 注意：如果已执行过 migrate_multi_site.sql，表结构已改为 id TEXT 类型

-- ============================================================
-- 完成
-- ============================================================