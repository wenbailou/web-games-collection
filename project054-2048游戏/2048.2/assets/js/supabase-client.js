/*
 * ============================================================
 * 2048 游戏 · Supabase 统一客户端
 * ============================================================
 * 项目  ：project054-2048游戏
 * 来源  ：基于 d:\ai\project043-游戏可复用模块库 模块 01 昵称 / 模块 02 排行榜 / 模块 04 数据库
 * 依赖  ：本文件前置 supabase-setup.sql 已在 Supabase 项目中执行
 * 特性  ：① 零依赖纯 fetch，单文件 HTML 直接引入
 *         ② 昵称原子注册（register_player RPC），确认后不可修改
 *         ③ 排行榜原子保存（save_score_atomic）+ 服务端去重（get_leaderboard_dedup）
 *         ④ 方块图配置拉取（get_enabled_tiles），失败回退默认渲染
 *         ⑤ 云端不可用时优雅降级到 localStorage，本地仍可游玩
 *         ⑥ 全部 POST 显式带 Content-Type: application/json（避坑 [029] PGRST102）
 * 用法  ：<script src="assets/js/supabase-client.js"></script>
 *         然后 supaClient.loadSavedNick() / confirmNickInput() / saveScore() 等
 * ============================================================
 */

/* ================= 配置区（按你 Supabase 项目修改）================= */
var SUPABASE_CONFIG = {
  URL          : 'https://pgdytckhcgrvgdztxyut.supabase.co',
  ANON_KEY     : 'sb_publishable_Zn-t4rOkEZ1qQ6cDCHljrA__w4Ewh4f',            // 新版 Publishable key（旧 JWT 会 401）
  ADMIN_SECRET : 'ctqq_admin_secret_2026',          // 仅 admin.html 用，玩家端可空
  BUCKET       : 'twenty-tile',                     // Storage 桶名（与 SQL 一致）
  NICK_KEY     : 'twenty_nick_v1',                  // localStorage 键
  MAX_NICK_LEN : 8,                                  // 昵称最大长度
  FETCH_LIMIT  : 800                                 // 排行榜兜底拉取量
};

/* ============ 品牌色系（与全局 user_profile.md 一致，仅供 JS 引用） ============ */
var BRAND_COLORS = {
  deepGreen    : '#002D28',
  uiDeepGreen  : '#00726D',
  sand         : '#CEA472',
  black        : '#000000',
  white        : '#FFFFFF',
  gray80       : '#333333',
  gray60       : '#666666',
  gray20       : '#CCCCCC',
  /* 方块默认配色（未配置图片时按 level 渲染） */
  tilePalette  : {
    2:    { bg:'#EEE4DA', fg:'#333333' },
    4:    { bg:'#EDE0C8', fg:'#333333' },
    8:    { bg:'#F2B179', fg:'#FFFFFF' },
    16:   { bg:'#F59563', fg:'#FFFFFF' },
    32:   { bg:'#F67C5F', fg:'#FFFFFF' },
    64:   { bg:'#F65E3B', fg:'#FFFFFF' },
    128:  { bg:'#EDCF72', fg:'#FFFFFF' },
    256:  { bg:'#EDCC61', fg:'#FFFFFF' },
    512:  { bg:'#EDC850', fg:'#FFFFFF' },
    1024: { bg:'#EDC53F', fg:'#FFFFFF' },
    2048: { bg:'#EDC22E', fg:'#FFFFFF' },
    4096: { bg:'#00726D', fg:'#FFFFFF' },
    8192: { bg:'#002D28', fg:'#FFFFFF' }
  }
};

/* ============ 工具：本地存取（带异常兜底，本地数据不可信） ============ */
function _getLocal(key){
  try{ return localStorage.getItem(key) || ''; }catch(e){ return ''; }
}
function _setLocal(key, val){
  try{ localStorage.setItem(key, val); }catch(e){}
}
function _getUid(){
  var u = _getLocal('twenty_uid_v1');
  if(!u){
    u = 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2,8);
    _setLocal('twenty_uid_v1', u);
  }
  return u;
}

/* ============ 防 XSS：所有用户输入渲染前统一转义 ============ */
function escapeHtml(str){
  var d = document.createElement('div');
  d.textContent = (str == null ? '' : String(str));
  return d.innerHTML;
}

