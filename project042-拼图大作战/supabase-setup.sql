-- ============================================================
-- 拼图大作战 - Supabase 完整建表脚本（广告 + 排行榜 + 统计 + Storage）
-- ============================================================
-- 在 Supabase Dashboard -> SQL Editor 中执行以下脚本
-- 可安全多次执行，不会报错

-- ============================================================
-- 前置清理：删除可能已存在的同名旧对象（表/视图/物化视图）
-- 原因：旧版脚本或同名牌若是"表"，则 CREATE VIEW 会报
--       '"xxx" is not a view' (ERROR 42809)。这里统一先删再建。
-- ============================================================
DROP TABLE       IF EXISTS puzzle_leaderboard      CASCADE;
DROP VIEW        IF EXISTS puzzle_leaderboard      CASCADE;
DROP MATERIALIZED VIEW IF EXISTS puzzle_leaderboard CASCADE;

DROP TABLE       IF EXISTS puzzle_uv_total         CASCADE;
DROP VIEW        IF EXISTS puzzle_uv_total         CASCADE;
DROP MATERIALIZED VIEW IF EXISTS puzzle_uv_total   CASCADE;

DROP TABLE       IF EXISTS puzzle_ad_viewers_total CASCADE;
DROP VIEW        IF EXISTS puzzle_ad_viewers_total CASCADE;
DROP MATERIALIZED VIEW IF EXISTS puzzle_ad_viewers_total CASCADE;

DROP TABLE       IF EXISTS puzzle_daily_stats      CASCADE;
DROP VIEW        IF EXISTS puzzle_daily_stats      CASCADE;
DROP MATERIALIZED VIEW IF EXISTS puzzle_daily_stats CASCADE;

