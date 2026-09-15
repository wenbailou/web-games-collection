/*
 * ============================================================
 * 2048 核心游戏逻辑（含计时器 / 键盘 / 触摸 / 方块图渲染）
 * ============================================================
 * 项目  ：project054-2048游戏
 * 依赖  ：先引入 supabase-client.js（用 BRAND_COLORS + supaClient.getTileUrl）
 * 特性  ：① 4×4 网格 + 经典合并规则（合并累计分数 = score）
 *         ② 计时器：首次有效移动开始计时，游戏结束时停止
 *         ③ 键盘 ↑↓←→ / WASD；移动端滑动
 *         ④ 新方块：2 概率 90%、4 概率 10%
 *         ⑤ 方块图渲染：后台配置了图片就用图片，否则用品牌色 + 数字
 *         ⑥ 游戏结束判定：无空格且无可合并相邻
 *         ⑦ 达到 2048 弹胜利提示，但允许继续
 * 用法  ：<script src="assets/js/supabase-client.js"></script>
 *         <script src="assets/js/game.js"></script>
 *         game2048.init({ gridId, scoreId, timeId, maxTileId, overId, restartBtnId })
 * ============================================================
 */

(function(){
"use strict";

var SIZE = 4;
var WIN_VALUE = 2048;
var GAP = 10;   /* 网格间距，与 style.css 中保持一致 */

/* ---- 状态 ---- */
var state = {
  board      : [],          /* board[r][c] = 0 或 2/4/8/.../2048 */
  score      : 0,
  maxTile    : 0,
  startTime  : 0,           /* ms，0=未开始 */
  endTime    : 0,           /* ms，0=未结束 */
  isOver     : false,
  hasWon     : false,
  isLocked   : false,       /* 动画进行中锁输入 */
  moves      : 0
};

/* ---- DOM 缓存 ---- */
var dom = { grid:null, bg:null, score:null, time:null, maxTile:null, over:null };

/* ---- 工具：空矩阵 ---- */
function newBoard(){
  var b = [];
  for(var r=0; r<SIZE; r++){
    var row = [];
    for(var c=0; c<SIZE; c++) row.push(0);
    b.push(row);
  }
  return b;
}
function cloneBoard(b){
  return b.map(function(row){ return row.slice(); });
}

/* ---- 工具：在空格中随机生成 2(90%) / 4(10%) ---- */
function spawnTile(){
  var empties = [];
  for(var r=0; r<SIZE; r++) for(var c=0; c<SIZE; c++){
    if(state.board[r][c] === 0) empties.push([r,c]);
  }
  if(empties.length === 0) return null;
  var pick = empties[Math.floor(Math.random() * empties.length)];
  var val  = Math.random() < 0.9 ? 2 : 4;
  state.board[pick[0]][pick[1]] = val;
  return { r: pick[0], c: pick[1], v: val };
}

/* ---- 移动 / 合并：所有方向归一为"左移" ---- */
/* 左移单行：返回 { row: 新行, gained: 本行得分, moved: 是否变化 } */
function slideLeftRow(row){
  var nz = row.filter(function(v){ return v !== 0; });   /* 去零 */
  var gained = 0, merged = [];
  for(var i=0; i<nz.length; i++){
    if(i+1 < nz.length && nz[i] === nz[i+1]){
      var v = nz[i] * 2;
      merged.push(v);
      gained += v;
      i++;                          /* 跳过被合并的下一个 */
    } else {
      merged.push(nz[i]);
    }
  }
  while(merged.length < SIZE) merged.push(0);
  var moved = false;
  for(var j=0; j<SIZE; j++){ if(merged[j] !== row[j]){ moved = true; break; } }
  return { row: merged, gained: gained, moved: moved };
}
function reverseRow(row){ return row.slice().reverse(); }
function transpose(b){
  var t = newBoard();
  for(var r=0; r<SIZE; r++) for(var c=0; c<SIZE; c++) t[c][r] = b[r][c];
  return t;
}

/* 主移动函数：返回 { moved: bool, gained: int } */
function move(dir){
  if(state.isLocked || state.isOver) return { moved:false, gained:0 };

  var b = cloneBoard(state.board);
  var gained = 0, moved = false;

  /* 把所有方向归一为左移处理 */
  if(dir === 'up')    b = transpose(b);
  if(dir === 'down')  b = transpose(transpose(b).map(reverseRow)); /* 转 + 行反 = 下 */
  if(dir === 'right') b = b.map(reverseRow);
  /* 'left' 不变 */

  for(var r=0; r<SIZE; r++){
    var res = slideLeftRow(b[r]);
    b[r] = res.row;
    gained += res.gained;
    if(res.moved) moved = true;
  }

  /* 还原方向 */
  if(dir === 'right') b = b.map(reverseRow);
  if(dir === 'down')  b = transpose(b.map(reverseRow));
  if(dir === 'up')    b = transpose(b);

  if(!moved) return { moved:false, gained:0 };

  state.board = b;
  state.score += gained;
  /* 更新 maxTile */
  var mt = 0;
  for(var i=0; i<SIZE; i++) for(var j=0; j<SIZE; j++){
    if(state.board[i][j] > mt) mt = state.board[i][j];
  }
  state.maxTile = mt;
  state.moves++;

  /* 首次有效移动开始计时 */
  if(state.startTime === 0) state.startTime = Date.now();

  /* 生成新方块 */
  var spawned = spawnTile();
  render(spawned);

  /* 胜利判定（首次到 2048，但允许继续） */
  if(!state.hasWon && state.maxTile >= WIN_VALUE){
    state.hasWon = true;
    showOverlay('胜利！你拼出了 2048！', '继续挑战', function(){ hideOverlay(); });
  }

  /* 失败判定：无空格 + 无可合并相邻 */
  if(!canMove()){
    state.isOver = true;
    state.endTime = Date.now();
    stopTimer();
    var secs = elapsedSeconds();
    /* 上报分数：交给 index.html 注入的 onGameOver 回调 */
    if(typeof window.game2048_onGameOver === 'function'){
      window.game2048_onGameOver(state.score, secs, state.maxTile);
    }
    showOverlay('游戏结束！分数 ' + state.score, '再来一局', function(){
      hideOverlay();
      restart();
    });
  }
  return { moved:true, gained:gained };
}

/* 是否还能移动（有空格 或 存在相邻同值） */
function canMove(){
  for(var r=0; r<SIZE; r++) for(var c=0; c<SIZE; c++){
    if(state.board[r][c] === 0) return true;
    if(c+1 < SIZE && state.board[r][c] === state.board[r][c+1]) return true;
    if(r+1 < SIZE && state.board[r][c] === state.board[r+1][c]) return true;
  }
  return false;
}

/* ============================================================
 * 渲染层：像素级绝对定位（彻底绕开 iOS 上 Grid 1fr+gap 的亚像素错位）
 * 每个格子尺寸取整像素，位置用整数值计算，保证方块与背景格严格重合
 * ============================================================ */
function computeCell(){
  var g = dom.grid;
  if(!g) return null;
  var rect = g.getBoundingClientRect();
  var size = Math.min(rect.width, rect.height);
  if(!isFinite(size) || size <= GAP*3 + 8) return null;
  var cell = Math.floor((size - GAP*3) / 4);
  if(cell <= 0) return null;
  var used = cell*4 + GAP*3;
  var off  = Math.floor((size - used) / 2);   /* 居中，左右/上下各留 (size-used)/2 */
  return { cell:cell, off:off };
}

function layout(){
  var geo = computeCell();
  if(!geo) return;

  /* 背景空格：按 16 格顺序定位 */
  if(dom.bg){
    var cells = dom.bg.children;
    for(var i=0; i<SIZE*SIZE && i<cells.length; i++){
      var cr = Math.floor(i / SIZE), cc = i % SIZE;
      cells[i].style.left   = (geo.off + cc*(geo.cell+GAP)) + 'px';
      cells[i].style.top    = (geo.off + cr*(geo.cell+GAP)) + 'px';
      cells[i].style.width  = geo.cell + 'px';
      cells[i].style.height = geo.cell + 'px';
    }
  }

  /* 方块：用 render 时写入的 data-row / data-col 定位 */
  var tiles = dom.grid.querySelectorAll('.tile');
  for(var j=0; j<tiles.length; j++){
    var t = tiles[j];
    var tr = +t.getAttribute('data-row'), tc = +t.getAttribute('data-col');
    t.style.left   = (geo.off + tc*(geo.cell+GAP)) + 'px';
    t.style.top    = (geo.off + tr*(geo.cell+GAP)) + 'px';
    t.style.width  = geo.cell + 'px';
    t.style.height = geo.cell + 'px';
  }
}


function render(spawned){
  /* 清空网格容器，按格重建 */
  var grid = dom.grid;
  if(!grid) return;
  grid.innerHTML = '';

  for(var r=0; r<SIZE; r++) for(var c=0; c<SIZE; c++){
    var v = state.board[r][c];
    var cell = document.createElement('div');
    cell.className = 'tile';
    cell.setAttribute('data-row', r);
    cell.setAttribute('data-col', c);
    if(v === 0){
      cell.classList.add('empty');
    } else {
      cell.classList.add('v' + v);
      var palette = supaClient.BRAND_COLORS.tilePalette[v]
                 || { bg: supaClient.BRAND_COLORS.uiDeepGreen, fg: '#FFFFFF' };
      var img = supaClient.getTileUrl(v);
      if(img){
        cell.classList.add('has-img');
        cell.style.color = '#FFFFFF';
        var tileImg = document.createElement('img');
        tileImg.className = 'tile-img';
        tileImg.src = img;
        tileImg.alt = '';
        tileImg.draggable = false;
        cell.appendChild(tileImg);
        var mask = document.createElement('div');
        mask.className = 'tile-mask';
        cell.appendChild(mask);
      } else {
        cell.style.background = palette.bg;
        cell.style.color      = palette.fg;
      }
      var label = document.createElement('span');
      label.className = 'tile-label';
      label.textContent = v;
      cell.appendChild(label);
      /* 新生成方块加 pop 动画 */
      if(spawned && spawned.r === r && spawned.c === c){
        cell.classList.add('tile-new');
      }
    }
    grid.appendChild(cell);
  }

  /* 同步 HUD */
  if(dom.score)   dom.score.textContent   = state.score;
  if(dom.maxTile) dom.maxTile.textContent = state.maxTile;

  /* 全部方块重建完成后，按像素坐标重排（保证与背景格严格对齐） */
  layout();
}

/* ============================================================
 * 计时器
 * ============================================================ */
var timerHandle = null;
function startTimer(){
  if(timerHandle) return;
  timerHandle = setInterval(function(){
    if(state.isOver || state.startTime === 0) return;
    var s = elapsedSeconds();
    if(dom.time) dom.time.textContent = formatTime(s);
  }, 250);
}
function stopTimer(){
  if(timerHandle){ clearInterval(timerHandle); timerHandle = null; }
  if(state.startTime > 0 && dom.time){
    dom.time.textContent = formatTime(elapsedSeconds());
  }
}
function elapsedSeconds(){
  if(state.startTime === 0) return 0;
  var end = state.isOver ? state.endTime : Date.now();
  return Math.floor((end - state.startTime) / 1000);
}
function formatTime(s){
  if(s < 0) s = 0;
  var m = Math.floor(s/60), sec = s % 60;
  return m + ':' + (sec < 10 ? '0'+sec : sec);
}

/* ============================================================
 * Overlay（胜利 / 失败 弹窗）
 * ============================================================ */
function showOverlay(text, btnText, onBtn){
  if(!dom.over) return;
  dom.over.innerHTML = '';
  var box = document.createElement('div');
  box.className = 'overlay-box';
  var t = document.createElement('div');
  t.className = 'overlay-text';
  t.textContent = text;
  var b = document.createElement('button');
  b.className = 'overlay-btn';
  b.textContent = btnText;
  b.addEventListener('click', onBtn);
  box.appendChild(t); box.appendChild(b);
  dom.over.appendChild(box);
  dom.over.classList.add('show');
}
function hideOverlay(){
  if(!dom.over) return;
  dom.over.classList.remove('show');
  dom.over.innerHTML = '';
}

/* ============================================================
 * 重启
 * ============================================================ */
function restart(){
  state.board     = newBoard();
  state.score     = 0;
  state.maxTile   = 0;
  state.startTime = 0;
  state.endTime   = 0;
  state.isOver    = false;
  state.hasWon    = false;
  state.moves     = 0;
  if(dom.time) dom.time.textContent = '0:00';
  spawnTile();
  spawnTile();
  render();
  startTimer();
}

/* ============================================================
 * 输入：键盘 + 触摸
 * ============================================================ */
function bindKeyboard(){
  document.addEventListener('keydown', function(e){
    var dir = null;
    var k = e.key.toLowerCase();
    if(k === 'arrowup'    || k === 'w') dir = 'up';
    if(k === 'arrowdown'  || k === 's') dir = 'down';
    if(k === 'arrowleft'  || k === 'a') dir = 'left';
    if(k === 'arrowright' || k === 'd') dir = 'right';
    if(!dir) return;
    e.preventDefault();
    move(dir);
  }, { passive:false });
}

function bindTouch(el){
  if(!el) return;
  var sx=0, sy=0, tracking=false;
  el.addEventListener('touchstart', function(e){
    if(e.touches.length !== 1) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
  }, { passive:true });
  el.addEventListener('touchmove', function(e){
    if(e.cancelable) e.preventDefault(); /* 阻止页面随手指滚动 */
  }, { passive:false });
  el.addEventListener('touchend', function(e){
    if(!tracking) return;
    tracking = false;
    var t = e.changedTouches[0];
    var dx = t.clientX - sx, dy = t.clientY - sy;
    var ax = Math.abs(dx), ay = Math.abs(dy);
    if(Math.max(ax, ay) < 25) return;       /* 阈值：滑动距离 */
    if(ax > ay) move(dx > 0 ? 'right' : 'left');
    else        move(dy > 0 ? 'down'  : 'up');
  }, { passive:true });
}

/* ============================================================
 * 初始化入口
 * opts: { gridId, scoreId, timeId, maxTileId, overId }
 * ============================================================ */
function init(opts){
  opts = opts || {};
  dom.grid    = document.getElementById(opts.gridId    || 'grid');
  dom.bg      = document.getElementById(opts.bgId      || 'gridBg');
  dom.score   = document.getElementById(opts.scoreId   || 'score');
  dom.time    = document.getElementById(opts.timeId    || 'time');
  dom.maxTile = document.getElementById(opts.maxTileId || 'maxTile');
  dom.over    = document.getElementById(opts.overId    || 'overOverlay');

  state.board = newBoard();
  restart();

  bindKeyboard();
  bindTouch(dom.grid);

  /* 重排监听：窗口尺寸变化 / iOS 旋转或地址栏收缩时保持对齐 */
  var schedule = function(){
    layout();
  };
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', function(){
    setTimeout(schedule, 320);
  });
  if(window.ResizeObserver && dom.grid){
    var wrap = dom.grid.parentElement || dom.grid;
    try{
      new ResizeObserver(function(){ layout(); }).observe(wrap);
    }catch(e){}
  }

  /* 监听"再来一局"按钮（如果有） */
  var rb = document.getElementById(opts.restartBtnId || 'restartBtn');
  if(rb) rb.addEventListener('click', function(){ restart(); });

  return window.game2048;
}

/* ---- 对外暴露 ---- */
window.game2048 = {
  state   : state,
  init    : init,
  move    : move,
  restart : restart,
  canMove : canMove,
  formatTime : formatTime,
  elapsedSeconds: elapsedSeconds
};

})();
