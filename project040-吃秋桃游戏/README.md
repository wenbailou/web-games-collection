# 切水果大作战

## 项目概述
- 创建日期：2026-08-04
- 项目目标：H5 休闲切水果小游戏。玩家滑动切水果得分、挑战限时排行，并接入门店裂变拉新 + 老虎机抽奖玩法。
- 交付物：游戏（index.html）+ 广告/运营管理后台（admin.html）+ Node.js 后端（server.js）

## 技术栈
- 前端：HTML5 Canvas + JavaScript
- 后端：Node.js + Express + Multer（文件上传）
- 数据存储：Supabase（排行榜 + 门店 + 奖品 + 抽奖记录 + 邀请记录 + 统计）+ localStorage（昵称 + 最高分）
- 广告系统：Supabase Storage + REST API
- 音效：Web Audio API（合成音效）

## 目录说明
- `index.html` - 游戏主体（根路径），包含 Canvas 游戏 + 广告复活 + 裂变抽奖
- `admin.html` - 运营管理后台，广告/门店/奖品/中奖名单/邀请记录
- `server.js` - Node.js 后端服务，提供广告 API
- `package.json` - 依赖配置
- `supabase-setup.sql` - Supabase 完整建表脚本（含抽奖次数校验触发器）
- `ads/` - 上传的广告文件存储目录（自动创建）

## 核心文件
| 文件 | 说明 |
|------|------|
| index.html | 游戏主体 + 广告复活 + 裂变抽奖 |
| admin.html | 运营管理后台 |
| server.js | 后端 API 服务 |
| supabase-setup.sql | 数据库建表脚本 |

## 启动方式

```bash
cd project040-吃秋桃游戏
npm install
node server.js
```

启动后：
- 管理后台：http://localhost:3456/admin.html
- 游戏地址：http://localhost:3456/

## 玩法说明
1. 60 秒内滑动切水果，限时挑战
2. 普通水果 🍎 +10 分，金水果 ⭐ +30 分
3. 切炸弹 💣 直接结束（可通过观看广告复活一次）
4. 连续切水果触发连击倍数加分
5. 分数越高，水果越多越快，炸弹越多

## 裂变抽奖玩法
- 存量用户：游戏结束直接进入老虎机抽奖
- 新人（`?invite=1&inviter=ID`）：游戏结束需扫码进群 + 输口令解锁后进入抽奖
- 抽奖次数 = 基础 1 次 + 成功邀请数 - 已用次数（数据库触发器强制校验）
- 每成功邀请 1 个新人（完成一局），邀请人 +1 次抽奖

## 广告系统说明
- 在管理后台上传图片或视频广告（支持 JPG/PNG/GIF/MP4/WebM，最大 50MB）
- 游戏中切到炸弹后弹出复活选项
- 选择"观看广告复活"后随机展示一条广告
- 图片广告展示 5 秒后可跳过，视频广告播放完毕后可关闭
- 每局游戏只能复活一次
- 无广告时自动复活（开发友好）

## 踩坑记录
参考全局复利与踩坑日志中 Canvas 游戏相关条目。