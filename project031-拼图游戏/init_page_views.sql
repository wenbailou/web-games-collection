-- ============================================================
-- PV/UV 访问统计表
-- 在 Supabase 控制台 SQL Editor 中执行本脚本
-- ============================================================

CREATE TABLE IF NOT EXISTS puzzle_page_views (
  id BIGSERIAL PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  site TEXT NOT NULL DEFAULT 'site_a',
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_puzzle_page_views_visitor ON puzzle_page_views(visitor_id);
CREATE INDEX IF NOT EXISTS idx_puzzle_page_views_created ON puzzle_page_views(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_puzzle_page_views_site ON puzzle_page_views(site);

ALTER TABLE puzzle_page_views ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "puzzle_page_views_insert_all" ON puzzle_page_views;
CREATE POLICY "puzzle_page_views_insert_all" ON puzzle_page_views
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "puzzle_page_views_read_all" ON puzzle_page_views;
CREATE POLICY "puzzle_page_views_read_all" ON puzzle_page_views
  FOR SELECT USING (true);

-- ============================================================
-- 修复已有数据：之前 DEFAULT (now() AT TIME ZONE 'Asia/Shanghai') 导致时间多了8小时
-- ============================================================
UPDATE puzzle_page_views SET created_at = created_at - INTERVAL '8 hours'
  WHERE created_at > now();

-- ============================================================
-- 修复 DEFAULT 值
-- ============================================================
ALTER TABLE puzzle_page_views ALTER COLUMN created_at SET DEFAULT now();

-- ============================================================
-- 完成
-- ============================================================
