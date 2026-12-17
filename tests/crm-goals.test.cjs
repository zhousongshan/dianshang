const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function env(bridge) {
  const data = new Map();
  class MockDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : ['2026-12-16T12:00:00']));
    }
  }
  const window = { __crmBridge: bridge };
  const ctx = vm.createContext({
    window,
    Date: MockDate,
    crypto,
    URL,
    structuredClone,
    console,
    localStorage: { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) },
  });
  for (const name of ['crm-store', 'crm-commerce', 'crm-goals-model']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../' + name + '.js'), 'utf8'), ctx, { filename: name });
  }
  const { CRMStore: S, CrmCommerce: C, GoalModel: M } = window;
  S.setCurrentAccount('u_admin');
  const month = M.current();

  const get = (stock = 'main:DIS-LOTSO-01') => M.compute(month).items.find((t) => t.stock === stock);
  function order(task, qty = 1, count = 1, contentType = '种草-视频') {
    const s = task.sku;
    return S.createSampleOrdersBatch({
      splitItems: true,
      approvalMode: 'approve',
      contentType,
      targets: Array.from({ length: count }, (_, i) => ({
        creatorName: '测试达人' + i,
        creatorUid: String(1234 + i),
      })),
      items: [
        {
          stockId: s.id,
          qty,
          sku: s.sku,
          merchantCode: s.code,
          goalMonth: month,
          goalId: task.id,
          goalDir: task.dirs[0],
          goalOwner: task.owners[0],
          sender: '周湘',
        },
      ],
    });
  }
  return { S, C, M, month, get, order, data };
}
test('样品 2 件仅占 1 个名额，审核、发货、返链与库存联动', () => {
  const { S, get, order } = env(),
    start = get(),
    [o] = order(start, 2);
  assert.equal(get().sku.available, start.sku.available - 2);
  assert.equal(get().open, start.open - 1);
  assert.equal(get().stats.ship, start.stats.ship);
  S.approveSampleOrders([o.id]);
  assert.equal(get().stats.held, start.stats.held + 1);
  S.fillSampleOrderTracking(o.id, 'SF1234567890');
  assert.equal(get().stats.ship, start.stats.ship + 1);
  assert.equal(get().stats.held, start.stats.held);
  assert.equal(get().sku.physical, start.sku.physical - 2);
  assert.equal(get().open, start.open - 1);
  S.fillRowBacklink(o.collabId, 'https://www.douyin.com/video/1112233');
  assert.equal(get().stats.returned, start.stats.returned + 1);
  assert.equal(get().stats.post, start.stats.post + 1);
  assert.equal(get().stats.works.find((w) => w.raw.id === o.collabId).owner, '李娅');
  S.fillRowBacklink(o.collabId, '');
  assert.equal(get().stats.post, start.stats.post);
});
test('只有设置上限才拦截超额批量申样，撤回、驳回释放，重新提交复核', () => {
  const { S, M, month, get, order } = env(),
    start = get();
  assert.equal(M.validateItems([{ stockId: start.stock }], start.open + 1), '');
  M.draft(month, (d) => (d.items[0].limit = 10));
  M.publish(month, '设置上限');
  assert.equal(order(start, 1, start.open + 1).length, 0);
  const [o] = order(start);
  S.withdrawSampleOrder(o.id);
  assert.equal(get().open, start.open);
  assert.equal(get().sku.available, start.sku.available);
  order(start, 1, start.open);
  assert.equal(get().open, 0);
  assert.equal(S.resubmitSampleOrder(o.id), false);
  S.approveSampleOrders(
    get()
      .stats.orders.filter((x) => x.raw.status === '待审核')
      .map((x) => x.raw.id),
    false,
  );
  assert.ok(get().open >= start.open);
  assert.equal(S.resubmitSampleOrder(o.id), true);
});
test('作品按发布月份和视频 ID 去重，多商品不重复记部门业绩，失效不计', () => {
  const { M, S, month, get } = env();
  const task = get('main:DIS-MN-45'),
    before = get().stats.post,
    all = M.summarize(M.compute(month).events);
  const add = (url, date) =>
    S.createBacklinkRecord({
      goalId: task.id,
      extraGoals: [get().id],
      creatorName: '测试',
      workUrl: url,
      publishedAt: date,
    });
  add('https://www.douyin.com/video/112233?x=1', '2026-12-10');
  add('https://www.douyin.com/video/112233?x=2', '2026-12-10');
  add('https://www.douyin.com/video/404', '2026-12-10');
  add('https://www.douyin.com/video/132', '2026-11-25');
  assert.equal(get(task.stock).stats.post, task.stats.post + 1);
  assert.equal(get().stats.post, before + 1);
  assert.equal(M.summarize(M.compute(month).events).post, all.post + 1);
  assert.equal(M.compute('2026-11').items.find((t) => t.id === task.id).stats.post, 1);
});
test('调整先发布，保留旧版，只校验重点品目标，复制不带入销售额', () => {
  const { S, M, month } = env();
  M.draft(month, (d) => (d.cats[0].goals.ship = 560));
  assert.equal(M.get(month).live.cats[0].goals.ship, 550);
  M.publish(month, '调整');
  assert.equal(M.get(month).live.cats[0].goals.ship, 560);
  assert.equal(M.get(month).versions[1].snapshot.cats[0].goals.ship, 550);
  M.draft(month, (d) => (d.cats[0].goals.ship = 500));
  assert.equal(M.get(month).draft.cats[0].goals.ship, 500);
  assert.throws(() => M.draft(month, (d) => (d.items[0].goals.ship = 600)), /超出/);
  M.copy('2027-01', month);
  M.publish('2027-01', '发布');
  assert.equal(M.get('2027-01').sales.length, 0);
  assert.equal(M.compute('2027-01').items[0].stats.ship, 0);
  S.setCurrentAccount('u_zhouxiang');
  assert.throws(() => M.setSales(month, []), /主管/);
  assert.throws(() => M.publish(month, '测试'), /主管/);
});
test('作品目标从申请到寄出、返链只占一个名额，作品撤销后继续等待返链', () => {
  const { S, get, order } = env(),
    task = get('main:DIS-MN-45');
  const now = () => get(task.stock);
  const [o] = order(task);
  assert.equal(now().open, task.open - 1);
  S.approveSampleOrders([o.id]);
  S.fillSampleOrderTracking(o.id, 'SF999888777');
  assert.equal(now().open, task.open - 1);
  assert.equal(now().stats.post, task.stats.post);
  S.fillRowBacklink(o.collabId, 'https://www.douyin.com/video/998877');
  assert.equal(now().stats.post, task.stats.post + 1);
  assert.equal(now().open, task.open - 1);
  S.fillRowBacklink(o.collabId, '');
  assert.equal(now().stats.post, task.stats.post);
  assert.equal(now().open, task.open - 1);
});
test('销售日报重复导入覆盖，扣退款，区分币种及待匹配', () => {
  const { M, month, get } = env();
  const row = {
    shop: '测试',
    uid: '991',
    code: '10001',
    paid: 1111,
    refund: 111,
    count: 3,
    currency: 'CNY',
    date: '2026-12-01',
  };
  M.setSales(month, [row], true);
  M.setSales(month, [row]);
  assert.equal(get('main:DIS-MK-45').stats.cny, 1000);
  assert.equal(M.compute(month).unmatched.length, 1);
  assert.throws(() => M.setSales(month, [row, row]), /重复/);
  M.setSales(month, [
    { ...row, owner: '李娅', refund: 211 },
    { ...row, owner: '周湘', currency: 'USD' },
  ]);
  assert.equal(M.compute(month).unmatched.length, 0);
  assert.equal(get('main:DIS-MK-45').stats.cny, 900);
  assert.equal(get('main:DIS-MK-45').stats.usd, 1000);
});
test('暂停寄样和禁止直播不能绕过，非重点品仍统计', () => {
  const { M, S, month, get, order } = env();
  assert.equal(order(get(), 1, 1, '带货-直播').length, 0);
  M.draft(month, (d) => (d.items[0].status = '暂停寄样'));
  M.publish(month, '暂停');
  assert.equal(order(get()).length, 0);
  const before = M.summarize(M.compute(month).events);
  S.createBacklinkRecord({
    category: 'miniso-毛绒',
    productShortName: '普通商品',
    creatorName: '例子',
    workUrl: 'https://www.douyin.com/video/673522',
  });
  const e = M.compute(month).events;
  assert.equal(M.summarize(e).post, before.post + 1);
  assert.equal(e.find((e) => e.raw.creatorName === '例子').cat, '毛绒');
});

