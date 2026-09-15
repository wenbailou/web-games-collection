// IGA Pages api 适配层：/api/verify-level -> 复用 Netlify 相似度判定函数
const handler = require('../netlify/functions/verify-level/verify-level.js').handler;

async function endpoint(req, res) {
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  const body = Buffer.concat(chunks).toString('utf8');
  const event = {
    httpMethod: req.method,
    headers: req.headers || {},
    body: body || null,
    isBase64Encoded: false
  };
  const result = await handler(event);
  res.statusCode = result.statusCode;
  Object.keys(result.headers || {}).forEach(function (k) { res.setHeader(k, result.headers[k]); });
  res.end(result.body);
}

module.exports = endpoint;
module.exports.default = endpoint;
