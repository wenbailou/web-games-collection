// 通过 Chrome DevTools Protocol 驱动本地页面，跑通拍照闯关流程
// 运行：node run-flow.cjs  （先由外层把 chrome headless 起在 9222 端口）
const http = require('http');

function get(path) {
  return new Promise((res, rej) => {
    http.get('http://127.0.0.1:9222' + path, r => {
      let d = '';
      r.on('data', c => d += c);
      r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { res(d); } });
    }).on('error', rej);
  });
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  let tabs = await get('/json');
  if (!Array.isArray(tabs)) tabs = [];
  const tab = tabs.find(t => t.type === 'page' && /8311/.test(t.url)) || tabs[0];
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } };
  const send = (method, params) => new Promise(res => { const i = ++id; pending[i] = res; ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value;

  const log = x => console.log('  ›', x);

  // 打开页面并等待加载
  await send('Page.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:8311/index.html?flow=' + Date.now() });
  await sleep(2500);
  // 清空上一轮遗留的关卡/通关状态，保证干净回归
  await evalJs(`(function(){Object.keys(localStorage).filter(function(k){return k.indexOf('hp061_')===0;}).forEach(function(k){localStorage.removeItem(k);});return 'cleared';})()`);

  // --- 发布者：进入配置 ---
  await evalJs(`document.getElementById('btn-go-setup').click()`);
  await sleep(400);
  await evalJs(`document.getElementById('s-room').value='TEST07'; document.getElementById('s-count').value='2';`);
  await evalJs(`document.getElementById('s-begin').click()`);
  await sleep(1500);
  const formShown = await evalJs(`document.defaultView.getComputedStyle(document.getElementById('s-form')).display`);
  log('配置表单显示 = ' + formShown);

  // 第 1 关：模拟在地图点一下选点
  await evalJs(`(function(){const m=document.getElementById('s-map');const r=m.getBoundingClientRect();const e=new MouseEvent('click',{clientX:r.left+r.width*0.55,clientY:r.top+r.height*0.5,bubbles:true});m.dispatchEvent(e);})()`);
  await sleep(500);
  let picked = await evalJs(`document.getElementById('s-picked').textContent`);
  log('第1关选点 = ' + picked);

  // 上传参考图（用一张极小 PNG）
  await evalJs(`(async function(){
    const b64='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const bin=atob(b64);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    const f=new File([new Blob([u],{type:'image/png'})],'ref.png',{type:'image/png'});
    const dt=new DataTransfer();dt.items.add(f);
    const inp=document.getElementById('s-pic');inp.files=dt.files;
    inp.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(r=>setTimeout(r,600));
    return document.getElementById('s-prev').style.display;
  })()`);
  log('参考图预览显示 = ' + await evalJs(`document.getElementById('s-prev').style.display`));

  await evalJs(`document.getElementById('s-label').value='第一次见面的公园'; document.getElementById('s-hint').value='找到那张我们留影的长椅';`);
  await evalJs(`document.getElementById('s-save').click()`);
  await sleep(900);

  // 第 2 关
  await evalJs(`(function(){const m=document.getElementById('s-map');const r=m.getBoundingClientRect();const e=new MouseEvent('click',{clientX:r.left+r.width*0.6,clientY:r.top+r.height*0.55,bubbles:true});m.dispatchEvent(e);})()`);
  await sleep(400);
  await evalJs(`(async function(){
    const b64='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const bin=atob(b64);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    const f=new File([new Blob([u],{type:'image/png'})],'ref.png',{type:'image/png'});
    const dt=new DataTransfer();dt.items.add(f);
    const inp=document.getElementById('s-pic');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(r=>setTimeout(r,600));return 'ok';
  })()`);
  await evalJs(`document.getElementById('s-label').value='常去的那家咖啡店'; document.getElementById('s-save').click()`);
  await sleep(900);
  const doneVisible = await evalJs(`document.getElementById('s-done').style.display`);
  const fb = await evalJs(`document.getElementById('s-feedback').innerText`);
  log('全部保存后 done按钮=' + doneVisible + ' | 反馈=' + fb);

  // 回到首页，走玩家流程
  await evalJs(`document.getElementById('s-done').click()`);
  await sleep(400);
  await evalJs(`document.getElementById('btn-go-play').click()`);
  await sleep(400);
  await evalJs(`document.getElementById('c-gate-code').value='TEST07';`);
  await evalJs(`document.getElementById('c-gate-go').click()`);
  await sleep(1200);
  const prog = await evalJs(`document.getElementById('c-progress').textContent`);
  const ref = await evalJs(`document.getElementById('c-refpic').src.slice(0,40)`);
  log('玩家进入，进度=' + prog + ' | 参考图前缀=' + ref);

  // 第1关拍照上传（本地演示无函数 → 末尾会走 .catch 直接判过）
  await evalJs(`(async function(){
    const b64='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const bin=atob(b64);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    const f=new File([new Blob([u],{type:'image/png'})],'shot.png',{type:'image/png'});
    const dt=new DataTransfer();dt.items.add(f);
    const inp=document.getElementById('c-file');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(r=>setTimeout(r,700));return document.getElementById('c-submit').style.display;
  })()`);
  log('照片预览+提交按钮显示 = ' + await evalJs(`document.getElementById('c-submit').style.display`));
  await evalJs(`document.getElementById('c-submit').click()`);
  await sleep(1200);
  const result1 = await evalJs(`document.getElementById('c-result').innerText`);
  log('第1关比对结果 = ' + result1);
  const nextVisible = await evalJs(`document.getElementById('c-next').style.display`);
  log('“开启下一关”按钮=' + nextVisible);

  await evalJs(`document.getElementById('c-next').click()`);
  await sleep(900);
  const prog2 = await evalJs(`document.getElementById('c-progress').textContent`);
  log('点击下一关后进度=' + prog2);

  // 第2关拍照
  await evalJs(`(async function(){
    const b64='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const bin=atob(b64);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    const f=new File([new Blob([u],{type:'image/png'})],'shot.png',{type:'image/png'});
    const dt=new DataTransfer();dt.items.add(f);
    const inp=document.getElementById('c-file');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(r=>setTimeout(r,700));return 'ok';
  })()`);
  await evalJs(`document.getElementById('c-submit').click()`);
  await sleep(1200);
  const result2 = await evalJs(`document.getElementById('c-result').innerText`);
  log('第2关比对结果 = ' + result2);
  await evalJs(`document.getElementById('c-next').click()`);
  await sleep(800);
  const endShown = await evalJs(`document.getElementById('c-end').style.display`);
  const endTxt = await evalJs(`document.getElementById('c-end').innerText`);
  log('通关结算显示=' + endShown + ' | ' + endTxt.trim().slice(0,20));

  // 断言的 localStorage 里关卡数据
  const localLv = await evalJs(`JSON.stringify(JSON.parse(localStorage.getItem('hp061_levels_TEST07')||'[]').map(l=>l.seq))`);
  const passed = await evalJs(`JSON.stringify(JSON.parse(localStorage.getItem('hp061_passed_TEST07')||'[]'))`);
  log('本地关卡 seq=' + localLv + ' | 已通过=' + passed);

  log('DONE');
  ws.close();
  process.exit(0);
}
main().catch(e => { console.error('ERR', e); process.exit(1); });