test('日报更新保留已匹配的商务和品类，重复更新不累加', () => {
  const { M, month } = env();
  const row = {
    shop: '店铺',
    uid: '19',
    code: 'm9',
    paid: 700,
    refund: 0,
    count: 2,
    currency: 'CNY',
    date: '2026-12-01',
  };
  M.setSales(month, [{ ...row, owner: '李娅', cat: '毛绒' }], true);
  M.setSales(month, [{ ...row, refund: 30, cat: '', owner: '' }], true);
  const sales = M.get(month).sales;
  assert.equal(sales.length, 1);
  assert.equal(sales[0].cat, '毛绒');
  assert.equal(sales[0].owner, '李娅');
  assert.equal(M.compute(month).unmatched.length, 0);
  assert.equal(M.summarize(M.compute(month).events).cny, 670);
});
test('旧版本同一 SKU 的寄样、销售指标合并，手工汇总经明确选择才替换', () => {
  const { M, month, data } = env();
  const live = ['ship', 'cny'].map((mode) => ({
    mode,
    cat: '毛绒',
    id: mode,
    total: 100,
    items: [{ id: 'old' + mode, name: '测试', goal: 10, dir: '分享', owner: '李娅', stock: 'main:test' }],
  }));
  const old = {
    live,
    versions: [{ snapshot: live, by: '演示' }],
    sales: { oldcny: 200 },
    changes: [{ changes: [{ id: 'oldcny' }] }],
  };
  data.set('chaoren-crm-goals-v1', JSON.stringify({ [month]: old }));
  const item = M.get(month).live.items[0];
  assert.equal(M.get(month).live.items.length, 1);
  assert.equal(item.goals.ship, 10);
  assert.equal(item.goals.cny, 10);
  assert.equal(M.compute(month).items[0].stats.cny, 200);
  M.validate(M.get(month).live, month);
  const row = { shop: '店铺', code: 'test', paid: 700, refund: 0, count: 2, currency: 'CNY', date: '2026-12-01' };
  M.setSales(month, [row], true);
  assert.equal(M.get(month).sales.length, 2);
  M.setSales(month, [row], true, true);
  assert.equal(M.get(month).sales.length, 1);
  assert.equal(M.get(month).changes[0].previousSummary[0].paid, 200);
});

