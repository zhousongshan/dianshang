// 月度目标用独立版本保存，已完成数从业务记录重算，不写入目标快照。
(() => {
  'use strict';
  const S = window.CRMStore,
    C = window.CrmCommerce;
  const key = 'chaoren-crm-goals-v2';
  const modes = {
    ship: ['种草寄样', '单'],
    post: ['种草发布', '篇'],
    cny: ['国内带货 GMV', '元'],
    usd: ['跨境带货 GMV', '美元'],
    people: ['种草达人', '人'],
    salePeople: ['带货达人', '人'],
    allPeople: ['合作达人', '人'],
    ordersCount: ['成交订单', '单'],
  };
  const money = (m) => m === 'cny' || m === 'usd';
  const current = () => S.todayIso().slice(0, 7);
  const sum = (rows, k) => Math.round(rows.reduce((v, r) => v + (+r[k] || 0), 0) * 100) / 100;
  const id = () => crypto.randomUUID();
  const manager = () => ['admin', 'approver'].includes(S.getCurrentAccount().role);
  const stamp = () => new Date().toLocaleString('sv-SE').slice(0, 16);
  const stockKey = (it) => it.stockId || 'main:' + (it.merchantCode || JSON.stringify([it.sku, it.spec]));
  const linkKey = (url) => {
    try {
      const u = new URL(url.trim());
      if (!/^https?:$/.test(u.protocol)) return '';
      const video = u.pathname.match(/\/(?:video|note)\/(\d+)/)?.[1] || u.searchParams.get('modal_id');
      if (video && /(^|\.)douyin\.com$/.test(u.hostname)) return 'dy:' + video;
      return u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + (u.searchParams.get('id') || '');
    } catch {
      return '';
    }
  };
  const seeded = (type) => !type || type.includes('种草');
  const pending = (o) => ['待审核', '待发货'].includes(o.status);
  const sent = (o) => ['已发货', '已签收'].includes(o.status);

  const keys = Object.keys(modes),
    formats = ['种草-视频', '种草-图文', '带货-视频', '带货-直播', '带货-图文'];
  const requireThat = (x, msg) => {
    if (!x) throw Error(msg);
  };
  const uniq = (a) => [...new Set(a.filter(Boolean))];
  const empty = () => ({ cats: [], items: [] });
  const blank = () => ({ live: empty(), draft: null, versions: [], sales: [], changes: [] });
  const cat = (name, goals = {}, kind = '品类') => ({ name, kind, goals, alloc: [] });
  const iso = (month, day) => month + '-' + String(day).padStart(2, '0');
  const last = (m) => iso(m, new Date(+m.slice(0, 4), +m.slice(5), 0).getDate());
  const matchId = (p, k) => k && (p.id === k || p.aliases?.includes(k));
  // 只合并完整条码相同的记录。同码对应多个库存时由业务选择。
  function barcodeCatalog(stocks, items, images) {
    const catalog = new Map(),
      codes = new Map();
    const key = (value) =>
      String(value || '')
        .normalize('NFKC')
        .trim();
    for (const s of stocks) {
      const barcode = key(s.barcode69);
      if (!barcode) continue;
      codes.set(s.id, barcode);
      if (!catalog.has(barcode)) catalog.set(barcode, []);
      catalog
        .get(barcode)
        .push({ barcode, stock: s.id, name: s.sku, code: s.code, spec: s.spec, warehouse: s.warehouse });
    }
    function merge(barcode, name, image, imageAssetId) {
      if (!barcode) return;
      if (!catalog.has(barcode)) catalog.set(barcode, [{ barcode, name }]);
      for (const row of catalog.get(barcode)) {
        row.name ||= name;
        if (!row.image && !row.imageAssetId) {
          row.image = image;
          row.imageAssetId = imageAssetId;
        }
      }
    }
    const ids = new Set(images.map((a) => a.id));
    for (const a of images) {
      const barcode = key(a.barcode69) || a.name?.match(/69\d{11}/)?.[0];
      if (barcode)
        merge(
          barcode,
          a.name
            ?.replace(barcode, '')
            .replace(/^[-_ ]+|白底图|商品原图|\.[a-z0-9]+$/gi, '')
            .trim(),
          '',
          a.id,
        );
    }
    for (const p of items)
      merge(codes.get(p.stock) || key(p.barcode), p.name, p.image, ids.has(p.imageAssetId) ? p.imageAssetId : '');
    return catalog;
  }
  const matchStock = (p, s) => s && p.stock === s;
  const itemFor = (items, it) =>
    items.find((p) => matchId(p, it.goalId)) || items.find((p) => matchStock(p, stockKey(it)));

  const lanes = { seed: ['post', 'ship'], sale: ['cny', 'usd', 'ordersCount', 'salePeople'] };
  const hasLane = (p, l) => p.forms.some((f) => f.startsWith(l === 'sale' ? '带货' : '种草'));
  // 登记合作按商品开启的业务选择形式，暂停寄样不影响登记。
  function registrationForms(p) {
    if (!p) return formats;
    const enabled = (lane, config) => hasLane(p, lane) && (config?.status || p.status) !== '停止合作';
    return formats.filter((type) =>
      seeded(type) ? enabled('seed', p.seed) : enabled('sale', p.trade) && !(p.noLive && type.includes('直播')),
    );
  }
  const pickGoals = (g, l) => Object.fromEntries(lanes[l].filter((k) => g[k]).map((k) => [k, g[k]]));
  const staff = (c, l) =>
    c?.staff?.[l] ?? (c?.alloc || []).filter((a) => lanes[l].some((k) => a.goals[k])).map((a) => a.owner);
  function view(p, cats, l) {
    const sale = l === 'sale',
      cat = cats.find((c) => c.name === p.cat);
    const own = p.staff?.[l] ?? (hasLane(p, l) ? p.owners : []) ?? [];
    const shared = staff(cat, l);
    const config = sale ? p.trade : p.seed;
    return {
      ...p,
      ...config,
      lane: l,
      own,
      inherited: !own.length,
      owners: own.length ? own : shared,
      status: config?.status || p.status || '正常合作',
      forms: p.forms.filter((f) => f.startsWith(sale ? '带货' : '种草')),
      goals: pickGoals(p.goals, l),
      dirs: sale ? [] : p.dirs || [],
      shops: sale ? p.shops || [] : [],
      noLive: sale && p.noLive,
      due: sale ? '' : p.due,
      tags: p.tags,
      audience: p.audience,
      requirements: sale ? '' : p.requirements,
    };
  }
  // 两条业务线共享实物库存。作品与寄样可供两边查阅，销售只计入带货。
  function forStaff(events, accept) {
    return events.flatMap((e) => {
      if (e.kind === 'sale') return accept(e.owner) ? [e] : [];
      const seed = !!(e.seed || e.post) && accept(e.owner),
        sale = !!e.selling && accept(e.saleOwner || e.owner);
      if (!seed && !sale) return [];
      return [
        {
          ...e,
          selling: sale,
          owner: seed ? e.owner : e.saleOwner || e.owner,
          ...(!seed ? { seed: false, post: 0, ship: 0 } : {}),
          ...(!seed && (e.seed || e.post) ? { shared: true, interactions: 0 } : {}),
        },
      ];
    });
  }
  function forLane(data, l) {
    if (l === 'all') return data;
    const events = data.events
      .filter((e) => (l === 'sale' ? e.kind === 'sale' || e.selling : e.seed || e.post))
      .map((e) =>
        l === 'sale' && e.kind !== 'sale'
          ? { ...e, owner: e.saleOwner, ship: 0, post: 0, seed: false }
          : l === 'seed'
            ? { ...e, selling: false }
            : e,
      );
    const items = data.items
      .filter((p) => hasLane(p, l))
      .map((p) => {
        const t = view(p, data.cats, l);
        t.stats = summarize(events.filter((e) => e.pid === p.id || e.extra?.includes(p.id)));
        if (l === 'sale') t.open = null;
        return t;
      });
    return { ...data, events, items };
  }
  function demo() {
    const p = blank();
    p.demo = true;
    p.live.cats = [
      cat('毛绒', { ship: 550, post: 450, cny: 700000 }),
      cat('盲盒', { ship: 200, post: 180, cny: 150000 }),
      cat('数码服饰', { ship: 45, post: 40, cny: 200000 }),
      cat('香水香薰', { ship: 80, post: 60 }),
      cat('出行个护', { ship: 15, post: 10, cny: 30000 }),
      cat('生活百货', { cny: 380000 }),
      cat('跑品机构', { cny: 50000 }, '渠道'),
      cat('MINISO 3 店', { usd: 43000 }, '渠道'),
      cat('跨境经销', { usd: 22000 }, '渠道'),
    ];
    // 仅为首次打开时的演示计划。业务月份不预填考核指标。
    const orderTargets = [7200, 1100, 2000, 0, 240, 3600, 510, 860, 440];
    p.live.cats.forEach(({ goals }, i) => {
      if (orderTargets[i]) goals.ordersCount = orderTargets[i];
    });
    p.live.cats[0].staff = { seed: ['李娅', '周湘', '王钰冰'], sale: ['李娅', '周湘'] };
    const add = (code, name, goals, owners, dirs, extra = {}) => {
      const selling = goals.cny || goals.usd;
      p.live.items.push({
        id: code,
        stock: code === 'demo-one' ? code : 'main:' + code,
        name,
        cat: '毛绒',
        goals,
        owners,
        dirs,
        forms: formats.slice(0, selling ? 3 : 2),
        tags: '#冬日礼物',
        status: '正常合作',
        shops: selling
          ? [
              { shop: '官旗店', natural: 15, paid: 10 },
              { shop: '旗舰店', natural: 12, paid: 5 },
            ]
          : [],
        ...extra,
      });
    };
    add('DIS-LOTSO-01', '草莓熊冬日围巾挂件', { ship: 10, post: 8 }, ['李娅', '王钰冰'], ['场景美学', '开箱分享'], {
      price: 39.9,
      memo: '冬日穿搭场景，展示围巾细节与挂件全貌。',
      audience: ['穿搭', '好物分享'],
      due: '2026-12-23',
    });
    add('demo-one', '草莓熊毛绒钥匙扣', { ship: 3 }, ['周湘'], ['日常穿搭'], { limit: 3 });
    add('DIS-MK-45', '米奇冬日毛绒抱枕', { ship: 12, post: 10, cny: 500000 }, ['周湘'], ['家居分享'], {
      mall: '10001',
      staff: { seed: ['周湘'], sale: ['李娅'] },
    });
    add('DIS-MN-45', '米妮冬日毛绒抱枕', { post: 12 }, ['周湘'], ['家居分享']);
    add(
      'ASAP-BOX-01',
      'ASAP 潮玩盲盒端盒',
      { ship: 30, post: 25, cny: 150000 },
      ['周湘', '李娅'],
      ['拆箱', '创意视频'],
      { cat: '盲盒', mall: '10002', restrictions: '禁止直播', noLive: true },
    );
    add('online', '星光香氛礼盒', {}, [], ['礼物推荐'], {
      cat: '香水香薰',
      stock: '',
      mall: '10003',
      forms: formats.slice(2),
      status: '暂停寄样',
    });
    const previous = blank();
    previous.demo = true;
    previous.live = structuredClone(p.live);
    previous.live.cats[0].goals.ship = 500;
    previous.live.cats[0].staff = {};
    previous.live.items.forEach((x) => delete x.due);
    for (const [m, plan] of [
      ['2026-12', p],
      ['2026-11', previous],
    ]) {
      plan.versions = [{ snapshot: plan.live, by: '演示', at: m + '-01 09:00', reason: '月初计划' }];
      [396000, 79000, 91000, 0, 13000, 255000, 31000, 21000, 11000].forEach((amount, i) => {
        if (!amount) return;
        const name = plan.live.cats[i].name,
          product = plan.live.items.find((x) => x.cat === name && x.goals.cny);
        plan.sales.push({
          date: m + '-01',
          cat: name,
          shop: '演示店铺',
          code: product?.mall || '历史-' + i,
          uid: [
            '41209384751',
            '58920147362',
            '29481056233',
            '',
            '35719284019',
            '10499580081',
            '65166277679',
            '50829964904',
            '15361167988',
          ][i],
          count: [3970, 532, 891, 0, 117, 2452, 320, 501, 239][i],
          owner: product ? view(product, plan.live.cats, 'sale').owners[0] || '' : '',
          paid: m === '2026-12' ? amount : Math.round(amount * 1.22),
          refund: 0,
          currency: i < 7 ? 'CNY' : 'USD',
          demo: true,
        });
      });
    }
    return { '2026-12': p, '2026-11': previous };
  }
  // 旧版同一库存按考核指标分行。合并后保留全部原 ID，旧单继续可追溯。
  function migrate(m, old) {
    function convert(groups) {
      const next = empty();
      for (const g of groups) {
        let c = next.cats.find((c) => c.name === g.cat);
        if (!c) {
          c = cat(g.cat, {}, g.mode === 'usd' ? '渠道' : '品类');
          next.cats.push(c);
        }
        c.goals[g.mode] = g.total;
        for (const t of g.items) {
          let a = c.alloc.find((a) => a.owner === t.owner);
          if (!a) {
            a = { owner: t.owner, goals: {} };
            c.alloc.push(a);
          }
          a.goals[g.mode] = (a.goals[g.mode] || 0) + t.goal;
          let x = next.items.find((i) => i.stock === t.stock && i.cat === g.cat);
          if (!x) {
            x = {
              ...t,
              cat: g.cat,
              aliases: [],
              owners: [],
              dirs: [],
              forms: [],
              goals: {},
              status: '正常合作',
              shops: t.link ? [{ shop: '原团链接', url: t.link }] : [],
            };
            next.items.push(x);
          }
          x.aliases.push(t.id);
          x.dirs = uniq([...x.dirs, t.dir]);
          x.owners = uniq([...x.owners, t.owner]);
          x.forms = uniq([...x.forms, ...(money(g.mode) ? formats.slice(2) : formats.slice(0, 2))]);
          x.goals[g.mode] = (x.goals[g.mode] || 0) + t.goal;
        }
      }
      return next;
    }
    const p = {
      ...blank(),
      live: convert(old.live),
      draft: old.draft ? convert(old.draft) : null,
      versions: old.versions.map((v) => ({ ...v, snapshot: convert(v.snapshot) })),
      changes: old.changes || [],
      demo: m === '2026-12',
    };
    for (const g of old.live)
      for (const t of [g, ...g.items]) {
        if (old.sales[t.id] != null)
          p.sales.push({
            date: m + '-01',
            cat: g.cat,
            shop: '原月度汇总',
            code: t.id,
            product: t === g ? '' : t.id,
            owner: t.owner || '',
            currency: g.mode === 'usd' ? 'USD' : 'CNY',
            paid: old.sales[t.id],
            refund: 0,
            legacy: true,
            demo:
              m === '2026-12' &&
              old.versions[old.versions.length - 1]?.by === '演示' &&
              !p.changes.some((v) => v.changes.some((a) => a.id === t.id)),
          });
      }
    return p;
  }
  function read() {
    const db = localStorage.getItem(key);
    if (db) return JSON.parse(db);
    const legacy = JSON.parse(localStorage.getItem('chaoren-crm-goals-v1') || 'null');
    return legacy ? Object.fromEntries(Object.entries(legacy).map(([m, x]) => [m, migrate(m, x)])) : demo();
  }
  const get = (m) => read()[m] || blank();
  function save(m, edit) {
    requireThat(manager(), '仅主管和管理员可修改计划和销售数据');
    const db = read(),
      p = (db[m] ??= blank());
    edit(p);
    try {
      localStorage.setItem(key, JSON.stringify(db));
    } catch {
      throw Error('本地空间不足，修改未保存');
    }
  }
  const validGoals = (g) =>
    Object.entries(g).every(
      ([k, n]) => keys.includes(k) && Number.isFinite(n) && n > 0 && (money(k) || Number.isInteger(n)),
    );
  function validate(plan, m) {
    const { cats, items } = plan;
    requireThat(uniq(cats.map((c) => c.name)).length === cats.length, '品类和渠道名称不能为空或重复');
    for (const c of cats) {
      requireThat(validGoals(c.goals), '请填写正数，单数和篇数须为整数');
      // 旧计划只沿用负责人，个人指标不再约束品类目标。
      for (const k of keys) {
        const assigned = (list) =>
          sum(
            list.map((a) => a.goals),
            k,
          );
        if (['people', 'salePeople'].includes(k)) continue;
        requireThat(
          !c.goals[k] || assigned(items.filter((p) => p.cat === c.name)) <= c.goals[k],
          c.name + '的重点品分配超出' + modes[k][0] + '目标',
        );
      }
    }
    const used = new Set();
    for (const p of items) {
      requireThat(
        p.name && cats.some((c) => c.name === p.cat) && validGoals(p.goals) && p.forms.length,
        '请核对商品名称、品类、内容形式和目标',
      );
      for (const ref of [
        p.stock && 's' + p.stock,
        p.mall && 'm' + p.mall,
        !p.stock && p.code && 'c' + p.code,
        !p.stock && !p.mall && 'n' + p.name,
      ].filter(Boolean)) {
        requireThat(!used.has(ref), '同月商品不能重复，请在原重点品中补充目标');
        used.add(ref);
      }
      const dirTotal = sum(
        (p.dirs || []).map((name) => ({ n: p.dirGoals?.[name] })),
        'n',
      );
      requireThat(
        !dirTotal || (p.goals.post && dirTotal <= p.goals.post),
        '内容方向篇数合计不能超过该商品的发布目标',
      );
      requireThat(!p.noLive || !p.forms.includes('带货-直播'), '已禁止直播，请取消带货直播');
      requireThat(
        p.forms.some(seeded) || (!p.goals.ship && !p.goals.post),
        '填写种草目标需要选择种草内容形式',
      );
      requireThat(
        p.forms.some((f) => f.includes('带货')) ||
          (!p.goals.cny && !p.goals.usd && !p.goals.ordersCount && !p.goals.salePeople),
        '填写销售目标需要选择带货内容形式',
      );
      requireThat(!p.limit || (Number.isInteger(p.limit) && p.limit > 0), '寄样上限须为正整数');
      requireThat(
        [p, p.seed, p.trade]
          .filter(Boolean)
          .every(
            (x) =>
              (x.start || m + '-01') <= (x.end || last(m)) &&
              [x.start, x.end].every((d) => !d || d.startsWith(m + '-')),
          ),
        '推广日期应在当月且起止顺序正确',
      );
    }
  }
  function draft(m, edit) {
    save(m, (p) => {
      const next = p.draft || structuredClone(p.live);
      for (const c of next.cats) {
        if (!c.alloc?.length) continue;
        c.staff = { seed: staff(c, 'seed'), sale: staff(c, 'sale') };
        c.alloc = [];
      }
      edit(next);
      validate(next, m);
      p.draft = next;
    });
  }
  function copy(m, source) {
    const data = get(source).live;
    requireThat(data.cats.length, '上月暂无已发布目标');
    for (const item of data.items)
      for (const p of [item, item.trade, item.seed].filter(Boolean))
        for (const k of ['start', 'end', 'due'])
          if (p[k])
            p[k] = p[k].startsWith(source)
              ? m + '-' + String(Math.min(+p[k].slice(-2), +last(m).slice(-2))).padStart(2, '0')
              : '';
    for (const item of data.items)
      for (const config of [item.seed, item.trade]) if (config) delete config.stopReason;
    save(m, (p) => {
      validate(data, m);
      p.draft = data;
    });
  }
  function publish(m, reason) {
    save(m, (p) => {
      requireThat(p.draft?.cats.length && reason.trim(), '请先制定目标并填写发布说明');
      validate(p.draft, m);
      const before = compute(m, p);
      for (const x of before.items) {
        if (!x.stats.events.length) continue;
        const after = p.draft.items.find((t) => t.id === x.id);
        requireThat(
          after &&
            (!x.stock || after.stock === x.stock) &&
            after.cat === x.cat &&
            (!x.mall || after.mall === x.mall),
          x.name + ' 已产生业务记录，请保留原商品标识和品类',
        );
      }
      requireThat(
        p.sales.every(
          (r) => !r.cat || p.draft.cats.some((c) => c.name === r.cat) || !p.live.cats.some((c) => c.name === r.cat),
        ),
        '已有销售数据的品类不能删除',
      );
      p.live = p.draft;
      p.draft = null;
      p.versions.unshift({ snapshot: p.live, at: stamp(), by: S.getCurrentAccount().name, reason });
    });
  }

  const salesKey = (r) => JSON.stringify([r.date, r.shop, r.code, r.uid || '', r.currency]);
  function salesPreview(m, rows, initial = get(m).sales, replaceDemo = false, replaceLegacy = false) {
    const records = new Map(
        initial
          .filter((r) => !((replaceDemo && r.demo) || (replaceLegacy && r.legacy)))
          .map((r) => [salesKey(r), r]),
      ),
      seen = new Set();
    let replaced = 0;
    rows.forEach((r, i) => {
      const day = new Date(r.date + 'T00:00:00Z'),
        line = '第 ' + (i + 1) + ' 条';
      requireThat(
        Number.isFinite(+day) &&
          day.toISOString().slice(0, 10) === r.date &&
          r.date.startsWith(m + '-') &&
          r.date <= S.todayIso(),
        line + ' 日期必须在所选月份且不能晚于今天',
      );
      requireThat(
        r.shop &&
          r.code &&
          ['CNY', 'USD'].includes(r.currency) &&
          [r.paid, r.refund].every((x) => Number.isFinite(x) && x >= 0) &&
          Number.isInteger(r.count) &&
          r.count >= 0,
        line + ' 请核对店铺、商品 ID、订单数、金额及币种',
      );
      const k = salesKey(r);
      requireThat(!seen.has(k), line + ' 日期、店铺、商品、达人和币种重复，请先合计');
      seen.add(k);
      const prev = records.get(k);
      if (prev) replaced++;
      records.set(k, { ...r, owner: r.owner || prev?.owner || '', cat: r.cat || prev?.cat || '' });
    });
    return { sales: [...records.values()], replaced };
  }
  function setSales(m, rows, replaceDemo = false, replaceLegacy = false) {
    save(m, (p) => {
      const { sales, replaced } = salesPreview(m, rows, p.sales, replaceDemo, replaceLegacy);
      const keysToSave = new Set(rows.map(salesKey));
      const added = sales.filter((r) => keysToSave.has(salesKey(r)) && !r.owner && !r.uid);
      if (added.length) {
        for (const e of compute(m, { ...p, sales: added }).events) {
          if (e.kind === 'sale' && e.owner) e.raw.owner = e.owner;
        }
      }
      const previousSummary = replaceLegacy ? p.sales.filter((r) => r.legacy && !r.demo) : [];
      const oldRows = new Map(p.sales.map((r) => [salesKey(r), r])),
        newRows = new Map(sales.map((r) => [salesKey(r), r]));
      const changes = rows.map((r) => ({ before: oldRows.get(salesKey(r)), after: newRows.get(salesKey(r)) }));
      p.changes.unshift({
        by: S.getCurrentAccount().name,
        at: stamp(),
        replaced,
        changes,
        replaceDemo,
        previousSummary,
      });
      p.sales = sales;
    });
  }
  function summarize(events) {
    const orders = events.filter((e) => e.kind === 'order'),
      shipped = orders.filter((e) => e.ship),
      waiting = shipped.filter((e) => !e.returned);
    return {
      events,
      orders,
      works: events.filter((e) => e.kind === 'work'),
      ship: shipped.length,
      post: sum(events, 'post'),
      cny: sum(events, 'cny'),
      usd: sum(events, 'usd'),
      held: orders.filter((e) => e.pending && e.seed).length,
      heldAll: orders.filter((e) => e.pending).length,
      sentAll: orders.filter((e) => !e.pending).length,
      pieces: sum(
        orders.filter((e) => !e.pending && !e.shared),
        'qty',
      ),
      returned: shipped.length - waiting.length,
      waiting: waiting.length,
      late: waiting.filter((e) => e.due && e.due < S.todayIso()).length,
      interactions: sum(events, 'interactions'),
      people: uniq(events.filter((e) => !e.pending && (e.seed || e.post)).map((e) => e.uid)).length,
      salePeople: uniq(events.filter((e) => !e.pending && (e.selling || e.kind === 'sale')).map((e) => e.uid))
        .length,
      allPeople: uniq(events.filter((e) => !e.pending).map((e) => e.uid)).length,
      ordersCount: sum(events, 'ordersCount'),
      sellingCreators: uniq(events.filter((e) => e.kind === 'sale' && e.ordersCount > 0).map((e) => e.uid)).length,
      paidCny: sum(
        events.filter((e) => e.cny != null).map((e) => e.raw),
        'paid',
      ),
      paidUsd: sum(
        events.filter((e) => e.usd != null).map((e) => e.raw),
        'paid',
      ),
      refundCny: sum(
        events.filter((e) => e.cny != null).map((e) => e.raw),
        'refund',
      ),
      refundUsd: sum(
        events.filter((e) => e.usd != null).map((e) => e.raw),
        'refund',
      ),
    };
  }
  // 看板、重点品和预警共用同一份进度判断。商品按推广周期比较，品类按整月比较。
  function completion(actual, goal, elapsed) {
    if (!goal) return { tone: 'neutral', label: '未设目标' };
    const percent = Math.round((actual / goal) * 1000) / 10;
    const gap = Math.round((elapsed - percent) * 10) / 10;
    if (actual >= goal) return { percent, tone: 'good', label: '已达标' };
    if (!elapsed) return { percent, tone: 'neutral', label: '待启动' };
    if (gap > 0) return { percent, tone: gap > 10 ? 'danger' : 'slow', label: `落后 ${gap} 个百分点` };
    return { percent, tone: 'good', label: '进度正常' };
  }
  function elapsed(start, end, today = S.todayIso()) {
    if (today < start) return 0;
    if (today >= end) return 100;
    const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000 + 1;
    return Math.round((1000 * days(start, today)) / days(start, end)) / 10;
  }
  // 多业务商品仅占一个状态。停寄和待返链分别跟踪，已确认停寄仍须跟进已寄出的样品。
  function trackItem(item, variants, month, today = S.todayIso()) {
    const stats = item.stats;
    const goals = [],
      stops = [],
      issues = [];
    const seed = variants.find((v) => v.lane === 'seed');
    const waiting = stats.orders
      .filter((e) => seed && e.ship && !e.returned)
      .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    const late = waiting.filter((e) => e.due && e.due < today);
    const dates = variants.map((v) => [v.start || month + '-01', v.end || last(month)]);
    variants.forEach((v, i) => {
      const [from, to] = dates[i];
      const stopped = v.status === '暂停寄样' || v.status === '停止合作';
      if (stopped) stops.push(v);
      for (const k of lanes[v.lane]) {
        if (!v.goals[k] || k === 'ship') continue;
        const actual = stats[k],
          target = v.goals[k];
        goals.push({
          k,
          lane: v.lane,
          actual,
          target,
          from,
          to,
          stopped,
          ...completion(actual, target, elapsed(from, to, today)),
        });
      }
    });
    const remaining = goals.filter((g) => g.actual < g.target);
    const reached = goals.length > 0 && !remaining.length;
    const active = remaining.filter((g) => !g.stopped && g.from <= today);
    const overdue = active.filter((g) => today > g.to);
    const lagging = active.filter((g) => g.tone === 'danger' && today <= g.to);
    const starts = dates.map((d) => d[0]).sort()[0];
    const nextDue = [
      waiting[0]?.due,
      seed?.due &&
      seed.status === '正常合作' &&
      (seed.start || month + '-01') <= today &&
      (seed.goals.post ? stats.post < seed.goals.post : !stats.post)
        ? seed.due
        : '',
    ]
      .filter(Boolean)
      .sort()[0];
    const daysLeft = nextDue ? (Date.parse(nextDue) - Date.parse(today)) / 86400000 : Infinity;
    const soon = daysLeft >= 0 && daysLeft <= 3;
    const expired = daysLeft < 0 || overdue.length > 0;
    const status = stops.length
      ? 'stopped'
      : expired
        ? 'overdue'
        : soon
          ? 'soon'
          : reached
            ? 'done'
            : today < starts || !stats.events.length
              ? 'idle'
              : 'active';
    // 多业务共用一张卡，但预警按出现问题的业务归属，不让种草返链遮住销售预警。
    for (const v of variants) {
      const issue = (type, info) => issues.push({ type, variant: v, ...info });
      if (stops.includes(v) && !v.stopReason?.trim()) issue('stopped');
      if (v === seed) {
        if (late.length) issue('late', { orders: late, due: late[0].due });
        else if (daysLeft < 0) issue('late', { due: nextDue });
        else if (soon) issue('soon', { due: nextDue, daysLeft });
        else if (waiting.length) issue('waiting', { orders: waiting });
        if (daysLeft < 0 || soon) continue;
      }
      const unmet = overdue.filter((g) => g.lane === v.lane);
      const behind = lagging.filter((g) => g.lane === v.lane);
      if (unmet.length) issue('late', { goals: unmet });
      else if (behind.length && (v !== seed || !waiting.length)) issue('behind', { goals: behind });
    }
    return { item, variants, status, goals, remaining, stops, issues };
  }

  // 确认原因是执行记录，不发布计划，也不覆盖正在编辑的其他合作状态。
  function confirmStop(month, id, variants, values) {
    save(month, (db) => {
      for (const v of variants) {
        const reason = values[v.lane]?.trim();
        requireThat(reason, '请填写停寄原因');
        const key = v.lane === 'seed' ? 'seed' : 'trade';
        for (const data of [db.live, db.draft]) {
          const current = data?.items.find((t) => t.id === id);
          const same =
            current && hasLane(current, v.lane) && (current[key]?.status || current.status) === v.status;
          if (data === db.live)
            requireThat(same && ['暂停寄样', '停止合作'].includes(v.status), '状态已更新，请刷新后重试');
          if (same) current[key] = { ...current[key], status: v.status, stopReason: reason };
        }
      }
    });
  }
  function capacity(item, stats) {
    const { ship, post } = item.goals;
    const room = ship
      ? ship - stats.ship - stats.held
      : post
        ? post - stats.post - stats.held - stats.waiting
        : null;
    const cap = item.limit ? item.limit - stats.heldAll - stats.sentAll : null;
    return { open: room === null ? null : Math.max(0, room), cap: cap === null ? null : Math.max(0, cap) };
  }
  // 每个事件按业务归属一个品类，每项业务各记一位实际商务。额外推广商品只在商品详情中展示。
  function compute(m, plan = get(m), skip) {
    const { cats } = plan.live,
      stock = new Map(C.inventory().map((s) => [s.id, s]));
    const items = plan.live.items.map((p) => ({ ...p, sku: stock.get(p.stock) }));
    const category = (name) =>
      cats.find((c) => c.name === name)?.name ||
      cats.find((c) => name?.endsWith('-' + c.name))?.name ||
      name ||
      '未分类';
    const month = (d) => d?.slice(0, 7) === m;
    const events = [],
      linked = new Map(),
      allOrders = S.getSampleOrders().filter((o) => o.id !== skip);
    for (const o of allOrders) {
      const it = o.items[0];
      if (!it) continue;
      const p = itemFor(items, it),
        seed = seeded(o.contentType),
        s = stock.get(stockKey(it));
      const e = {
        kind: 'order',
        raw: o,
        pid: p?.id,
        cat: p?.cat || category(s?.category || o.category),
        owner: it.goalOwner || o.sender,
        selling: o.contentType?.includes('带货'),
        saleOwner: it.goalSaleOwner || o.sender,
        uid: o.creatorUid,
        dir: it.goalDir || '',
        due: it.goalDue || p?.due,
        pending: pending(o),
        seed,
        ship: seed && sent(o) ? 1 : 0,
        qty: +it.qty,
        returned: false,
      };
      if (o.collabId) linked.set(o.collabId, e);
      if ((e.pending && m === current()) || (sent(o) && month(o.shippedAt))) events.push(e);
    }
    const rows = S.getAllCollabs(),
      seen = new Map();
    const byWork = (r) =>
      items.find((p) => matchId(p, r.goalId)) ||
      items.find((p) => p.mall && p.mall === r.mallProductId) ||
      items.find((p) => [p.name, p.sku?.sku].some((n) => n && (n === r.productShortName || n === r.sku)));
    // 未寄样的带货合作也计入达人覆盖，销售额只取销售明细。
    for (const r of rows) {
      const start = r.tradeSince || r.coopDate;
      if (!r.contentType?.includes('带货') || !month(start) || start > S.todayIso()) continue;
      const order = linked.get(r.id);
      if (order && !sent(order.raw) && !r.tradeSince) continue;
      if (order && order.selling) continue;
      const p = byWork(r);
      events.push({
        kind: 'trade',
        selling: true,
        raw: r,
        uid: r.creatorUid,
        pid: p?.id,
        cat: p?.cat || category(r.category),
        owner: r.goalSaleOwner || r.sender,
        saleOwner: r.goalSaleOwner || r.sender,
      });
    }
    for (const r of rows
      .filter((r) => r.workUrl && r.publishedAt && r.publishedAt <= S.todayIso() && r.linkStatus !== 'invalid')
      .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt) || a.id.localeCompare(b.id))) {
      const url = linkKey(r.workUrl);
      if (!url) continue;
      const order = linked.get(r.id);
      if (order && !sent(order.raw) && order.raw.items[0]?.goalId) continue;
      const p = items.find((p) => matchId(p, r.goalId)) || items.find((p) => p.id === order?.pid) || byWork(r);
      const extras = items.filter((t) => r.extraGoals?.some((k) => matchId(t, k))).map((t) => t.id);
      if (seen.has(url)) {
        const primary = seen.get(url);
        primary.extra = uniq([...primary.extra, ...extras, p?.id]).filter((k) => k !== primary.pid);
        continue;
      }
      const seed = seeded(r.contentType);
      const e = {
        kind: 'work',
        raw: r,
        pid: p?.id,
        extra: extras,
        owner: order?.owner || r.sender,
        selling: r.contentType?.includes('带货'),
        saleOwner: r.goalSaleOwner || order?.saleOwner || r.sender,
        cat: p?.cat || order?.cat || category(r.category),
        uid: r.creatorUid,
        post: seed ? 1 : 0,
        dir: r.goalDir || order?.dir || '',
        interactions: +r.totalInteractions || 0,
      };
      seen.set(url, e);
      if (order && seed && (!order.pid || order.pid === p?.id)) order.returned = true;
      if (month(r.publishedAt)) events.push(e);
    }
    for (const r of plan.sales) {
      const p =
        items.find((t) => matchId(t, r.product)) ||
        items.find((t) => t.mall === r.code) ||
        items.find((t) => [t.sku?.code, t.sku?.barcode69, t.code, t.barcode].includes(r.code));
      const starts = (w) => w.tradeSince || w.coopDate || w.createdAt?.slice(0, 10) || '';
      const matches = rows.filter(
        (w) =>
          r.uid &&
          w.creatorUid === r.uid &&
          w.contentType?.includes('带货') &&
          starts(w) <= r.date &&
          (!linked.get(w.id) || linked.get(w.id).pending || sent(linked.get(w.id).raw)) &&
          (w.mallProductId === r.code || (p && (linked.get(w.id)?.pid === p.id || byWork(w)?.id === p.id))),
      );
      const latest = matches.map(starts).sort().at(-1);
      const candidates = uniq(
        matches
          .filter((w) => starts(w) === latest)
          .map((w) => w.goalSaleOwner || linked.get(w.id)?.saleOwner || w.sender),
      );

      const s = [...stock.values()].find((s) => s.code === r.code || s.barcode69 === r.code);
      const name = p?.cat || r.cat || (matches.length ? category(matches[0].category) : category(s?.category));
      // 无达人明细的汇总销售只归给唯一负责人，不平摊，也不覆盖已有归属。
      const owners = p
        ? view(p, cats, 'sale').owners
        : staff(
            cats.find((c) => c.name === name),
            'sale',
          );
      const owner =
        r.owner ||
        (candidates.length === 1
          ? candidates[0]
          : !r.uid && !r.demo && !r.legacy && owners.length === 1
            ? owners[0]
            : '');
      events.push({
        kind: 'sale',
        raw: r,
        pid: p?.id,
        owner,
        uid: r.uid,
        cat: name,
        ordersCount: r.count || 0,
        unmatched: !r.demo && (!owner || !cats.some((c) => c.name === name)),
        [r.currency.toLowerCase()]: Math.round((r.paid - r.refund) * 100) / 100,
      });
    }
    for (const p of items) {
      p.stats = summarize(events.filter((e) => e.pid === p.id || e.extra?.includes(p.id)));
      Object.assign(p, capacity(p, p.stats));
    }
    return { items, stock, cats, events, linked, unmatched: events.filter((e) => e.unmatched) };
  }
  function blocked(p, type = '') {
    const configs = type
      ? [...(seeded(type) ? [p.seed || p] : []), ...(type.includes('带货') ? [p.trade || p] : [])]
      : [p];
    const blocked = configs.find((a) => a.status && a.status !== '正常合作');
    if (blocked) return blocked.status;
    if (p.noLive && type.includes('直播')) return '禁止直播';
    if (type && type.split('、').some((f) => !p.forms.includes(f))) return '允许的内容形式为 ' + p.forms.join('、');
    if (p.cap === 0) return '已达到寄样上限';
    return '';
  }
  function validateItems(items, count, skip, type) {
    const live = compute(current(), undefined, skip),
      need = new Map();
    for (const it of items) {
      const p = live.items.find((t) => matchStock(t, stockKey(it)));
      if (!p) continue;
      const reason = blocked(p, type || it.goalType || '');
      if (reason) return p.name + ' · ' + reason;
      need.set(p, (need.get(p) || 0) + count);
      if (p.cap !== null && need.get(p) > p.cap)
        return p.name + ' 仅剩 ' + p.cap + ' 个限额，本次需 ' + need.get(p) + ' 个';
    }
    return '';
  }
  window.GoalModel = {
    lanes,
    staff,
    view,
    hasLane,
    registrationForms,
    pickGoals,
    forLane,
    forStaff,
    get,
    read,
    save,
    draft,
    publish,
    copy,
    validate,
    salesPreview,
    setSales,
    salesKey,
    compute,
    summarize,
    capacity,
    completion,
    elapsed,
    trackItem,
    confirmStop,
    blocked,
    validateItems,
    itemFor,
    matchId,
    barcodeCatalog,
    current,
    last,
    modes,
    keys,
    formats,
    money,
    manager,
    stamp,
    id,
    sum,
    requireThat,
    linkKey,
    seeded,
    cat,
    uniq,
    stockKey,
    sent,
    pending,
  };
})();
