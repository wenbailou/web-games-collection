# 2048 游戏（含方块图自定义 + 数据库 + 排行榜）

## 项目概述
- 创建日期：2026-08-25
- 项目目标：实现一个完整 2048 小游戏，支持方块图片后台自定义、游戏计时、Supabase 数据库接入、云端排行榜、开始时昵称锁定
- 交付物：
  - `index.html` —— 玩家端单文件入口（昵称输入 / 游戏 / 计时 / 排行榜）
  - `admin.html` —— 方块图自定义管理后台
  - `supabase-setup.sql` —— 一键建表 + RLS + RPC + Storage 桶
  - `assets/js/supabase-client.js` —— 统一数据库连接封装
  - `assets/js/game.js` —— 2048 核心逻辑（键盘 + 触摸 + 计时 + 方块图渲染）
  - `assets/css/style.css` —— 品牌色样式（深绿 #002D28 + 暖金 #CEA472）

## 技术栈
- 前端：原生 HTML5 + CSS3 + 原生 JS（零依赖，单文件可运行）
- 后端 / 数据库：Supabase（PostgreSQL + REST + Storage）
- 部署：可静态托管（Netlify / Vercel / 任意 HTTP 服务器）

## 目录说明
```
project054-2048游戏/
├── README.md                  # 本文件
├── index.html                 # 玩家端入口
├── admin.html                  # 方块图管理后台
├── supabase-setup.sql          # 数据库初始化脚本
├── assets/
│   ├── css/
│   │   └── style.css           # 品牌色样式
│   └── js/
│       ├── supabase-client.js  # 数据库连接（昵称/排行榜/方块图配置）
│       └── game.js             # 2048 核心 + 计时器 + 渲染
└── docs/
    └── 设计文档.md
```

## 核心文件
| 文件 | 作用 |
|------|------|
| `supabase-setup.sql` | 一键建表 + RLS + 原子 RPC + Storage 桶 |
| `assets/js/supabase-client.js` | 统一 Supabase 连接（带本地回退）；昵称原子注册、排行榜原子保存与去重查询、方块图配置读取 |
| `assets/js/game.js` | 4×4 网格 2048 核心算法（移动 / 合并 / 生成 / 判负）、计时器、键盘 + 触摸输入、方块图回退渲染 |
| `index.html` | 三屏单页应用：昵称输入 → 游戏 → 排行榜 |
| `admin.html` | 单页内嵌密码登录 + 方块图上传/启停/删除（SECURITY DEFINER RPC） |

## 使用方式

### 1. 配置 Supabase
1. 在 [supabase.com](https://supabase.com) 创建项目
2. 复制 Project URL 与 publishable anon key（新版 `sb_publishable_xxx`，旧 JWT 会 401）
3. 在 SQL Editor 执行 `supabase-setup.sql`
4. 在 Storage 中确认 `twenty-tile` 桶已自动创建

### 2. 密钥配置（已完成）
已使用工作区历史密钥（与 project020/027/031/041 等项目共用同一 Supabase 项目）：
- URL：`https://pgdytckhcgrvgdztxyut.supabase.co`（工作区共用项目）
- ANON_KEY：`sb_publishable_Zn-...`（历史 Publishable key）
- ADMIN_SECRET：`ctqq_admin_secret_2026`（与 project041 一致）
- 管理密码：`admin123`

### 3. 本地运行（禁止 file://）
```powershell
# 任意 HTTP 服务器，二选一
python -m http.server 8080
# 或
npx serve .
```
浏览器访问 `http://localhost:8080/`，管理后台 `http://localhost:8080/admin.html`

### 4. 玩家流程
1. 进入页面 → 输入昵称（最多 8 字）→ 提交即锁定，无法修改
2. 键盘 ↑↓←→ 或 WASD，移动端滑动；每次移动生成新方块（2 概率 90%、4 概率 10%）
3. 计时器从开始按键起算，游戏结束（无可移动空间）时停止
4. 游戏结束自动保存最高分到云端排行榜
5. 查看排行榜（三甲高亮，本人行加 `me` 类高亮）

### 5. 管理后台
- 密码登录（默认 `admin123`，部署前必改）
- 上传方块图：每个数值（2/4/8/.../2048）一张图，支持启停/删除
- 玩家端打开后自动拉取启用的方块图；未配置时使用品牌色 + 数字默认渲染

## 踩坑记录
见 `d:\ai\全局复利与踩坑日志.md` 顶部"开篇必读"以及末尾新增 2048 项目条目。
