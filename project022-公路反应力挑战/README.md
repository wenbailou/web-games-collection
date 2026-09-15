# project022-公路反应力挑战

## 项目概述

公路反应力挑战（road-reflex-challenge）是一款基于 React + Vite 开发的反应力测试小游戏。玩家通过左右移动车辆躲避障碍物，测试反应速度和操作能力。

## 技术栈

- **前端框架**: React 18 + JSX
- **构建工具**: Vite
- **样式**: CSS3
- **后端服务**: Supabase（排行榜数据存储）
- **部署**: Netlify

## 目录说明

```
project022-公路反应力挑战/
├── public/              # 静态资源
│   ├── favicon.svg
│   └── icons.svg
├── src/                 # 源代码
│   ├── assets/          # 图片资源
│   │   └── hero.png
│   ├── components/      # React 组件
│   │   ├── GameCanvas.jsx      # 游戏主画布
│   │   ├── GameOverModal.jsx   # 游戏结束弹窗
│   │   ├── InGameHUD.jsx       # 游戏内 HUD
│   │   ├── LeaderboardModal.jsx # 排行榜弹窗
│   │   ├── NicknameModal.jsx   # 昵称输入弹窗
│   │   └── TutorialModal.jsx   # 教程弹窗
│   ├── services/        # 服务层
│   │   └── supabase.js  # Supabase 数据库连接
│   ├── App.jsx          # 根组件
│   ├── index.css        # 全局样式
│   └── main.jsx         # 入口文件
├── dist/                # 构建输出
├── index.html           # HTML 入口
├── package.json         # 依赖管理
├── vite.config.js       # Vite 配置
├── tsconfig.json        # TypeScript 配置
└── netlify.toml         # Netlify 部署配置
```

## 使用方式

### 本地开发

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build
```

### 游戏规则

- 使用左右方向键或触摸滑动控制车辆移动
- 躲避迎面而来的障碍物
- 行驶距离越远，得分越高
- 难度会随着距离增加而提升

## 项目特点

- 支持 PC 端键盘控制和移动端触摸控制
- 实时排行榜（连接 Supabase）
- 三种难度等级（简单/中等/困难）
- 响应式设计，适配多种屏幕尺寸
