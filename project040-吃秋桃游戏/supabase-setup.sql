-- ============================================================
-- 切水果大作战 - Supabase 完整建表脚本（广告 + 排行榜 + 统计 + Storage）
-- ============================================================
-- 在 Supabase Dashboard -> SQL Editor 中执行以下脚本
-- 可安全多次执行，不会报错

-- ============================================================
-- 表1: 广告表
-- ============================================================
CREATE TABLE IF NOT EXISTS peach_ads (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '未命名广告',
  filename TEXT NOT NULL,
  url TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'image',
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE peach_ads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读广告" ON peach_ads;
CREATE POLICY "任何人可读广告" ON peach_ads FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入广告" ON peach_ads;
CREATE POLICY "任何人可插入广告" ON peach_ads FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除广告" ON peach_ads;
CREATE POLICY "任何人可删除广告" ON peach_ads FOR DELETE USING (true);
DROP POLICY IF EXISTS "任何人可更新广告" ON peach_ads;
CREATE POLICY "任何人可更新广告" ON peach_ads FOR UPDATE USING (true);

-- ============================================================
-- 表2: 游戏分数表（排行榜）
-- ============================================================
CREATE TABLE IF NOT EXISTS peach_scores (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '秋客',
  score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE peach_scores ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读分数" ON peach_scores;
CREATE POLICY "任何人可读分数" ON peach_scores FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入分数" ON peach_scores;
CREATE POLICY "任何人可插入分数" ON peach_scores FOR INSERT WITH CHECK (true);

-- 排行榜去重视图：每人只保留最高分
CREATE OR REPLACE VIEW peach_leaderboard AS
SELECT name, score, created_at
FROM (
  SELECT name, score, created_at,
    ROW_NUMBER() OVER (PARTITION BY name ORDER BY score DESC, created_at ASC) AS rn
  FROM peach_scores
) t WHERE rn = 1;

-- ============================================================
-- 表3: 页面访问记录（PV/UV 统计）
-- ============================================================
CREATE TABLE IF NOT EXISTS peach_page_views (
  id BIGSERIAL PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE peach_page_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读访问记录" ON peach_page_views;
CREATE POLICY "任何人可读访问记录" ON peach_page_views FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入访问记录" ON peach_page_views;
CREATE POLICY "任何人可插入访问记录" ON peach_page_views FOR INSERT WITH CHECK (true);

-- ============================================================
-- 表4: 广告观看记录
-- ============================================================
CREATE TABLE IF NOT EXISTS peach_ad_views (
  id BIGSERIAL PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  ad_id TEXT,
  ad_title TEXT,
  ad_type TEXT,
  watched_seconds INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE peach_ad_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读广告观看" ON peach_ad_views;
CREATE POLICY "任何人可读广告观看" ON peach_ad_views FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入广告观看" ON peach_ad_views;
CREATE POLICY "任何人可插入广告观看" ON peach_ad_views FOR INSERT WITH CHECK (true);

-- ============================================================
-- 统计视图：后端聚合，前端只读结果（避免全量拉取）
-- ============================================================
-- 总 UV（页面访客去重）
CREATE OR REPLACE VIEW peach_uv_total AS
SELECT COUNT(DISTINCT visitor_id) AS cnt FROM peach_page_views;

-- 广告观看人数（去重）
CREATE OR REPLACE VIEW peach_ad_viewers_total AS
SELECT COUNT(DISTINCT visitor_id) AS cnt FROM peach_ad_views;

-- 每日 PV / UV / 广告观看（只显示 2026-08-03 之后的数据）
CREATE OR REPLACE VIEW peach_daily_stats AS
SELECT
  d.day::date AS day,
  (SELECT COUNT(*) FROM peach_page_views pv WHERE pv.created_at::date = d.day) AS pv,
  (SELECT COUNT(DISTINCT pv.visitor_id) FROM peach_page_views pv WHERE pv.created_at::date = d.day) AS uv,
  (SELECT COUNT(*) FROM peach_ad_views av WHERE av.created_at::date = d.day) AS ad_views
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
CREATE TABLE IF NOT EXISTS peach_stores (
  id TEXT PRIMARY KEY,                -- 门店标识，如 'beijing'、'shanghai'
  name TEXT NOT NULL DEFAULT '未命名门店',
  qr_image_url TEXT NOT NULL DEFAULT '',  -- 群二维码图片 URL（存 Supabase Storage）
  passcode TEXT NOT NULL DEFAULT '',  -- 群内口令（新人进群后输入解锁）
  created_at TIMESTAMPTZ DEFAULT now()
);
/* 兼容已建表：补口令字段 */
ALTER TABLE peach_stores ADD COLUMN IF NOT EXISTS passcode TEXT NOT NULL DEFAULT '';
ALTER TABLE peach_stores ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读门店" ON peach_stores;
CREATE POLICY "任何人可读门店" ON peach_stores FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入门店" ON peach_stores;
CREATE POLICY "任何人可插入门店" ON peach_stores FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除门店" ON peach_stores;
CREATE POLICY "任何人可删除门店" ON peach_stores FOR DELETE USING (true);
DROP POLICY IF EXISTS "任何人可更新门店" ON peach_stores;
CREATE POLICY "任何人可更新门店" ON peach_stores FOR UPDATE USING (true);

-- ============================================================
-- 表6: 门店奖品表（每店可配奖品）
-- ============================================================
CREATE TABLE IF NOT EXISTS peach_prizes (
  id BIGSERIAL PRIMARY KEY,
  store_id TEXT NOT NULL DEFAULT '',  -- 门店标识
  name TEXT NOT NULL DEFAULT '谢谢参与', -- 奖品名
  weight INTEGER NOT NULL DEFAULT 1,  -- 权重（越大越容易中）
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE peach_prizes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读奖品" ON peach_prizes;
CREATE POLICY "任何人可读奖品" ON peach_prizes FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入奖品" ON peach_prizes;
CREATE POLICY "任何人可插入奖品" ON peach_prizes FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除奖品" ON peach_prizes;
CREATE POLICY "任何人可删除奖品" ON peach_prizes FOR DELETE USING (true);
DROP POLICY IF EXISTS "任何人可更新奖品" ON peach_prizes;
CREATE POLICY "任何人可更新奖品" ON peach_prizes FOR UPDATE USING (true);

-- ============================================================
-- 表7: 抽奖记录表（中奖名单）
-- ============================================================
CREATE TABLE IF NOT EXISTS peach_draw_records (
  id BIGSERIAL PRIMARY KEY,
  store_id TEXT NOT NULL DEFAULT '',
  visitor_id TEXT NOT NULL DEFAULT '',
  prize TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE peach_draw_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读抽奖记录" ON peach_draw_records;
CREATE POLICY "任何人可读抽奖记录" ON peach_draw_records FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入抽奖记录" ON peach_draw_records;
CREATE POLICY "任何人可插入抽奖记录" ON peach_draw_records FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除抽奖记录" ON peach_draw_records;
CREATE POLICY "任何人可删除抽奖记录" ON peach_draw_records FOR DELETE USING (true);

-- ============================================================
-- 表8: 邀请表（邀请新人增加抽奖次数）
-- ============================================================
CREATE TABLE IF NOT EXISTS peach_invites (
  id BIGSERIAL PRIMARY KEY,
  inviter_id TEXT NOT NULL DEFAULT '',   -- 邀请人的访客ID
  invited_id TEXT NOT NULL DEFAULT '',   -- 被邀请人的访客ID
  store_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (inviter_id, invited_id)        -- 同一被邀请人只算1次
);
ALTER TABLE peach_invites ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "任何人可读邀请" ON peach_invites;
CREATE POLICY "任何人可读邀请" ON peach_invites FOR SELECT USING (true);
DROP POLICY IF EXISTS "任何人可插入邀请" ON peach_invites;
CREATE POLICY "任何人可插入邀请" ON peach_invites FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "任何人可删除邀请" ON peach_invites;
CREATE POLICY "任何人可删除邀请" ON peach_invites FOR DELETE USING (true);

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
  FROM peach_invites
  WHERE inviter_id = NEW.visitor_id;

  -- 该访客已用的抽奖次数（历史抽奖记录数）
  SELECT COUNT(*) INTO used_count
  FROM peach_draw_records
  WHERE visitor_id = NEW.visitor_id;

  -- 剩余 = 基础1 + 邀请加成 - 已用
  remaining := 1 + COALESCE(inv_count, 0) - COALESCE(used_count, 0);

  IF remaining <= 0 THEN
    RAISE EXCEPTION '抽奖次数不足，禁止抽奖 (visitor%)', NEW.visitor_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 绑定到 peach_draw_records 的插入操作
DROP TRIGGER IF EXISTS trg_check_draw_quota ON peach_draw_records;
CREATE TRIGGER trg_check_draw_quota
BEFORE INSERT ON peach_draw_records
FOR EACH ROW
EXECUTE FUNCTION check_draw_quota();

-- ============================================================
-- 验证：
-- SELECT * FROM peach_ads ORDER BY created_at DESC;
-- SELECT * FROM peach_stores;
-- SELECT * FROM peach_invites;
-- SELECT * FROM storage.buckets WHERE id = 'ads';
-- ============================================================
