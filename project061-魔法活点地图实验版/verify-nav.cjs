// 内嵌导航验收：模拟定位 → 进入关卡 → 验证路线绘制 + 距离文案
const http=require('http');const fs=require('fs');
function get(path){return new Promise((res,rej)=>{http.get('http://127.0.0.1:9222'+path,r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d));}catch(e){res(d);}});}).on('error',rej);});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const tabs=await get('/json'); const tab=tabs.find(t=>t.type==='page');
  const ws=new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r);
  let id=0;const pending={};
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending[m.id]){pending[m.id](m);delete pending[m.id];}};
  const send=(method,params)=>new Promise(res=>{const i=++id;pending[i]=res;ws.send(JSON.stringify({id:i,method,params}));});
  const evalJs=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result&&r.result.result.value;};
  await send('Page.enable');
  // 模拟定位：目的地约 550 米外（目的地 35.80489,108.11653）
  await send('Emulation.setGeolocationOverride',{latitude:35.80889,longitude:108.12053,accuracy:30});
  try{ const gp=await send('Browser.grantPermissions',{permissions:['geolocation'],origin:'https://magiclivemap.netlify.app'}); if(gp.error)console.log('grantPermissions:',gp.error.message);}catch(e){}
  await send('Page.navigate',{url:'https://magiclivemap.netlify.app/index.html?nav='+Date.now()});
  await sleep(5000);
  await evalJs(`window.__errs=[];window.onerror=function(m){window.__errs.push(String(m));};'ok'`);
  await evalJs(`document.getElementById('btn-go-play').click();'ok'`);
  await sleep(800);
  await evalJs(`document.getElementById('c-gate-code').value='LIVE07';`);
  await evalJs(`document.getElementById('c-gate-go').click();'ok'`);
  await sleep(2500);
  console.log('进度      =',await evalJs(`document.getElementById('c-progress').textContent`));
  // 用测试钩子注入模拟位置（目的地约 550 米外），触发路线规划
  await evalJs(`window.__challengeDebug.setMe(35.80889,108.12053);'ok'`);
  console.log('等待路线计算…');
  await sleep(11000);
  console.log('路线文案  =',await evalJs(`document.getElementById('c-route').textContent`));
  console.log('路线线条数=',await evalJs(`document.querySelectorAll('#c-map path.leaflet-interactive').length`));
  console.log('我的标记  =',await evalJs(`!!document.querySelector('#c-map img.leaflet-marker-icon')`));
  const r=await send('Page.captureScreenshot',{format:'png'});
  fs.mkdirSync('screenshots',{recursive:true});
  fs.writeFileSync('screenshots/ui-4-nav.png',Buffer.from(r.result.data,'base64'));
  console.log('shot: screenshots/ui-4-nav.png');
  console.log('js错误    =',await evalJs(`JSON.stringify(window.__errs||[])`));
  ws.close();process.exit(0);
})().catch(e=>{console.error('FATAL',e);process.exit(1);});