test('同品两项业务分别继承品类商务或指定商品商务，限制互不覆盖', () => {
  const { M, month, get } = env(),
    stock = 'main:DIS-MK-45';
  M.draft(month, (d) => {
    const c = d.cats.find((c) => c.name === '毛绒'),
      p = d.items.find((p) => p.stock === stock);
    c.staff = { seed: ['周湘'], sale: ['王钰冰'] };
    p.staff = { seed: [], sale: ['李娅'] };
    p.seed = { status: '暂停寄样' };
    p.trade = { status: '正常合作' };
  });
  M.publish(month, '分配');
  const data = M.compute(month),
    seed = M.forLane(data, 'seed').items.find((p) => p.stock === stock),
    sale = M.forLane(data, 'sale').items.find((p) => p.stock === stock);
  assert.equal(seed.owners.join(), '周湘');
  assert.equal(sale.owners.join(), '李娅');
  assert.equal(seed.goals.cny, undefined);
  assert.equal(sale.goals.post, undefined);
  assert.equal(M.blocked(get(stock), '种草-视频'), '暂停寄样');
  assert.equal(M.blocked(get(stock), '带货-视频'), '');
  assert.equal(M.blocked(get(stock), '种草-视频、带货-视频'), '暂停寄样');
  assert.throws(
    () =>
      M.draft(month, (d) => {
        d.items.find((p) => p.stock === stock).trade.end = '2027-01-01';
      }),
    /推广日期/,
  );
});
test('同时种草带货只寄一次，作品归种草商务，成交归带货商务', () => {
  const { S, M, month, get } = env(),
    t = get('main:DIS-MK-45');
  const [o] = S.createSampleOrdersBatch({
    splitItems: true,
    approvalMode: 'direct',
    contentType: '种草-视频、带货-视频',
    targets: [{ creatorName: '测试双业务', creatorUid: '90001' }],
    items: [
      {
        stockId: t.stock,
        sku: t.sku.sku,
        goalId: t.id,
        goalMonth: month,
        goalOwner: '周湘',
        goalSaleOwner: '李娅',
        qty: 1,
        merchantCode: t.sku.code,
        sender: '周湘',
      },
    ],
  });
  S.fillSampleOrderTracking(o.id, 'SF987654321');
  S.fillRowBacklink(o.collabId, 'https://www.douyin.com/video/11198765');
  M.setSales(
    month,
    [
      {
        date: '2026-12-16',
        code: '10001',
        shop: '测试',
        uid: '90001',
        paid: 5000,
        refund: 200,
        currency: 'CNY',
        count: 100,
      },
    ],
    true,
  );
  const data = M.compute(month),
    stats = (l) => M.forLane(data, l).items.find((p) => p.id === t.id).stats,
    seed = stats('seed'),
    sale = stats('sale');
  assert.equal(get(t.stock).sku.physical, t.sku.physical - 1);
  assert.equal(seed.ship, t.stats.ship + 1);
  assert.equal(seed.post, t.stats.post + 1);
  assert.equal(seed.works.find((e) => e.raw.id === o.collabId).owner, '周湘');
  assert.equal(seed.cny, 0);
  assert.equal(sale.post, 0);
  assert.equal(sale.cny, 4800);
  assert.equal(sale.ordersCount, 100);
  assert.equal(sale.events.find((e) => e.kind === 'sale').owner, '李娅');
});
test('先种草后带货保留原作，不消耗库存，不把此前的成交分给新商务', () => {
  const { S, M, month, get } = env(),
    t = get('main:DIS-MK-45');
  const w = S.createBacklinkRecord({
    creatorUid: '90002',
    creatorName: '追加测试',
    goalId: t.id,
    productShortName: t.name,
    mallProductId: '10001',
    sender: '周湘',
    coopDate: '2026-12-12',
    contentType: '种草-图文',
    publishedAt: '2026-12-12',
    workUrl: 'https://www.douyin.com/video/6688112',
  });
  S.updateRowSenderOrNote(w.id, {
    contentType: '种草-图文、带货-直播',
    tradeSince: '2026-12-16',
    goalSaleOwner: '李娅',
  });
  M.setSales(
    month,
    ['2026-12-14', '2026-12-16'].map((date) => ({
      date,
      code: '10001',
      shop: '测试',
      uid: '90002',
      paid: 300,
      refund: 50,
      count: 1,
      currency: 'CNY',
    })),
    true,
  );
  const after = get(t.stock);
  assert.equal(after.stats.post, t.stats.post + 1);
  assert.equal(after.stats.works.find((e) => e.raw.id === w.id).owner, '周湘');
  assert.equal(after.sku.available, t.sku.available);
  assert.equal(after.stats.events.find((e) => e.raw.date === '2026-12-14').owner, '');
  assert.equal(after.stats.events.find((e) => e.raw.date === '2026-12-16').owner, '李娅');
});

