-- ============================================================
-- 拼图游戏 Supabase 数据库初始化脚本
-- 在 Supabase 控制台 SQL Editor 中执行本脚本
-- ============================================================

-- 1. 排行榜表
CREATE TABLE IF NOT EXISTS puzzle_leaderboard (
  id BIGSERIAL PRIMARY KEY,
  nickname VARCHAR(8) NOT NULL,
  time_ms INTEGER NOT NULL CHECK (time_ms > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(nickname)
);

CREATE INDEX IF NOT EXISTS idx_puzzle_leaderboard_time ON puzzle_leaderboard(time_ms ASC);
CREATE INDEX IF NOT EXISTS idx_puzzle_leaderboard_created_at ON puzzle_leaderboard(created_at DESC);

ALTER TABLE puzzle_leaderboard ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "puzzle_leaderboard_read_all" ON puzzle_leaderboard;
CREATE POLICY "puzzle_leaderboard_read_all" ON puzzle_leaderboard
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "puzzle_leaderboard_insert_all" ON puzzle_leaderboard;
CREATE POLICY "puzzle_leaderboard_insert_all" ON puzzle_leaderboard
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "puzzle_leaderboard_update_all" ON puzzle_leaderboard;
CREATE POLICY "puzzle_leaderboard_update_all" ON puzzle_leaderboard
  FOR UPDATE USING (true) WITH CHECK (true);

-- 2. 玩家昵称表（首次注册时记录）
CREATE TABLE IF NOT EXISTS puzzle_players (
  id BIGSERIAL PRIMARY KEY,
  nickname VARCHAR(8) NOT NULL UNIQUE,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_played_at TIMESTAMPTZ
);

ALTER TABLE puzzle_players ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "puzzle_players_read_all" ON puzzle_players;
CREATE POLICY "puzzle_players_read_all" ON puzzle_players FOR SELECT USING (true);

DROP POLICY IF EXISTS "puzzle_players_insert_all" ON puzzle_players;
CREATE POLICY "puzzle_players_insert_all" ON puzzle_players FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "puzzle_players_update_all" ON puzzle_players;
CREATE POLICY "puzzle_players_update_all" ON puzzle_players FOR UPDATE USING (true) WITH CHECK (true);

-- 3. 图片库表
CREATE TABLE IF NOT EXISTS puzzle_images (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  data_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE puzzle_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "puzzle_images_read_all" ON puzzle_images;
CREATE POLICY "puzzle_images_read_all" ON puzzle_images FOR SELECT USING (true);

DROP POLICY IF EXISTS "puzzle_images_insert_all" ON puzzle_images;
CREATE POLICY "puzzle_images_insert_all" ON puzzle_images FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "puzzle_images_update_all" ON puzzle_images;
CREATE POLICY "puzzle_images_update_all" ON puzzle_images FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "puzzle_images_delete_all" ON puzzle_images;
CREATE POLICY "puzzle_images_delete_all" ON puzzle_images FOR DELETE USING (true);

-- 4. 关卡图片配置表（单行配置，level1/level2/level3 记录各关使用哪张图）
CREATE TABLE IF NOT EXISTS puzzle_level_config (
  id INTEGER PRIMARY KEY DEFAULT 1,
  level1 TEXT,
  level2 TEXT,
  level3 TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);

-- 初始化配置行
INSERT INTO puzzle_level_config (id, level1, level2, level3)
VALUES (1, NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE puzzle_level_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "puzzle_level_config_read_all" ON puzzle_level_config;
CREATE POLICY "puzzle_level_config_read_all" ON puzzle_level_config FOR SELECT USING (true);

DROP POLICY IF EXISTS "puzzle_level_config_update_all" ON puzzle_level_config;
CREATE POLICY "puzzle_level_config_update_all" ON puzzle_level_config
  FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "puzzle_level_config_insert_all" ON puzzle_level_config;
CREATE POLICY "puzzle_level_config_insert_all" ON puzzle_level_config FOR INSERT WITH CHECK (true);

-- ============================================================
-- 完成
-- ============================================================
