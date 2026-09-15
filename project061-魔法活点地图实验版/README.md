# 魔法活点地图（实验版）

## 项目概述
- 创建日期：2026-08-28
- 项目目标：一个**个人自用、能快速跑起来**的实时位置共享实验版——借助 Supabase Realtime 让两个人（情侣/密友）用同一个房间码，在魔法主题地图上实时互看彼此位置与足迹。真实定位与模拟定位都支持。
- 交付物：可直接部署到 Netlify 的静态 H5 实验版。

## 前置依赖
- 一个免费的 Supabase 项目（数据库 + Realtime）
- 一个 Netlify 站点（或任意静态托管 / 本地静态服务器）

## 快速开始
1. **建表**：在 Supabase 控制台 → SQL Editor 执行 `supabase-setup.sql` 中的脚本。
2. **配置**：把 `config.js` 里的 `YOUR_SUPABASE_URL`、`YOUR_SUPABASE_ANON_KEY` 换成你自己的值（Project Settings → API）。
3. **预览/部署**：
   - 本地：在项目目录起静态服务器（如 `npx serve` 或 VS Code Live Server），打开 `index.html`。
   - 部署：拖拽整个项目目录到 Netlify（或 `netlify deploy`），publish 目录为 `.`。
4. **使用**：两个人各打开一个页面，填入昵称，一人「新建房间」，另一个输入同一个房间咒语「加入」，即可实时看到彼此。

## 功能说明
- **真实定位**：使用浏览器 Geolocation，地图上显示你的位置与足迹虚线。
- **模拟漫游**：电脑无 GPS 时，点「模拟漫游」自动沿曲线走动演示；点地图任意位置也可落下模拟位置。
- **隐身**：点「隐身」停止上报，界面不再更新（实验版不展示对端迷雾提示的完整细节）。
- **拍照闯关**：发布者配置关卡（地点 + 参考画面 + 提示 + 相似度达标线），玩家到现场复刻拍照上传，云端 AI 判相似度，达标开启下一关。

## 技术栈
- 前端：原生 HTML/CSS/JS + Leaflet
- 地图瓦片：**高德优先**（国内可访问，无需 key），加载失败自动降级到 OSM
- 坐标纠偏：浏览器定位为 WGS-84，高德瓦片为 GCJ-02，内置 WGS84⇄GCJ02 转换，保证标记与底图对齐
- 实时：Supabase Realtime（按 `room_code` 订阅位置表）
- 存储：Supabase PostgreSQL（`rooms`, `locations` + `levels`, `submissions` 关卡表）；参考图存公开桶 `level-refs`
- 相似度判定：Netlify 服务端函数调用可配置的视觉 AI（默认多模态大模型，兼容 OpenAI 风格接口）

## 拍照闯关说明
1. **发布者**：欢迎页 →「我是发布者 · 配关卡」→ 输入房间码、总关数 → 每关在地图点击选点、上传参考画面、填提示与达标线 → 保存全部关卡。
2. **玩家**：「我是玩家 · 去打卡」→ 输入同一房间码 → 看到参考画面和提示 → 地图定位目的地（「在地图里看」放大查看，「导航去这里」一键唤起高德导航，手机自动打开 App）→ 到现场拍照上传 → 提交比对。
3. **比对接入**：前端把「玩家照片 + 该关参考图 + 达标线」POST 到 `/api/verify-level`（Netlify 函数），函数调用火山方舟模型计算相似度并判定是否通过。
4. **判定模式（按 `VISION_MODEL` 自动识别）**：
   - **embedding 模式**（当前默认）：`doubao-embedding-vision-251215`，对参考图与打卡照各取 2048 维向量，算余弦相似度，`score = round(cosine×100)`。实测：同图 100 分、不同图 23 分。同一地点不同角度的照片通常落在 55~85，若"明明是同地却没过"，把该关达标线调低（如 60）即可。
   - **chat 模式**（预留）：若将来开通视觉对话模型（如豆包 vision 系列），改 `VISION_MODEL` 即自动切换为语义判定。
5. **环境变量**（Netlify → Site Settings → Environment，均已配置）：
   - `VISION_API_KEY`（方舟 ARK_API_KEY）
   - `VISION_BASE_URL`（默认 `https://ark.cn-beijing.volces.com/api/v3`）
   - `VISION_MODEL`（当前 `doubao-embedding-vision-251215`）
6. **本地预览注意**：本地用普通静态服务器时 `/api/verify-level` 不可用，前端自动降级为「本地演示比对（直接通过）」。真实比对用 `netlify dev` 或直接访问线上站点。

## 部署到 Netlify（真实使用步骤）
1. **Supabase**（已有项目）：SQL Editor 完整执行 `supabase-setup.sql`（自动建表 + 创建公开桶 `level-refs` + 存储策略）；把 URL / anon key 填入 `config.js`。
2. **方舟**：控制台创建 API Key，并开通视觉理解模型（记下模型 ID 或接入点 ID）。
3. **部署**（任选其一）：
   - CLI：项目目录执行 `npx netlify login`（浏览器授权一次），然后 `npx netlify init`（新建站点），再 `npx netlify deploy --prod`。
   - 或网页端拖拽（不推荐）：拖拽仅发布静态文件，**不会部署函数**，比对会一直走演示模式。
4. **配置环境变量**：Netlify 站点 → Site configuration → Environment variables，添加第 4 点的三个变量后 **重新部署一次**。
5. 部署完成后得到 `https://<站点名>.netlify.app`，手机打开即用（https 环境下真机 GPS 定位可用）。

## 本地开发
- `python -m http.server 8311`：纯静态预览（比对走演示模式）。
- `npx netlify dev`：本地起函数服务，可配 `.env`（`VISION_API_KEY` 等）实测真实比对再上线。
- `node run-flow.cjs`：无头浏览器回归脚本（需本地服务 8311 + Chrome 调试端口 9222），自动跑完整闯关流程并输出断言。

## 目录说明
- `index.html`：全部界面与逻辑（单文件，含闯关）
- `config.js`：Supabase 配置
- `supabase-setup.sql`：建表与 RLS/Realtime 脚本（含关卡表）
- `netlify/functions/verify-level/verify-level.js`：相似度判定服务端函数
- `netlify.toml`：Netlify 静态发布 + 函数目录配置

## 与 PRD 的关系
本实验版是 `project060-魔法活点地图` PRD 中 MVP 的快速原型验证：包含「绑定 + 实时互看 + 魔幻主题」以及新增的「真人实拍打卡闯关（地图展示目的地 → 拍照 → 云端比对相似度 → 下一关）」。暂不含完整账号体系。

## 踩坑记录
见 `全局复利与踩坑日志.md`（待补充 Supabase Realtime 订阅、upsert、公开桶上传，以及高德瓦片 GCJ 纠偏的经验）。