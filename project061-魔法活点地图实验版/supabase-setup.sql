-- =============================================================
-- 魔法活点地图（实验版）Supabase 建表脚本
-- 在 Supabase 控制台 -> SQL Editor 中完整执行一次即可。
-- =============================================================

create extension if not exists "uuid-ossp";

-- 房间表：一个房间码对应一次配对
create table if not exists rooms (
  room_code  text primary key,
  created_at timestamptz default timezone('Asia/Shanghai'::text, now()) not null
);

-- 位置表：房间内每个参与者一行（房间码 + 玩家标识 唯一）
create table if not exists locations (
  id         uuid primary key default uuid_generate_v4(),
  room_code  text not null,
  player     text not null,
  nickname   text,
  lat        double precision not null,
  lng        double precision not null,
  place_name text,
  updated_at timestamptz default timezone('Asia/Shanghai'::text, now()) not null,
  unique (room_code, player)
);

create index if not exists locations_room_idx on locations (room_code);

-- RLS：个人实验版用宽松策略（任何人可读可写该表）。
alter table rooms enable row level security;
alter table locations enable row level security;

create policy "rooms anon select" on rooms for select using (true);
create policy "rooms anon insert" on rooms for insert with check (true);
create policy "locations anon all" on locations for all using (true) with check (true);

-- 开启表的 Realtime 实时能力（支持按 room_code 订阅）
alter publication supabase_realtime add table locations;

-- =============================================================
-- 拍照闯关：关卡表 levels + 闯关记录 submissions
-- =============================================================

create table if not exists levels (
  id           uuid primary key default uuid_generate_v4(),
  room_code    text not null,
  seq          int  not null,
  lat          double precision not null,
  lng          double precision not null,
  label        text,            -- 地点名
  hint         text,            -- 提示语（发布者写给玩家）
  reference_url text,           -- 该关参考图（public 桶 URL）
  pass_threshold int default 70, -- 相似度达标线 0-100
  created_at   timestamptz default timezone('Asia/Shanghai'::text, now()) not null,
  unique (room_code, seq)
);

create table if not exists submissions (
  id         uuid primary key default uuid_generate_v4(),
  level_id   uuid references levels(id),
  player     text,
  pass       boolean,
  score      int,
  note       text,
  created_at timestamptz default timezone('Asia/Shanghai'::text, now()) not null
);

create index if not exists levels_room_idx on levels (room_code);
create index if not exists submissions_level_idx on submissions (level_id);

alter table levels enable row level security;
alter table submissions enable row level security;
create policy "levels anon all" on levels for all using (true) with check (true);
create policy "submissions anon all" on submissions for all using (true) with check (true);
alter publication supabase_realtime add table levels;

-- Storage 配置：一键创建公开桶 level-refs（参考图存放），并放行匿名读写策略
insert into storage.buckets (id, name, public)
values ('level-refs', 'level-refs', true)
on conflict (id) do nothing;

create policy "level-refs public read" on storage.objects
  for select using (bucket_id = 'level-refs');
create policy "level-refs anon insert" on storage.objects
  for insert with check (bucket_id = 'level-refs');
create policy "level-refs anon update" on storage.objects
  for update using (bucket_id = 'level-refs') with check (bucket_id = 'level-refs');

-- 如需清理：
-- delete from submissions; delete from levels;

-- 如需清理历史测试位置：
-- delete from locations;