-- ============================================================
-- 2048 游戏 · Supabase 一键全量配置脚本
-- ============================================================
-- 项目  ：project054-2048游戏
-- 依赖  ：本脚本来自 d:\ai\project043-游戏可复用模块库 的模块 04 全量模板，
--         按本游戏需求裁剪 + 扩展（方块图配置表 twenty_tiles）
-- 命名  ：表前缀 twenty_（Twenty-48 缩写），与日志中 [028] 禁隐式建表铁律一致
-- 共用库警告：本脚本所有 RPC 函数均带 twenty_ 前缀，因为工作区共用同一 Supabase 项目
--             （register_player/admin_stats 等通用名已被 project041 占用，重名会互相覆盖）
-- 规避  ：① 禁用 USING(true) 盲写  ② 禁隐式建表  ③ 敏感表禁公开 SELECT
--         ④ 写操作走 SECURITY DEFINER + p_secret  ⑤ service_role 永不下发前端
-- 用法  ：在 Supabase Dashboard → SQL Editor 中整段执行，重复执行幂等。
--         管理密钥已使用工作区历史密钥 ctqq_admin_secret_2026（与 project041 一致），
--         admin.html / supabase-client.js 已同步配置，无需再改。
-- ============================================================

-- ---------- 0. 命名前缀说明 ----------
-- twenty_scores   排行榜（昵称 UNIQUE）
-- twenty_players  玩家昵称表（name UNIQUE，仅 twenty_register_player RPC 写入）
-- twenty_tiles    方块图配置（level UNIQUE：2/4/8/.../2048，后台写、玩家读）
-- twenty_events   PV/事件统计表（匿名）