/* ============ 云端可用性 ============ */
function supabaseReady(){
  return !!SUPABASE_CONFIG.URL
      && SUPABASE_CONFIG.URL.indexOf('xxx.supabase.co') < 0   // 未替换则视为未配置
      && !!SUPABASE_CONFIG.ANON_KEY
      && SUPABASE_CONFIG.ANON_KEY.indexOf('sb_publishable_xxxxx') < 0;
}
function _svcBase(){ return SUPABASE_CONFIG.URL.replace(/\/$/,''); }

/* POST/PUT/PATCH 必须显式带 Content-Type: application/json（坑 [029]） */
function _postHeaders(){
  return {
    'Content-Type'  : 'application/json',
    'apikey'        : SUPABASE_CONFIG.ANON_KEY,
    'Authorization' : 'Bearer ' + SUPABASE_CONFIG.ANON_KEY
  };
}
function _getHeaders(){
  return {
    'apikey'        : SUPABASE_CONFIG.ANON_KEY,
    'Authorization' : 'Bearer ' + SUPABASE_CONFIG.ANON_KEY
  };
}
/* 通用 RPC：rpc('func_name', { p_xxx: ... }) */
function _rpc(name, args){
  return fetch(_svcBase() + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: _postHeaders(), body: JSON.stringify(args || {})
  });
}
/* 通用 REST：_rest('GET', 'twenty_tiles?enabled=eq.true&order=level.asc') */
async function _rest(method, path, body){
  var headers = (method === 'GET') ? _getHeaders() : _postHeaders();
  var options = { method: method, headers: headers };
  if(body && method !== 'GET') options.body = JSON.stringify(body);
  var resp = await fetch(_svcBase() + '/rest/v1/' + path, options);
  if(!resp.ok){
    var txt = await resp.text().catch(function(){ return ''; });
    throw new Error('HTTP ' + resp.status + ': ' + txt.slice(0,200));
  }
  var ct = resp.headers.get('content-type') || '';
  return ct.indexOf('json') >= 0 ? await resp.json() : await resp.text();
}

/* ============================================================
 * 模块 A：昵称（来源 module-01）
 * 策略：register_player RPC 原子注册（拒绝同名，确认后不可修改）
 * ============================================================ */
var _myNick = '';
function getMyNick(){ return _myNick || _getLocal(SUPABASE_CONFIG.NICK_KEY); }
function setMyNick(n){ _myNick = n; }

/* 页面加载时调用：有存档直接返回，跳过输入界面 */
function loadSavedNick(){
  var saved = _getLocal(SUPABASE_CONFIG.NICK_KEY);
  if(saved) _myNick = saved;
  return saved;
}

/* 调用 register_player RPC：原子注册 + 唯一约束双保险，返回 taken/ok/empty */
async function registerPlayer(name){
  if(!supabaseReady()) return 'ok';            // 未配置云端 → 本地放行
  try{
    var resp = await _rpc('twenty_register_player', { p_name: name, p_device_id: _getUid() });
    if(!resp.ok) return 'ok';                  // 网络失败优雅降级
    var d = await resp.json();
    return (d && d.status) ? d.status : 'ok';
  }catch(e){ return 'ok'; }
}

/*
 * 确认昵称：校验 + 注册 + 锁定
 * @param inputEl   昵称输入框 DOM
 * @param errEl     错误提示 DOM
 * @param onDone    成功回调（无参数）
 * 调用：supaClient.confirmNickInput($('nickInput'), $('nickErr'), function(){ startGame(); });
 */
async function confirmNickInput(inputEl, errEl, onDone){
  var v = (inputEl && inputEl.value || '').trim();
  var err = (errEl && errEl.id) ? document.getElementById(errEl.id) : errEl;
  if(!v){
    if(err) err.textContent = '请输入昵称';
    return;
  }
  v = v.slice(0, SUPABASE_CONFIG.MAX_NICK_LEN);          // 截断到最大长度
  var status = await registerPlayer(v);
  if(status === 'taken'){
    if(err) err.textContent = '该昵称已被使用，请换一个';
    return;
  }
  if(status === 'empty'){
    if(err) err.textContent = '昵称不能为空';
    return;
  }
  _setLocal(SUPABASE_CONFIG.NICK_KEY, v);                 // 确认即锁定，无法修改
  _myNick = v;
  if(inputEl) inputEl.value = '';
  if(onDone) onDone();
}

