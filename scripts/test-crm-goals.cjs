// 以独立内存模拟本地计划，避免操作原型中的业务记录。
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const db = new Map();
let role = 'admin';
const month = '2026-12';
const store = {
  getSampleOrders: () => [],
  getAllCollabs: () => [],
  getCurrentAccount: () => ({ role }),
  todayIso: () => '2026-12-19',
};
const context = {
  window: { CRMStore: store, CrmCommerce: { inventory: () => [] } },
  localStorage: { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) },
  structuredClone,
  URL,
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'crm-goals-model.js'), 'utf8'), context);
const M = context.window.GoalModel;
const live = M.compute(month);
const sales = M.summarize(live.events);
assert.equal(sales.cny, 865000);
assert.equal(sales.usd, 32000);
assert.equal(M.elapsed('2026-12-01', '2026-12-31'), 61.3);
assert.equal(M.elapsed('2026-12-15', '2026-12-24'), 50);
assert.equal(M.completion(40, 100, 50).tone, 'slow');
assert.equal(M.completion(39, 100, 50).tone, 'danger');
assert.equal(M.completion(0, 0, 50).tone, 'neutral');
const track = (t, today, lanes = ['seed', 'sale']) =>
  M.trackItem(
    t,
    lanes.filter((l) => M.hasLane(t, l)).map((l) => M.view(t, live.cats, l)),
    month,
    today,
  );
const mixed = live.items.find((t) => t.id === 'DIS-MK-45');
assert.equal(track(mixed).goals.length, 2);
assert.equal(track(mixed).issues.length, 1);
assert.equal(track(mixed).issues[0].variant.owners[0], '周湘');
assert.equal(track(mixed, undefined, ['sale']).issues.length, 0);
assert.equal(track({ ...mixed, stats: { ...mixed.stats, post: 10, cny: 500000 } }).status, 'done');
assert.equal(track({ ...mixed, goals: {} }).issues.length, 0);
const seed = live.items.find((t) => t.id === 'DIS-LOTSO-01');
assert.equal(track(seed, '2026-12-19').status, 'idle');
assert.equal(track(seed, '2026-12-20').status, 'soon');
assert.equal(track(seed, '2026-12-23').status, 'soon');
assert.equal(track(seed, '2026-12-24').status, 'overdue');
assert.equal(track({ ...seed, stats: { ...seed.stats, post: 8 } }, '2026-12-24').status, 'done');
const waiting = { ...seed, stats: M.summarize([{ kind: 'order', ship: 1, due: '2026-12-17', seed: true }]) };
assert.equal(track(waiting).issues[0].type, 'late');
const stopped = live.items.find((t) => t.id === 'online');
const state = track(stopped);
assert.equal(state.status, 'stopped');
assert.equal(state.issues[0].type, 'stopped');
assert.throws(() => M.confirmStop(month, stopped.id, state.stops, { sale: '  ' }), /原因/);
role = 'designer';
assert.throws(() => M.confirmStop(month, stopped.id, state.stops, { sale: '缺货' }), /主管/);
role = 'admin';
M.draft(month, () => {});
M.confirmStop(month, stopped.id, state.stops, { sale: '缺货' });
const result = M.get(month);
assert.equal(result.draft.items.find((t) => t.id === stopped.id).trade.stopReason, '缺货');
assert.equal(result.versions.length, 1);
const acknowledged = track(M.compute(month).items.find((t) => t.id === stopped.id));
assert.equal(acknowledged.status, 'stopped');
assert.equal(acknowledged.issues.length, 0);
M.copy('2027-01', month);
assert.equal(M.get('2027-01').draft.items.find((t) => t.id === stopped.id).trade.stopReason, undefined);
console.log(
  'PASS: CRM categories, currencies, lane attribution, product progress, deadlines, stop confirmations and month isolation',
);
