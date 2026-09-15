// IGA Pages api 适配层：/api/route -> 复用 Netlify 高德路线代理
const handler = require('../netlify/functions/route/route.js').handler;

async function endpoint(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const event = {
    httpMethod: req.method,
    queryStringParameters: Object.fromEntries(url.searchParams.entries()),
    headers: req.headers || {},
    body: null
  };
  const result = await handler(event);
  res.statusCode = result.statusCode;
  Object.keys(result.headers || {}).forEach(function (k) { res.setHeader(k, result.headers[k]); });
  res.end(result.body);
}

module.exports = endpoint;
module.exports.default = endpoint;