test('按商务仅归属对应的实际业务，两项业务和多次合作按 UID 去重', () => {
  const { M } = env();
  const mixed = { owner: '甲', saleOwner: '乙', seed: true, selling: true, uid: '001' };
  const events = [
    { ...mixed, kind: 'order', qty: 2, ship: 1 },
    { ...mixed, kind: 'work', post: 1, interactions: 30 },
    { ...mixed, kind: 'order', uid: '002', pending: true, qty: 5 },
    { kind: 'sale', owner: '乙', uid: '001', ordersCount: 6, cny: 80, raw: { paid: 100, refund: 20 } },
  ];
  const all = M.summarize(events);
  assert.deepEqual([all.people, all.salePeople, all.allPeople, all.pieces], [1, 1, 1, 2]);
  const seed = M.summarize(M.forStaff(events, (n) => n === '甲'));
  const sale = M.summarize(M.forStaff(events, (n) => n === '乙'));
  assert.deepEqual([seed.post, seed.pieces, seed.cny, seed.salePeople, seed.people], [1, 2, 0, 0, 1]);
  assert.deepEqual(
    [sale.post, sale.pieces, sale.cny, sale.ordersCount, sale.people, sale.salePeople],
    [0, 0, 80, 6, 0, 1],
  );
  assert.equal(M.forStaff(M.forLane({ events, items: [] }, 'seed').events, (n) => n === '乙').length, 0);
  assert.equal(M.summarize(M.forStaff(events, () => true)).allPeople, 1);
});
test('无 UID 的销售按商品优先、品类兜底归属，多人负责时保留待匹配', () => {
  const { M, month } = env();
  M.draft(month, (d) => {
    d.cats.find((c) => c.name === '毛绒').staff = { sale: ['甲'] };
    d.items.find((p) => p.mall === '10001').staff = { sale: ['乙'] };
    d.cats.find((c) => c.name === '盲盒').staff = { sale: ['甲', '乙'] };
  });
  M.publish(month, '指定负责人');
  const records = ['10001', '其他编码', '多位负责人'].map((code, i) => ({
    code,
    shop: '测试店',
    cat: i === 2 ? '盲盒' : '毛绒',
    date: '2026-12-11',
    count: 3,
    paid: 300,
    refund: 20,
    currency: 'CNY',
  }));
  M.setSales(month, records, true);
  const result = () =>
    Array.from(
      M.compute(month).events.filter((e) => e.kind === 'sale'),
      (e) => e.owner,
    );
  assert.deepEqual(result(), ['乙', '甲', '']);
  M.draft(month, (d) => {
    d.cats.find((c) => c.name === '毛绒').staff.sale = ['丙'];
  });
  M.publish(month, '调整负责人');
  assert.deepEqual(result(), ['乙', '甲', '']);
});
test('旧计划只迁移负责人，原个人指标不限制本月目标', () => {
  const { M, month } = env();
  M.save(month, (p) => {
    const c = p.live.cats[0];
    delete c.staff;
    c.alloc = [
      { owner: '甲', goals: { post: 3000 } },
      { owner: '乙', goals: { cny: 10000000 } },
    ];
  });
  M.draft(month, (d) => {
    d.cats[0].goals.post = 100;
  });
  M.publish(month, '调整品类');
  const c = M.get(month).live.cats[0];
  assert.equal(c.staff.seed.join(), '甲');
  assert.equal(c.staff.sale.join(), '乙');
  assert.equal(c.alloc.length, 0);
});