/* ============================================================
 * 模块 B：排行榜（来源 module-02）
 * 保存走 save_score_atomic RPC，查询走 get_leaderboard_dedup RPC
 * ============================================================ */
async function saveScore(opts){
  /* opts: { score, time_seconds, max_tile } */
  opts = opts || {};
  var score = parseInt(opts.score, 10) || 0;
  var timeSec = parseInt(opts.time_seconds, 10) || 0;
  var maxTile = parseInt(opts.max_tile, 10) || 0;
  var nick = getMyNick();
  if(!nick) return false;

  /* 云端保存：原子 RPC；失败回退到直接 INSERT（多行后续用 get_leaderboard_dedup 去重） */
  if(supabaseReady()){
    try{
      var resp = await _rpc('twenty_save_score', {
        p_nickname: nick, p_score: score, p_time_seconds: timeSec,
        p_max_tile: maxTile, p_device_id: _getUid()
      });
      if(resp.ok) return true;
    }catch(e){}
    try{
      await _rest('POST', 'twenty_scores', {
        nickname: nick, score: score, time_seconds: timeSec, max_tile: maxTile, device_id: _getUid()
      });
      return true;
    }catch(e){ return false; }
  }
  /* 本地兜底：仅写入 localStorage 排行榜 */
  _saveLocalScore(nick, score, timeSec, maxTile);
  return false;
}

/* 本地排行榜兜底（云端不可用时） */
function _saveLocalScore(nick, score, timeSec, maxTile){
  var list = [];
  try{ list = JSON.parse(localStorage.getItem('twenty_local_lb') || '[]'); }catch(e){}
  var found = false;
  for(var i=0; i<list.length; i++){
    if(list[i].nickname === nick){
      if(score > list[i].score || (score === list[i].score && timeSec < list[i].time_seconds)){
        list[i].score = score; list[i].time_seconds = timeSec; list[i].max_tile = maxTile;
      }
      found = true; break;
    }
  }
  if(!found) list.push({ nickname: nick, score: score, time_seconds: timeSec, max_tile: maxTile });
  try{ localStorage.setItem('twenty_local_lb', JSON.stringify(list)); }catch(e){}
}

async function getLeaderboard(limit){
  limit = limit || 99;
  if(supabaseReady()){
    try{
      var resp = await _rpc('twenty_get_leaderboard', { limit_count: limit });
      if(resp.ok){
        var d = await resp.json();
        if(Array.isArray(d)) return d;
      }
    }catch(e){}
    return getLeaderboardFallback(limit);
  }
  /* 本地排行榜 */
  try{ return JSON.parse(localStorage.getItem('twenty_local_lb') || '[]')
    .sort(function(a,b){ return (b.score||0)-(a.score||0) || (a.time_seconds||0)-(b.time_seconds||0); })
    .slice(0, limit);
  }catch(e){ return []; }
}

/* 兜底：直接 select 全量 + 客户端 Map 去重（仅当 RPC 缺失） */
async function getLeaderboardFallback(limit){
  try{
    var rows = await _rest('GET', 'twenty_scores?select=nickname,score,time_seconds,max_tile,created_at&order=score.desc&limit=' + SUPABASE_CONFIG.FETCH_LIMIT);
    var best = {};
    (rows||[]).forEach(function(r){
      if(!best[r.nickname]
         || (r.score||0) > (best[r.nickname].score||0)
         || (r.score===best[r.nickname].score && (r.time_seconds||0) < (best[r.nickname].time_seconds||0))){
        best[r.nickname] = r;
      }
    });
    return Object.keys(best).map(function(k){ return best[k]; })
      .sort(function(a,b){ return (b.score||0)-(a.score||0) || (a.time_seconds||0)-(b.time_seconds||0); })
      .slice(0, limit);
  }catch(e){ return []; }
}

