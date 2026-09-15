# 新能源里程挑战赛

基于 React + Vite 的 H5 新能源汽车跑酷小游戏，用于私域裂变引流获取试驾线索。

## 技术栈

- **框架**: React 19
- **构建工具**: Vite 8
- **样式**: 原生 CSS（移动端优先）
- **后端**: Supabase（PostgreSQL + 实时数据）
- **图标**: Lucide React
- **截图**: html2canvas
- **二维码**: qrcode

## 项目结构

```
project029-新能源里程挑战/
├── public/
│   └── favicon.svg          # 网站图标（绿色汽车SVG）
├── src/
│   ├── components/          # React 组件
│   ├── hooks/               # 自定义 Hooks
│   ├── lib/                 # 工具函数
│   ├── pages/               # 页面组件
│   ├── assets/              # 静态资源
│   ├── App.jsx              # 根组件
│   ├── App.css              # 根组件样式
│   └── main.jsx             # 入口文件
├── index.html               # HTML 模板
├── package.json             # 依赖管理
├── vite.config.js           # Vite 配置
├── netlify.toml             # Netlify 部署配置
└── SUPABASE_SETUP.md        # Supabase 数据库初始化指南
```

## 开发

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 预览生产构建
npm run preview
```

## 部署

项目配置了 Netlify 部署，将仓库连接到 Netlify 后会自动部署。

## 数据库

参考 `SUPABASE_SETUP.md` 初始化 Supabase 数据库表结构。