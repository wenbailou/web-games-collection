# 翻牌记忆游戏

## 项目概述
- 创建日期：2026-07-23
- 项目编号：project034
- 项目目标：翻牌记忆配对 H5 游戏，支持关卡递进、计时计步、云端排行榜、后台图片管理
- 交付物：index.html（游戏主页）、admin.html（后台管理页）

## 技术栈
- 前端：原生 HTML + CSS + JS（单文件内嵌）
- 后端：Supabase（排行榜、昵称验证、PV/UV 统计）
- 存储：localStorage（图片库、昵称、visitor_id）

## 目录说明
```
project034-翻牌记忆游戏/
├── README.md          # 本文件
├── index.html         # 游戏主页面（内嵌全部 JS + CSS）
└── admin.html         # 图片后台管理 + PV/UV 统计
```

## 核心功能
1. 记忆配对翻牌：递进关卡（6→12→18→24 张卡片）
2. 每关 3-4s 预览后翻回再开始
3. 计时器 + 步数统计
4. 昵称唯一性验证（Supabase）
5. 云端排行榜（通关后自动上传）
6. 刷分机制：通关后可从第1关重新挑战
7. 后台管理：上传/管理卡片图片（≤20MB/张）
8. PV/UV 访问统计

## 使用方式
- 游戏页：直接在浏览器打开 index.html（需 HTTP 服务器）
- 后台页：打开 admin.html 上传管理图片
- 排行榜和昵称需要配置 Supabase（在 index.html 中设置 SUPABASE_URL 和 SUPABASE_KEY）

## 踩坑记录
- 见全局复利与踩坑日志