/* 渲染排行榜：防 XSS + 三甲高亮 + 本人 me 高亮 */
async function renderLeaderboard(listElId, limit){
  var el = document.getElementById(listElId);
  if(!el) return { ok:false, msg:'no element' };

  var rows = await getLeaderboard(limit);
  if(!rows || !rows.length){
    el.innerHTML = '<div class="lb-empty">暂无记录，快来抢占榜首吧</div>';
    return { ok:true, list:[] };
  }

  var me = getMyNick();
  var html = '';
  rows.forEach(function(r, i){
    var isMe = r.nickname === me;
    var rc = (i === 0) ? 'r1' : (i === 1) ? 'r2' : (i === 2) ? 'r3' : '';
    var meCls = isMe ? ' me' : '';
    var t = parseInt(r.time_seconds, 10) || 0;
    var tm = Math.floor(t/60), ts = t%60;
    var timeStr = tm + ':' + (ts<10 ? '0'+ts : ts);
    html += '<div class="lb-row ' + rc + meCls + '">'
      + '<span class="lb-rank">' + (i+1) + '</span>'
      + '<span class="lb-name">' + escapeHtml(r.nickname || '匿名') + '</span>'
      + '<span class="lb-score">' + (Math.max(0, parseInt(r.score,10) || 0)) + '</span>'
      + '<span class="lb-tile">' + (parseInt(r.max_tile,10) || 0) + '</span>'
      + '<span class="lb-time">' + timeStr + '</span>'
      + '</div>';
  });
  el.innerHTML = html;
  return { ok:true, list: rows };
}

/* ============================================================
 * 模块 C：方块图配置（玩家端只读）
 * ============================================================ */
var _tileCache = {};        /* level -> image_url，启动时拉取一次 */

async function loadTileConfigs(){
  if(!supabaseReady()) return _tileCache;
  try{
    var resp = await _rpc('twenty_get_tiles', {});
    if(!resp.ok) return _tileCache;
    var d = await resp.json();
    if(Array.isArray(d)){
      d.forEach(function(r){
        if(r && r.level && r.image_url) _tileCache[r.level] = r.image_url;
      });
    }
  }catch(e){}
  return _tileCache;
}
function getTileUrl(level){ return _tileCache[level] || ''; }

/* ============================================================
 * 模块 D2：历史最高分（localStorage 持久化，首页展示）
 * ============================================================ */
var _BEST_KEY = 'twenty_best_v1';
function getBestScore(){
  try{ return parseInt(localStorage.getItem(_BEST_KEY),10) || 0; }catch(e){ return 0; }
}
function saveBestScore(score){
  var cur = getBestScore();
  var v = Math.max(cur, Math.max(0, parseInt(score,10)||0));
  try{ localStorage.setItem(_BEST_KEY, String(v)); }catch(e){}
  return v;
}

/* ============================================================
 * 模块 D：事件上报（PV / 局数）'
 * ============================================================ */
async function reportEvent(type){
  if(!supabaseReady()) return false;
  var day = (function(){
    var d = new Date();
    return d.getFullYear() + '-' +
           String(d.getMonth()+1).padStart(2,'0') + '-' +
           String(d.getDate()).padStart(2,'0');
  })();
  try{
    await _rest('POST', 'twenty_events', { uid: _getUid(), type: type, day: day });
    return true;
  }catch(e){ return false; }
}

/* ============================================================
 * 统一对外接口（挂在 window.supaClient，避免污染全局）
 * ============================================================ */
window.supaClient = {
  SUPABASE_CONFIG : SUPABASE_CONFIG,
  BRAND_COLORS    : BRAND_COLORS,
  supabaseReady   : supabaseReady,
  escapeHtml      : escapeHtml,
  /* 昵称 */
  loadSavedNick   : loadSavedNick,
  getMyNick       : getMyNick,
  registerPlayer   : registerPlayer,
  confirmNickInput : confirmNickInput,
  /* 排行榜 */
  saveScore        : saveScore,
  getLeaderboard   : getLeaderboard,
  renderLeaderboard: renderLeaderboard,
  /* 方块图 */
  loadTileConfigs  : loadTileConfigs,
  getTileUrl       : getTileUrl,
  /* 事件 */
  reportEvent      : reportEvent,
  getBestScore      : getBestScore,
  saveBestScore      : saveBestScore,
  /* UID */
  getUid           : _getUid
};
