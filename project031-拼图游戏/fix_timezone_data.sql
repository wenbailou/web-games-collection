-- ============================================================
-- 修复历史数据时区偏移（减去多加的8小时）
-- 代码修复已于 2026-07-23 10:30 北京 ≈ 2026-07-23T02:30Z 生效
-- 仅修复此时间之前通过 DEFAULT 产生的错误数据
-- ============================================================

-- 修复 puzzle_page_views
UPDATE puzzle_page_views SET created_at = created_at - INTERVAL '8 hours'
  WHERE created_at < '2026-07-23T02:30:00Z';

-- 修复 puzzle_players 的 first_seen_at
UPDATE puzzle_players SET first_seen_at = first_seen_at - INTERVAL '8 hours'
  WHERE first_seen_at < '2026-07-23T02:30:00Z';

-- 修复 puzzle_leaderboard 的 created_at
UPDATE puzzle_leaderboard SET created_at = created_at - INTERVAL '8 hours'
  WHERE created_at < '2026-07-23T02:30:00Z';

-- 修复 puzzle_images 的 created_at
UPDATE puzzle_images SET created_at = created_at - INTERVAL '8 hours'
  WHERE created_at < '2026-07-23T02:30:00Z';

-- 修复 puzzle_level_config 的 updated_at
UPDATE puzzle_level_config SET updated_at = updated_at - INTERVAL '8 hours'
  WHERE updated_at < '2026-07-23T02:30:00Z';

-- ============================================================
-- 完成
-- ============================================================
