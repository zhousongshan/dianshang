/* 本地静态原型的 OKData 适配器。启动时从环境读取 OKDATA_API_KEY，密钥不进入页面。 */
'use strict';
const http = require('node:http');
const { platforms, parseLink } = require('../ops-video.js');

const origins = new Set(['http://127.0.0.1:8766', 'http://localhost:8766']);
const port = 8767;

async function request(platform, endpoint, params) {
  if (!process.env.OKDATA_API_KEY) throw new Error('本地服务未配置 OKData 密钥。');
  const url = new URL('https://api.okdata.online/v1/' + platform + '/' + endpoint);
  url.search = new URLSearchParams({ ...params, view: 'standard' });
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + process.env.OKDATA_API_KEY },
    redirect: 'error', signal: AbortSignal.timeout(30000)
  });
  if (response.status === 401 || response.status === 403) throw new Error('OKData 授权失败，请检查密钥或接口权限。');
  if (response.status === 402) throw new Error('OKData 余额不足。');
  if (response.status === 429) throw new Error('请求过于频繁，请稍后重试。');
  const body = await response.json();
  if (!response.ok || body.code !== 'ok' || !body.data) throw new Error('平台获取失败，请检查作品链接、公开状态或稍后重试。');
  return body.data;
}

function post(platform, item, link) {
  const id = String(item.id || '');
  if (!/^[\w-]{1,128}$/.test(id)) throw new Error('未识别到作品 ID。');
  return {
    platform, id, url: link || (parseLink(item.url)?.platform === platform ? item.url : ''),
    title: (item.title || item.text || platforms[platform] + '作品 ' + id).slice(0, 128),
    author: item.author?.name || item.author?.username || '', published: item.published_at?.slice(0,10) || ''
  };
}

async function dispatch(action, input, call = request) {
  const platform = input.platform;
  if (!Object.hasOwn(platforms, platform)) throw new Error('不支持该平台。');
  const kind = platform === 'xiaohongshu' ? 'note' : 'video';
  if (action === '/search') {
    const query = String(input.query || '').trim();
    if (!query || query.length > 100) throw new Error('请输入 1 至 100 字的搜索词。');
    const data = await call(platform, 'search/' + kind + 's', { query });
    return (data.items || []).filter(item => item?.id).map(item => post(platform, item));
  }
  if (action !== '/comments') throw new Error('未知操作。');
  let work;
  if (input.id) {
    work = post(platform, { id: input.id, title: input.title, url: input.url, author: { name: input.author } });
  } else {
    const link = parseLink(input.url);
    if (!link || link.platform !== platform) throw new Error('请检查作品链接。');
    const data = await call(platform, 'get/' + kind, { url: link.url });
    if (!data.item?.id) throw new Error('未识别到作品，请确认链接有效。');
    work = post(platform, data.item, link.url);
  }
  // 每次每部作品取一页，限制本地预览的调用量。只返回分析需要的字段。
  const data = await call(platform, 'list/' + kind + '_comments', { id: work.id });
  const seen = new Set();
  work.comments = [];
  for (const item of data.items || []) {
    const text = item.text?.trim();
    if (!text || (item.id && seen.has(item.id))) continue;
    seen.add(item.id);
    work.comments.push({ text, user: item.author?.name || item.author?.username || '',
      likes: item.likes ?? null, published: item.published_at || '' });
  }
  return work;
}

function createServer() {
  return http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (!origins.has(origin) || req.headers.host !== '127.0.0.1:' + port) {
      res.writeHead(403).end();
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'OPTIONS') return res.writeHead(204).end();
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return res.writeHead(405).end();
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 8192) return res.writeHead(413).end();
      }
      const result = await dispatch(req.url, JSON.parse(raw));
      res.end(JSON.stringify({ result }));
    } catch (e) {
      const error = e.name === 'Error' ? e.message : '请求未完成，请检查网络或稍后重试。';
      res.writeHead(400).end(JSON.stringify({ error }));
    }
  });
}

if (require.main === module) createServer().listen(port, '127.0.0.1', () => console.log('视频分析本地服务已启动，端口 ' + port));
module.exports = { dispatch, createServer };