-- ============================================================
-- 表1: 广告表
-- ============================================================
CREATE TABLE IF NOT EXISTS puzzle_ads (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '未命名广告',
  filename TEXT NOT NULL,
  url TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'image',
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE puzzle_ads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读广告" ON puzzle_ads;
CREATE POLICY "任何人可读广告" ON puzzle_ads FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入广告" ON puzzle_ads;
CREATE POLICY "任何人可插入广告" ON puzzle_ads FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除广告" ON puzzle_ads;
CREATE POLICY "任何人可删除广告" ON puzzle_ads FOR DELETE USING (true);
DROP POLICY IF EXISTS "任何人可更新广告" ON puzzle_ads;
CREATE POLICY "任何人可更新广告" ON puzzle_ads FOR UPDATE USING (true);

-- ============================================================
-- 表2: 游戏分数表（排行榜）
-- ============================================================
CREATE TABLE IF NOT EXISTS puzzle_scores (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '秋客',
  score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE puzzle_scores ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读分数" ON puzzle_scores;
CREATE POLICY "任何人可读分数" ON puzzle_scores FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入分数" ON puzzle_scores;
CREATE POLICY "任何人可插入分数" ON puzzle_scores FOR INSERT WITH CHECK (true);

-- 排行榜去重视图：每人只保留最高分
CREATE OR REPLACE VIEW puzzle_leaderboard AS
SELECT name, score, created_at
FROM (
  SELECT name, score, created_at,
    ROW_NUMBER() OVER (PARTITION BY name ORDER BY score DESC, created_at ASC) AS rn
  FROM puzzle_scores
) t WHERE rn = 1;

-- ============================================================
-- 表3: 页面访问记录（PV/UV 统计）
-- ============================================================
CREATE TABLE IF NOT EXISTS puzzle_page_views (
  id BIGSERIAL PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE puzzle_page_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读访问记录" ON puzzle_page_views;
CREATE POLICY "任何人可读访问记录" ON puzzle_page_views FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入访问记录" ON puzzle_page_views;
CREATE POLICY "任何人可插入访问记录" ON puzzle_page_views FOR INSERT WITH CHECK (true);

-- ============================================================
-- 表4: 广告观看记录
-- ============================================================
CREATE TABLE IF NOT EXISTS puzzle_ad_views (
  id BIGSERIAL PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  ad_id TEXT,
  ad_title TEXT,
  ad_type TEXT,
  watched_seconds INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE puzzle_ad_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读广告观看" ON puzzle_ad_views;
CREATE POLICY "任何人可读广告观看" ON puzzle_ad_views FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入广告观看" ON puzzle_ad_views;
CREATE POLICY "任何人可插入广告观看" ON puzzle_ad_views FOR INSERT WITH CHECK (true);

-- ============================================================
-- 统计视图：后端聚合，前端只读结果（避免全量拉取）
-- ============================================================
-- 总 UV（页面访客去重）
CREATE OR REPLACE VIEW puzzle_uv_total AS
SELECT COUNT(DISTINCT visitor_id) AS cnt FROM puzzle_page_views;

-- 广告观看人数（去重）
CREATE OR REPLACE VIEW puzzle_ad_viewers_total AS
SELECT COUNT(DISTINCT visitor_id) AS cnt FROM puzzle_ad_views;

-- 每日 PV / UV / 广告观看（只显示 2026-08-03 之后的数据）
CREATE OR REPLACE VIEW puzzle_daily_stats AS
SELECT
  d.day::date AS day,
  (SELECT COUNT(*) FROM puzzle_page_views pv WHERE pv.created_at::date = d.day) AS pv,
  (SELECT COUNT(DISTINCT pv.visitor_id) FROM puzzle_page_views pv WHERE pv.created_at::date = d.day) AS uv,
  (SELECT COUNT(*) FROM puzzle_ad_views av WHERE av.created_at::date = d.day) AS ad_views
FROM generate_series(DATE '2026-08-03', CURRENT_DATE, interval '1 day') AS d(day)
ORDER BY d.day DESC;

-- ============================================================
-- Storage: 创建 ads 存储桶（广告文件存储）
-- ============================================================
-- 方法一：用 SQL 创建（需要 pg_catalog 权限）
INSERT INTO storage.buckets (id, name, public)
VALUES ('ads', 'ads', true)
ON CONFLICT (id) DO NOTHING;

-- Storage 策略：允许任何人上传、读取、删除文件
DROP POLICY IF EXISTS "任何人可上传广告文件" ON storage.objects;
CREATE POLICY "任何人可上传广告文件" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'ads');

DROP POLICY IF EXISTS "任何人可读广告文件" ON storage.objects;
CREATE POLICY "任何人可读广告文件" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'ads');

DROP POLICY IF EXISTS "任何人可删除广告文件" ON storage.objects;
CREATE POLICY "任何人可删除广告文件" ON storage.objects
  FOR DELETE TO anon, authenticated
  USING (bucket_id = 'ads');

-- ============================================================
-- 表5: 门店配置表（分门店群二维码 + 口令）
-- ============================================================
CREATE TABLE IF NOT EXISTS puzzle_stores (
  id TEXT PRIMARY KEY,                -- 门店标识，如 'beijing'、'shanghai'
  name TEXT NOT NULL DEFAULT '未命名门店',
  qr_image_url TEXT NOT NULL DEFAULT '',  -- 群二维码图片 URL（存 Supabase Storage）
  passcode TEXT NOT NULL DEFAULT '',  -- 群内口令（新人进群后输入解锁）
  created_at TIMESTAMPTZ DEFAULT now()
);
/* 兼容已建表：补口令字段 */
ALTER TABLE puzzle_stores ADD COLUMN IF NOT EXISTS passcode TEXT NOT NULL DEFAULT '';
ALTER TABLE puzzle_stores ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读门店" ON puzzle_stores;
CREATE POLICY "任何人可读门店" ON puzzle_stores FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入门店" ON puzzle_stores;
CREATE POLICY "任何人可插入门店" ON puzzle_stores FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除门店" ON puzzle_stores;
CREATE POLICY "任何人可删除门店" ON puzzle_stores FOR DELETE USING (true);
DROP POLICY IF EXISTS "任何人可更新门店" ON puzzle_stores;
CREATE POLICY "任何人可更新门店" ON puzzle_stores FOR UPDATE USING (true);

-- ============================================================
-- 表6: 门店奖品表（每店可配奖品）
-- ============================================================
CREATE TABLE IF NOT EXISTS puzzle_prizes (
  id BIGSERIAL PRIMARY KEY,
  store_id TEXT NOT NULL DEFAULT '',  -- 门店标识
  name TEXT NOT NULL DEFAULT '谢谢参与', -- 奖品名
  weight INTEGER NOT NULL DEFAULT 1,  -- 权重（越大越容易中）
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE puzzle_prizes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读奖品" ON puzzle_prizes;
CREATE POLICY "任何人可读奖品" ON puzzle_prizes FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入奖品" ON puzzle_prizes;
CREATE POLICY "任何人可插入奖品" ON puzzle_prizes FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除奖品" ON puzzle_prizes;
CREATE POLICY "任何人可删除奖品" ON puzzle_prizes FOR DELETE USING (true);
DROP POLICY IF EXISTS "任何人可更新奖品" ON puzzle_prizes;
CREATE POLICY "任何人可更新奖品" ON puzzle_prizes FOR UPDATE USING (true);

-- ============================================================
-- 表7: 抽奖记录表（中奖名单）
-- ============================================================
CREATE TABLE IF NOT EXISTS puzzle_draw_records (
  id BIGSERIAL PRIMARY KEY,
  store_id TEXT NOT NULL DEFAULT '',
  visitor_id TEXT NOT NULL DEFAULT '',
  prize TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE puzzle_draw_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读抽奖记录" ON puzzle_draw_records;
CREATE POLICY "任何人可读抽奖记录" ON puzzle_draw_records FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入抽奖记录" ON puzzle_draw_records;
CREATE POLICY "任何人可插入抽奖记录" ON puzzle_draw_records FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除抽奖记录" ON puzzle_draw_records;
CREATE POLICY "任何人可删除抽奖记录" ON puzzle_draw_records FOR DELETE USING (true);

-- ============================================================
-- 表8: 邀请表（邀请新人增加抽奖次数）
-- ============================================================
CREATE TABLE IF NOT EXISTS puzzle_invites (
  id BIGSERIAL PRIMARY KEY,
  inviter_id TEXT NOT NULL DEFAULT '',   -- 邀请人的访客ID
  invited_id TEXT NOT NULL DEFAULT '',   -- 被邀请人的访客ID
  store_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (inviter_id, invited_id)        -- 同一被邀请人只算1次
);
ALTER TABLE puzzle_invites ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读邀请" ON puzzle_invites;
CREATE POLICY "任何人可读邀请" ON puzzle_invites FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入邀请" ON puzzle_invites;
CREATE POLICY "任何人可插入邀请" ON puzzle_invites FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除邀请" ON puzzle_invites;
CREATE POLICY "任何人可删除邀请" ON puzzle_invites FOR DELETE USING (true);

-- ============================================================
-- 抽奖次数校验触发器（方案A加固）
-- 剩余次数 = 1(基础) + 邀请数(inviter_id) - 已抽数(visitor_id)
-- 插入抽奖记录前校验，次数不足则拒绝，防止无限抽奖
-- ============================================================
CREATE OR REPLACE FUNCTION check_draw_quota()
RETURNS TRIGGER AS $$
DECLARE
  inv_count INTEGER;
  used_count INTEGER;
  remaining INTEGER;
BEGIN
  -- 该访客成功邀请的人数（作为邀请人的记录数）
  SELECT COUNT(*) INTO inv_count
  FROM puzzle_invites
  WHERE inviter_id = NEW.visitor_id;

  -- 该访客已用的抽奖次数（历史抽奖记录数）
  SELECT COUNT(*) INTO used_count
  FROM puzzle_draw_records
  WHERE visitor_id = NEW.visitor_id;

  -- 剩余 = 基础1 + 邀请加成 - 已用
  remaining := 1 + COALESCE(inv_count, 0) - COALESCE(used_count, 0);

  IF remaining <= 0 THEN
    RAISE EXCEPTION '抽奖次数不足，禁止抽奖 (visitor%)', NEW.visitor_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 绑定到 puzzle_draw_records 的插入操作
DROP TRIGGER IF EXISTS trg_check_draw_quota ON puzzle_draw_records;
CREATE TRIGGER trg_check_draw_quota
BEFORE INSERT ON puzzle_draw_records
FOR EACH ROW
EXECUTE FUNCTION check_draw_quota();

-- ============================================================
-- 表9: 拼图游戏配置表（每店配置拼图图片 URL + 全局功能开关）
-- 3关难度：level1=3×3、level2=4×4、level3=5×5
-- 全局开关：store_id='__global__' 时，revive_enabled 控制广告复活（看广告翻倍）是否启用
-- 注：使用独立表名 puzzle_game_config，避免与旧版 puzzle_level_config 冲突
-- ============================================================
DROP TABLE IF EXISTS puzzle_game_config CASCADE;
CREATE TABLE IF NOT EXISTS puzzle_game_config (
  store_id TEXT PRIMARY KEY,             -- 门店标识（对应 puzzle_stores.id），全局配置用 '__global__'
  level1_url TEXT NOT NULL DEFAULT '',   -- 第1关图片 URL（3×3）
  level2_url TEXT NOT NULL DEFAULT '',   -- 第2关图片 URL（4×4）
  level3_url TEXT NOT NULL DEFAULT '',   -- 第3关图片 URL（5×5）
  revive_enabled BOOLEAN NOT NULL DEFAULT true,  -- 广告复活（看广告积分翻倍）开关，默认启用
  updated_at TIMESTAMPTZ DEFAULT now()
);
-- 兼容已建表：若旧表缺列则补加
ALTER TABLE puzzle_game_config ADD COLUMN IF NOT EXISTS revive_enabled BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE puzzle_game_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读关卡配置" ON puzzle_game_config;
CREATE POLICY "任何人可读关卡配置" ON puzzle_game_config FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入关卡配置" ON puzzle_game_config;
CREATE POLICY "任何人可插入关卡配置" ON puzzle_game_config FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可更新关卡配置" ON puzzle_game_config;
CREATE POLICY "任何人可更新关卡配置" ON puzzle_game_config FOR UPDATE USING (true);
DROP POLICY IF EXISTS "任何人可删除关卡配置" ON puzzle_game_config;
CREATE POLICY "任何人可删除关卡配置" ON puzzle_game_config FOR DELETE USING (true);

-- ============================================================
-- 验证：
-- SELECT * FROM puzzle_ads ORDER BY created_at DESC;
-- SELECT * FROM puzzle_stores;
-- SELECT * FROM puzzle_invites;
-- SELECT * FROM puzzle_game_config;
-- SELECT * FROM storage.buckets WHERE id = 'ads';
-- ============================================================