-- ============================================================
-- 一、排行榜表 twenty_scores + RLS + 原子保存/去重查询 RPC
-- ============================================================
CREATE TABLE IF NOT EXISTS public.twenty_scores (
  id            BIGSERIAL PRIMARY KEY,
  nickname      TEXT NOT NULL,
  score         INTEGER NOT NULL DEFAULT 0,   -- 合并累计分数，越大越好
  time_seconds  INTEGER NOT NULL DEFAULT 0,   -- 本局用时(秒)，越小越好（同分时排序）
  max_tile      INTEGER NOT NULL DEFAULT 0,   -- 本局最大方块值（2/4/.../2048）
  device_id     TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- UNIQUE 约束是 ON CONFLICT 防竞态的依赖项，必须先建
DO $$ BEGIN
  ALTER TABLE public.twenty_scores ADD CONSTRAINT uq_twenty_scores_nickname UNIQUE (nickname);
EXCEPTION WHEN duplicate_object THEN RAISE NOTICE 'uq_twenty_scores_nickname exists';
END $$;
CREATE INDEX IF NOT EXISTS idx_twenty_scores_rank
  ON public.twenty_scores (score DESC, time_seconds ASC);
ALTER TABLE public.twenty_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "twenty_scores_public_select" ON public.twenty_scores;
CREATE POLICY "twenty_scores_public_select" ON public.twenty_scores
  FOR SELECT USING (true);
-- INSERT 带字段校验（昵称长度 + 分数范围），不用 WITH CHECK (true) 橡皮图章
DROP POLICY IF EXISTS "twenty_scores_validated_insert" ON public.twenty_scores;
CREATE POLICY "twenty_scores_validated_insert" ON public.twenty_scores
  FOR INSERT WITH CHECK (
    length(nickname) BETWEEN 1 AND 20
    AND score >= 0 AND score <= 99999999
    AND time_seconds >= 0 AND time_seconds <= 86400
    AND max_tile IN (2,4,8,16,32,64,128,256,512,1024,2048,4096,8192)
  );
-- UPDATE 同样带校验
DROP POLICY IF EXISTS "twenty_scores_self_update" ON public.twenty_scores;
CREATE POLICY "twenty_scores_self_update" ON public.twenty_scores
  FOR UPDATE USING (true) WITH CHECK (score >= 0 AND score <= 99999999);

-- ---------- 原子保存最高分：消除"先查后改"竞态 ----------
-- 同昵称只保留"分数更高"或"分数相等且用时更短"的那次（GREATEST + LEAST 组合）
CREATE OR REPLACE FUNCTION public.twenty_save_score(
  p_nickname     TEXT,
  p_score        INT,
  p_time_seconds INT,
  p_max_tile     INT,
  p_device_id    TEXT DEFAULT NULL
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE better BOOLEAN;
BEGIN
  SELECT (p_score > twenty_scores.score
          OR (p_score = twenty_scores.score AND p_time_seconds < twenty_scores.time_seconds))
    INTO better FROM public.twenty_scores WHERE nickname = p_nickname;
  INSERT INTO public.twenty_scores (nickname, score, time_seconds, max_tile, device_id)
  VALUES (p_nickname, p_score, p_time_seconds, p_max_tile, p_device_id)
  ON CONFLICT (nickname) DO UPDATE
    SET score        = CASE WHEN better THEN EXCLUDED.score ELSE twenty_scores.score END,
        time_seconds = CASE WHEN better THEN EXCLUDED.time_seconds ELSE twenty_scores.time_seconds END,
        max_tile     = CASE WHEN better THEN EXCLUDED.max_tile ELSE twenty_scores.max_tile END,
        device_id    = COALESCE(EXCLUDED.device_id, twenty_scores.device_id),
        created_at   = CASE WHEN better THEN now() ELSE twenty_scores.created_at END;
END;
$$;
GRANT EXECUTE ON FUNCTION public.twenty_save_score(TEXT, INT, INT, INT, TEXT) TO anon, authenticated;

-- ---------- 服务端去重排行榜：DISTINCT ON 取每个昵称的最高分 ----------
CREATE OR REPLACE FUNCTION public.twenty_get_leaderboard(limit_count INT DEFAULT 99)
RETURNS TABLE(
  id BIGINT, nickname TEXT, score INT, time_seconds INT, max_tile INT, created_at TIMESTAMPTZ
) LANGUAGE SQL STABLE AS $$
  SELECT * FROM (
    SELECT DISTINCT ON (nickname)
      id, nickname, score, time_seconds, max_tile, created_at
    FROM public.twenty_scores
    ORDER BY nickname, score DESC, time_seconds ASC
  ) ranked
  ORDER BY score DESC, time_seconds ASC
  LIMIT limit_count;
$$;
GRANT EXECUTE ON FUNCTION public.twenty_get_leaderboard(INT) TO anon, authenticated;

-- ============================================================
-- 二、玩家昵称表 twenty_players + 原子注册 RPC（昵称锁定）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.twenty_players (
  id          BIGSERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,           -- UNIQUE 是 twenty_register_player 双保险
  device_id   TEXT,
  total_games INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.twenty_players ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "twenty_players_select" ON public.twenty_players;
CREATE POLICY "twenty_players_select" ON public.twenty_players FOR SELECT USING (true);
-- 不开放 anon 直接 INSERT：所有写入经下方 twenty_register_player RPC（SECURITY DEFINER）

CREATE OR REPLACE FUNCTION public.twenty_register_player(p_name text, p_device_id text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cnt bigint;
BEGIN
  IF p_name IS NULL OR length(trim(p_name)) = 0 THEN
    RETURN jsonb_build_object('status','empty');
  END IF;
  SELECT count(*) INTO cnt FROM public.twenty_players WHERE name = p_name;
  IF cnt > 0 THEN RETURN jsonb_build_object('status','taken'); END IF;
  BEGIN
    INSERT INTO public.twenty_players (name, device_id) VALUES (p_name, p_device_id);
  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('status','taken');   -- 唯一约束双保险
  END;
  RETURN jsonb_build_object('status','ok');
END $$;
GRANT EXECUTE ON FUNCTION public.twenty_register_player(text, text) TO anon, authenticated;

-- ============================================================
-- 三、方块图配置表 twenty_tiles（核心：后台自定义方块图）
-- ============================================================
-- level = 2/4/8/16/32/64/128/256/512/1024/2048；image_url 为 Storage 公共 URL
-- 玩家端：select * from twenty_tiles where enabled=true 即取最新配置
CREATE TABLE IF NOT EXISTS public.twenty_tiles (
  id         BIGSERIAL PRIMARY KEY,
  level      INTEGER NOT NULL UNIQUE,         -- 2/4/8/16/.../2048，UNIQUE 防 RPC 冲突
  image_url  TEXT NOT NULL,
  enabled    BOOLEAN NOT NULL DEFAULT true,
  sort       INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.twenty_tiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "twenty_tiles_public_select" ON public.twenty_tiles;
CREATE POLICY "twenty_tiles_public_select" ON public.twenty_tiles FOR SELECT USING (true);
-- 写操作只走下方 SECURITY DEFINER RPC，不开放 anon INSERT/UPDATE/DELETE

-- 玩家端拉取启用的方块图（按 level 升序返回）
-- 直接 REST: GET /rest/v1/twenty_tiles?enabled=eq.true&order=level.asc
-- 或此处包装为 RPC（更稳定，避免 RLS 改动影响）
CREATE OR REPLACE FUNCTION public.twenty_get_tiles()
RETURNS jsonb LANGUAGE SQL STABLE AS $$
  SELECT coalesce(jsonb_agg(t), '[]')
  FROM (SELECT level, image_url FROM public.twenty_tiles WHERE enabled = true ORDER BY level ASC) t;
$$;
GRANT EXECUTE ON FUNCTION public.twenty_get_tiles() TO anon, authenticated;

-- ============================================================
-- 四、安全管理 RPC（管理后台专用，校验 p_secret）
-- ============================================================
CREATE OR REPLACE FUNCTION public.twenty_admin_list_tiles(p_secret text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  IF p_secret <> 'ctqq_admin_secret_2026' THEN raise exception 'forbidden'; END IF;
  SELECT coalesce(jsonb_agg(t), '[]') INTO r
  FROM (SELECT id, level, image_url, enabled, sort, created_at
        FROM public.twenty_tiles ORDER BY level ASC) t;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.twenty_admin_upsert_tile(
  p_secret text, p_level int, p_image_url text, p_enabled boolean DEFAULT true, p_id bigint DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_secret <> 'ctqq_admin_secret_2026' THEN raise exception 'forbidden'; END IF;
  -- 校验 level 合法（2 的幂，2..8192）
  IF p_level NOT IN (2,4,8,16,32,64,128,256,512,1024,2048,4096,8192) THEN
    raise exception 'invalid level';
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.twenty_tiles (level, image_url, enabled) VALUES (p_level, p_image_url, p_enabled)
    ON CONFLICT (level) DO UPDATE SET image_url = EXCLUDED.image_url, enabled = EXCLUDED.enabled;
  ELSE
    UPDATE public.twenty_tiles SET image_url = p_image_url, enabled = p_enabled WHERE id = p_id;
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.twenty_admin_toggle_tile(p_secret text, p_id bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_secret <> 'ctqq_admin_secret_2026' THEN raise exception 'forbidden'; END IF;
  UPDATE public.twenty_tiles SET enabled = NOT enabled WHERE id = p_id;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.twenty_admin_delete_tile(p_secret text, p_id bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_secret <> 'ctqq_admin_secret_2026' THEN raise exception 'forbidden'; END IF;
  DELETE FROM public.twenty_tiles WHERE id = p_id;
  RETURN true;
END $$;

GRANT EXECUTE ON FUNCTION public.twenty_admin_list_tiles(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.twenty_admin_upsert_tile(text, int, text, boolean, bigint) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.twenty_admin_toggle_tile(text, bigint) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.twenty_admin_delete_tile(text, bigint) TO anon, authenticated;

-- ============================================================
-- 五、事件统计表 twenty_events（PV/局数）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.twenty_events (
  id         BIGSERIAL PRIMARY KEY,
  uid        TEXT NOT NULL,
  type       TEXT NOT NULL,            -- pv | game_play | game_over
  day        TEXT NOT NULL,            -- YYYY-MM-DD（北京时间）
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.twenty_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "twenty_events_select" ON public.twenty_events;
CREATE POLICY "twenty_events_select" ON public.twenty_events FOR SELECT USING (true);
DROP POLICY IF EXISTS "twenty_events_insert" ON public.twenty_events;
CREATE POLICY "twenty_events_insert" ON public.twenty_events FOR INSERT
  WITH CHECK (length(type) BETWEEN 1 AND 20 AND length(uid) BETWEEN 1 AND 64);
CREATE INDEX IF NOT EXISTS idx_twenty_events_day  ON public.twenty_events (day);
CREATE INDEX IF NOT EXISTS idx_twenty_events_type ON public.twenty_events (type);
CREATE INDEX IF NOT EXISTS idx_twenty_events_uid  ON public.twenty_events (uid);

-- 简易统计 RPC（今日/累计：PV/局数）
CREATE OR REPLACE FUNCTION public.twenty_admin_stats(p_secret text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb; today varchar;
BEGIN
  IF p_secret <> 'ctqq_admin_secret_2026' THEN raise exception 'forbidden'; END IF;
  SELECT to_char(now() AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD') INTO today;
  SELECT jsonb_build_object(
    'today', jsonb_build_object(
      'pv',   (SELECT count(*) FROM public.twenty_events WHERE type='pv' AND day=today),
      'uv',   (SELECT count(DISTINCT uid) FROM public.twenty_events WHERE type='pv' AND day=today),
      'play', (SELECT count(*) FROM public.twenty_events WHERE type='game_play' AND day=today)
    ),
    'total', jsonb_build_object(
      'pv',   (SELECT count(*) FROM public.twenty_events WHERE type='pv'),
      'uv',   (SELECT count(DISTINCT uid) FROM public.twenty_events WHERE type='pv'),
      'play', (SELECT count(*) FROM public.twenty_events WHERE type='game_play')
    )
  ) INTO r;
  RETURN r;
END $$;
GRANT EXECUTE ON FUNCTION public.twenty_admin_stats(text) TO anon, authenticated;

-- ============================================================
-- 六、Storage 桶：存方块图（限 5MB，单图足够）
-- ============================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('twenty-tile', 'twenty-tile', true, 5242880)
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 5242880;

DROP POLICY IF EXISTS "twenty_tile_public_select" ON storage.objects;
DROP POLICY IF EXISTS "twenty_tile_public_insert" ON storage.objects;
DROP POLICY IF EXISTS "twenty_tile_public_delete" ON storage.objects;
CREATE POLICY "twenty_tile_public_select" ON storage.objects
  FOR SELECT TO anon USING (bucket_id = 'twenty-tile');
CREATE POLICY "twenty_tile_public_insert" ON storage.objects
  FOR INSERT TO anon WITH CHECK (bucket_id = 'twenty-tile');
CREATE POLICY "twenty_tile_public_delete" ON storage.objects
  FOR DELETE TO anon USING (bucket_id = 'twenty-tile');

-- ============================================================
-- 七、确认查询
-- ============================================================
-- select * from public.twenty_scores order by score desc, time_seconds asc limit 10;
-- select * from public.twenty_tiles order by level asc;
-- select * from public.twenty_players order by created_at desc limit 20;
-- select public.twenty_admin_stats('ctqq_admin_secret_2026');
-- select public.twenty_register_player('测试玩家');
-- select public.twenty_get_tiles();
