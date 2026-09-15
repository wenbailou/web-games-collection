const express = require('express');
const multer  = require('multer');
const cors    = require('cors');
const fs      = require('fs');
const path    = require('path');

const app  = express();
const PORT = 3456;

/* 大文件上传超时设为 5 分钟 */
app.use(function(req, res, next) {
  req.setTimeout(300000);
  res.setTimeout(300000);
  next();
});

/* ===== Supabase 配置 ===== */
const SUPABASE = {
  URL:   'https://pgdytckhcgrvgdztxyut.supabase.co',
  KEY:   'sb_publishable_Zn-t4rOkEZ1qQ6cDCHljrA__w4Ewh4f',
  TABLE: 'peach_ads'
};

const SB_HEADERS = {
  'Content-Type': 'application/json',
  'apikey': SUPABASE.KEY,
  'Authorization': 'Bearer ' + SUPABASE.KEY
};

/* ===== 存储目录（广告文件存本地磁盘） ===== */
const ADS_DIR = path.join(__dirname, 'ads');
if (!fs.existsSync(ADS_DIR)) fs.mkdirSync(ADS_DIR, { recursive: true });

/* ===== 中间件 ===== */
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));
app.use('/ads', express.static(ADS_DIR));

/* ===== Supabase REST 辅助 ===== */
async function sbSelectAll() {
  const resp = await fetch(
    SUPABASE.URL + '/rest/v1/' + SUPABASE.TABLE + '?order=created_at.desc&limit=99999',
    { headers: SB_HEADERS }
  );
  if (!resp.ok) throw new Error('Supabase SELECT failed: ' + resp.status);
  return await resp.json();
}

async function sbInsert(row) {
  const resp = await fetch(SUPABASE.URL + '/rest/v1/' + SUPABASE.TABLE, {
    method: 'POST',
    headers: Object.assign({}, SB_HEADERS, { 'Prefer': 'return=representation' }),
    body: JSON.stringify(row)
  });
  if (!resp.ok) throw new Error('Supabase INSERT failed: ' + resp.status);
  return await resp.json();
}

async function sbDelete(id) {
  const resp = await fetch(
    SUPABASE.URL + '/rest/v1/' + SUPABASE.TABLE + '?id=eq.' + encodeURIComponent(id),
    { method: 'DELETE', headers: SB_HEADERS }
  );
  if (!resp.ok) throw new Error('Supabase DELETE failed: ' + resp.status);
}

async function sbSelectOne(id) {
  const resp = await fetch(
    SUPABASE.URL + '/rest/v1/' + SUPABASE.TABLE + '?id=eq.' + encodeURIComponent(id) + '&limit=1',
    { headers: SB_HEADERS }
  );
  if (!resp.ok) throw new Error('Supabase SELECT failed: ' + resp.status);
  const data = await resp.json();
  return data.length > 0 ? data[0] : null;
}

/* ===== Multer 上传配置 ===== */
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, ADS_DIR);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const name = 'ad_' + Date.now() + '_' + Math.floor(Math.random() * 10000) + ext;
    cb(null, name);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: function (req, file, cb) {
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp4', '.webm', '.mov'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件格式，仅支持图片和视频'));
    }
  }
});

/* ===== API 路由 ===== */

/* 获取所有广告列表（从 Supabase） */
app.get('/api/ads', async (req, res) => {
  try {
    const ads = await sbSelectAll();
    res.json({ success: true, ads: ads });
  } catch (e) {
    res.status(500).json({ success: false, message: '获取失败: ' + e.message });
  }
});

/* 获取随机广告（游戏调用，直连 Supabase） */
app.get('/api/ads/random', async (req, res) => {
  try {
    const ads = await sbSelectAll();
    if (!ads || ads.length === 0) {
      return res.json({ success: false, message: '暂无广告' });
    }
    const random = ads[Math.floor(Math.random() * ads.length)];
    res.json({ success: true, ad: random });
  } catch (e) {
    res.status(500).json({ success: false, message: '获取失败: ' + e.message });
  }
});

/* 上传广告（文件存本地 + 元数据存 Supabase） */
app.post('/api/ads/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: '请选择文件' });
  }

  const ext = path.extname(req.file.filename).toLowerCase();
  const isVideo = ['.mp4', '.webm', '.mov'].includes(ext);

  const ad = {
    id: 'ad_' + Date.now(),
    filename: req.file.filename,
    url: '/ads/' + req.file.filename,
    type: isVideo ? 'video' : 'image',
    title: req.body.title || '未命名广告',
    created_at: new Date().toISOString()
  };

  try {
    await sbInsert(ad);
    res.json({ success: true, ad: ad });
  } catch (e) {
    /* Supabase 写入失败，回滚本地文件 */
    const filePath = path.join(ADS_DIR, req.file.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.status(500).json({ success: false, message: '写入数据库失败: ' + e.message });
  }
});

/* 删除广告（删本地文件 + 删 Supabase 记录） */
app.delete('/api/ads/:id', async (req, res) => {
  try {
    const ad = await sbSelectOne(req.params.id);
    if (!ad) {
      return res.status(404).json({ success: false, message: '广告不存在' });
    }

    /* 删除本地文件 */
    const filePath = path.join(ADS_DIR, ad.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    /* 删除 Supabase 记录 */
    await sbDelete(req.params.id);

    res.json({ success: true, message: '已删除' });
  } catch (e) {
    res.status(500).json({ success: false, message: '删除失败: ' + e.message });
  }
});

/* ===== Multer 错误处理中间件 ===== */
app.use(function(err, req, res, next) {
  if (err) {
    console.error('[上传错误]', err.message);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ success: false, message: '文件超过 100MB 限制' });
    }
    return res.status(500).json({ success: false, message: err.message || '上传失败' });
  }
  next();
});

/* 启动服务 */
app.listen(PORT, () => {
  console.log('');
  console.log('  🍉 切水果大作战 - 广告后台（Supabase 已接入）');
  console.log('  ─────────────────────────');
  console.log('  管理后台:  http://localhost:' + PORT + '/admin.html');
  console.log('  游戏地址:  http://localhost:' + PORT + '/');
  console.log('  API 基址:  http://localhost:' + PORT + '/api');
  console.log('  Supabase:  ' + SUPABASE.URL);
  console.log('');
});
