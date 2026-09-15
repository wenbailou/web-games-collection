// 线上全链路验收：发布者配关卡（参考图上云）→ 玩家拍照比对（真实豆包向量相似度）→ 过关
// 前置：本地 8311 不需要；需要 Chrome 调试端口 9222 已启动；线上站点可访问；Supabase levels 表 + level-refs 桶就绪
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

const LIVE = 'https://magiclivemap.netlify.app';
const ROOM = 'LIVE07';
const SB = { url: 'https://pgdytckhcgrvgdztxyut.supabase.co', key: 'sb_publishable_Zn-t4rOkEZ1qQ6cDCHljrA__w4Ewh4f' };

async function main() {
  let tabs = await get('/json');
  if (!Array.isArray(tabs)) tabs = [];
  const tab = tabs.find(t => t.type === 'page') || tabs[0];
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } };
  const send = (method, params) => new Promise(res => { const i = ++id; pending[i] = res; ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value;
  const log = x => console.log('  ›', x);

  // 在页面里生成一张合成"照片"（渐变+形状），避免依赖外部图片
  const makeImgFn = `(function(){
    window.__makeImg = function(hue){
      const cv=document.createElement('canvas');cv.width=320;cv.height=240;
      const g=cv.getContext('2d');
      const grad=g.createLinearGradient(0,0,320,240);
      grad.addColorStop(0,'hsl('+hue+',70%,55%)');grad.addColorStop(1,'hsl('+((hue+60)%360)+',70%,35%)');
      g.fillStyle=grad;g.fillRect(0,0,320,240);
      g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.arc(90,80,34,0,7);g.fill();
      g.fillStyle='rgba(30,30,60,.7)';g.fillRect(190,130,90,70);
      return cv.toDataURL('image/jpeg',0.85);
    };
    return 'ready';
  })()`;

  await send('Page.enable');
  await send('Page.navigate', { url: LIVE + '/index.html?e2e=' + Date.now() });
  await sleep(3500);
  await evalJs(makeImgFn);
  await evalJs(`(function(){Object.keys(localStorage).filter(function(k){return k.indexOf('hp061_')===0;}).forEach(function(k){localStorage.removeItem(k);});return 'cleared';})()`);

  // ---------- 发布者 ----------
  await evalJs(`document.getElementById('btn-go-setup').click()`);
  await sleep(500);
  await evalJs(`document.getElementById('s-room').value='${ROOM}'; document.getElementById('s-count').value='2';`);
  await evalJs(`document.getElementById('s-begin').click()`);
  await sleep(2000);

  async function setupLevel(seq, hue, label, hint){
    await evalJs(`(function(){const m=document.getElementById('s-map');const r=m.getBoundingClientRect();const e=new MouseEvent('click',{clientX:r.left+r.width*${0.35+seq*0.2},clientY:r.top+r.height*0.5,bubbles:true});m.dispatchEvent(e);})()`);
    await sleep(600);
    const picked = await evalJs(`document.getElementById('s-picked').textContent`);
    log('第'+seq+'关选点 = ' + picked);
    await evalJs(`(async function(){
      const d=window.__makeImg(${hue});
      const bin=atob(d.split(',')[1]);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      const f=new File([new Blob([u],{type:'image/jpeg'})],'ref.jpg',{type:'image/jpeg'});
      const dt=new DataTransfer();dt.items.add(f);
      const inp=document.getElementById('s-pic');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(r=>setTimeout(r,800));return 'ok';
    })()`);
    await evalJs(`document.getElementById('s-label').value='${label}'; document.getElementById('s-hint').value='${hint}';`);
    await evalJs(`document.getElementById('s-save').click()`);
    await sleep(2500);
  }

  log('--- 发布者：配置 2 关（参考图将上传到 Supabase 公开桶）---');
  await setupLevel(1, 200, '第一次见面的公园', '找到那张长椅');
  await setupLevel(2, 40, '常去的咖啡店', '进门右手边');

  const doneVisible = await evalJs(`document.getElementById('s-done').style.display`);
  log('全部保存后 done按钮=' + doneVisible);
  await evalJs(`document.getElementById('s-done').click()`);
  await sleep(500);

  // 校验关卡已上云
  const lvCheck = await evalJs(`(async function(){
    const r=await fetch('${SB.url}/rest/v1/levels?room_code=eq.${ROOM}&select=seq,lat,lng,label,reference_url&order=seq',{headers:{apikey:'${SB.key}',Authorization:'Bearer ${SB.key}'}});
    const rows=await r.json();
    return JSON.stringify(rows.map(function(x){return {seq:x.seq,label:x.label,ref:(x.reference_url||'').slice(0,50)}}));
  })()`);
  log('云端关卡 = ' + lvCheck);

  // ---------- 玩家 ----------
  log('--- 玩家：闯关（真实豆包向量相似度）---');
  await evalJs(`document.getElementById('btn-go-play').click()`);
  await sleep(500);
  await evalJs(`document.getElementById('c-gate-code').value='${ROOM}';`);
  await evalJs(`document.getElementById('c-gate-go').click()`);
  await sleep(1800);
  log('进度 = ' + await evalJs(`document.getElementById('c-progress').textContent`));
  log('参考图(src前缀) = ' + await evalJs(`document.getElementById('c-refpic').src.slice(0,60)`));

  async function playShot(hue){
    await evalJs(`(async function(){
      const d=window.__makeImg(${hue});
      const bin=atob(d.split(',')[1]);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      const f=new File([new Blob([u],{type:'image/jpeg'})],'shot.jpg',{type:'image/jpeg'});
      const dt=new DataTransfer();dt.items.add(f);
      const inp=document.getElementById('c-file');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(r=>setTimeout(r,800));return 'ok';
    })()`);
    await evalJs(`document.getElementById('c-submit').click()`);
    await sleep(6000);
    return await evalJs(`document.getElementById('c-result').innerText`);
  }

  const r1 = await playShot(200); // 与第1关参考图相同 → 应通过
  log('第1关（同画面）→ ' + r1 + ' | 下一关按钮=' + await evalJs(`document.getElementById('c-next').style.display`));
  await evalJs(`document.getElementById('c-next').click()`);
  await sleep(1000);
  log('进入 ' + await evalJs(`document.getElementById('c-progress').textContent`));

  const r2 = await playShot(300); // 与第2关参考图不同 → 应不通过
  log('第2关（不同画面）→ ' + r2);
  const r2b = await playShot(40); // 与第2关参考图相同 → 应通过
  log('第2关（同画面重拍）→ ' + r2b);
  await evalJs(`document.getElementById('c-next').click()`);
  await sleep(900);
  log('通关结算显示 = ' + await evalJs(`document.getElementById('c-end').style.display`));

  const passed = await evalJs(`localStorage.getItem('hp061_passed_${ROOM}')`);
  log('已通过关卡 = ' + passed);

  const subCheck = await evalJs(`(async function(){
    const r=await fetch('${SB.url}/rest/v1/submissions?select=pass,score,created_at&order=created_at.desc&limit=6',{headers:{apikey:'${SB.key}',Authorization:'Bearer ${SB.key}'}});
    return JSON.stringify(await r.json());
  })()`);
  log('云端提交记录(最近6条) = ' + subCheck);

  log('E2E DONE');
  ws.close();
  process.exit(0);
}
main().catch(e => { console.error('ERR', e); process.exit(1); });