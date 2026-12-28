'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Video = require('../ops-video.js');
const Store = require('../ops-hub-store.js');
const Seed = require('../ops-hub-seed.js');
const { dispatch } = require('../scripts/ops-video-server.cjs');

const urls = {
  douyin: 'https://www.douyin.com/video/7451209831102948101',
  xiaohongshu: 'https://www.xiaohongshu.com/explore/6650a1b2000000001e00abcd?xsec_token=test',
  tiktok: 'https://www.tiktok.com/@name/video/7305085486984858894',
  bilibili: 'https://www.bilibili.com/video/BV1xx411c7mD/'
};

test('分享文案提取、混合链接去重、保留笔记参数，拒绝商品页和非法域名', () => {
  const result = Video.parseLinks(['分享 ' + urls.douyin + ' 复制打开', urls.douyin + '?from=share',
    urls.xiaohongshu, urls.tiktok, urls.bilibili, 'https://www.xiaohongshu.com/goods-detail/123',
    'https://douyin.com.bad.example/video/123', 'javascript:alert(0)'].join('\n'));
  assert.deepEqual(result.works.map(x => x.platform), Object.keys(urls));
  assert.equal(result.works[1].url, urls.xiaohongshu);
  assert.equal(result.duplicates, 1);
  assert.deepEqual(result.invalid, [6,7,8]);
  for (const link of ['v.douyin.com/Code/', 'xhslink.com/a/Code', 'vm.tiktok.com/Z123/', 'b23.tv/Code']) {
    assert.ok(Video.parseLink('https://' + link));
  }
});

test('CRM 只提取有效返链，保留商品和达人，不传递寄样记录', () => {
  const row = { creatorName: '博主', productShortName: '毛绒挂件', recipientPhone: '123', workUrl: urls.douyin };
  const works = Video.crmWorks([row, row, { workUrl: urls.bilibili, linkStatus: 'invalid' }, { workUrl: '' }]);
  assert.equal(works.length, 1);
  assert.equal(works[0].title, '毛绒挂件');
  assert.equal(works[0].author, '博主');
  assert.ok(!('recipientPhone' in works[0]));
});

test('多条评论支持多主题，统计评论条数、作品覆盖与原文证据', () => {
  const report = Video.analyse({ works: [
    { title: '作品一', platform: 'douyin', comments: [{text:'求链接，怕太小了'}, {text:'尺寸呢？', likes:15}] },
    { title: '作品二', platform: 'bilibili', comments: [{text:'具体多大？'}, {text:'不想买'}] }
  ] });
  assert.equal(report.groups[0].name, '商品尺寸');
  assert.equal(report.groups[0].count, 3);
  assert.equal(report.groups[0].coverage, 2);
  assert.equal(report.groups[0].example, '尺寸呢？');
  assert.equal(report.intentRate, '25%');
  assert.equal(report.concernRate, '25%');
  assert.equal(Video.answer(report, '购买顾虑').citations.length, 1);
  assert.equal(Video.answer(report, '品牌联名').citations.length, 0);
  assert.match(Video.answer(report, '下一条怎么拍').answer, /尺寸/);
  assert.equal(Video.analyse({ works: [] }).intentRate, '—');
});

test('保留历史文本、追问和空列表，删除后刷新不恢复示例', () => {
  let raw = { ...Seed.createInitialState(), videoComments: [
    {id:'vid-txt-1', title:'历史记录', comments:[{text:'几块钱？', likes: 180}]}
  ], commentChats: { 'vid-txt-1': [{role:'user', text:'价格'}] } };
  const storage = { getItem: () => JSON.stringify(raw), setItem: (_, s) => { raw = JSON.parse(s); } };
  const store = Store.createStore(storage);
  const old = store.getState().videoComments[0];
  assert.equal(old.works[0].comments[0].text, '几块钱？');
  assert.equal(old.works[0].comments[0].likes, undefined);
  assert.equal(store.getState().commentChats[old.id].length, 1);
  assert.throws(() => store.addCustomVideoText({ rawText:'  ' }));
  const entry = store.addCustomVideoText({ rawText:'哪里买？\n\n想买，担心太贵', title:'新分析' });
  store.askVideoCommentAi(entry.id, '购买顾虑');
  assert.equal(Store.createStore(storage).getState().commentChats[entry.id][1].citations.length, 1);
  store.deleteVideoComment(entry.id);
  store.deleteVideoComment(old.id);
  assert.deepEqual(Store.createStore(storage).getState().videoComments, []);
  assert.deepEqual(raw.commentChats, {});
});

test('用模拟 OKData 响应验证四个平台的搜索、分享链接解析、评论与刷新，长 ID 不丢精度', async () => {
  for (const [platform, url] of Object.entries(urls)) {
    const kind = platform === 'xiaohongshu' ? 'note' : 'video';
    const calls = [];
    const item = { id: '7451209831102948101', url, text:'实拍', author:{ name:'作者' } };
    const call = async (p, path, params) => {
      calls.push(path);
      assert.equal(p, platform);
      if (path === 'search/' + kind + 's') return { items:[item] };
      if (path === 'get/' + kind) { assert.equal(params.url, url); return { item }; }
      assert.equal(path, 'list/' + kind + '_comments');
      assert.equal(params.id, item.id);
      const comment = { id:'123', text:'好可爱', likes: 0, author:{ name:'评论人' } };
      return { items:[comment, comment, { text:'  ' }] };
    };
    const [hit] = await dispatch('/search', { platform, query:'挂件' }, call);
    const work = await dispatch('/comments', { platform, url }, call);
    assert.equal(work.comments.length, 1);
    assert.equal(work.comments[0].likes, 0);
    assert.equal(work.comments[0].user, '评论人');
    assert.deepEqual(await dispatch('/comments', hit, call), work);
    assert.equal(calls.length, 4);
  }
});