test('69 码匹配公共图片和往期上传图，同码多仓保留可选库存', () => {
  const { M } = env(),
    code = '6941856910281',
    other = '6941856920514';
  const stocks = ['a', 'b'].map((id) => ({ id, sku: '小熊', code: 'T1', barcode69: code }));
  const catalog = M.barcodeCatalog(
    stocks,
    [
      { barcode: other, name: '香薰', image: 'https://example.com/p.jpg' },
      { barcode: code, name: '历史名字', image: 'other.png' },
    ],
    [
      { id: 'pub-1', name: code + '-小熊白底图', barcode69: code },
      { id: 'pub-2', name: '6941856930892-水杯.png' },
    ],
  );
  assert.deepEqual(
    Array.from(catalog.get(code), (x) => x.stock),
    ['a', 'b'],
  );
  assert.ok(catalog.get(code).every((x) => x.imageAssetId === 'pub-1' && x.name === '小熊' && !x.image));
  assert.equal(catalog.get(other)[0].image, 'https://example.com/p.jpg');
  assert.equal(catalog.get('6941856930892')[0].imageAssetId, 'pub-2');
  assert.equal(catalog.has('69418569'), false);
  assert.equal(catalog.has(''), false);
});

test('登记合作按商品业务显示选项，停用和禁播分别生效，暂停寄样仍可合作', () => {
  const { M, get, month } = env();
  const p = get('main:DIS-MK-45');
  const choices = (item) => Array.from(M.registrationForms(item));
  assert.deepEqual(choices(p), Array.from(M.formats));
  assert.deepEqual(choices(get()), ['种草-视频', '种草-图文']);
  assert.deepEqual(choices(M.get(month).live.items.find(x => x.id === 'online')), ['带货-视频', '带货-直播', '带货-图文']);
  assert.deepEqual(choices({ ...p, noLive: true, seed: { status: '停止合作' } }), ['带货-视频', '带货-图文']);
  assert.deepEqual(choices({ ...p, trade: { status: '停止合作' } }), ['种草-视频', '种草-图文']);
  assert.deepEqual(choices({ ...p, status: '停止合作' }), []);
});

