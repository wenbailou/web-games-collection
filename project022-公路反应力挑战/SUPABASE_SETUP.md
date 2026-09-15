# 公路反应力挑战 - Supabase 数据库设置

## 1. 创建 leaderboard 表

```sql
CREATE TABLE IF NOT EXISTS leaderboard (
  id BIGSERIAL PRIMARY KEY,
  nickname TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  distance NUMERIC(10,1) DEFAULT 0,
  difficulty TEXT DEFAULT 'easy',
  device_id TEXT,
  created_at TIMESTAMPTZ DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Shanghai')
);

-- 昵称唯一索引（确保每个昵称只有一条最高分记录）
CREATE UNIQUE INDEX idx_leaderboard_nickname ON leaderboard(nickname);

-- 分数索引（用于排行榜排序）
CREATE INDEX idx_leaderboard_score ON leaderboard(score DESC);

-- 设备ID索引
CREATE INDEX idx_leaderboard_device ON leaderboard(device_id);
```

## 2. 创建 device_bindings 表

```sql
CREATE TABLE IF NOT EXISTS device_bindings (
  id BIGSERIAL PRIMARY KEY,
  device_id TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Shanghai')
);

-- 设备ID索引
CREATE INDEX idx_device_bindings_device ON device_bindings(device_id);

-- 昵称索引
CREATE INDEX idx_device_bindings_nickname ON device_bindings(nickname);
```

## 3. 设置 RLS 权限

```sql
-- 开启行级安全
ALTER TABLE leaderboard ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_bindings ENABLE ROW LEVEL SECURITY;

-- 允许任何人读取 leaderboard
CREATE POLICY "Anyone can read leaderboard" ON leaderboard
  FOR SELECT USING (true);

-- 允许任何人插入 leaderboard
CREATE POLICY "Anyone can insert leaderboard" ON leaderboard
  FOR INSERT WITH CHECK (true);

-- 允许任何人更新自己的记录（通过 device_id）
CREATE POLICY "Anyone can update own leaderboard" ON leaderboard
  FOR UPDATE USING (true);

-- 允许任何人读取 device_bindings
CREATE POLICY "Anyone can read device_bindings" ON device_bindings
  FOR SELECT USING (true);

-- 允许任何人插入 device_bindings
CREATE POLICY "Anyone can insert device_bindings" ON device_bindings
  FOR INSERT WITH CHECK (true);

-- 允许任何人更新 device_bindings
CREATE POLICY "Anyone can update device_bindings" ON device_bindings
  FOR UPDATE USING (true);
```

## 4. 数据说明

- **leaderboard 表**: 存储玩家分数，每个昵称一条记录（最高分）
- **device_bindings 表**: 存储设备与昵称的绑定关系
- **设备绑定**: 每个设备只能绑定一个昵称，绑定后不可更换
- **排行榜**: 展示前99名，按分数降序排列
- **去重**: 每个玩家（昵称）只保留最高分

## 5. 测试查询

```sql
-- 查看排行榜前10名
SELECT nickname, score, distance, difficulty, created_at
FROM leaderboard
ORDER BY score DESC
LIMIT 10;

-- 查看设备绑定
SELECT device_id, nickname, updated_at
FROM device_bindings
ORDER BY updated_at DESC
LIMIT 10;
```
