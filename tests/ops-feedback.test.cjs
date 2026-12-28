'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Feedback = require('../ops-feedback.js');
const Store = require('../ops-hub-store.js');
const Video = require('../ops-video.js');

const product = items => Store.buildReviewAnalysisRecord({items});
const video = comments => Video.analyse({works:[{title:'样本',platform:'text',comments}]});
const lines = (...texts) => texts.map(text=>({text}));

test('两类报告排除同样的噪音，保留短问句、具体投诉、泛评价', () => {
  const raw = lines('😂😂', '哈哈哈哈','[捂脸]', '路过，打卡', '系统默认好评', '此用户没有填写评价。','加微信领券', '求链接','掉毛了','多少钱','挺好的');
  const p = product(raw), v = video(raw);
  for (const r of [p,v]) {
    assert.equal(r.excluded.length, 7);
    assert.deepEqual((r.items || r.comments).map(x=>x.text), ['求链接','掉毛了','多少钱','挺好的']);
  }
  assert.equal(p.issues[0].count, 1);
  assert.equal(p.strengths.length, 0);
  assert.equal(v.dims.intent.rows.length,2);
  assert.equal(v.dims.praise.rows.length,0);
  assert.equal(v.moods.正向,1);
  assert.equal(Video.answer(v,'哈哈哈').refs.length,0);
});

test('按记录和已知作者去重，不跨款式、作品或作者合并，点赞数不增加份数', () => {
  const a = { text:'哪里买？',user:'甲',likes:999 };
  const b = { text:'哪里买',user:'乙' };
  const raw = [a,{...a,text:'哪里买！！'},b,{...a, user:'丙',id:'one'},{...b,id:'one'}];
  assert.equal(video(raw).dims.intent.rows.length,3);
  assert.equal(product([a,{...a,sku:'B'},a,b]).totalReviews,3);
  assert.equal(Video.analyse({works:[{comments:[a]},{comments:[a]}]}).comments.length,2);
  assert.equal(video([a]).actions[0].level, '个别反馈');
});

test('星级与文字独立，混合评价多标签，同一主题每条最多计一次', () => {
  const r = product([{sku:'A',rating:2,text:'买来送朋友的，手感很舒服，但是包装盒压坏了。'},
    {sku:'A',rating:5,text:'很软，摸起来很舒服，但开线了。'},
    {sku:'B',text:'没有掉毛，没有异味。'}, {sku:'B',text:'手感不好，包装破损。'}]);
  assert.equal(r.totalGood, 1);
  assert.equal(r.totalBad, 1);
  assert.equal(r.positiveRate, '50%');
  assert.deepEqual(r.items[0].labels, { issues:['包装破损'],strengths:['触感柔软舒适'],scenes:['送礼'] });
  assert.equal(r.strengths.find(x=>x.reason === '触感柔软舒适').count, 2);
  assert.deepEqual(r.items[2].labels.issues,[]);
  assert.equal(r.items[3].labels.strengths.length,0);
  assert.equal(r.issues[0].count,2);
  assert.equal(Store.scopeReview(r,'A').totalReviews,2);
  assert.equal(Store.answerProductReviewQuestion(r,'送礼').citations.length,1);
  assert.ok(!Store.evidenceSnippet('<script>包装破损</script>', 'issues','包装破损').includes('<script>'));
});

test('反馈等级按有效样本计算，严重安全问题独立置顶', () => {
  assert.deepEqual([[1,1],[2,2],[3,3],[4,4],[5,50],[5,51]].map(x=>Feedback.level(...x)),
    ['个别反馈','个别反馈','重复反馈','重复反馈','高频反馈','重复反馈']);
  const raw = [...Array.from({length:5},(_,i)=>({text:'掉毛了，多少钱？',user:'a'+i})),{text:'电池突然冒烟了'},{text:'哈哈哈'}];
  const p = product(raw), v = video(raw);
  assert.equal(p.issues[0].level,'优先核查');
  assert.equal(v.actions[0].level,'优先核查');
  assert.equal(p.issues[1].level,'高频反馈');
  assert.equal(v.actions[1].level,'高频反馈');
  assert.ok([p,v].every(r=>r.summary.includes('人工核查') && r.summary.length<=150));
  assert.equal(Feedback.risk('没有安全隐患'),false);
});

test('追问按款式引用，保留旧版历史、过滤明细和刷新后的条数', () => {
  let raw;
  const storage = {getItem:()=>raw, setItem:(_,v)=>{raw=v;}};
  const app=Store.createStore(storage);
  const report=app.addImportedReviewAnalysis({items:[{sku:'A',text:'开线了！'}, {sku:'B',text:'好看'}, {text:'路过'}]});
  app.askProductReviewAi(report.id,'商品卖点','A');
  app.refreshProductAnalysis(report.id);
  const r=Store.createStore(storage).getState().reviewAnalyses[0];
  assert.equal(r.excluded.length,1);
  assert.equal(r.totalReviews,2);
  assert.equal(r.qaHistory[0].sku,'A');
  assert.deepEqual(r.qaHistory[0].citations,[]);
});

test('无依据不补全分类，不把购买意向当成交或把视频夸赞归为卖点', () => {
  const r=video(lines('这个视频好好看','挺好的','不想买','这个配色太可爱了','求链接，怕太贵了'));
  assert.equal(r.dims.praise.rows.length,1);
  assert.equal(r.dims.intent.rows.length,1);
  assert.equal(r.dims.concern.rows.length,1);
  assert.equal(video(lines('哈哈哈')).comments.length,0);
  assert.deepEqual(product(lines('挺好的')).issues,[]);
  assert.match(Store.answerProductReviewQuestion(product(lines('好可爱')),'实际成交多少').answer,/无法判断/);
});
