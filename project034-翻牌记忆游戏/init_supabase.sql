-- =====================================================
-- 翻牌记忆游戏 Supabase 建表 SQL
-- 项目：project034-翻牌记忆游戏
-- 日期：2026-07-23
-- =====================================================

-- 1. 玩家表（昵称唯一性校验）
CREATE TABLE IF NOT EXISTS flipcard_players (
  id          BIGSERIAL PRIMARY KEY,
  nickname    TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. 排行榜表
CREATE TABLE IF NOT EXISTS flipcard_leaderboard (
  id          BIGSERIAL PRIMARY KEY,
  nickname    TEXT NOT NULL,
  total_time  INTEGER NOT NULL,          -- 总用时（秒）
  total_steps INTEGER NOT NULL,          -- 总步数
  max_level   INTEGER NOT NULL,          -- 通关关卡数
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 排行榜查询索引
CREATE INDEX IF NOT EXISTS idx_leaderboard_time
  ON flipcard_leaderboard (total_time ASC, total_steps ASC);

CREATE INDEX IF NOT EXISTS idx_leaderboard_nickname
  ON flipcard_leaderboard (nickname);

-- 3. PV/UV 统计表
CREATE TABLE IF NOT EXISTS flipcard_page_views (
  id          BIGSERIAL PRIMARY KEY,
  visitor_id  TEXT NOT NULL,
  site        TEXT NOT NULL DEFAULT 'site_a',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- PV/UV 查询索引
CREATE INDEX IF NOT EXISTS idx_page_views_visitor
  ON flipcard_page_views (visitor_id);

CREATE INDEX IF NOT EXISTS idx_page_views_created
  ON flipcard_page_views (created_at);

CREATE INDEX IF NOT EXISTS idx_page_views_site
  ON flipcard_page_views (site);

-- 4. 图片存储表（云端存储，按站点隔离）
CREATE TABLE IF NOT EXISTS flipcard_images (
  id          BIGSERIAL PRIMARY KEY,
  data_url    TEXT,                         -- base64 图片数据（旧格式，兼容）
  storage_url TEXT,                         -- Supabase Storage CDN URL（新格式，推荐）
  file_size   TEXT,                         -- 大小（可读格式，如 "1.5MB"）
  site        TEXT NOT NULL DEFAULT 'site_a',  -- 站点标识
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flipcard_images_site
  ON flipcard_images (site);

-- =====================================================
-- RLS 策略（允许匿名访问）
-- =====================================================

-- flipcard_players
ALTER TABLE flipcard_players ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public select on flipcard_players"
  ON flipcard_players FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on flipcard_players"
  ON flipcard_players FOR INSERT
  WITH CHECK (true);

-- flipcard_leaderboard
ALTER TABLE flipcard_leaderboard ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public select on flipcard_leaderboard"
  ON flipcard_leaderboard FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on flipcard_leaderboard"
  ON flipcard_leaderboard FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public update on flipcard_leaderboard"
  ON flipcard_leaderboard FOR UPDATE
  USING (true) WITH CHECK (true);

-- flipcard_page_views
ALTER TABLE flipcard_page_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public select on flipcard_page_views"
  ON flipcard_page_views FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on flipcard_page_views"
  ON flipcard_page_views FOR INSERT
  WITH CHECK (true);

-- flipcard_images
ALTER TABLE flipcard_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public select on flipcard_images"
  ON flipcard_images FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on flipcard_images"
  ON flipcard_images FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public delete on flipcard_images"
  ON flipcard_images FOR DELETE
  USING (true);

-- =====================================================
-- 5. Supabase Storage 配置（推荐，图片走 CDN 更快）
-- =====================================================

-- 创建公开存储桶
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('flipcard_images', 'flipcard_images', true, 20971520)
ON CONFLICT (id) DO NOTHING;

-- Storage 匿名访问策略
CREATE POLICY "Allow public select on flipcard_images storage"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'flipcard_images');

CREATE POLICY "Allow public insert on flipcard_images storage"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'flipcard_images');

CREATE POLICY "Allow public delete on flipcard_images storage"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'flipcard_images');

-- 6. Atomic leaderboard save (upsert with best score)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'uq_flipcard_leaderboard_nickname'
  ) THEN
    ALTER TABLE flipcard_leaderboard
      ADD CONSTRAINT uq_flipcard_leaderboard_nickname
      UNIQUE (nickname);
  END IF;
END;
$$;

-- Atomic upsert: new player inserts; existing player keeps best (lower time, then lower steps)
CREATE OR REPLACE FUNCTION save_flipcard_score_atomic(
  IN p_nickname TEXT,
  IN p_total_time INTEGER,
  IN p_total_steps INTEGER,
  IN p_max_level INTEGER
) RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO flipcard_leaderboard (nickname, total_time, total_steps, max_level)
  VALUES (p_nickname, p_total_time, p_total_steps, p_max_level)
  ON CONFLICT ON CONSTRAINT uq_flipcard_leaderboard_nickname
  DO UPDATE SET
    total_time = LEAST(flipcard_leaderboard.total_time, EXCLUDED.total_time),
    total_steps = CASE
      WHEN EXCLUDED.total_time < flipcard_leaderboard.total_time THEN EXCLUDED.total_steps
      WHEN EXCLUDED.total_time = flipcard_leaderboard.total_time AND EXCLUDED.total_steps < flipcard_leaderboard.total_steps
        THEN EXCLUDED.total_steps
      ELSE flipcard_leaderboard.total_steps
    END,
    max_level = GREATEST(flipcard_leaderboard.max_level, EXCLUDED.max_level),
    created_at = now();
END;
$$;

-- Grant execute to anon and authenticated roles
GRANT EXECUTE ON FUNCTION save_flipcard_score_atomic(TEXT, INTEGER, INTEGER, INTEGER) TO anon;
GRANT EXECUTE ON FUNCTION save_flipcard_score_atomic(TEXT, INTEGER, INTEGER, INTEGER) TO authenticated;
