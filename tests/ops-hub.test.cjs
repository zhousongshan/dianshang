'use strict';

const assert = require('node:assert/strict');
const Seed = require('../ops-hub-seed.js');
const Store = require('../ops-hub-store.js');

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    }
  };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('Running ops-hub unit tests...');

test('escapeHtml 与 isSafeUrl 防护 XSS 与非法协议', () => {
  assert.equal(Store.escapeHtml('<script>"\'&</script>'), '&lt;script&gt;&quot;&#39;&amp;&lt;/script&gt;');
  assert.equal(Store.isSafeUrl('https://www.douyin.com/video/123'), true);
  assert.equal(Store.isSafeUrl('http://127.0.0.1:8766/index.html'), true);
  assert.equal(Store.isSafeUrl('javascript:alert(1)'), false);
  assert.equal(Store.isSafeUrl('not-a-url'), false);
});

test('推广费比与健康状态判定（含除零边界）', () => {
  assert.equal(Store.calcFeeRatio(1000, 4000), 25);
  assert.equal(Store.calcFeeRatio(0, 4000), 0);
  assert.equal(Store.calcFeeRatio(500, 0), 100);
  assert.equal(Store.calcFeeRatio(0, 0), 0);

  assert.equal(Store.evaluateFeeStatus(28.5, 25), 'over');
  assert.equal(Store.evaluateFeeStatus(23.0, 25), 'warn');
  assert.equal(Store.evaluateFeeStatus(18.0, 25), 'ok');
});

test('亏损计划筛选与预估亏损计算', () => {
  const state = Seed.createInitialState();
  const losing = Store.evaluateLosingPlans(state.adPlans, { minSpend: 500, roiBuffer: 1.0 });
  assert.ok(losing.length >= 3, '应命中至少 3 条亏损计划');
  for (const plan of losing) {
    assert.ok(plan.spend >= 500);
    assert.ok(plan.roi < plan.thresholdRoi);
    assert.ok(plan.estLoss > 0);
  }
  const strict = Store.evaluateLosingPlans(state.adPlans, { minSpend: 5000, roiBuffer: 1.0 });
  assert.equal(strict.length, 1);
  assert.equal(strict[0].id, 'plan-102');
});

test('低 6 折订单折扣率计算与拦截判定', () => {
  assert.equal(Store.isLowDiscount(29.9, 69.9), true);
  assert.equal(Store.isLowDiscount(42.0, 79.0), true);
  assert.equal(Store.isLowDiscount(45.0, 69.9), false);
  assert.equal(Store.isLowDiscount(0, 69.9), false);
  assert.equal(Store.isLowDiscount(29.9, 0), false);
});

test('抖店标题 60 字符限制与违禁词拦截引擎', () => {
  const bad = Store.checkTitleCompliance('YOYO盲盒全网最低第一名', Seed.FORBIDDEN_WORDS);
  assert.equal(bad.ok, false);
  assert.ok(bad.forbiddenHits.includes('全网最低'));
  assert.ok(bad.forbiddenHits.includes('第一'));

  const tooLong = Store.checkTitleCompliance('一'.repeat(35), Seed.FORBIDDEN_WORDS);
  assert.equal(tooLong.ok, false);
  assert.equal(tooLong.charLen, 70);

  const good = Store.checkTitleCompliance('名创啵啵猪云朵绒睡觉抱枕送女生生日礼物', Seed.FORBIDDEN_WORDS);
  assert.equal(good.ok, true);
  assert.equal(good.charLen, 38);
});

test('AI 自动生成 3 版标题均满足抖店字符上限且零违禁词', () => {
  const state = Seed.createInitialState();
  const prod = state.focusProducts.find((p) => p.id === 'prod-yoyo'); // 原标题含违禁词「全网最低」
  const kws = Seed.SEARCH_KEYWORDS_BY_PRODUCT['prod-yoyo'];
  const cands = Store.generateOptimizedTitles(prod, kws, Seed.FORBIDDEN_WORDS);
  assert.equal(cands.length, 3);
  for (const c of cands) {
    assert.equal(c.compliance.forbiddenHits.length, 0, `候选标题不应含违禁词: ${c.title}`);
    assert.ok(c.compliance.charLen <= 60, `候选标题超长: ${c.compliance.charLen}`);
  }
});

