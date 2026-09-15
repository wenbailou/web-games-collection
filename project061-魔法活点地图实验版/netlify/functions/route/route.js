// 驾车路线规划代理：封装高德 Web 服务 API，key 保持在服务端
// 用法：GET /api/route?origin=lng,lat&destination=lng,lat   （坐标均为 GCJ-02）
// 返回：{ ok, distance(m), duration(s), points:[[lng,lat],...] } 或 { ok:false, error }

function ok(body) {
  return { statusCode: 200, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) };
}
function bad(msg) {
  return { statusCode: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, error: msg }) };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' }, body: '' };
  }

  const q = event.queryStringParameters || {};
  const origin = q.origin || '';
  const destination = q.destination || '';
  const key = process.env.AMAP_KEY || '';
  if (!key) return ok({ ok: false, error: '未配置 AMAP_KEY（Netlify 环境变量）' });
  if (!origin || !destination) return bad('缺少 origin / destination（格式 lng,lat）');

  const strategy = q.strategy || '0';
  const url = 'https://restapi.amap.com/v3/direction/driving'
    + '?origin=' + encodeURIComponent(origin)
    + '&destination=' + encodeURIComponent(destination)
    + '&strategy=' + encodeURIComponent(strategy)
    + '&extensions=base&output=json&key=' + encodeURIComponent(key);

  try {
    const resp = await fetch(url);
    const data = await resp.json();
    if (data.status !== '1' || !data.route || !data.route.paths || !data.route.paths.length) {
      return ok({ ok: false, error: '路线规划失败: ' + (data.info || '未知错误'), infocode: data.infocode || '' });
    }
    const path = data.route.paths[0];
    const points = [];
    (path.steps || []).forEach(function (st) {
      (st.polyline || '').split(';').forEach(function (pt) {
        if (!pt) return;
        const xy = pt.split(',');
        const lng = parseFloat(xy[0]), lat = parseFloat(xy[1]);
        if (!isNaN(lng) && !isNaN(lat)) points.push([lng, lat]);
      });
    });
    if (!points.length) return ok({ ok: false, error: '路线数据为空' });
    return ok({ ok: true, distance: parseFloat(path.distance), duration: parseFloat(path.duration), points: points });
  } catch (e) {
    return ok({ ok: false, error: '调用高德路线服务失败: ' + e.message });
  }
};