// 拍照打卡相似度判定服务端函数
//
// 职责：接收玩家上传的打卡照 + 该关参考图，调用云端视觉 AI 判断"是否同一地点/画面"，
//      返回相似度分数与是否通过。
//
// 用法（POST，JSON）：
//   { "reference_url": "<发布者参考图 public URL 或 dataURL>",
//     "player_image":  "<玩家上传图片的 dataURL 或 base64>",
//     "threshold": 70,
//     "room_code": "...", "level_id": "...", "player": "..." }
//
// 两种判定模式，按 VISION_MODEL 自动识别：
//   1) embedding 模式（模型名含 embedding，如 doubao-embedding-vision-251215）：
//      调用 /embeddings/multimodal 分别取参考图与打卡照的特征向量，算余弦相似度，
//      score = round(cosine * 100)，pass = score >= threshold。
//   2) chat 模式（视觉语言模型，如 doubao-vision / doubao-seed 视觉 / 其他 OpenAI 兼容 VLM）：
//      让模型判断两图是否同一地点，返回 {"score":0-100,"same":bool}。
//
// 通过 Netlify 环境变量配置：
//   VISION_API_KEY   （必填，方舟 ARK_API_KEY；填了才调用真实比对）
//   VISION_BASE_URL  （可选，默认 https://ark.cn-beijing.volces.com/api/v3）
//   VISION_MODEL     （可选，默认 doubao-embedding-vision-251215）
//
// 方舟控制台：https://console.volcengine.com/ark（API Key 管理 / 开通模型服务）
// 未配置 VISION_API_KEY 时处于"本地演示模式"：返回 simulation 通过，便于未上生产前本地预览跑通端到端。

function ok(body) {
  return { statusCode: 200, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) };
}
function bad(msg) {
  return { statusCode: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ error: msg }) };
}

function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

async function embedVector(base, apiKey, model, imageUrl) {
  const resp = await fetch(base + '/embeddings/multimodal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
    body: JSON.stringify({ model: model, encoding_format: 'float', input: [{ type: 'image_url', image_url: { url: imageUrl } }] })
  });
  const text = await resp.text();
  if (!resp.ok) throw new Error('向量化失败 HTTP ' + resp.status + ': ' + text.slice(0, 220));
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new Error('向量化返回非 JSON'); }
  const d = data.data;
  const vec = Array.isArray(d) ? (d[0] && d[0].embedding) : (d && d.embedding);
  if (!vec || !vec.length) throw new Error('向量化返回缺少 embedding');
  return vec;
}

exports.handler = async (event, context) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' }, body: '' };
  }

  if (event.httpMethod !== 'POST') return bad('仅支持 POST');

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return bad('请求体不是合法 JSON'); }

  const referenceUrl = body.reference_url || '';
  const playerImage = body.player_image || '';
  const threshold = Math.max(0, Math.min(100, parseInt(body.threshold, 10) || 70));

  if (!referenceUrl && !playerImage) return bad('缺少 reference_url / player_image');

  const apiKey = process.env.VISION_API_KEY || '';
  if (!apiKey) {
    return ok({ score: threshold, pass: true, simulated: true, note: '未配置视觉 AI key，本地演示默认通过。部署后设置 VISION_API_KEY 即可启用真实比对' });
  }

  const base = (process.env.VISION_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/$/, '');
  const model = process.env.VISION_MODEL || 'doubao-embedding-vision-251215';

  /* ---------- embedding 模式：向量余弦相似度 ---------- */
  if (/embedding/i.test(model)) {
    try {
      const v1 = await embedVector(base, apiKey, model, referenceUrl);
      const v2 = await embedVector(base, apiKey, model, playerImage);
      const cos = cosine(v1, v2);
      const score = Math.max(0, Math.min(100, Math.round(cos * 100)));
      return ok({ score: score, pass: score >= threshold, cosine: Number(cos.toFixed(4)), mode: 'embedding', threshold: threshold });
    } catch (e) {
      return ok({ score: 0, pass: false, mode: 'embedding', error: e.message });
    }
  }

  /* ---------- chat 模式：视觉语言模型判定 ---------- */
  const prompt =
    '你是"真人实拍打卡"的相似度判定助手。参考图(reference)是发布者给出的目标画面；玩家图(photo)是玩家到现场拍的照片。' +
    '请判断这两张图片是否拍摄自"同一地点/同一画面"。注意：同一地点在不同时间、光线、角度、是否有人的情况下，仍应判定为同一地点。' +
    '仅返回 JSON（不要其他文字）：{"score": 0到100的整数, "same": true或false}。分数越高代表越像是同一处拍摄的打卡照。';

  let resp;
  try {
    resp = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify({
        model: model,
        max_tokens: 1000,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: referenceUrl } },
              { type: 'image_url', image_url: { url: playerImage } },
            ],
          },
        ],
      }),
    });
  } catch (e) {
    return ok({ score: 0, pass: false, error: '调用视觉服务失败: ' + e.message });
  }

  const text = await resp.text();
  let data;
  try { data = JSON.parse(text); } catch (e) { return ok({ score: 0, pass: false, error: '视觉服务返回异常' }); }

  const raw = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!raw) return ok({ score: 0, pass: false, error: '视觉服务无返回' });

  let parsed;
  try { parsed = JSON.parse(raw.replace(/```json|```/g, '')); } catch (e) { /* ignore */ }

  if (!parsed || typeof parsed.score !== 'number') {
    return ok({ score: 0, pass: false, error: '无法解析相似度结果' });
  }

  const score = Math.max(0, Math.min(100, Math.round(parsed.score)));
  const same = !!parsed.same;
  const pass = same && score >= threshold;

  return ok({ score: score, pass: pass, same: same, mode: 'chat', threshold: threshold });
};