test('拒绝无效输入，不生成虚构评论', async () => {
  await assert.rejects(dispatch('/search', { platform:'other', query:'挂件' }), /不支持/);
  await assert.rejects(dispatch('/comments', { platform:'douyin', url:urls.bilibili }), /链接/);
  await assert.rejects(dispatch('/comments', { platform:'douyin', url:urls.douyin }, async () => ({})), /识别/);
  assert.throws(() => Store.createStore().saveVideoAnalysis({ works:[{ comments:[] }] }), /有效评论/);
});

test('报告固定六维，意向按评论去重，引用跟随原作品而非排序位置', () => {
  const r = Video.analyse(Store.createStore().getState().videoComments.find(v => v.id === 'vid-01'));
  assert.deepEqual(Object.values(r.dims).map(d => d.name), [
    '用户情绪', '核心卖点', '购买意向', '购买顾虑', '潜在需求', '视频内容反馈'
  ]);
  assert.deepEqual(Object.values(r.dims).map(d => d.rows.length), [13,4,6,2,1,1]);
  assert.deepEqual(r.moods, {正向:4, 中性:8, 负向:1});
  assert.match(r.summary, /3 部作品中有 6 条评论表达购买意向/);
  assert.match(r.dims.intent.summary, /问价格 1 条.*其中 1 条/);
  assert.equal(r.actions[0].rows.length, 6);
  assert.deepEqual(r.actions[0].rows.map(c => c.ref), r.dims.intent.rows.map(c => c.ref));
  assert.ok(r.actions.every(a => a.rows.length && a.rows.every(c => r.comments.includes(c))));
  assert.equal(r.dims.intent.rows.filter(c => c.purchase && c.stock).length, 1);
  assert.match(r.dims.feedback.summary, /手机/);
  assert.match(r.dims.demand.summary, /冬季限定/);
  assert.equal(Video.answer(r, '小红书上有哪些购买意向？').refs.length, 3);
  assert.deepEqual(Video.answer(r, '有人关心正版吗？').refs, ['0:0','0:4','2:1']);
  assert.match(Video.answer(r, '各平台关注点有什么区别？').answer, /抖音（5 条）.*\n小红书（5 条）.*\nTikTok（3 条）/);
  assert.match(Video.answer(r, '实际成交量有多少？').answer, /无法判断/);
  assert.deepEqual(Video.answer(r, 'B站用户在问什么？').refs, []);
});

test('少量、空白、否定句和新评论的反馈独立统计，缺少依据时不编造建议', () => {
  const report = (...texts) => Video.analyse({works:[{platform:'text', comments:texts.map(text => ({text}))}]});
  const empty = report('  ', '路过');
  assert.equal(empty.comments.length, 0);
  assert.equal(empty.excluded.length, 2);
  assert.equal(empty.actions.length, 0);
  assert.ok(Object.values(empty.dims).slice(1).every(d => !d.rows.length && d.summary === '暂无相关反馈'));
  const r = report('不想买，不好看', '希望出蓝色款', '视频太快了，能不能拍个实测？', '很喜欢！', '想买，担心太贵');
  assert.deepEqual(Object.values(r.dims).map(d => d.rows.length), [5,0,1,1,1,1]);
  assert.deepEqual(r.dims.intent.rows.map(c => c.ref), ['0:4']);
  assert.equal(r.dims.concern.rows[0].ref, '0:4');
  assert.equal(r.dims.feedback.rows[0].ref, '0:2');
  assert.deepEqual(Video.answer(r, '有人提到蓝色吗？').refs,['0:1']);
});

test('相同文字的多条评论均可追溯，追问的所有依据保留到重载', () => {
  let raw;
  const storage = { getItem: () => raw, setItem: (_, s) => raw = s };
  const store = Store.createStore(storage);
  const v = store.addCustomVideoText({rawText: '这款适合送礼吗？\n'.repeat(8)});
  store.askVideoCommentAi(v.id, '哪些人提到了送礼？');
  const msg = Store.createStore(storage).getState().commentChats[v.id][1];
  assert.equal(new Set(msg.refs).size, 8);
  assert.equal(msg.onDevice, false);
});

test('本机模型只在已就绪时使用，输入包含原评论和对话，拒绝无效编号', async () => {
  const r = Video.analyse({works:[{platform:'text', title:'单品',comments:[{text:'想买蓝色'}]}]});
  const history = [{role:'user',text:'有什么颜色？'}];
  const run = model => Video.answerOnDevice(model, r, '他们想买哪款？', history, new AbortController().signal);
  assert.equal(await run({ availability: async () => 'downloadable', create: assert.fail }),null);
  let ref = '0:0', destroyed = 0;
  const model = { availability: async () => 'available', create: async () => ({
    prompt(input) {
      assert.deepEqual(JSON.parse(input).历史问答,[['user','有什么颜色？']]);
      assert.deepEqual(JSON.parse(input).评论,[['0:0','文本','单品','想买蓝色']]);
      return JSON.stringify({answer:'有人想买蓝色。',refs:[ref]});
    },
    destroy() { destroyed++; }
  }) };
  assert.deepEqual(await run(model), {answer:'有人想买蓝色。',refs:['0:0'],onDevice:true});
  ref = '99:9';
  assert.equal(await run(model),null);
  assert.equal(destroyed,2);
});
