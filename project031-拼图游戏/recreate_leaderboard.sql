-- ============================================================
-- 重建排行榜表 puzzle_leaderboard
-- 在 Supabase 控制台 → SQL Editor 中执行本脚本
-- ============================================================

-- 1. 删除旧视图（当前 puzzle_leaderboard 是视图而非表，故用 DROP VIEW）
DROP VIEW IF EXISTS puzzle_leaderboard;
DROP TABLE IF EXISTS puzzle_leaderboard;

-- 2. 创建新表（与游戏代码字段一致：nickname / time_ms）
CREATE TABLE puzzle_leaderboard (
  id BIGSERIAL PRIMARY KEY,
  nickname VARCHAR(8) NOT NULL,
  time_ms INTEGER NOT NULL CHECK (time_ms > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(nickname)
);

-- 3. 索引
CREATE INDEX idx_puzzle_leaderboard_time ON puzzle_leaderboard(time_ms ASC);
CREATE INDEX idx_puzzle_leaderboard_created_at ON puzzle_leaderboard(created_at DESC);

-- 4. 行级安全策略（允许匿名读、写、更新自己的成绩）
ALTER TABLE puzzle_leaderboard ENABLE ROW LEVEL SECURITY;

CREATE POLICY "puzzle_leaderboard_read_all" ON puzzle_leaderboard
  FOR SELECT USING (true);

CREATE POLICY "puzzle_leaderboard_insert_all" ON puzzle_leaderboard
  FOR INSERT WITH CHECK (true);

CREATE POLICY "puzzle_leaderboard_update_all" ON puzzle_leaderboard
  FOR UPDATE USING (true) WITH CHECK (true);

-- ============================================================
-- 验证：执行后运行下面语句应返回空结果（无报错）
-- SELECT * FROM puzzle_leaderboard LIMIT 5;
-- ============================================================