test('不申样直接登记双业务，补一次返链计一篇，成交只取销售报表', () => {
  const { S, M, month, get } = env();
  const p = get('main:DIS-MK-45');
  const stats = () => get(p.stock).stats;
  const before = S.getAllCollabs().length;
  const row = S.createBacklinkRecord({
    goalId: p.id, category: p.cat, productShortName: p.name, mallProductId: p.mall,
    contentType: '种草-视频、带货-视频', creatorName: '双业务达人', creatorUid: '753001',
    sender: '周湘', goalSaleOwner: '李娅', coopDate: S.todayIso(), authorized: '是',
  });
  assert.equal(S.backlinkState(row), 'pending');
  assert.equal(stats().post, p.stats.post);
  assert.equal(stats().salePeople, p.stats.salePeople + 1);
  S.fillRowBacklink(row.id, 'https://www.douyin.com/video/72137273001');
  const saved = S.getAllCollabs().find(w => w.id === row.id);
  assert.equal(S.backlinkState(saved), 'done');
  assert.equal(saved.authorized, '是');
  assert.equal(S.getAllCollabs().length, before + 1);
  assert.equal(stats().post, p.stats.post + 1);
  assert.equal(stats().salePeople, p.stats.salePeople + 1);
  assert.equal(stats().allPeople, p.stats.allPeople + 1);
  assert.equal(stats().ordersCount, p.stats.ordersCount);
  assert.equal(stats().cny, p.stats.cny);
  assert.equal(get(p.stock).sku.available, p.sku.available);
  M.setSales(month, [{
    date: S.todayIso(), code: p.mall, shop: '测试', uid: '753001',
    paid: 299, refund: 10, currency: 'CNY', count: 3,
  }], true);
  const owned = name => M.summarize(M.forStaff(stats().events, owner => owner === name));
  assert.equal(owned('周湘').works.find(w => w.raw.id === row.id).post, 1);
  assert.equal(owned('李娅').cny, 289);
  assert.equal(owned('李娅').ordersCount, 3);
  assert.equal(owned('李娅').post, 0);
});

test('只有纯直播免返链，混合图文或视频仍须补链，直播不产生作品和销售', () => {
  const { S, get } = env();
  const p = get('main:DIS-MK-45');
  const live = S.createBacklinkRecord({
    goalId: p.id, mallProductId: p.mall, productShortName: p.name, contentType: '带货-直播',
    creatorUid: '996633', creatorName: '直播达人', goalSaleOwner: '李娅', sender: '李娅',
  });
  const after = get(p.stock).stats;
  assert.equal(S.backlinkState(live), 'live');
  assert.equal(S.deriveRowStatus({ ...live, signedAt: '2026-12-01' }).key, 'signed');
  assert.equal(after.salePeople, p.stats.salePeople + 1);
  for (const k of ['post', 'waiting', 'ordersCount', 'cny']) assert.equal(after[k], p.stats[k]);
  for (const type of ['种草-图文', '带货-图文', '带货-视频', '带货-直播、带货-图文', '种草-视频、带货-直播']) {
    assert.equal(S.backlinkState({ contentType: type }), 'pending');
  }
});

test('达人库同步不产生第二条合作，保留同名达人的历史作品，清空返链后不再计篇', () => {
  let creators = [{
    id: 'previous', name: '重复合作达人', uid: '9622301', productName: '米奇冬日毛绒抱枕',
    contentType: '种草-视频', workUrl: 'https://www.douyin.com/video/7123000', publishedAt: '2026-11-26',
  }];
  const { S, get } = env({
    getCreators: () => creators,
    updateCreators: rows => { creators = rows; return true; },
  });
  const p = get('main:DIS-MK-45');
  const before = S.getAllCollabs().length;
  const row = S.createBacklinkRecord({
    projectId: '', subProjectId: '', goalId: p.id, mallProductId: p.mall, productShortName: p.name,
    contentType: '种草-视频、带货-视频', creatorName: '重复合作达人', creatorUid: '9622301',
    sender: '周湘', goalSaleOwner: '李娅', workUrl: 'https://www.douyin.com/video/7123001',
  });
  assert.equal(creators.length, 2);
  assert.equal(creators[0].uid, row.creatorUid);
  assert.equal(creators[1].workUrl, 'https://www.douyin.com/video/7123000');
  assert.equal(S.getAllCollabs().length, before + 1);
  assert.equal(get(p.stock).stats.salePeople, p.stats.salePeople + 1);
  assert.equal(get(p.stock).stats.post, p.stats.post + 1);
  assert.equal(S.getAllCollabs().filter(c => c.workUrl === row.workUrl).length, 1);
  delete creators[0].sourceCollabId;
  assert.equal(S.getAllCollabs().length, before + 1);
  S.fillRowBacklink(row.id, '');
  assert.equal(creators[0].workUrl, '');
  assert.equal(S.getAllCollabs().length, before + 1);
  assert.equal(get(p.stock).stats.post, p.stats.post);
});
