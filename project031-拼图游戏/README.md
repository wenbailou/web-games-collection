# 拼图大挑战

## 项目概述
- 创建日期：2026-07-20
- 项目目标：后台上传图片，玩家打开游戏自动生成拼图；三关难度递进（3×3 → 4×4 → 5×5），统计总完成时间，排行榜显示前99名
- 交付物：HTML 拼图游戏 + 独立后台管理页
- 部署地址：
  - 站点A：https://pintudatiaozhan.netlify.app/ （默认 site_a）
  - 站点B：https://pintudatiaozhan-b.netlify.app/ （site_b，需新建 Netlify 站点）
- 数据结构：两个站点共享排行榜，但拼图图片各自独立

## 技术栈
- 前端：纯 HTML + Canvas + Pointer Events（零依赖，双击即玩）
- 数据存储：Supabase（`puzzle_leaderboard` / `puzzle_players` / `puzzle_images` / `puzzle_level_config`）
- 昵称持久化：localStorage（首次锁定）
- 部署：Netlify（可部署多个站点，通过 URL 参数区分）

## 目录说明
- `拼图游戏.html` — 游戏主文件（HTML + CSS + JS 全部内嵌）
- `admin.html` — 后台管理页（上传图片、3关图片配置、图片库管理）
- `index.html` — 根路径重定向到 `拼图游戏.html`
- `init_supabase.sql` — Supabase 数据库初始化脚本
- `migrate_multi_site.sql` — 多站点迁移脚本（在 init_supabase.sql 之后执行）

## 核心文件
- `拼图游戏.html` — 完整游戏，包含菜单、3关挑战、计时、排行榜
- `admin.html` — 后台管理页，玩家不直接操作
- `init_supabase.sql` — 数据库表结构 + RLS 策略（首次部署）
- `migrate_multi_site.sql` — 多站点表结构迁移（后续升级）

## 多站点部署指南

### 数据库准备
1. 在 Supabase 控制台执行 `init_supabase.sql`（首次部署）
2. 执行 `migrate_multi_site.sql`（升级为多站点）

### 站点A（site_a）
- 游戏地址：`https://your-site-a.netlify.app/` 或 `https://your-site-a.netlify.app/?site=site_a`
- 后台地址：`https://your-site-a.netlify.app/admin.html` 或 `https://your-site-a.netlify.app/admin.html?site=site_a`
- Netlify 部署：连接 Git 仓库，根目录留空

### 站点B（site_b）
- 游戏地址：`https://your-site-b.netlify.app/?site=site_b`
- 后台地址：`https://your-site-b.netlify.app/admin.html?site=site_b`
- Netlify 部署：**创建新站点** → 同一 Git 仓库 → 根目录留空

### 关键点
- **共享排行榜**：两个站点写入同一张 `puzzle_leaderboard` 表，排名互通
- **独立图片配置**：`puzzle_images` 和 `puzzle_level_config` 按 `site` 字段区分
- **URL 参数切换**：`?site=site_a` 或 `?site=site_b`，默认为 site_a

## 功能特性
### 玩家端（拼图游戏.html）
1. **自动读取图片**：从 Supabase 加载后台为3关分别配置的图片（按站点）
2. **三关递进**：
   - 第1关「初学乍练」3×3（9块）
   - 第2关「小有所成」4×4（16块）
   - 第3关「炉火纯青」5×5（25块）
3. **拼图玩法**：拖拽两块拼图互换位置，全部归位即通关
4. **计时系统**：每关计时 + 三关总用时统计
5. **排行榜**：前99名最快通关玩家（按三关累计用时升序），云端持久化，两站共享
6. **昵称锁定**：首次输入后写入 localStorage + 云端注册，之后永久锁定
7. **原图预览**：游戏中可随时查看原图
8. **移动端适配**：viewport-fit=cover、安全区域、touch-action、高 DPR 渲染、横屏竖屏提示、visualViewport 键盘处理

### 后台端（admin.html）
1. **批量上传图片**：单张最大 20MB，自动压缩至 2048px JPEG 0.85
2. **3关图片配置**：分别设置第1/2/3关使用的图片
3. **图片库管理**：缩略图展示、删除、统计
4. **存储状态**：显示已用存储和当前图片状态
5. **跳转入口**：一键打开游戏页面
6. **多站点支持**：通过 URL 参数 `?site=site_b` 管理不同站点

## 使用方式
### 管理员（站点A）
1. 打开 `https://your-site-a.netlify.app/admin.html`
2. 上传图片到图片库（最大 20MB/张）
3. 分别为3关设置图片
4. 玩家访问 `https://your-site-a.netlify.app/` 即可游玩

### 管理员（站点B）
1. 打开 `https://your-site-b.netlify.app/admin.html?site=site_b`
2. 上传图片到图片库（站点B 独立）
3. 分别为3关设置图片
4. 玩家访问 `https://your-site-b.netlify.app/?site=site_b` 即可游玩

### 玩家
1. 打开站点地址（A 或 B）
2. 首次输入昵称（1-8字），之后永久锁定
3. 点击「开始挑战」
4. 拖拽拼图块互换位置，完成全部3关
5. 保存成绩到排行榜（两站共享）

## 品牌色
- 深绿 `#002D28`（主背景）
- 暖金 `#CEA472`（强调/CTA）
- UI深绿 `#00726D`（高亮/正确块）
- 白 `#FFFFFF`（卡片背景）

## 踩坑记录
参见 `d:\ai\全局复利与踩坑日志.md`