test('每日巡店问题节点确认状态机与必填校验', () => {
  const mem = createMemoryStorage();
  const app = Store.createStore(mem);
  const before = Store.computeInspectionStats(app.getState().inspections);

  assert.throws(() => {
    app.confirmInspectionNode('ins-low-01', { resolution: 'resolved', note: ' ', confirmedBy: '林嘉琪' });
  }, /备注/);

  app.confirmInspectionNode('ins-low-01', {
    resolution: 'resolved',
    note: '已下线叠加达人隐藏券，前台恢复59.9元',
    confirmedBy: '林嘉琪'
  });

  const after = Store.computeInspectionStats(app.getState().inspections);
  assert.equal(after.confirmed, before.confirmed + 1);
  assert.equal(after.pending, before.pending - 1);

  app.reopenInspectionNode('ins-low-01');
  const reopened = Store.computeInspectionStats(app.getState().inspections);
  assert.equal(reopened.confirmed, before.confirmed);
});

test('差评聚类占比与 @豆包 视频评论追问检索引用原评论', () => {
  const expectedTotal = Seed.PRODUCT_REVIEWS['prod-pig'].items.length;
  const revSummary = Store.summarizeReviews(Seed.PRODUCT_REVIEWS['prod-pig'].items);
  assert.equal(revSummary.total, expectedTotal);
  assert.equal(revSummary.breakdown[0].reason, '质量瑕疵');

  assert.deepEqual(Seed.CATEGORIES, [
    '盲盒', 'ckw毛绒', '其他毛绒', '家居日用', '出行个护', '香水香薰',
    '数码服饰', 'TME', '多爱', '集卡社', 'cr茶颜零食', 'cr茶颜茶饮'
  ]);

  const state = Seed.createInitialState();
  const vid = state.videoComments[0];
  const res = Store.answerCommentQuestion(vid, '大家问能机洗吗？');
  assert.ok(res.answer.includes('检索到'));
  assert.ok(res.citations.length >= 1);
  assert.ok(res.citations[0].includes('洗'));
});

test('素材自动上传命名与多户批量入队', () => {
  const name = Store.buildUploadFileName(
    '{品类}_{单品}_{卖点}_{日期}',
    { category: '香氛香薰', productName: '白茶香薰', sellingPoint: '酒店同款' },
    '20261222'
  );
  assert.equal(name, '香氛香薰_白茶香薰_酒店同款_20261222.mp4');

  const app = Store.createStore(createMemoryStorage());
  const jobs = app.enqueueBatchUpload({
    materialIds: ['mat-02', 'mat-03'],
    accountIds: ['qc-008', 'qc-015'],
    template: '{品类}_{单品}_{日期}'
  });
  assert.equal(jobs.length, 4);
  assert.equal(app.getState().uploadQueue.length, 4);
});

test('损坏 localStorage 数据自动自愈，不崩溃', () => {
  const broken = createMemoryStorage({ [Store.STORAGE_KEY]: '{broken-json' });
  const app = Store.createStore(broken);
  assert.equal(app.getState().schemaVersion, Seed.SCHEMA_VERSION);
  assert.ok(app.getState().focusProducts.length >= 6);

  const wrongSchema = createMemoryStorage({
    [Store.STORAGE_KEY]: JSON.stringify({ schemaVersion: 999, focusProducts: [] })
  });
  const app2 = Store.createStore(wrongSchema);
  assert.equal(app2.getState().schemaVersion, Seed.SCHEMA_VERSION);
  assert.ok(app2.getState().focusProducts.length >= 6);
});

test('爆款热点各榜单均至少包含 20 条演示数据', () => {
  const state = Seed.createInitialState();
  const pi = state.promoIntel;
  assert.ok(pi.douyinHotBoards.hot.length >= 20, `热点榜应>=20条，实际 ${pi.douyinHotBoards.hot.length}`);
  assert.ok(pi.douyinHotBoards.seeding.length >= 20, `种草热点榜应>=20条，实际 ${pi.douyinHotBoards.seeding.length}`);
  assert.ok(pi.douyinHotBoards.rising.length >= 20, `飙升热点榜应>=20条，实际 ${pi.douyinHotBoards.rising.length}`);
  assert.ok(pi.videoRankings.length >= 20, `种草视频榜应>=20条，实际 ${pi.videoRankings.length}`);
  assert.ok(pi.blueWordRankings.length >= 20, `小蓝词榜应>=20条，实际 ${pi.blueWordRankings.length}`);
});

console.log(`All ${passed} ops-hub tests passed!`);
