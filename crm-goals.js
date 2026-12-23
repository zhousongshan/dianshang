(() => {
  'use strict';
  const M = window.GoalModel,
    S = window.CRMStore,
    C = window.CrmCommerce;
  const { modes, money, manager, current, requireThat: check, sum } = M;
  const user = () => S.getCurrentAccount().name;
  const esc = (v) =>
    String(v ?? '').replace(
      /[<>&"']/g,
      (x) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[x],
    );
  const fmt = (n) => Number(n).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  const unit = (k) => modes[k][1];
  const unique = (a) => [...new Set(a.filter(Boolean))];
  const pct = (v, total) => (total ? Math.round((v / total) * 1000) / 10 : 0);
  const notice = (s) => window.__crmBridge.showToast(s);
  const labelMonth = (m) => m.slice(0, 4) + ' 年 ' + Number(m.slice(5)) + ' 月';
  function offset(m, n) {
    const d = new Date(m + '-01T12:00:00');
    d.setMonth(d.getMonth() + n);
    return d.toISOString().slice(0, 7);
  }
  const paths = {
    alert: 'M10 4a2.3 2.3 0 0 1 4 0l8 14a2 2 0 0 1-2 3H4a2 2 0 0 1-2-3zM12 9v4m0 4h.01',
    link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
    ship: 'M3 7 12 2l9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
    post: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M10 8l6 4-6 4z',
    cny: 'M3 9h18l-2 12H5zM8 9V7a4 4 0 0 1 8 0v2 M9 14q3 4 6 0',
    usd: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
    left: 'm15 6-6 6 6 6',
    right: 'm9 6 6 6-6 6',
    close: 'M6 6l12 12M6 18 18 6',
    up: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
    plus: 'M12 5v14 M5 12h14',
    clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
    bars: 'M4 19v-6M11 19V5M18 19V9',
    box: 'M3 7h18v14H3z M8 7V3h8v4M3 12h18M10 12v2h4v-2',
    lens: 'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  };
  const icon = (k) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
  let host,
    plan,
    live,
    month = current(),
    lane = 'all',
    tab = 'board',
    dim = 'cat',
    rankMetric = '',
    flat = false,
    filters = {},
    openKeys = new Set(),
    handlers = [],
    dialog;
  const action = (fn) => `type="button" data-goal-action="${handlers.push(fn) - 1}"`;
  const btn = (text, fn, kind = 'link', ic = '') =>
    `<button ${action(fn)} class="g-${kind}">${ic ? icon(ic) : ''}${esc(text)}</button>`;
  const options = (pairs, val) =>
    pairs
      .map((x) => {
        const [v, l] = Array.isArray(x) ? x : [x, x];
        return `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`;
      })
      .join('');

  const tag = (v, c = '') => `<span class="g-tag ${c}">${esc(v)}</span>`;
  const modeTag = (m) => tag(modes[m][0], m);
  const seg = (pairs, val, choose) =>
    `<div class="g-seg">${pairs.map(([k, l]) => `<button ${action(() => choose(k))} aria-pressed="${val === k}">${l}</button>`).join('')}</div>`;
  const table = (headers, body, empty = '暂无匹配记录') =>
    `<div class="g-scroll"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body || `<tr><td colspan="${headers.length}" class="g-empty">${empty}</td></tr>`}</tbody></table></div>`;
  const tr = (cells, cls = '') => `<tr class="${cls}">${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
  const sub = (a, b) => `<b>${esc(a)}</b><small>${esc(b)}</small>`;
  const toggle = (k) => {
    if (openKeys.has(k)) openKeys.delete(k);
    else openKeys.add(k);
    paint();
  };
  const arrow = (expanded) => `<span class="g-chevron ${expanded ? 'down' : ''}">${icon('right')}</span>`;
  const bar = (v, total) =>
    `<span class="g-bar"><i style="width:${Math.max(0, Math.min(100, pct(v, total)))}%"></i></span>`;
  const pace = () => M.elapsed(month + '-01', M.last(month));
  function state(v, total, elapsed = pace()) {
    const d = M.completion(v, total, elapsed);
    return tag(d.label, { good: 'ok', slow: 'warn', danger: 'bad' }[d.tone]);
  }
  const progress = (v, total, k) =>
    `<div class="g-progress ${k}">${bar(v, total)}<b>${total ? pct(v, total) + '%' : '—'}</b></div>`;
  function updateMonth(m) {
    if (!/^\d{4}-\d\d$/.test(m)) return;
    month = m;
    reset();
  }
  function reset() {
    rankMetric = '';
    filters = {};
    openKeys.clear();
    paint();
  }
  function click(ev) {
    const b = ev.target.closest('[data-goal-action]');
    if (b && !b.disabled) handlers[b.dataset.goalAction]?.();
  }
  function close() {
    dialog?.close();
    dialog?.remove();
    dialog = null;
  }
  function show(title, html, submit, confirm = '保存', drawer = false) {
    close();
    const d = (dialog = document.createElement('dialog'));
    d.className = 'g-ui g-dialog' + (drawer ? ' g-drawer' : '');
    d.innerHTML = `<form><header><h2>${esc(title)}</h2><button ${action(close)} aria-label="关闭">${icon('close')}</button></header><section>${html}</section>
      ${submit ? `<footer><span role="alert"></span>${btn('取消', close, 'btn')}<button class="g-primary" type="submit">${esc(confirm)}</button></footer>` : ''}</form>`;
    document.body.append(d);
    d.onclick = (ev) => {
      if (ev.target === d) close();
      else click(ev);
    };
    d.oncancel = (ev) => {
      ev.preventDefault();
      close();
    };
    d.querySelector('form').onsubmit = (ev) => {
      ev.preventDefault();
      if (!submit) return;
      try {
        const msg = submit(Object.fromEntries(new FormData(ev.target)), ev.target);
        close();
        if (host?.isConnected && host.querySelector('.g-page')) paint();
        notice(msg || '已保存');
      } catch (err) {
        d.querySelector('[role=alert]').textContent = err.message;
      }
    };
    d.showModal();
    return d;
  }
  const field = (l, html, wide = false) =>
    `<label class="${wide ? 'g-wide' : ''}"><span>${esc(l)}</span>${html}</label>`;
  const input = (k, l, v = '', attrs = '', wide = false) =>
    field(l, `<input name="${k}" value="${esc(v)}" ${attrs}>`, wide);
  const select = (k, l, pairs, v, wide = false) =>
    field(l, `<select name="${k}" required>${options(pairs, v)}</select>`, wide);

  const note = (s) => `<div class="g-note">${esc(s)}</div>`;
  const grid = (html) => `<div class="g-grid">${html}</div>`;
  const groups = () => (manager() && plan.draft) || plan.live;
  const jump = (k, fn) => {
    close();
    fn?.();
    window.__crmSwitchExtView(k);
  };
  function render(el) {
    host = el;
    close();
    if (!manager() && tab === 'setup') tab = 'board';
    paint();
  }

  const { keys, formats, summarize } = M;
  const selling = () => lane === 'sale';
  const labels = { all: '全部', seed: '种草', sale: '带货' };
  const lanes = ['seed', 'sale'];
  const titleOf = () => labels[lane];
  const targetMetrics = (l) => M.lanes[l].filter((k) => k !== 'ship');
  const metrics = () => (lane === 'all' ? lanes.flatMap(targetMetrics) : targetMetrics(lane));
  const relevant = (p) => lane === 'all' || M.hasLane(p, lane);
  const has = (c, l, data) =>
    c.active?.[l] ??
    (M.lanes[l].some((k) => c.goals[k]) ||
      !!M.staff(c, l).length ||
      data.items.some((t) => t.cat === c.name && M.hasLane(t, l)));
  const categoryLanes = (c, data) => lanes.filter((l) => has(c, l, data));
  const inLane = (c, data) => lane === 'all' || has(c, lane, data);
  const visible = (ls) => ls.filter((l) => lane === 'all' || l === lane);
  const badges = (ls) => ls.map((l) => tag(labels[l], l === 'seed' ? 'ship' : 'post')).join(' ');
  const peopleText = (ls, team) => {
    const parts = ls.map((l) => team(l).join('、') || '未指定');
    return new Set(parts).size > 1
      ? ls.map((l, i) => '<div class="gs-who"><span>' + labels[l] + '</span>' + esc(parts[i]) + '</div>').join('')
      : esc(parts[0] || '未指定');
  };
  const accounts = () => S.getDemoAccounts().filter((a) => a.role !== 'admin');
  const names = () =>
    unique([
      ...accounts().map((a) => a.name),
      ...groups().cats.flatMap((c) => lanes.flatMap((l) => M.staff(c, l))),
      ...plan.live.items.flatMap((t) => [
        ...M.view(t, live.cats, 'sale').owners,
        ...M.view(t, live.cats, 'seed').owners,
      ]),
      ...live.cats.flatMap((c) => [...M.staff(c, 'seed'), ...M.staff(c, 'sale')]),
      ...live.events.flatMap((e) => [e.owner, e.saleOwner]),
      user(),
    ]);
  const statuses = ['正常合作', '暂停寄样', '停止合作'];
  const safeUrl = (s) => (M.linkKey(s || '') ? esc(s) : '');
  const href = (s, label) =>
    safeUrl(s) ? `<a href="${safeUrl(s)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : '—';
  const period = (t) => M.elapsed(t.start || month + '-01', t.end || M.last(month));
  const modeTitle = (k) => modes[k][0] + '（' + unit(k) + '）';
  const stat = (k, n) => (money(k) ? (k === 'usd' ? '$' : '¥') + fmt(n) : fmt(n) + ' ' + unit(k));
  const split = (v) =>
    unique(
      String(v || '')
        .split(/[、,，\n]/)
        .map((s) => s.trim()),
    );
  const setTab = (k) => {
    tab = k;
    dim = 'cat';
    reset();
  };
  function paint() {
    handlers = [];
    plan = M.get(month);
    live = M.forLane(M.compute(month, plan), lane);
    const admin = manager(),
      isSetup = tab === 'setup',
      isProduct = tab === 'products',
      isAlert = tab === 'alerts';
    const tracked = isSetup ? [] : trackedProducts();
    const alerts = isSetup || isProduct ? [] : alertsFor(tracked);
    const tabs = [
      ['board', '目标看板'],
      ['products', '每月重点品'],
      ['alerts', '异常预警'],
      ['setup', '目标设置'],
    ];
    const top = `<div class="g-top"><h1>商务目标</h1><div class="g-tabs">${tabs.map(([k, l]) => `<button ${action(() => setTab(k))} aria-pressed="${k === tab}">${l}</button>`).join('')}</div>
      <div class="g-end">
      ${
        isSetup
          ? admin
            ? btn('复制上月', copyLast, 'btn') +
              btn('新增品类', addCategory, plan.draft ? 'btn' : 'primary', 'plus') +
              (plan.draft ? btn('发布目标', publish, 'primary') : '')
            : ''
          : isProduct
            ? admin
              ? (lane === 'all' ? '' : btn('导入重点品', () => upload('product'), 'btn', 'up')) +
                btn('新增重点品', () => editItem(), 'primary', 'plus')
              : ''
            : isAlert
              ? btn('预警说明', rules, 'btn')
              : btn('导出明细', exportBoard, 'btn') +
                (admin && lane !== 'seed'
                  ? btn(
                      '销售明细' + (live.unmatched.length ? ' · 待匹配 ' + live.unmatched.length : ''),
                      () => salesList(),
                      'btn',
                    ) + btn('导入销售数据', () => upload('sale'), 'primary', 'up')
                  : '')
      }
      </div></div>`;
    const filter = (k, l, vals) =>
      `<select aria-label="${l}" data-filter="${k}">${options([['', l], ...vals], filters[k])}</select>`;
    const toolbar = `<div class="g-tools">
      <div class="g-lanes">${seg(
        [
          ['all', '全部'],
          ['seed', '种草'],
          ['sale', '带货'],
        ],
        lane,
        (v) => {
          lane = v;
          reset();
        },
      )}</div>
      <div class="g-month"><button ${action(() => updateMonth(offset(month, -1)))} aria-label="上个月">${icon('left')}</button><input type="month" aria-label="目标月份" value="${month}"><button ${action(() => updateMonth(offset(month, 1)))} aria-label="下个月">${icon('right')}</button></div>
      ${month !== current() ? btn('本月', () => updateMonth(current())) : ''}
      ${
        isSetup
          ? ''
          : (isProduct
              ? `<label class="g-search">${icon('lens')}<input type="search" aria-label="搜索重点品" placeholder="商品名 / 编码 / 69码" value="${esc(filters.q)}"></label>`
              : '') +
            filter(
              'cat',
              '全部品类',
              unique([
                ...live.cats.filter((c) => inLane(c, plan.live)).map((c) => c.name),
                ...live.events.map((e) => e.cat),
              ]),
            ) +
            filter('owner', '全部商务', names()) +
            '<div class="g-actions g-filter-actions">' +
            (isProduct
              ? btn(
                  '只看我的',
                  () => {
                    filters.owner = filters.owner === user() ? '' : user();
                    paint();
                  },
                  filters.owner === user() ? 'selected' : 'btn',
                ) +
                btn(
                  '仅看未完成',
                  () => {
                    filters.left = !filters.left;
                    paint();
                  },
                  filters.left ? 'selected' : 'btn',
                )
              : '') +
            btn('重置', reset) +
            '</div>'
      }
      <div class="g-end">${
        isSetup
          ? (admin && plan.draft ? btn('放弃修改', discard) : '') +
            tag(
              admin && plan.draft ? '待发布' : live.cats.length ? '已发布' : '未制定',
              admin && plan.draft ? 'warn' : 'ok',
            )
          : tab === 'board' ? btn('统计说明', rules) : ''
      }</div></div>`;
    const listStart = handlers.length;
    let content;
    if (isSetup) content = setup();
    else if (!live.cats.length && !live.events.length)
      content = `<div class="g-panel g-empty">${labelMonth(month)}尚未发布目标<br>${admin ? btn('前往目标设置', () => setTab('setup')) : '请联系主管制定当月目标'}</div>`;
    else if (isProduct) content = `<div data-product-list>${products(tracked)}</div>`;
    else if (isAlert) content = alertList(alerts);
    else content = board(tracked, alerts) + (lane === 'all' ? '' : manualPanel(plan.live));
    host.innerHTML = `<div class="g-ui g-page">${top}${toolbar}${content}</div>`;
    const page = host.firstElementChild;
    page.onclick = click;
    page.querySelector('[type=month]').onchange = (e) => updateMonth(e.target.value);
    page.querySelectorAll('[data-filter]').forEach(
      (el) =>
        (el.onchange = () => {
          filters[el.dataset.filter] = el.value;
          rankMetric = '';
          openKeys.clear();
          paint();
        }),
    );
    const rank = page.querySelector('[data-rank]');
    if (rank) rank.onchange = () => chooseMetric(rank.value);
    const search = page.querySelector('[type=search]');
    const list = page.querySelector('[data-product-list]');
    if (search && list) {
      // 仅刷新卡片，保留搜索框的输入法状态和光标。
      search.oninput = search.oncompositionend = (ev) => {
        if (ev.isComposing || filters.q === search.value) return;
        filters.q = search.value;
        openKeys.clear();
        handlers.length = listStart;
        list.innerHTML = products(tracked);
      };
    }
  }
  function rules() {
    show(
      '统计说明',
      note('月目标按品类合计，商品目标包含在品类内。商务只统计实际完成量。') +
        '<h3>进度与预警</h3>品类按整月、重点品按推广周期比较。落后 10 个百分点以内为橙色，超过 10 个百分点为红色。单品所有已设指标完成才算达标。' +
        '<p>约定发布日前 3 天至当天提醒，逾期或推广结束仍未完成时标记超期。种草已寄样但未收到有效作品时提醒返链。相同进度问题优先显示具体待办。</p>' +
        '<p>暂停寄样或停止合作后，主管可填写原因。确认后取消停寄提醒，已寄样品仍需跟进。状态按商品计数，预警按待办计数。</p>' +
        '<h3>种草</h3>按实际发布日期统计有效作品，同一作品只计一次。待审和待发货只占用库存。' +
        '<h3>带货</h3>按销售报表统计订单数与净 GMV（支付减退款），人民币与美元分别汇总。带货达人取已登记合作或有销售数据的达人。' +
        '<h3>商务归属</h3>按业务记录中的实际负责人统计。种草和带货可以分人跟进。合作达人按 UID 去重。销售优先匹配达人合作，未填 UID 时按商品或品类的唯一带货负责人归属。无法确定时列为待匹配。',
    );
  }
  const okOwner = (n) => !filters.owner || filters.owner === n;
  const okCat = (n) => !filters.cat || filters.cat === n;
  const scoped = () => !!filters.owner;
  const productLanes = (t) => visible(lanes.filter((l) => M.hasLane(t, l)));
  const productTeam = (t, cats) => unique(productLanes(t).flatMap((l) => M.view(t, cats, l).owners));
  function summary() {
    const events = M.forStaff(
      live.events.filter((e) => okCat(e.cat)),
      okOwner,
    );
    const cats = live.cats.filter((c) => inLane(c, plan.live) && okCat(c.name));
    const items = live.items.filter((t) => okCat(t.cat));
    const personal = scoped() || dim === 'owner',
      rows = [];
    function add(name, ev, goals = {}, t) {
      rows.push({ name, stats: summarize(ev), goals: personal ? {} : goals, t });
    }
    const owners = (c) => visible(categoryLanes(c, plan.live)).flatMap((l) => M.staff(c, l));
    if (dim === 'owner') {
      const own = events.map((e) => ({ ...e, owner: e.owner || (e.raw.demo ? '团队共享' : '待匹配') }));
      const team = unique([
        ...cats.flatMap(owners),
        ...items.flatMap((t) => productTeam(t, live.cats)),
        ...own.flatMap((e) => [e.owner, e.selling && e.saleOwner]),
      ]).filter(okOwner);
      for (const n of team)
        add(
          n,
          M.forStaff(own, (x) => x === n),
        );
    } else if (dim === 'cat') {
      for (const n of unique([...cats.map((c) => c.name), ...events.map((e) => e.cat)])) {
        const c = cats.find((c) => c.name === n),
          list = events.filter((e) => e.cat === n);
        if (
          !scoped() ||
          list.length ||
          (c && owners(c).some(okOwner)) ||
          items.some((t) => t.cat === n && productTeam(t, live.cats).some(okOwner))
        )
          add(n, list, c?.goals);
      }
    } else {
      for (const t of items) {
        const list = events.filter((e) => e.pid === t.id || e.extra?.includes(t.id));
        if (!scoped() || list.length || productTeam(t, live.cats).some(okOwner)) add(t.name, list, t.goals, t);
      }
      const other = events.filter((e) => !items.some((t) => e.pid === t.id));
      if (other.length) add('其他商品', other);
    }
    const stats = summarize(events),
      goals = scoped() ? {} : totals(cats);
    const fields = metrics();
    if (personal && lane === 'all') {
      fields.splice(fields.indexOf('salePeople'), 1, 'allPeople');
    }
    return { stats, goals, rows, fields, personal };
  }
  const heading = () => ({ cat: '品类', owner: '商务', stock: '商品' })[dim];
  const boardKeys = () => metrics().filter((k) => ['post', 'cny', 'usd'].includes(k));
  const statusMap = {
    active: ['进行中', 'good'],
    soon: ['临近发布', 'slow'],
    stopped: ['已停寄', 'danger'],
    overdue: ['已超期', 'danger'],
    idle: ['待启动', 'neutral'],
    done: ['已达标', 'blue'],
  };
  const issueMap = {
    late: ['已超期', 'danger'],
    stopped: ['停寄待确认', 'danger'],
    soon: ['临近发布', 'slow'],
    waiting: ['待返链', 'blue'],
    behind: ['进度落后', 'slow'],
    sales: ['销售待匹配', 'blue'],
  };
  function trackedProducts() {
    return live.items
      .filter((t) => okCat(t.cat) && (!scoped() || productTeam(t, live.cats).includes(filters.owner)))
      .map((t) => {
        const variants = productLanes(t).map((l) => M.view(t, live.cats, l));
        const p = M.trackItem(t, variants, month);
        if (scoped()) p.issues = p.issues.filter((a) => a.variant.owners.includes(filters.owner));
        return p;
      });
  }
  function alertsFor(products) {
    const result = products.flatMap((p) => p.issues.map((a) => ({ ...a, p })));
    if (manager() && !scoped() && lane !== 'seed') {
      const rows = live.unmatched.filter((e) => okCat(e.cat));
      if (rows.length) result.push({ type: 'sales', rows });
    }
    const order = Object.keys(issueMap);
    return result.sort(
      (a, b) => order.indexOf(a.type) - order.indexOf(b.type) || (a.due || '9999').localeCompare(b.due || '9999'),
    );
  }
  function drill(tabName, extra = {}) {
    tab = tabName;
    filters = { cat: filters.cat, owner: filters.owner, ...extra };
    openKeys.clear();
    paint();
  }
  const compact = (k, n) => (money(k) && Math.abs(n) >= 10000 ? fmt(n / 10000) + '万' : fmt(n));
  const fullMetric = (k, v, g) => modes[k][0] + ' ' + achieved(k, v, g);
  const remainingText = (g) => '还差 ' + stat(g.k, Math.round((g.target - g.actual) * 100) / 100);
  const toneTag = (name, tone) => `<span class="gb-label gb-${tone}">${esc(name)}</span>`;
  const chevron = () => `<span class="gb-arrow">${icon('right')}</span>`;
  function boardHeadline(cards, products) {
    const time = pace(),
      name = month === current() ? '本月' : +month.slice(-2) + ' 月';
    const targets = cards.filter((d) => d.goal).sort((a, b) => a.percent - b.percent);
    const low = targets[0],
      stopped = products.filter((p) => p.status === 'stopped').length;
    let title = name + '暂无发布或销售额目标';
    let hint = '可以在下方查看各项实际完成量';
    if (scoped()) {
      title = filters.owner + ' · ' + name + '实际完成情况';
      hint = '按业务记录统计个人贡献，重点品进度由负责人共享';
    } else if (month > current()) {
      title = name + '目标尚未开始';
      hint = `共 ${products.length} 款重点品，${month}-01 开始统计`;
    } else if (low) {
      const met = targets.every((d) => d.value >= d.goal);
      const label = modes[low.k][0].replace(' GMV', '');
      title = met
        ? name + '核心指标均已达标'
        : month < current()
          ? name + '有 ' + targets.filter((d) => d.value < d.goal).length + ' 项核心指标未达标'
          : low.percent < time
            ? label + '进度' + low.label
            : name + '核心指标进度正常';
      hint = met
        ? '可查看各品类完成情况'
        : label + '完成 ' + low.percent + '%，' + remainingText({ k: low.k, target: low.goal, actual: low.value });
      if (!met && month === current() && low.percent < time) {
        const others = targets.filter((d) => d !== low);
        if (others.length === 2 && others.every((d) => d.tone === 'good') && low.k === 'post')
          title += '，带货进度正常';
        else if (others.length === 1)
          title +=
            '，' +
            modes[others[0].k][0].replace(' GMV', '') +
            ({ danger: '进度落后', slow: '稍慢', good: '进度正常' }[others[0].tone] || '');
      }
    }
    if (stopped) hint += '　·　' + stopped + ' 款重点品已停寄';
    return `<section class="gb-hero"><span>${icon(low?.tone === 'danger' && !scoped() ? 'alert' : 'bars')}</span>
      <div><h2>${esc(title)}</h2><p>${esc(hint)}</p></div>
      <div class="gb-calendar"><div>月度时间进度 <b>${time}%</b></div>${bar(time, 100)}</div></section>`;
  }
  function metricCard(d, selected) {
    const { k, goal, value, percent, tone, label } = d;
    const rate = percent == null ? icon(k) : (percent > 999 ? '999+' : percent) + '%';
    const title = fullMetric(k, value, goal);
    return `<button class="gb-tile gb-${tone}" aria-pressed="${selected}" title="${esc(title)} · 点击查看排行" ${action(() => chooseMetric(k))}>
      <span class="gb-ring" style="--fill:${Math.max(0, Math.min(100, percent || 0))}%"><b>${rate}</b></span>
      <span class="gb-readout"><b>${modes[k][0]}（${unit(k)}）</b>
      <span><strong>${compact(k, value)}</strong>${goal ? ' / ' + compact(k, goal) : ''}</span>
      <small>${scoped() ? '实际完成量' : label}</small></span></button>`;
  }
  function chooseMetric(k) {
    rankMetric = k;
    openKeys.clear();
    paint();
  }
  function rowInfo(r) {
    const related = live.items.filter(
      (t) =>
        okCat(t.cat) &&
        (!scoped() || productTeam(t, live.cats).includes(filters.owner)) &&
        (dim === 'stock'
          ? t.id === r.t?.id
          : dim === 'owner'
            ? productTeam(t, live.cats).includes(r.name)
            : t.cat === r.name),
    );
    const cat = live.cats.find((c) => c.name === r.name);
    const staff =
      dim === 'owner'
        ? unique(related.map((x) => x.cat))
        : dim === 'stock'
          ? r.t
            ? productTeam(r.t, live.cats)
            : []
          : unique([
              ...visible(lanes).flatMap((l) => M.staff(cat, l)),
              ...related.flatMap((t) => productTeam(t, live.cats)),
            ]);
    return { related, staff };
  }
  function moreStats(s, goals, fields) {
    const hasTargets = fields.some(k => goals[k]);
    const extra = [
      ['合作达人', s.allPeople + ' 人'],
      ['已寄样', s.pieces + ' 件'],
      ...(selling()
        ? [
            ['成交达人', s.sellingCreators + ' 人'],
            ['国内支付', stat('cny', s.paidCny)],
            ['国内退款', stat('cny', s.refundCny)],
            ['跨境支付', stat('usd', s.paidUsd)],
            ['跨境退款', stat('usd', s.refundUsd)],
          ]
        : [
            ['已返链', s.returned + ' 单'],
            ['待返链', s.waiting + ' 单'],
            ['返链率', s.ship ? pct(s.returned, s.ship) + '%' : '—'],
            ['累计互动', fmt(s.interactions)],
          ]),
    ];
    return (
      note(extra.map((a) => a.join(' ')).join('　')) +
      table(
        hasTargets ? ['指标', '已完成', '目标', '达成率'] : ['指标', '实际完成量'],
        fields
          .map((k) => {
            const cells = [modes[k][0], stat(k, s[k])];
            if (hasTargets) cells.push(value(goals, k), goals[k] ? pct(s[k], goals[k]) + '%' : '—');
            return tr(cells);
          })
          .join(''),
      ) +
      recordTables(s)
    );
  }
  function ranking(data, k, products) {
    const { rows, fields, personal } = data;
    const compare = (r) => (personal ? r.stats[k] : r.goals[k] ? r.stats[k] / r.goals[k] : -Infinity);
    const unassigned = (r) => dim === 'owner' && ['团队共享', '待匹配'].includes(r.name);
    const other = rows.filter(unassigned).filter((r) => r.stats[k]);
    const sorted = rows
      .filter(
        (r) =>
          !unassigned(r) && (personal || r.goals[k] || r.stats[k] || r.stats.events.some((e) => e[k] != null)),
      )
      .sort((a, b) => compare(b) - compare(a) || b.stats[k] - a.stats[k]);
    const top = Math.max(1, ...sorted.map((r) => r.stats[k]));
    const body = sorted
      .map((r, i) => {
        const g = r.goals[k],
          v = r.stats[k],
          { related, staff } = rowInfo(r);
        const key = 'rank-' + i,
          open = openKeys.has(key);
        const done = M.completion(v, g, r.t ? period(r.t) : pace());
        const count = products
          .filter((p) => related.includes(p.item))
          .reduce(
            (n, p) => n + p.issues.filter((a) => dim !== 'owner' || a.variant.owners.includes(r.name)).length,
            0,
          );
        const tone = personal ? 'blue' : done.tone;
        const desc = staff.join('、') || (dim === 'owner' ? '实际贡献' : '未指定商务');
        const label = personal ? stat(k, v) : g ? pct(v, g) + '%' : '未设目标';
        const score = g ? achieved(k, v, g) : stat(k, v);
        const alertButton = count && dim !== 'stock'
          ? btn('查看预警', () => drill('alerts', { [dim]: r.name })) : '';
        return `<div class="gb-rank${open ? ' is-open' : ''}"><button class="gb-row gb-${tone}" ${action(() => toggle(key))} aria-expanded="${open}">
        <span class="gb-position">${i + 1}</span>
        <span class="gb-name"><b>${esc(r.name)}</b><small title="${esc(desc)}">${esc(desc)}</small></span>
        <span class="gb-score">${bar(v, personal ? top : g)}<small>${personal ? modes[k][0] : score}</small></span>
        <strong>${label}</strong><span>${count ? toneTag(count + ' 项预警', 'slow') : ''}</span>${arrow(open)}
        </button>
        ${
          open
            ? `<div class="gb-expanded">
          <div>${fields
            .filter((f) => r.goals[f] || r.stats[f])
            .map((f) => `<span>${fullMetric(f, r.stats[f], r.goals[f])}</span>`)
            .join('')} ${btn('查看明细', () => show(r.name + ' · ' + labelMonth(month), moreStats(r.stats, r.goals, fields), null, '', true))} ${alertButton}</div>
          ${related.length ? `<div>重点品 ${related.map((t) => btn(t.name, () => productDetails(t))).join('')}</div>` : ''}
        </div>`
            : ''
        }</div>`;
      })
      .join('');
    return `<section class="g-panel gb-ranks">
      <div class="gb-heading"><h2>${icon('bars')}${personal ? '实际贡献排行' : '目标达成排行'}</h2>
      ${seg(
        [
          ['cat', '按品类'],
          ['owner', '按商务'],
          ['stock', '按商品'],
        ],
        dim,
        (d) => {
          dim = d;
          openKeys.clear();
          paint();
        },
      )}</div>
      <div class="gb-ranktools">${fields.length === 1 ? `<b>${modeTitle(k)}</b>` : `<select aria-label="排行指标" data-rank>${options(
        fields.map((f) => [f, modes[f][0]]),
        k,
      )}</select>`}
      <small>${personal ? '按实际完成量排序' : '按达成率排序'}　${btn('全部明细', () => show(labelMonth(month) + ' · 汇总明细', moreStats(data.stats, data.goals, fields), null, '', true))}</small></div>
      ${body || '<div class="g-empty">该指标暂无目标或完成记录</div>'}
      ${other.length ? `<small class="gb-unassigned">${other.map((r) => r.name + ' ' + stat(k, r.stats[k])).join('　')}，不计入个人排名</small>` : ''}</section>`;
  }
  function distribution(products) {
    const groups = Object.entries(statusMap)
      .map(([id, [name, tone]]) => ({
        id,
        name,
        tone,
        n: products.filter((p) => p.status === id).length,
      }))
      .filter((d) => d.id !== 'overdue' || d.n);
    return `<section class="g-panel gb-dist"><div class="gb-heading"><h2>${icon('ship')}重点品状态</h2>
      ${btn('共 ' + products.length + ' 款', () => drill('products'))}</div>
      <div class="gb-stripe">${groups.map((d) => `<i class="gb-${d.tone}" style="flex:${d.n}"></i>`).join('')}</div>
      ${groups
        .map(
          (
            d,
          ) => `<button class="gb-legend gb-${d.tone}" ${!d.n ? 'disabled' : ''} ${action(() => drill('products', { status: d.id }))}>
        <i></i>${d.name}<b>${d.n}</b>${chevron()}</button>`,
        )
        .join('')}</section>`;
  }
  function board(products, alerts) {
    const data = summary();
    const cards = boardKeys().map((k) => {
      const value = data.stats[k],
        goal = data.goals[k];
      return { k, value, goal, ...M.completion(value, goal, pace()) };
    });
    // 全部业务优先展示设置目标最多的指标，始终按同一个指标比较。
    const coverage = (k) => data.rows.filter((r) => r.goals[k] || r.stats[k]).length;
    if (!data.fields.includes(rankMetric))
      rankMetric = [...boardKeys()].sort((a, b) => coverage(b) - coverage(a))[0];
    const k = rankMetric;
    const urgent = alerts.filter((a) => ['late', 'stopped'].includes(a.type)).length;
    return (
      boardHeadline(cards, products) +
      `<div class="gb-tiles" style="--tiles:${cards.length + 1}">
      ${cards.map((d) => metricCard(d, k === d.k)).join('')}
      <button class="gb-tile gb-inbox" ${action(() => drill('alerts'))}>
        <span>${icon('alert')}</span><span class="gb-readout"><b>预警待办</b>
        <span><strong>${alerts.length}</strong> 项</span><small>${urgent ? urgent + ' 项优先处理' : alerts.length ? '查看待办' : '暂无预警'}</small></span>${chevron()}</button>
      </div><div class="gb-layout">${ranking(data, k, products)}<aside>${distribution(products)}
      <section class="g-panel gb-priority"><div class="gb-heading"><h2>${icon('alert')}重点预警</h2>
      ${btn('全部预警', () => drill('alerts'))}</div>
      ${
        alerts
          .slice(0, 5)
          .map((a) => alertRow(a, true))
          .join('') || '<div class="gb-clear">暂无待处理预警</div>'
      }</section></aside></div>`
    );
  }

  function exportBoard() {
    const { rows, fields, personal } = summary();
    excel(titleOf() + '目标', [
      [
        '月份',
        heading(),
        ...fields.flatMap((k) => (personal ? [modeTitle(k)] : [modeTitle(k) + '完成', modeTitle(k) + '目标'])),
      ],
      ...rows.map((r) => [
        month,
        r.name,
        ...fields.flatMap((k) => (personal ? [r.stats[k]] : [r.stats[k], r.goals[k] || ''])),
      ]),
    ]);
  }
  const photo = (s) => (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s || '') ? s : safeUrl(s));
  const publicImages = () => window.PublicAssets?.getBatchVideoImages?.()?.images || [];
  function thumb(t) {
    const asset = t.imageAssetId && publicImages().find((a) => a.id === t.imageAssetId);
    const src = photo(t.image) || (asset && esc(asset.url));
    return src
      ? `<img src="${src}" alt="商品图片" loading="lazy" referrerpolicy="no-referrer">`
      : `<span class="g-symbol">${icon('box')}</span>`;
  }
  const stockButton = (t) =>
    t.sku
      ? btn(
          fmt(t.sku.available) + ' 件',
          () => {
            close();
            C.openStock(t.stock);
          },
          t.sku.available ? 'link' : 'red',
        )
      : '未关联';
  function ship(t, specific = false) {
    if (month !== current() || !t.sku || t.sku.available < 1 || M.blocked(t)) return '';
    return btn(specific ? labels[t.lane] + '申样' : '申样', () => {
      const sender = t.owners.includes(user()) ? user() : t.owners[0] || user();
      jump('samples', () =>
        window.__crmOps.openNewSampleApply({
          source: 'commerce',
          item: {
            stockId: t.stock,
            goalId: t.id,
            qty: 1,
            sku: t.sku.sku,
            sender,
            senderId: accounts().find((a) => a.name === sender)?.id,
          },
          contentType: t.forms[0],
        }),
      );
    });
  }
  function register(t) {
    const product = plan.live.items.find((p) => p.id === t.id);
    if (month > current() || !product) return '';
    const allowed = M.registrationForms(product);
    if (!allowed.length || (t.lane && !allowed.some((f) => f.startsWith(labels[t.lane])))) return '';
    return btn('登记合作', () => {
      close();
      const day = month === current() ? S.todayIso() : month + '-01';
      const owner = (l) => {
        const names = M.view(product, plan.live.cats, l).owners;
        return names.includes(user()) ? user() : names[0] || user();
      };
      window.__crmOps.registerCooperation({
        goalId: product.id,
        productShortName: product.name,
        mallProductId: product.mall || '',
        category: product.cat,
        sender: owner('seed'),
        goalSaleOwner: owner('sale'),
        coopDate: day,
        publishedAt: day,
        contentType: allowed.length === 1 ? allowed[0] : '',
      }, paint);
    }, 'btn');
  }
  const achieved = (k, v, n) =>
    (money(k) ? stat(k, v) : fmt(v)) + (n ? ' / ' + fmt(n) : '') + (money(k) ? '' : ' ' + unit(k));
  const remain = (t) => (t.open == null ? '' : t.open ? '建议再安排 ' + t.open + ' 单' : '已安排到目标');
  const value = (g, k) => (g[k] ? stat(k, g[k]) : '—');
  const salesGoal = (g) =>
    ['cny', 'usd']
      .filter((k) => g[k])
      .map((k) => stat(k, g[k]))
      .join(' / ') || '—';
  const targetHeaders = () => [
    ...(selling() ? [] : ['发布目标']),
    ...(lane === 'seed' ? [] : ['销售目标', '订单目标', '带货达人']),
  ];
  const targets = (g) => [
    ...(selling() ? [] : [value(g, 'post')]),
    ...(lane === 'seed' ? [] : [salesGoal(g), value(g, 'ordersCount'), value(g, 'salePeople')]),
  ];
  const schedule = (t) => [(t.start || month + '-01').slice(-5), (t.end || M.last(month)).slice(-5)].join(' 至 ');
  function itemTable(items, data) {
    const rows = items
      .map((p) => {
        const t = { ...p, sku: live.stock.get(p.stock) },
          ls = productLanes(t);
        const code = t.sku?.barcode69 || t.barcode || t.sku?.code || t.code || t.mall;
        const title = `<button class="g-product" ${action(() => (manager() ? editItem(t) : productDetails(t)))}>${thumb(t)}<span>${sub(t.name, code || '未填编码')}</span></button>`;
        const staff = peopleText(ls, (l) => M.view(t, data.cats, l).owners);
        const times = unique(ls.map((l) => schedule(M.view(t, data.cats, l)))).join('<br>');
        const cells = [title, t.price ? '¥' + fmt(t.price) : '—', badges(ls), staff, ...targets(t.goals), times];
        if (manager())
          cells.push(
            '<div class="g-actions">' + btn('编辑', () => editItem(t)) + btn('移除', () => remove(t)) + '</div>',
          );
        return tr(cells);
      })
      .join('');
    return table(
      [
        '商品 / 69 码',
        '价格',
        '业务类型',
        '负责商务',
        ...targetHeaders(),
        '推广时间',
        ...(manager() ? ['操作'] : []),
      ],
      rows,
    );
  }
  function filtersBar(entries, counts, key, tail = '') {
    const selected = filters[key] || '';
    const chips = [['', ['全部', 'blue']], ...Object.entries(entries)]
      .map(([id, [name, tone]]) => {
        const n = id ? counts.filter((x) => x[key] === id).length : counts.length;
        if (!n && id && id !== selected && (key === 'type' || id === 'overdue')) return '';
        return `<button class="gb-chip gb-${tone}" aria-pressed="${id === selected}" ${action(() => {
          filters[key] = id;
          openKeys.clear();
          paint();
        })}>${name} <b>${n}</b></button>`;
      })
      .join('');
    return `<div class="gb-filterbar">${chips}<div class="g-end">${tail}</div></div>`;
  }
  const shortDate = (d) => d.slice(5).replace('-', '/');
  const stopText = (variants) => variants.map((v) => labels[v.lane] + ' ' + v.status).join('、');
  function confirmStop(p, variants) {
    const fields = variants
      .map((v) =>
        field(
          labels[v.lane] + ' · ' + v.status + '原因',
          `<textarea name="${v.lane}" maxlength="240" rows="3" placeholder="填写原因，确认后移出待办" required>${esc(v.stopReason)}</textarea>`,
        ),
      )
      .join('');
    show(
      '确认停寄 · ' + p.item.name,
      fields,
      (values) => {
        M.confirmStop(month, p.item.id, variants, values);
        return '已保存停寄原因';
      },
      '确认停寄',
    );
  }
  function issueInfo(a) {
    const p = a.p;
    const details = () => productDetails(p.item);
    const due = a.due && shortDate(a.due);
    const gaps = a.goals?.map((g) => modes[g.k][0] + ' ' + remainingText(g)).join('，');
    if (a.type === 'sales')
      return [
        '有 ' + a.rows.length + ' 条销售记录待匹配',
        '去匹配',
        () => wide(show('销售待匹配', salesTable(a.rows, true))),
      ];
    if (a.type === 'stopped')
      return [
        stopText([a.variant]) + '，待补原因',
        manager() ? '补原因' : '查看详情',
        manager() ? () => confirmStop(p, [a.variant]) : details,
      ];
    if (a.orders) {
      const o = a.orders[0].raw;
      const late = a.type === 'late';
      return [
        (late ? due + ' 已超期，' : '') + a.orders.length + ' 单待返链',
        '去返链',
        () => {
          if (a.orders.length > 1)
            return show(
              '待返链 · ' + p.item.name,
              table(
                ['达人', '申样单', '约定发布日', '操作'],
                a.orders
                  .map((e) =>
                    tr([
                      esc(e.raw.creatorName),
                      esc(e.raw.id),
                      esc(e.due || '—'),
                      btn('填返链', () => {
                        close();
                        window.__crmOps.goalLinks(e.raw.creatorUid || e.raw.creatorName, e.raw.collabId);
                      }),
                    ]),
                  )
                  .join(''),
              ),
            );
          window.__crmOps.goalLinks(o.creatorUid || o.creatorName, o.collabId);
        },
      ];
    }
    if (a.type === 'late') return [gaps ? '推广已结束，' + gaps : due + ' 约定发布已超期', '查看详情', details];
    if (a.type === 'soon')
      return [due + ' 约定发布，' + (a.daysLeft ? '还剩 ' + a.daysLeft + ' 天' : '今天到期'), '查看详情', details];
    return [gaps, '查看进度', details];
  }
  function alertRow(a, mini) {
    const [text, actionLabel, fn] = issueInfo(a);
    const t = a.p?.item,
      [label, tone] = issueMap[a.type];
    const owner = a.variant?.owners.join('、') || '未指定商务';
    const name = t?.name || '销售数据';
    return `<div class="gb-issue gb-${tone} ${mini ? 'is-mini' : ''}">
      ${mini ? `<span class="gb-notice">${icon(a.type === 'soon' ? 'clock' : a.type === 'waiting' ? 'link' : 'alert')}</span>` : toneTag(label, tone)}
      <button class="gb-issue-body" ${action(fn)} title="${esc(name + ' · ' + text)}"><b>${esc(name)}</b><small>${esc(text)}</small></button>
      ${!mini && t ? `<span class="gb-issue-owner">${esc(t.cat)}<small>${esc(owner)}</small></span>` : ''}
      ${btn(actionLabel, fn, mini ? 'link' : 'btn')}</div>`;
  }
  function alertList(alerts) {
    const list = alerts.filter((a) => !filters.type || a.type === filters.type);
    return (
      filtersBar(issueMap, alerts, 'type') +
      `<section class="g-panel gb-alertlist">
      <div class="gb-heading"><h2>待处理预警 ${tag(list.length + ' 项')}</h2>${btn('返回看板', () => drill('board'))}</div>
      ${list.map((a) => alertRow(a, false)).join('') || '<div class="g-empty">暂无待处理预警</div>'}
      </section>`
    );
  }
  function productCard(p) {
    const { item: t, variants, goals, status, issues, stops } = p;
    const [label, tone] = statusMap[status],
      s = t.stats,
      ls = variants.map((v) => v.lane);
    const name = t.sku?.barcode69 || t.barcode || t.sku?.code || t.code || t.mall || '未填编码';
    const seed = ls.includes('seed');
    const flow = seed
      ? [
          ['合作达人', s.allPeople],
          ['已寄样', s.sentAll],
          ['已返链', s.returned],
          ['种草发布', s.post],
        ]
      : [
          ['带货达人', s.salePeople],
          ['已寄样', s.sentAll],
          ['成交达人', s.sellingCreators],
          ['成交订单', s.ordersCount],
        ];
    const progressRows = goals
      .map(
        (g) => `<div class="gb-goal gb-${g.tone}">
      <div><span>${modes[g.k][0]} <b>${compact(g.k, g.actual)}</b> / ${compact(g.k, g.target)} ${unit(g.k)}</span>
      <small>${g.actual < g.target ? remainingText(g) : '已达标'} · ${g.percent}%</small></div>
      ${bar(g.actual, g.target)}</div>`,
      )
      .join('');
    const info = issues[0];
    const reason = stops
      .map((v) => v.stopReason)
      .filter(Boolean)
      .join('、');
    const detail = () => productDetails(t);
    const [cue, , go] =
      info?.type === 'behind'
        ? [labels[info.variant.lane] + '进度落后，' + shortDate(info.goals[0].to) + ' 推广结束', '', detail]
        : info
          ? issueInfo(info)
          : reason
            ? [stopText(stops) + ' · ' + reason, '', manager() ? () => confirmStop(p, stops) : detail]
            : [unique(variants.map(schedule)).join('、') + ' 推广', '', detail];
    const who = peopleText(ls, (l) => variants.find((v) => v.lane === l).owners);
    const available = variants.find((v) => !M.blocked(v)) || variants[0];
    return `<article class="gb-product gb-${tone}">
      <div class="gb-cardhead">
        <button class="g-product" ${action(detail)}>${thumb(t)}<span>${sub(t.name, name)}</span></button>
        ${toneTag(stops.length && stops.length < variants.length ? labels[stops[0].lane] + '停寄' : label, tone)}
      </div>
      <div class="gb-meta">${flat ? tag(t.cat) : ''}${badges(ls)}<span>${t.sku ? '可寄 ' + stockButton(t) : '未关联库存'}</span></div>
      <div class="gb-objectives">${progressRows || '<small>未设单品目标</small>'}</div>
      <div class="gb-flow">${flow.map(([l, n]) => `<span><b>${fmt(n)}</b>${l}</span>`).join('')}</div>
      <button class="gb-cue ${info ? 'gb-' + issueMap[info.type][1] : 'gb-neutral'}" ${action(go)} title="${esc(cue)}">
        ${icon(info && info.type !== 'soon' ? 'alert' : 'clock')}<span>${esc(cue)}</span>${info ? chevron() : ''}</button>
      <div class="gb-cardfoot"><div class="gb-who" title="${esc(productTeam(t, live.cats).join('、') || '未指定商务')}">${who}</div>
        <div class="g-actions">${ship(available)}${register(t)}${btn('详情', detail)}</div>
      </div></article>`;
  }
  function products(tracked) {
    const matches = tracked.filter(
      ({ item: t, remaining }) =>
        (!filters.left || remaining.length) &&
        [t.name, t.code, t.barcode, t.mall, t.sku?.sku, t.sku?.code, t.sku?.barcode69]
          .join(' ')
          .toLowerCase()
          .includes((filters.q || '').trim().toLowerCase()),
    );
    const list = matches.filter((p) => !filters.status || p.status === filters.status);
    const cats = unique(list.map((p) => p.item.cat));
    const cards = (items) => `<div class="gb-products">${items.map(productCard).join('')}</div>`;
    const bar = filtersBar(
      statusMap,
      matches,
      'status',
      (!flat && cats.length > 1
        ? btn(cats.every((n) => openKeys.has(n)) ? '全部展开' : '全部收起', () => {
            openKeys = cats.every((n) => openKeys.has(n)) ? new Set() : new Set(cats);
            paint();
          })
        : '') +
        seg(
          [
            [false, '按品类分组'],
            [true, '平铺'],
          ],
          flat,
          (v) => {
            flat = v;
            paint();
          },
        ),
    );
    if (!list.length)
      return bar + '<div class="g-panel g-empty">暂无符合条件的重点品　' + btn('清除筛选', reset) + '</div>';
    if (flat) return bar + cards(list);
    function group(name, subset) {
      const open = !openKeys.has(name);
      const cat = live.cats.find((c) => c.name === name);
      const stats = summarize(live.events.filter((e) => e.cat === name));
      const scores = boardKeys()
        .filter((k) => cat?.goals[k])
        .map(
          (k) =>
            `<span>${modes[k][0]} <b>${compact(k, stats[k])} / ${compact(k, cat.goals[k])} ${unit(k)}</b> · ${pct(stats[k], cat.goals[k])}%</span>`,
        );
      return `<section class="gb-group"><button class="gb-category" ${action(() => toggle(name))} aria-expanded="${open}">
        ${arrow(open)}<b>${esc(name)}</b>${tag(subset.length + ' 款')}
        ${scores.length ? `<div>品类总进度 ${scores.join('')}</div>` : ''}
        </button>${open ? cards(subset) : ''}</section>`;
    }
    // 相邻的单款品类共用一行，原有品类顺序和各自展开状态不变。
    const sections = [];
    let solo = false;
    for (const name of cats) {
      const items = list.filter(p => p.item.cat === name);
      const html = group(name, items);
      if (solo && items.length === 1) {
        sections.push('<div class="gb-pair">' + sections.pop() + html + '</div>');
        solo = false;
      } else {
        sections.push(html);
        solo = items.length === 1;
      }
    }
    return bar + sections.join('');
  }

  function productDetails(t) {
    const ls = productLanes(t);
    if (ls.length === 1)
      return detail(
        t.lane ? t : M.forLane(live, ls[0]).items.find((x) => x.id === t.id) || M.view(t, plan.live.cats, ls[0]),
      );
    const first = M.view(t, plan.live.cats, ls[0]);
    show(
      '重点品详情',
      `<div class="g-hero">${thumb(t)}${sub(t.name, t.cat)}<div class="g-end">${manager() ? btn('编辑', () => editItem(t), 'btn') : ''}</div></div>` +
        note(
          '当前可寄 ' +
            (t.sku ? t.sku.available + ' 件' : '未关联库存') +
            '　' +
            (t.barcode || t.sku?.barcode69 || '') +
            '　' +
            (t.price ? '¥' + fmt(t.price) : ''),
        ) +
        ls
          .map((l) => {
            const v = M.view(t, plan.live.cats, l);
            const stats = M.forLane(live, l).items.find((x) => x.id === t.id)?.stats || t.stats;
            return (
              '<h3>' +
              labels[l] +
              ' · ' +
              esc(v.owners.join('、') || '未指定') +
              '</h3>' +
              (v.status !== statuses[0] ? note([v.status, v.stopReason].filter(Boolean).join(' · ')) : '') +
              table(
                ['指标', '完成 / 目标'],
                targetMetrics(l)
                  .filter((k) => v.goals[k] || stats[k])
                  .map((k) => tr([modes[k][0], achieved(k, stats[k], v.goals[k])]))
                  .join(''),
                '未设目标',
              ) +
              '<div class="g-heading">' +
              btn('查看' + labels[l] + '明细', () => detail({ ...v, stats, open: l === 'sale' ? null : v.open })) +
              ship(v, true) +
              '</div>'
            );
          })
          .join('') +
        '<dl>' +
        [
          ['推广时间', schedule(first)],
          ['达人类型', t.audience?.join('、')],
          ['必带话题', t.tags],
          ['备注', t.memo],
        ]
          .filter((a) => a[1])
          .map(([a, b]) => '<dt>' + a + '</dt><dd>' + esc(b) + '</dd>')
          .join('') +
        '</dl><div class="g-sticky">' +
        register(t) +
        '</div>',
      null,
      '',
      true,
    );
  }
  function recordTables(s, k, t) {
    const saleView = t ? t.lane === 'sale' : selling();
    const ownerCell = (e) =>
      e.selling && e.saleOwner && e.saleOwner !== e.owner
        ? peopleText(lanes, (l) => [l === 'seed' ? e.owner : e.saleOwner])
        : esc(e.owner);
    const orders = s.orders,
      works = s.works,
      sales = s.events.filter((e) => e.kind === 'sale' && (!k || e[k] != null));
    let html = '';
    if (!saleView || orders.length || works.length)
      html +=
        `<h3>申样记录 · ${orders.length}</h3>` +
        table(
          ['达人 / 申样单', '负责商务', '数量', '发货日 / 状态', '返链'],
          orders
            .map((e) => {
              const o = e.raw;
              return tr([
                `${esc(o.creatorName)}<br>${btn(o.id, () => {
                  close();
                  window.__crmOps.goalOrder(o.id);
                })}`,
                ownerCell(e),
                e.qty + ' 件',
                sub(o.shippedAt || '—', o.status),
                e.pending || saleView || !e.seed
                  ? '—'
                  : e.returned
                    ? tag('已返链', 'ok')
                    : btn(t ? '填返链' : '查看', () => {
                        close();
                        window.__crmOps.goalLinks(o.creatorUid || o.creatorName, t && o.collabId);
                      }),
              ]);
            })
            .join(''),
          '暂无申样',
        );
    if (!saleView || orders.length || works.length)
      html +=
        `<h3>当月作品 · ${works.length}</h3>` +
        table(
          ['达人', '商务 / 方向', '发布日期', '互动量', '作品'],
          works
            .map((e) =>
              tr([
                esc(e.raw.creatorName),
                ownerCell(e) + (e.dir ? tag(e.dir) : ''),
                esc(e.raw.publishedAt),
                fmt(e.interactions),
                href(e.raw.workUrl, '查看'),
              ]),
            )
            .join(''),
          '暂无有效作品',
        );
    const deals = s.events.filter((e) => e.kind === 'trade');
    if (deals.length)
      html +=
        '<h3>带货合作</h3>' +
        table(
          ['达人', '负责商务', '开始时间', '商品'],
          deals
            .map(({ raw: r, owner }) =>
              tr(
                [
                  r.creatorName || r.creatorUid,
                  owner,
                  r.tradeSince || r.coopDate,
                  r.productShortName || r.sku || '—',
                ].map(esc),
              ),
            )
            .join(''),
        );
    if (saleView || sales.length) html += '<h3>销售记录</h3>' + salesTable(sales);
    return html;
  }
  function detail(t) {
    if (!t.lane) return productDetails(t);
    const { sku: s, stats: a } = t;
    const codes = [
      ['商品编码', s?.code || t.code],
      ['商品 69 码', s?.barcode69 || t.barcode],
      ['商城商品 ID', t.mall],
      ['规格 / 仓库', s ? [s.spec, s.warehouse].join(' · ') : t.spec],
      ['商品价格', t.price ? '¥' + t.price : ''],
      ['推广周期', (t.start || month + '-01') + ' 至 ' + (t.end || M.last(month))],
      ['内容形式', t.forms.join('、')],
      ['达人类型', t.audience?.join('、')],
      ['必带话题', t.tags],
      ['约定发布日', t.due],
      ['停寄原因', t.stopReason],
      ['发布要求', t.requirements],
      ['合作限制', [t.noLive ? '禁止直播' : '', t.restrictions].filter(Boolean).join(' · ')],
      ['补充说明', t.memo],
      ['佣金说明', t.lane === 'sale' && t.commission],
    ];
    const selectedMetrics = targetMetrics(t.lane).filter((k) => t.goals[k] || a[k]);
    show(
      '重点品详情',
      `<div class="g-hero">${thumb(t)}<div>${sub(t.name, t.cat + ' · ' + (t.owners.join('、') || '团队共享'))}</div>${tag(t.status, t.status === statuses[0] ? 'ok' : 'warn')}<div class="g-end">${manager() ? btn('编辑', () => editItem(t), 'btn') : ''}</div></div>
      <div class="g-heading"><h2>${labelMonth(month)}执行进度</h2><span class="g-end">当前可寄 ${stockButton(t)}</span></div>
      ${selectedMetrics.length ? table(['指标', '完成 / 目标', '达成率', '状态'], selectedMetrics.map((k) => tr([modeTag(k), achieved(k, a[k], t.goals[k]), progress(a[k], t.goals[k], k), state(a[k], t.goals[k], period(t))])).join('')) : tag('推荐商品 · 未设考核目标')}
      ${note(['待审及待发货 ' + a.heldAll + ' 单', '已寄 ' + a.sentAll + ' 单', t.lane !== 'sale' && '种草待返链 ' + a.waiting + ' 单', remain(t), t.cap != null ? '可用寄样限额 ' + t.cap + ' 单' : ''].filter(Boolean).join('　'))}
      ${
        t.dirs.length
          ? '<h3>创作方向</h3>' +
            table(
              ['方向', '目标篇数', '种草寄样', '待审 / 待发货', '种草发布'],
              unique([...t.dirs, ...a.events.filter((e) => e.kind !== 'sale').map((e) => e.dir || '未标注')])
                .map((d) => {
                  const ds = summarize(a.events.filter((e) => (e.dir || '未标注') === d));
                  return tr([esc(d), t.dirGoals?.[d] || '—', ds.ship, ds.held, ds.post]);
                })
                .join(''),
            )
          : ''
      }
      <h3>商品资料与合作要求</h3><dl>${codes
        .filter(([, v]) => v)
        .map(([l, v]) => `<dt>${l}</dt><dd>${esc(v)}</dd>`)
        .join('')}
      ${(t.refs || [t.ref])
        .filter(Boolean)
        .map((r, i) => `<dt>参考案例 ${i + 1}</dt><dd>${href(r, '查看案例')}</dd>`)
        .join('')}</dl>
      ${
        t.shops?.length
          ? '<h3>店铺与佣金</h3>' +
            table(
              ['店铺', '自然流', '投流', '团链接'],
              t.shops
                .map((r) =>
                  tr([
                    esc(r.shop),
                    r.natural == null || r.natural === '' ? '—' : esc(r.natural) + '%',
                    r.paid == null || r.paid === '' ? '—' : esc(r.paid) + '%',
                    safeUrl(r.url)
                      ? btn('复制链接', async () => {
                          try {
                            await navigator.clipboard.writeText(r.url);
                            notice('已复制团链接');
                          } catch {
                            notice('请打开链接后手动复制');
                          }
                        }) +
                        '　' +
                        href(r.url, '打开')
                      : '—',
                  ]),
                )
                .join(''),
            )
          : ''
      }
      ${recordTables(a, null, t)}<div class="g-sticky">${t.lane === 'sale' && manager() && month <= current() ? btn('录入销售', () => saleForm(null, { product: t.name, code: t.mall || s?.code || t.code, shop: t.shops?.length === 1 ? t.shops[0].shop : '' })) : ''}${register(t)}${ship(t)}</div>`,
      null,
      '',
      true,
    );
  }

  const totals = (rows) =>
    Object.fromEntries(
      keys.map((k) => [
        k,
        sum(
          rows.map((r) => r.goals),
          k,
        ),
      ]),
    );

  const wide = (d) => {
    d.classList.add('g-large');
    return d;
  };
  const opposite = () => (selling() ? 'seed' : 'sale');
  const thead = () => metrics().map(modeTitle);
  const manualFor = (c) => c.custom?.[lane];
  const manualItems = (data) =>
    dim === 'cat' && !filters.owner ? data.cats.filter((c) => manualFor(c) && okCat(c.name)) : [];
  function manualPanel(data) {
    const list = manualItems(data);
    if (!list.length) return '';
    return (
      '<div class="g-panel"><div class="g-heading"><h2>其他考核指标</h2>' +
      tag('手动更新') +
      '</div>' +
      table(
        ['品类', '指标', '月目标', '已完成', '达成率', '操作'],
        list
          .map((c) => {
            const a = manualFor(c),
              value = plan.manual?.[a.id] || 0;
            return tr([
              esc(c.name),
              esc(a.name),
              fmt(a.goal) + ' ' + esc(a.unit),
              fmt(value),
              progress(value, a.goal, 'ship'),
              manager()
                ? btn('更新完成量', () =>
                    show(
                      c.name + ' · ' + a.name,
                      input(
                        'value',
                        '累计完成量（' + a.unit + '）',
                        value,
                        'type="number" step="0.01" min="0" required',
                      ),
                      (v) =>
                        M.save(month, (p) => {
                          (p.manual ??= {})[a.id] = +v.value;
                        }),
                    ),
                  )
                : '—',
            ]);
          })
          .join(''),
      ) +
      '</div>'
    );
  }
  function setup() {
    const data = groups(),
      list = data.cats.filter((c) => inLane(c, data)),
      admin = manager();
    const headers = ['品类', '业务类型', ...targetHeaders(), '负责商务', '重点品', ...(admin ? ['操作'] : [])];
    let body = '';
    for (const c of list) {
      const items = data.items.filter((t) => t.cat === c.name && relevant(t)),
        open = openKeys.has(c.name),
        ls = visible(categoryLanes(c, data));
      const title = `<button class="g-expand" ${action(() => toggle(c.name))} aria-expanded="${open}">${arrow(open)}${esc(c.name)}</button>`;
      body += tr(
        [
          title,
          badges(ls),
          ...targets(c.goals),
          peopleText(ls, (l) => M.staff(c, l)),
          btn(items.length + ' 款', () => toggle(c.name)),
          ...(admin
            ? [
                '<div class="g-actions">' +
                  btn('设置目标', () => editCategory(c)) +
                  btn('添加商品', () => editItem(null, c.name)) +
                  '</div>',
              ]
            : []),
        ],
        open ? 'gs-expanded' : '',
      );
      if (open)
        body += `<tr class="gs-child"><td colspan="${headers.length}">${items.length ? itemTable(items, data) : '<div class="gs-empty">还没有商品　' + (admin ? btn('添加商品', () => editItem(null, c.name), 'link', 'plus') : '') + '</div>'}</td></tr>`;
    }
    if (list.length)
      body += tr(
        [
          '合计',
          '',
          ...targets(totals(list)),
          '',
          data.items.filter(relevant).length + ' 款',
          ...(admin ? [''] : []),
        ],
        'g-total',
      );
    return `<div class="g-panel gs-setup"><div class="g-heading"><h2>${labelMonth(month)} · 品类目标</h2>${tag(list.length + ' 个品类')}${admin && lane !== 'all' ? btn('导入目标', () => upload('cat'), 'btn', 'up') : ''}<small class="g-end">${admin ? '点击品类查看商品' : '主管和管理员可编辑计划'}</small></div>${table(headers, body, '本月还没有' + (lane === 'all' ? '' : titleOf()) + '品类')}</div>`;
  }
  function businessPicker(selected, allowed = lanes) {
    return choicesGroup(
      '业务类型（可多选）',
      'business',
      allowed.map((l) => labels[l]),
      selected.filter((l) => allowed.includes(l)).map((l) => labels[l]),
    );
  }
  function businesses(form) {
    const selected = new FormData(form).getAll('business');
    return lanes.filter((l) => selected.includes(labels[l]));
  }
  function addCategory() {
    const data = groups();
    const known = unique([
      ...data.cats.map((c) => c.name),
      ...Object.values(M.read()).flatMap((p) => p.live.cats.map((c) => c.name)),
      ...[...live.stock.values()].map((s) => s.category?.split('-').pop()),
    ]);
    show(
      '新增品类',
      grid(
        input('month', '所属月份', month, 'type="month" required') +
          input(
            'name',
            '品类名称',
            '',
            'required maxlength="45" list="gs-categories" placeholder="输入或选择已有品类"',
          ),
      ) +
        '<datalist id="gs-categories">' +
        options(known) +
        '</datalist>' +
        businessPicker(lane === 'all' ? [] : [lane]),
      (v, form) => {
        const name = v.name.trim(),
          ls = businesses(form);
        check(name && ls.length, '请填写品类名称并选择业务类型');
        M.draft(v.month, (d) => {
          let c = d.cats.find((x) => x.name === name);
          if (!c) d.cats.push((c = M.cat(name)));
          else
            check(
              ls.some((l) => !has(c, l, d)),
              '本月已添加该业务，请在品类行设置目标',
            );
          for (const l of ls) (c.active ??= {})[l] = true;
        });
        month = v.month;
        if (lane !== 'all' && !ls.includes(lane)) lane = 'all';
        openKeys.clear();
        return '已添加「' + name + '」，可在品类行设置目标';
      },
      '确定',
    );
  }
  function targetBlock(l, entry, staff, product) {
    const g = entry.goals,
      sale = l === 'sale';
    const number = (k, label) =>
      input(
        k,
        label,
        g[k] || '',
        'type="number" min="' +
          (money(k) ? '0.01' : '1') +
          '" step="' +
          (money(k) ? '0.01' : '1') +
          '" placeholder="选填"',
      );
    const amounts = sale
      ? number('cny', '销售额（元）') +
        number('ordersCount', '订单数（单）') +
        number('salePeople', '合作达人（人）') +
        (g.usd ? number('usd', '跨境销售额（美元）') : '')
      : number('post', '发布数量（篇）');
    return `<fieldset class="gs-block" data-section="${l}"><h3>${labels[l]}目标</h3><div class="gs-numbers">${amounts}</div>${sale && !g.usd ? '<details><summary>跨境销售额</summary>' + number('usd', '销售额（美元）') + '</details>' : ''}
    ${staffPicker(l, staff, product)}
    ${
      product
        ? '<details><summary>合作状态' +
          (sale ? '' : '与发布日') +
          '</summary>' +
          grid(
            select(
              l + 'Status',
              '合作状态',
              statuses,
              entry[sale ? 'trade' : 'seed']?.status || entry.status || statuses[0],
            ) +
              (sale
                ? ''
                : input(
                    'due',
                    '约定发布日（选填）',
                    entry.due,
                    'type="date" min="' + month + '-01" max="' + M.last(month) + '"',
                  )),
          ) +
          '</details>'
        : ''
    }</fieldset>`;
  }
  function choiceRow(key, value, checked = false) {
    return `<label><input type="checkbox" name="${key}" value="${esc(value)}" ${checked ? 'checked' : ''}>${esc(value)}</label>`;
  }
  function searchPicker(key, list, selected = [], label) {
    const custom = key === 'audience';
    return `<div class="gs-picker" data-pick="${key}">
      <div class="gs-control"><span class="gs-chips"></span>
        <input type="text" aria-label="${label}" aria-expanded="false" maxlength="40" autocomplete="off" placeholder="${custom ? '搜索或新增达人类型' : '搜索姓名添加商务'}">
        <button type="button" data-expand aria-label="展开${label}">${icon('right')}</button>
      </div>
      <div class="gs-menu" hidden>
        <div class="gs-options">${unique([...list, ...selected])
          .map((n) => choiceRow(key, n, selected.includes(n)))
          .join('')}</div>
        <small hidden>未找到匹配的商务</small>
        ${custom ? '<button class="g-link" type="button" data-add hidden></button>' : ''}
      </div>
    </div>`;
  }
  function bindPicker(root) {
    const key = root.dataset.pick,
      box = root.querySelector('.gs-control'),
      chips = box.querySelector('.gs-chips'),
      search = box.querySelector('input'),
      menu = root.querySelector('.gs-menu'),
      options = menu.querySelector('.gs-options'),
      add = menu.querySelector('[data-add]'),
      empty = menu.querySelector('small');
    const inputs = () => [...options.querySelectorAll('input')];
    function render() {
      const q = search.value.trim().toLowerCase(),
        all = inputs(),
        checked = all.filter((i) => i.checked);
      chips.innerHTML = checked
        .map(
          (i, j) =>
            `<button type="button" data-chip="${j}" aria-label="移除${esc(i.value)}">${esc(i.value)} ×</button>`,
        )
        .join('');
      for (const i of all) i.parentElement.hidden = !i.value.toLowerCase().includes(q);
      empty.hidden = !!add || all.some((i) => !i.parentElement.hidden);
      if (add) {
        add.hidden = !q || all.some((i) => i.value.toLowerCase() === q);
        add.textContent = '＋ 新增「' + search.value.trim() + '」';
      }
      if (menu.hidden) return;
      const section = root.closest('section').getBoundingClientRect(),
        r = box.getBoundingClientRect();
      const below = section.bottom - r.bottom,
        above = r.top - section.top;
      const up = below < 210 && above > below;
      menu.classList.toggle('gs-up', up);
      menu.style.maxHeight = Math.max(90, Math.min(230, (up ? above : below) - 10)) + 'px';
    }
    function toggle(open) {
      menu.hidden = !open;
      search.setAttribute('aria-expanded', String(open));
      search.value = '';
      render();
      if (open) {
        menu.scrollTop = 0;
        search.focus();
      }
    }
    box.onclick = (e) => {
      const chip = e.target.closest('[data-chip]');
      if (chip)
        inputs()
          .filter((i) => i.checked)
          [+chip.dataset.chip].click();
      else if (e.target.closest('[data-expand]')) toggle(menu.hidden);
      else if (menu.hidden) toggle(true);
      else search.focus();
    };
    search.onfocus = () => {
      if (menu.hidden) toggle(true);
    };
    search.oninput = () => {
      menu.hidden = false;
      search.setAttribute('aria-expanded', 'true');
      menu.scrollTop = 0;
      render();
    };
    options.onchange = (e) => {
      search.value = '';
      render();
      if (!add && e.target.checked) toggle(false);
    };
    if (add)
      add.onclick = () => {
        const value = search.value.trim();
        if (!value || add.hidden) return;
        options.insertAdjacentHTML('afterbegin', choiceRow(key, value));
        options.querySelector('input').click();
        menu.scrollTop = 0;
        search.focus();
      };
    root.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape' && !menu.hidden) {
        e.preventDefault();
        toggle(false);
      }
      if (e.target !== search) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (menu.hidden) toggle(true);
        options.querySelector('label:not([hidden]) input')?.focus();
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const match = inputs().find((i) => !i.parentElement.hidden && !i.checked);
        if (add && !add.hidden) add.click();
        else if (match) match.click();
      }
    };
    const dismiss = (e) => {
      if (!menu.hidden && !root.contains(e.target)) toggle(false);
    };
    root.closest('dialog').addEventListener('pointerdown', dismiss);
    root.closest('dialog').addEventListener('focusin', dismiss);
    render();
  }
  function staffPicker(l, selected, product) {
    return `<div class="gs-staff"><b>负责商务</b>${searchPicker(l + 'Staff', names(), selected, labels[l] + '负责商务')}${product ? '<small data-inherit></small>' : ''}</div>`;
  }
  function bindPlan(d, parent) {
    const f = d.querySelector('form');
    f.querySelectorAll('[data-pick]').forEach(bindPicker);
    const sync = () => {
      const ls = businesses(f);
      for (const block of f.querySelectorAll('[data-section]')) {
        const l = block.dataset.section;
        block.hidden = block.disabled = !ls.includes(l);
        if (!parent) continue;
        const hint = block.querySelector('[data-inherit]');
        hint.hidden = !!block.querySelector('[data-pick] input:checked');
        hint.textContent = '跟随品类 · ' + (M.staff(parent(), l).join('、') || '暂未指定');
      }
    };
    f.addEventListener('change', sync);
    sync();
    return sync;
  }
  function readPlan(form, prev) {
    const fd = new FormData(form),
      ls = businesses(form),
      goals = {},
      staff = {},
      active = {};
    check(ls.length, '请至少选择一种业务类型');
    for (const l of lanes) {
      active[l] = ls.includes(l);
      staff[l] = active[l] ? fd.getAll(l + 'Staff') : [];
      if (active[l])
        for (const k of M.lanes[l]) {
          const v = k === 'ship' ? prev.goals.ship : fd.get(k);
          if (v) goals[k] = +v;
        }
    }
    return { active, goals, staff, ls };
  }
  function editCategory(c) {
    const data = groups();
    const d = show(
      labelMonth(month) + ' · ' + c.name,
      businessPicker(categoryLanes(c, data)) +
        lanes.map((l) => targetBlock(l, c, M.staff(c, l), false)).join('') +
        '<div class="gs-foot">' +
        btn('移除本月品类', () => removeCategory(c), 'red') +
        '</div>',
      (v, form) => {
        const { active, goals, staff } = readPlan(form, c);
        M.draft(month, (next) => {
          for (const l of lanes)
            check(
              active[l] || !next.items.some((p) => p.cat === c.name && M.hasLane(p, l)),
              '请先调整此品类下的' + labels[l] + '商品',
            );
          Object.assign(
            next.cats.find((a) => a.name === c.name),
            { goals, staff, active, alloc: [] },
          );
        });
        if (lane !== 'all' && !active[lane]) lane = 'all';
        return '已保存品类目标，发布后生效';
      },
      '确定',
    );
    bindPlan(d);
  }
  function removeCategory(c) {
    show(
      '移除品类',
      note('确定移除本月「' + c.name + '」及其目标？'),
      () => {
        M.draft(month, (d) => {
          check(!d.items.some((p) => p.cat === c.name), '请先移除品类下的商品');
          d.cats = d.cats.filter((a) => a.name !== c.name);
        });
      },
      '确认移除',
    );
  }
  function remove(t) {
    show(
      '移除本月重点品',
      note(
        '将「' +
          t.name +
          '」从本月' +
          lanes
            .filter((l) => M.hasLane(t, l))
            .map((l) => labels[l])
            .join('和') +
          '计划移除，保留库存和业务记录。',
      ),
      () => {
        check(
          !M.compute(month).items.find((p) => p.id === t.id)?.stats.events.length,
          '商品已有业务记录，请保留本月计划',
        );
        M.draft(month, (d) => {
          d.items = d.items.filter((p) => p.id !== t.id);
        });
      },
      '确定',
    );
  }
  function copyLast() {
    const from = offset(month, -1);
    if (!M.get(from).live.cats.length) return notice('上月没有已发布的目标');
    show(
      '复制上月目标',
      note('复制品类、商务、重点品及合作要求，替换当前待发布计划。已完成数和销售数据不复制。'),
      () => {
        M.copy(month, from);
        openKeys.clear();
        return '核对后请发布';
      },
      '复制到本月',
    );
  }
  function discard() {
    show(
      '放弃修改',
      note('放弃全部未发布的调整，已发布数据保持不变。'),
      () => M.save(month, (p) => (p.draft = null)),
      '放弃修改',
    );
  }
  function publish() {
    show(
      '发布目标 · ' + labelMonth(month),
      note(groups().cats.length + ' 个品类，' + groups().items.length + ' 款重点品。种草与带货计划将同时生效。') +
        input(
          'reason',
          '发布说明',
          live.cats.length ? '更新月度目标' : '月初计划',
          'required maxlength="100" placeholder="填写调整原因"',
        ),
      (v) => {
        M.publish(month, v.reason.trim());
        tab = 'board';
        dim = 'cat';
        filters = {};
        openKeys.clear();
        return '目标已发布';
      },
      '确认发布',
    );
  }
  const choicesGroup = (label, key, list, chosen = []) =>
    fieldBox(
      label,
      `<div class="g-pills">${unique([...list, ...chosen])
        .map(
          (x) =>
            `<label><input type="checkbox" name="${key}" value="${esc(x)}" ${chosen.includes(x) ? 'checked' : ''}><span>${esc(x)}</span></label>`,
        )
        .join('')}</div>`,
    );
  function fieldBox(label, html, cls = 'g-wide') {
    return `<div class="${cls} g-stack"><b>${esc(label)}</b>${html}</div>`;
  }
  function editItem(original, category) {
    const data = groups(),
      base = data.items.find((p) => p.id === original?.id);
    if (!data.cats.length || (original && !base))
      return show(
        '添加商品',
        note(original ? '商品已从本月计划移除。' : '请先新增品类。') +
          btn(
            '前往目标设置',
            () => {
              close();
              setTab('setup');
            },
            'btn',
          ),
      );
    const p = base || {
      name: '',
      cat: category || data.cats.find((c) => inLane(c, data))?.name || data.cats[0].name,
      forms: [],
      goals: {},
      dirs: [],
      owners: [],
    };
    const parent0 = data.cats.find((c) => c.name === p.cat);
    const allowed = categoryLanes(parent0, data);
    const selected = base ? lanes.filter((l) => M.hasLane(p, l)) : visible(allowed);
    const stocks = [...live.stock.values()],
      sku = live.stock.get(p.stock);
    const date = (k, n, v) =>
      input(k, n, v, 'type="date" required min="' + month + '-01" max="' + M.last(month) + '"');
    const history = [...data.items, ...Object.values(M.read()).flatMap((m) => m.live.items)];
    const audience = unique([
      ...history.flatMap((t) => t.audience || []),
      '泛好物分享',
      '穿搭',
      '开箱',
      '剧情',
      '美食',
      '家居',
      ...S.getCreatorPoolList().flatMap((t) => t.tags || []),
    ]);
    const html =
      '<h2>商品资料</h2>' +
      grid(
        select(
          'cat',
          '所属品类',
          data.cats.map((c) => c.name),
          p.cat,
        ) +
          fieldBox(
            '69 码',
            `<input name="barcode" value="${esc(sku?.barcode69 || p.barcode)}" type="search" inputmode="numeric" autocomplete="off" aria-label="69 码" placeholder="输入 69 码搜索商品图片"><div class="gs-menu" data-results hidden></div><small data-match role="status" hidden></small>`,
            'gs-lookup',
          ) +
          input('name', '商品名称', p.name, 'required maxlength="100" placeholder="填写商品名称"', true) +
          input('code', '商品编码', sku?.code || p.code, 'placeholder="SKU 编码"') +
          input('price', '商品价格（元）', p.price, 'type="number" min="0" step="0.01" placeholder="选填"') +
          fieldBox(
            '商品图片',
            `<div class="g-image-input">${thumb(p)}<button type="button" data-photo>上传图片</button><input hidden type="file" accept="image/*"><input name="image" value="${safeUrl(p.image)}" placeholder="粘贴图片或图片地址"><button type="button" data-clear>清除</button></div>`,
          ),
      ) +
      businessPicker(selected.length ? selected : allowed) +
      lanes.map((l) => targetBlock(l, p, M.view(p, data.cats, l).own, true)).join('') +
      '<div data-mall>' +
      input('mall', '商城商品 ID（选填）', p.mall, 'placeholder="用于匹配带货销售数据"') +
      '</div>' +
      '<h3>推广要求</h3>' +
      grid(
        date('start', '开始时间', p.start || p.seed?.start || p.trade?.start || month + '-01') +
          date('end', '结束时间', p.end || p.seed?.end || p.trade?.end || M.last(month)) +
          fieldBox('达人类型', searchPicker('audience', audience, p.audience, '达人类型')) +
          input('tags', '必带话题', p.tags, 'placeholder="输入话题，多个用空格分隔"', true) +
          field(
            '备注',
            `<textarea name="memo" rows="2" placeholder="其他推广要求">${esc(p.memo || unique([p.seed?.memo, p.trade?.memo]).join('；'))}</textarea>`,
            true,
          ),
      );
    const d = show(
      (base ? '编辑商品' : '添加商品') + ' · ' + labelMonth(month),
      html,
      (v, form) => {
        const { active, goals, staff, ls } = readPlan(form, p),
          fd = new FormData(form);
        const name = v.name.trim(),
          image = v.image.trim() || uploaded;
        check(name, '请填写商品名称');
        check(!image || photo(image), '请检查图片地址');
        check(v.start <= v.end, '结束时间不能早于开始时间');
        const stock = live.stock.get(stockId);
        const entry = {
          ...p,
          id: p.id || M.id(),
          name,
          cat: v.cat,
          price: v.price,
          stock: stockId,
          imageAssetId: image ? '' : imageAssetId,
          imageCleared: !image && !imageAssetId && imageCleared,
          code: v.code.trim(),
          barcode: v.barcode.trim(),
          spec: stock?.spec || '',
          mall: v.mall.trim(),
          image,
          goals,
          staff,
          forms: ls.flatMap((l) => {
            const existing = M.view(p, data.cats, l).forms;
            return existing.length
              ? existing
              : formats.filter((f) => f.startsWith(labels[l]) && !(p.noLive && f.includes('直播')));
          }),
          audience: fd.getAll('audience'),
          tags: v.tags.trim(),
          memo: v.memo.trim(),
          start: v.start,
          end: v.end,
        };
        entry.due = v.due || '';
        check(!entry.due || (entry.due >= entry.start && entry.due <= entry.end), '约定发布日应在推广周期内');
        for (const l of lanes) {
          const k = l === 'seed' ? 'seed' : 'trade';
          const status = v[l + 'Status'] || statuses[0];
          entry[k] = { ...p[k], status, start: v.start, end: v.end, memo: entry.memo };
          if (!active[l] || status !== (p[k]?.status || p.status)) delete entry[k].stopReason;
        }
        entry.status = ls.length === 1 ? v[ls[0] + 'Status'] : statuses[0];
        if (!active.seed || goals.post !== p.goals.post) entry.dirGoals = {};
        M.draft(month, (next) => {
          const c = next.cats.find((c) => c.name === entry.cat);
          for (const l of ls) check(has(c, l, next), '请先在品类中开启' + labels[l]);
          if (base) next.items[next.items.findIndex((x) => x.id === p.id)] = entry;
          else next.items.push(entry);
        });
        tab = 'setup';
        filters = {};
        openKeys = new Set([entry.cat]);
        if (lane !== 'all' && !active[lane]) lane = 'all';
        return '已保存商品，发布后生效';
      },
      '确定',
    );
    const form = d.querySelector('form'),
      f = form.elements;
    const parent = () => data.cats.find((c) => c.name === f.cat.value);
    const sync = bindPlan(d, parent);
    function updateBusiness() {
      const allowed = categoryLanes(parent(), data).map((l) => labels[l]);
      const controls = [...form.querySelectorAll('[name=business]')];
      for (const n of controls) {
        n.disabled = !allowed.includes(n.value);
        n.closest('label').hidden = n.disabled;
        if (n.disabled) n.checked = false;
      }
      if (!controls.some((n) => n.checked)) controls.filter((n) => !n.disabled).forEach((n) => (n.checked = true));
      sync();
      form.querySelector('[data-mall]').hidden = !businesses(form).includes('sale');
    }
    f.cat.onchange = updateBusiness;
    form.addEventListener('change', (e) => {
      if (e.target.name === 'business')
        form.querySelector('[data-mall]').hidden = !businesses(form).includes('sale');
    });
    updateBusiness();
    let imageCleared = !!p.imageCleared,
      stockId = p.stock || '',
      imageAssetId = p.imageAssetId || '',
      uploaded = p.image?.startsWith('data:') ? p.image : '';
    const file = d.querySelector('[type=file]'),
      imageBox = file.parentElement;
    const preview = () =>
      (imageBox.firstElementChild.outerHTML = thumb({ image: f.image.value || uploaded, imageAssetId }));
    const result = d.querySelector('[data-results]'),
      matchHint = d.querySelector('[data-match]');
    const images = publicImages();
    const catalog = M.barcodeCatalog(stocks, history, images);
    const originalMatch = catalog.get(f.barcode.value)?.find((x) => !stockId || x.stock === stockId);
    let automaticImage = !!imageAssetId,
      automaticName = f.name.value === originalMatch?.name;
    if (!p.image && !imageAssetId && originalMatch?.imageAssetId && !p.imageCleared) {
      imageAssetId = originalMatch.imageAssetId;
      automaticImage = true;
      preview();
    }
    function findGoods(choice) {
      const q = f.barcode.value.normalize('NFKC').replace(/\s/g, '');
      f.barcode.value = q;
      imageCleared = false;
      const exact = catalog.get(q);
      const product = choice || (exact?.length === 1 ? exact[0] : null);
      const matches = exact || [...catalog.values()].flat().filter((x) => x.barcode.startsWith(q));
      result.hidden = !q || !!product || !matches.length;
      result.replaceChildren();
      if (!result.hidden) {
        for (const item of matches.slice(0, 30)) {
          const option = document.createElement('button');
          option.type = 'button';
          option.innerHTML =
            thumb(item) +
            sub(item.name || item.barcode, [item.barcode, item.spec, item.warehouse].filter(Boolean).join(' · '));
          option.onclick = () => {
            f.barcode.value = item.barcode;
            findGoods(item);
          };
          result.appendChild(option);
        }
      }
      stockId = product?.stock || '';
      if (f.code.readOnly || stockId) f.code.value = product?.code || '';
      f.code.readOnly = !!stockId && !!product.code;
      if (!f.name.value || automaticName) {
        f.name.value = product?.name || '';
        automaticName = !!product?.name;
      }
      if (automaticImage) {
        f.image.value = uploaded = imageAssetId = '';
        automaticImage = false;
      }
      const found = product && (product.imageAssetId || product.image);
      const manual = f.image.value || uploaded;
      if (found && !manual) {
        imageAssetId = product.imageAssetId || '';
        if (product.image?.startsWith('data:')) uploaded = product.image;
        else f.image.value = product.image || '';
        automaticImage = true;
      }
      preview();
      matchHint.hidden = !q || (!exact && q.length < 13);
      matchHint.textContent =
        exact && !product
          ? '请选择对应商品'
          : found
            ? manual
              ? '已保留手动图片'
              : '已匹配商品图片'
            : stockId
              ? '已匹配库存，暂无图片'
              : '未找到图片，可手动上传';
    }
    f.code.readOnly = !!sku?.code;
    f.name.oninput = () => (automaticName = false);
    f.barcode.oninput = () => findGoods();
    f.barcode.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!result.hidden && result.children.length === 1) result.firstElementChild.click();
      } else if (e.key === 'Escape' && !result.hidden) {
        e.preventDefault();
        result.hidden = true;
      }
    };
    const hideResults = (e) => {
      if (!e.target.closest('.gs-lookup')) result.hidden = true;
    };
    d.addEventListener('pointerdown', hideResults);
    d.addEventListener('focusin', hideResults);
    imageBox.querySelector('[data-photo]').onclick = () => file.click();
    function manualImage() {
      automaticImage = false;
      imageAssetId = '';
      imageCleared = !f.image.value && !uploaded;
      matchHint.hidden = true;
      preview();
    }
    imageBox.querySelector('[data-clear]').onclick = () => {
      f.image.value = uploaded = file.value = '';
      manualImage();
    };
    f.image.oninput = () => {
      uploaded = '';
      manualImage();
    };
    async function pasteImage(blob) {
      if (!blob) return;
      const submit = d.querySelector('[type=submit]');
      submit.disabled = true;
      try {
        const bitmap = await createImageBitmap(blob),
          scale = Math.min(1, 360 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, bitmap.width * scale);
        canvas.height = Math.max(1, bitmap.height * scale);
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        uploaded = canvas.toDataURL('image/webp', 0.8);
        f.image.value = '';
        manualImage();
      } catch {
        d.querySelector('[role=alert]').textContent = '图片无法读取，请更换图片';
      } finally {
        submit.disabled = false;
      }
    }
    file.onchange = () => pasteImage(file.files[0]);
    d.onpaste = (e) => {
      const img = [...e.clipboardData.files].find((x) => x.type.startsWith('image/'));
      if (img) {
        e.preventDefault();
        pasteImage(img);
      }
    };
  }
  const saleHead = [
    '日期',
    '店铺',
    '商品ID',
    '达人UID',
    '成交订单数',
    '支付GMV',
    '退款金额',
    '币种',
    '品类 / 渠道',
    '负责商务',
  ];
  const productHead = () => [
    '品类 / 渠道',
    '商品名称',
    'SKU编码',
    '仓库',
    '商城商品ID',
    '内容形式',
    '负责商务',
    ...thead(),
    '内容方向',
    '合作状态',
    '必带话题',
    '补充说明',
  ];
  function excel(title, rows) {
    const book = XLSX.utils.book_new(),
      sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols'] = rows[0].map(() => ({ wch: 22 }));
    XLSX.utils.book_append_sheet(book, sheet, '月度数据');
    XLSX.writeFile(book, title + '-' + month + '.xlsx');
  }
  function salesTable(events, editable = false) {
    return table(
      [
        '日期 / 店铺',
        '商品 ID / 达人 UID',
        '品类 / 商务',
        '订单数',
        '支付 / 退款',
        '净 GMV',
        ...(editable ? ['操作'] : []),
      ],
      events
        .map((e) => {
          const r = e.raw,
            k = r.currency.toLowerCase();
          return tr([
            sub(r.date, r.shop),
            sub(r.code, r.uid || '—'),
            sub(e.cat, e.owner || (r.demo ? '团队共享' : '待匹配')),
            r.count ?? '—',
            sub(stat(k, r.paid), '退 ' + fmt(r.refund)),
            stat(k, e[k]),
            ...(editable ? [r.demo ? tag('演示') : btn(e.unmatched ? '匹配' : '调整', () => saleForm(e))] : []),
          ]);
        })
        .join(''),
      '暂无销售数据',
    );
  }
  function salesList(pending = false) {
    const rows = live.events.filter((e) => e.kind === 'sale' && (!pending || e.unmatched));
    wide(
      show(
        '销售明细 · ' + labelMonth(month),
        `<div class="g-heading">${seg(
          [
            ['all', '全部销售'],
            ['pending', '待匹配 ' + live.unmatched.length],
          ],
          pending ? 'pending' : 'all',
          (k) => salesList(k === 'pending'),
        )}<div class="g-end">${btn('手动录入', () => saleForm(), 'btn', 'plus')}${btn('导入销售数据', () => upload('sale'), 'primary', 'up')}</div></div>` +
          note('同日、同店、同商品、同达人和同币种只保留最新金额。缺少商务时，可在待匹配中补全。') +
          salesTable(rows, true),
      ),
    );
  }
  function legacyPrompt() {
    return plan.sales.some((r) => r.legacy && !r.demo)
      ? '<label class="g-legacy"><input type="checkbox" name="replaceLegacy"> 用本次明细替换旧版月度汇总（不勾选将保留汇总，请避免重复统计）</label>'
      : '';
  }
  function recordSale(row) {
    if (!manager()) return;
    month = current();
    lane = 'sale';
    tab = 'board';
    dim = 'cat';
    filters = {};
    openKeys.clear();
    window.__crmSwitchExtView('goals');
    const p = plan.live.items.find((t) => M.matchId(t, row.goalId) || (t.mall && t.mall === row.mallProductId));
    saleForm(null, {
      uid: row.creatorUid,
      code: row.mallProductId || p?.mall || p?.code || live.stock.get(p?.stock)?.code,
      shop: p?.shops?.length === 1 ? p.shops[0].shop : '',
      creator: row.creatorName,
      product: p?.name || row.productShortName,
    });
  }
  function saleForm(e, preset = {}) {
    const r = e?.raw || preset,
      lock = e ? 'readonly required' : 'required';
    let d;
    d = show(
      e ? '调整销售归属' : ['录入销售数据', preset.creator, preset.product].filter(Boolean).join(' · '),
      grid(
        input(
          'date',
          '日期',
          r.date || [M.last(month), S.todayIso()].sort()[0],
          `type="date" min="${month}-01" max="${[M.last(month), S.todayIso()].sort()[0]}" ${lock}`,
        ) +
          input('shop', '店铺', r.shop, lock) +
          input('code', '商城商品 ID / SKU', r.code, lock) +
          input('uid', '达人 UID', r.uid, e ? 'readonly' : '') +
          select('currency', '币种', e ? [r.currency] : ['CNY', 'USD'], r.currency) +
          input('count', '成交订单数', r.count || 0, 'type="number" min="0" required') +
          input('paid', '支付 GMV', r.paid, 'required type="number" min="0" step=".01"') +
          input('refund', '退款金额', r.refund || 0, 'required type="number" min="0" step=".01"') +
          field(
            '品类 / 渠道',
            `<select name="cat">${options([['', '自动匹配'], ...live.cats.map((c) => c.name)], e?.cat)}</select>`,
          ) +
          field('负责商务', `<select name="owner">${options([['', '自动匹配'], ...names()], e?.owner)}</select>`),
      ) +
        note('按日期、店铺、商品、达人和币种覆盖当日数据。首次录入会替换该月演示销售数据。') +
        legacyPrompt(),
      (v) => {
        const replaceLegacy = !!v.replaceLegacy;
        delete v.replaceLegacy;
        const row = {
          ...v,
          code: v.code.trim(),
          shop: v.shop.trim(),
          uid: v.uid.trim(),
          count: +v.count,
          paid: +v.paid,
          refund: +v.refund,
        };
        const matched = M.compute(month, { ...plan, sales: [row] }).events.find((a) => a.kind === 'sale');
        check(!row.cat || row.cat === matched.cat, '商品已关联 ' + matched.cat + '，请选择对应品类');
        M.setSales(month, [row], true, replaceLegacy);
        return '销售数据已更新';
      },
      '保存销售数据',
    );
  }
  function upload(kind) {
    const sales = kind === 'sale',
      product = kind === 'product';
    const title = sales ? '销售数据' : product ? titleOf() + '重点品' : titleOf() + '品类目标',
      header = sales ? saleHead : product ? productHead() : ['名称', '类型', ...thead()];
    const template = () =>
      excel(title + '模板', [
        header,
        ...(kind === 'cat'
          ? groups()
              .cats.filter((c) => inLane(c, groups()))
              .map((c) => [c.name, c.kind, ...metrics().map((k) => c.goals[k] || '')])
          : []),
      ]);
    let payload;
    const help = sales
      ? '日期按 YYYY-MM-DD 填写，币种为 CNY 或 USD。商品 ID 和达人 UID 使用文本格式。最后两列可留空，按商品和合作记录匹配。相同明细覆盖更新，首次导入会清除该月演示销售数据。'
      : product
        ? '按名称匹配已设置的品类。SKU 编码和仓库同时填写或留空。多项内容形式、方向或商务用顿号分隔。'
        : '类型填品类或渠道。按名称更新目标，未提供的行保留。';
    const d = wide(
      show(
        '导入' + title + ' · ' + labelMonth(month),
        note(help) +
          (sales ? legacyPrompt() : '') +
          `<div class="g-heading">${btn('下载 Excel 模板', template, 'btn')}<input type="file" required accept=".xlsx,.xls,.csv"></div><div class="g-preview"></div>`,
        () => {
          check(payload, '请先选择并核对文件');
          if (sales) M.setSales(month, payload, true, !!d.querySelector('[name=replaceLegacy]')?.checked);
          else {
            M.draft(month, (data) => Object.assign(data, payload));
            tab = 'setup';
            openKeys.clear();
          }
          return sales ? '销售数据已更新' : '数据已存入待发布计划';
        },
        sales ? '确认导入' : '导入待发布计划',
      ),
    );
    const file = d.querySelector('[type=file]'),
      preview = d.querySelector('.g-preview'),
      submit = d.querySelector('[type=submit]');
    submit.disabled = true;
    file.onchange = async () => {
      const f = file.files[0];
      submit.disabled = true;
      payload = null;
      preview.textContent = '';
      if (!f) return;
      try {
        check(f.size < 5000000, '请选择小于 5 MB 的文件');
        const book = XLSX.read(await f.arrayBuffer(), {
          type: 'array',
          codepage: 65001,
          raw: true,
          cellDates: true,
        });
        if (f !== file.files[0]) return;
        const [h, ...rows] = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
          header: 1,
          blankrows: false,
          defval: '',
        });
        check(
          h && header.slice(0, sales ? 8 : header.length).every((n, i) => n === h[i]),
          '列名不匹配，请使用下载的模板',
        );
        check(rows.length && rows.length <= 1000, '每次请导入 1 至 1000 行');
        const next = structuredClone(groups()),
          seen = new Set(),
          salesRows = [];
        rows.forEach((raw, i) => {
          const r = header.map((_, j) =>
              raw[j] instanceof Date ? raw[j].toLocaleDateString('sv-SE') : String(raw[j] ?? '').trim(),
            ),
            err = '第 ' + (i + 2) + ' 行';
          const goals = (from) =>
            Object.fromEntries(metrics().flatMap((k, j) => (r[from + j] ? [[k, +r[from + j]]] : [])));
          if (sales) {
            const [date, shop, code, uid, count, paid, refund, currency, cat, owner] = r;
            check(
              [2, 3].every((j) => typeof raw[j] !== 'number' || Number.isSafeInteger(raw[j])),
              err + ' ID 过长，请使用文本格式',
            );
            check(
              count &&
                paid &&
                (!cat || next.cats.some((c) => c.name === cat)) &&
                (!owner || names().includes(owner)),
              err + ' 请核对订单数、支付金额、品类和商务',
            );
            seen.add(M.salesKey({ date, shop, code, uid, currency }));
            salesRows.push({
              date,
              shop,
              code,
              uid,
              count: +count,
              paid: +paid,
              refund: +refund,
              currency,
              cat,
              owner,
            });
          } else if (product) {
            const [cat, name, code, warehouse, mall, form, owners] = r;
            const s = code && [...live.stock.values()].find((x) => x.code === code && x.warehouse === warehouse);
            const forms = split(form),
              status = r[8 + metrics().length] || statuses[0];
            check(
              (s || (!code && !warehouse)) &&
                forms.length &&
                forms.every((f) => formats.includes(f) && f.startsWith(titleOf())) &&
                statuses.includes(status) &&
                split(owners).every((n) => names().includes(n)),
              err + ' 请检查 SKU、仓库、内容形式、商务和状态',
            );
            const a = next.cats.find((c) => c.name === cat);
            check(a, err + ' 请先创建该品类');
            (a.active ??= {})[lane] = true;
            const sibling = next.items.find((p) => (s && p.stock === s.id) || (mall && p.mall === mall));
            if (sibling) {
              check(
                !relevant(sibling) &&
                  sibling.cat === cat &&
                  (!s || !sibling.stock || sibling.stock === s.id) &&
                  (!mall || !sibling.mall || mall === sibling.mall),
                err + ' 商品已存在或资料冲突',
              );
              sibling.forms.push(...forms);
              Object.assign(sibling.goals, goals(7));
              (sibling.staff ??= {})[lane] = split(owners);
              sibling[selling() ? 'trade' : 'seed'] = { status, memo: r[10 + metrics().length] };
              sibling.mall ||= mall;
              sibling.stock ||= s?.id || '';
              if (!selling())
                Object.assign(sibling, { dirs: split(r[7 + metrics().length]), tags: r[9 + metrics().length] });
              return;
            }
            next.items.push({
              id: M.id(),
              stock: s?.id || '',
              cat,
              name,
              mall,
              forms,
              owners: split(owners),
              goals: goals(7),
              dirs: split(r[7 + metrics().length]),
              status,
              tags: r[9 + metrics().length],
              memo: r[10 + metrics().length],
              shops: [],
            });
          } else {
            const [name, kind] = r;
            check(['品类', '渠道'].includes(kind) && !seen.has(name), err + ' 类型无效或名称重复');
            seen.add(name);
            const c = next.cats.find((c) => c.name === name);
            if (c) {
              Object.assign(c, { kind, goals: { ...M.pickGoals(c.goals, opposite()), ...goals(2) } });
              (c.active ??= {})[lane] = true;
            } else next.cats.push({ ...M.cat(name, goals(2), kind), active: { [lane]: true } });
          }
        });
        let info = '';
        if (sales) {
          const a = M.salesPreview(month, salesRows, plan.sales, true);
          const s = M.compute(month, { ...plan, sales: a.sales.filter((r) => seen.has(M.salesKey(r))) });
          for (const e of s.events.filter((e) => e.kind === 'sale'))
            check(!e.raw.cat || e.raw.cat === e.cat, '商品 ' + e.raw.code + ' 已关联 ' + e.cat + '，请核对品类');
          info = '，覆盖 ' + a.replaced + ' 条，待匹配 ' + s.unmatched.length + ' 条';
          payload = salesRows;
        } else {
          M.validate(next, month);
          payload = next;
        }
        preview.innerHTML =
          note('识别 ' + rows.length + ' 行' + info + '，预览前 5 行') +
          table(
            header,
            rows
              .slice(0, 5)
              .map((r) => tr(r.map(esc)))
              .join(''),
          );
        submit.disabled = false;
      } catch (err) {
        preview.textContent = err.message;
      }
    };
  }

  function bindItem(row, it, people, slot) {
    const context = row.closest('.uid-apply,#crmOpsSampleBody'),
      sender = row.querySelector('[data-person=sender]');
    const data = M.compute(current());
    function sync() {
      const product = data.items.find((p) => p.stock && p.stock === it.stockId);
      const type = context?.querySelector('[name=contentType]')?.value || '种草-视频';
      const c = product
        ? data.cats.find((c) => c.name === product.cat)
        : data.cats.find((c) => it.category === c.name || it.category?.endsWith('-' + c.name));
      const seed = M.seeded(type),
        sale = type.includes('带货');
      if ((product && !M.matchId(product, it.goalId)) || (!product && it.goalId))
        Object.assign(it, {
          goalId: '',
          goalDir: '',
          goalMonth: '',
          goalOwner: '',
          goalSaleOwner: '',
          goalDue: '',
        });
      it.goalType = type;
      slot.innerHTML = '';
      slot.hidden = !product && !c;
      if (slot.hidden) {
        it.goalOwner = '';
        it.goalSaleOwner = '';
        return;
      }
      const t = product && M.view(product, data.cats, seed ? 'seed' : 'sale');
      const owner = sender?.value.trim() || user();
      const pick = (k, label, opts) => {
        if (!opts.length) opts = [owner];
        if (!opts.includes(it[k])) it[k] = opts.includes(owner) ? owner : opts[0];
        return `<label>${label} <select required data-assign="${k}" aria-label="${label}">${options(opts, it[k])}</select></label>`;
      };
      const team = (l) => (product ? M.view(product, data.cats, l).owners : M.staff(c, l));
      it.goalId = t?.id || '';
      it.goalMonth = current();
      it.goalDue = seed ? t?.due || '' : '';
      if (!seed) it.goalDir = '';
      const reason = product ? M.blocked(product, type) : '';
      const info = t
        ? [
            seed ? '已寄 ' + t.stats.ship + ' 单' : '',
            seed && t.goals.post ? '发布 ' + t.stats.post + ' / ' + t.goals.post + ' 篇' : '',
            seed && remain(t),
            t.cap != null ? '限额剩余 ' + t.cap + ' 单' : '',
            t.due ? '约定发布 ' + t.due : '',
            t.restrictions,
            t.requirements,
            t.tags,
          ]
        : [];
      slot.innerHTML = `<b>${esc(c?.name || product.cat)}${t ? ' · 本月重点品' : ''}</b>${seed ? pick('goalOwner', '种草商务', team('seed')) : ''}${sale ? pick('goalSaleOwner', '带货商务', team('sale')) : ''}${seed && t?.dirs.length ? pick('goalDir', '创作方向', t.dirs) : ''}
      <span>${esc(info.filter(Boolean).join(' · '))}</span>${reason ? tag(reason, 'bad') : seed && t?.open != null && people > t.open ? tag('超出目标，可继续寄样', 'warn') : ''}`;
      slot.querySelectorAll('select').forEach(
        (n) =>
          (n.onchange = () => {
            it[n.dataset.assign] = n.value;
          }),
      );
    }
    sender?.addEventListener('change', sync);
    row.syncGoal = sync;
    row.goalValues = () =>
      Object.fromEntries(
        ['goalId', 'goalMonth', 'goalOwner', 'goalSaleOwner', 'goalDir', 'goalDue', 'goalType'].map((k) => [
          k,
          (k === 'goalOwner' && !M.seeded(it.goalType)) || (k === 'goalSaleOwner' && !it.goalType.includes('带货'))
            ? ''
            : it[k] || '',
        ]),
      );
    return sync;
  }

  function appendSale(r, done) {
    const db = M.get(current()).live,
      p = db.items.find(
        (t) => M.matchId(t, r.goalId) || (t.mall && t.mall === r.mallProductId) || t.name === r.productShortName,
      );
    const t = p && M.view(p, db.cats, 'sale');
    if (t?.forms.length && t.status === '停止合作') return notice('此商品已停止合作');
    const owners = t?.owners.length
      ? t.owners
      : M.staff(
          db.cats.find((c) => c.name === r.category || r.category?.endsWith('-' + c.name)),
          'sale',
        );
    const pool = owners.length ? owners : unique([r.sender, ...accounts().map((a) => a.name)]);
    const allowed = (t?.forms.length ? t.forms : formats.filter((f) => f.startsWith('带货'))).filter(
      (f) => !t?.noLive || !f.includes('直播'),
    );
    show(
      '追加带货合作',
      note([r.creatorName, r.productShortName || r.sku, r.category].filter(Boolean).join('　')) +
        grid(
          input('creatorUid', '达人 UID', r.creatorUid, 'required') +
            input('mallProductId', '商城商品 ID', t?.mall || r.mallProductId, 'required') +
            select('goalSaleOwner', '带货商务', pool, pool.includes(user()) ? user() : pool[0]) +
            input('tradeSince', '开始带货日期', S.todayIso(), 'type="date" required max="' + S.todayIso() + '"') +
            select('format', '带货形式', allowed) +
            input('tradeUrl', '团链接（选填）', t?.shops?.[0]?.url, 'type="url"'),
        ) +
        note('保留原种草作品和种草商务，不重复寄样。销售数据按达人 UID 和商品 ID 匹配。'),
      (v) => {
        check(v.mallProductId.trim() && v.creatorUid.trim(), '请填写商品 ID 和达人 UID');
        check(!t?.mall || v.mallProductId.trim() === t.mall, '请使用本商品的商城 ID');
        check(!v.tradeUrl || safeUrl(v.tradeUrl), '请填写有效团链接');
        S.updateRowSenderOrNote(r.id, {
          ...v,
          goalId: p?.id || r.goalId,
          contentType: unique([...(r.contentType || '种草-视频').split('、'), v.format]).join('、'),
        });
        done();
        return '已追加带货合作';
      },
      '确认追加',
    );
  }
  function linkFields(form, r, goalMonth) {
    const { publishedAt: day, goalId: field, coopDate, mallProductId: mall, workUrl } = form.elements;
    const planMonth = () => {
      const date = form.elements.contentType.value === '带货-直播' && !r.workUrl ? coopDate.value : day.value;
      return goalMonth || (date || coopDate.value || S.todayIso()).slice(0, 7);
    };
    const work = form.querySelector('[data-coop-work]');
    const hint = form.querySelector('[data-coop-hint]');
    let selected = r.goalId;
    const creator = form.elements.creatorName,
      uid = form.elements.creatorUid;
    const byUid = new Map();
    for (const { creatorName, uid } of S.getCreatorPoolList()) {
      if (uid && !byUid.has(uid)) byUid.set(uid, { name: creatorName, uid });
    }
    const pool = [...byUid.values()];
    function suggest(n, key) {
      const dl = document.createElement('datalist');
      dl.id = 'g-' + key;
      dl.innerHTML = pool
        .map((a) => `<option value="${esc(a[key])}">${esc(key === 'uid' ? a.name : a.uid)}</option>`)
        .join('');
      n.after(dl);
      n.setAttribute('list', dl.id);
      n.onchange = () => {
        const found = pool.filter((a) => a[key] === n.value.trim());
        if (found.length === 1) {
          creator.value = found[0].name;
          uid.value = found[0].uid;
        }
      };
    }
    suggest(creator, 'name');
    suggest(uid, 'uid');
    const category = form.elements.category,
      types = form.elements.contentType;
    const seller = form.elements.goalSaleOwner,
      sender = form.elements.sender;
    const owners = (p, l, cats) =>
      p
        ? M.view(p, cats, l).owners
        : M.staff(
            cats.find((c) => c.name === category.value),
            l,
          );
    const staffList = document.createElement('datalist');
    staffList.id = 'crm-staff';
    sender.after(staffList);
    sender.setAttribute('list', staffList.id);
    const categoryList = document.createElement('datalist');
    categoryList.id = 'crm-cat';
    category.after(categoryList);
    category.setAttribute('list', categoryList.id);
    function updateStaff(force = false) {
      const { cats, items } = M.get(planMonth()).live;
      categoryList.innerHTML = options(cats.map((c) => c.name));
      const t = items.find((p) => p.id === field.value),
        a = owners(t, 'seed', cats),
        b = owners(t, 'sale', cats);
      const seed = types.value.includes('种草'),
        sale = types.value.includes('带货'),
        liveOnly = types.value === '带货-直播';
      const selected = seed || sale;
      form.querySelector('button[type="submit"]').disabled = !selected;
      form.querySelector('[data-coop-owners]').hidden = !selected;
      seller.closest('label').hidden = seller.disabled = !sale;
      sender.closest('label').hidden = sender.disabled = !seed;
      uid.required = sale;
      uid.closest('label').querySelector('span').textContent = sale ? '达人 UID *' : '达人 UID';
      mall.required = sale;
      mall.closest('label').hidden = !!goalMonth && !sale;
      mall.closest('label').querySelector('span').textContent = sale ? '商城商品 ID *' : '商城商品 ID';
      // 纯直播免填作品信息。编辑旧记录时保留已有链接，避免误清空。
      work.hidden = !selected || (liveOnly && !r.workUrl);
      for (const n of [day, workUrl, form.elements.authorized]) n.disabled = work.hidden;
      hint.textContent = !selected ? '请选择本次合作形式。'
        : liveOnly ? '直播无需返链，成交数据按销售报表统计。'
        : seed && sale ? '同一作品只填一次返链，种草和带货分别统计。'
        : '发布后请补填作品返链，未填写时记为待返链。';
      staffList.innerHTML = options(a.length ? a : accounts().map((a) => a.name));
      if (force && a.length && !a.includes(sender.value)) sender.value = a[0];
      const people = b.length ? b : unique([user(), sender.value, ...accounts().map((a) => a.name)]);
      const preferred = seller.value || r.goalSaleOwner || it?.goalSaleOwner || (!seed && r.sender) || user();
      seller.innerHTML = options(
        unique([...people, ...(!force && r.id && r.goalSaleOwner ? [r.goalSaleOwner] : [])]),
        preferred,
      );
    }
    types.onchange = () => updateStaff(true);
    category.onchange = () => updateStaff(true);
    const order = r.id && S.getSampleOrders().find((o) => o.collabId === r.id),
      it = order?.items[0];
    function fill() {
      const items = M.get(planMonth()).live.items;
      const product = items.find((p) => M.matchId(p, selected)) || (it && M.itemFor(items, it));
      field.innerHTML = options(
        [['', '自动匹配申样或同名商品'], ...items.map((t) => [t.id, t.name + ' · ' + t.cat])],
        product?.id,
      );
      function apply(changed) {
        const t = items.find((t) => t.id === field.value);
        if (!t) {
          updateStaff();
          return;
        }
        if (changed || !r.id || order) {
          form.elements.productShortName.value = t.name;
          form.elements.category.value = t.cat;

          if (it?.goalOwner) form.elements.sender.value = it.goalOwner;
          if (changed || !form.elements.mallProductId.value) form.elements.mallProductId.value = t.mall || '';
        }
        updateStaff(changed || !r.id);
      }
      field.onchange = () => {
        selected = field.value;
        apply(true);
      };
      apply(false);
    }
    if (!goalMonth) {
      day.onchange = fill;
      coopDate.onchange = () => { if (day.disabled) fill(); };
    }
    fill();
  }
  function openProduct(id, m = current(), business) {
    lane = business || 'all';
    month = m;
    tab = 'products';
    filters = {};
    openKeys.clear();
    window.__crmSwitchExtView('goals');
    if (!live.items.some((p) => M.matchId(p, id))) {
      lane = selling() ? 'seed' : 'sale';
      paint();
    }
    const t = live.items.find((p) => M.matchId(p, id));
    if (t) productDetails(t);
  }
  function profile(r, rows) {
    const ids = new Set(rows.map((w) => w.id)),
      months = M.read();
    const orders = S.getSampleOrders().filter(
      (o) =>
        ids.has(o.collabId) ||
        (r.uid && r.uid === o.creatorUid) ||
        (o.creatorRecordId && o.creatorRecordId === r.id),
    );
    const products = unique([
      ...orders.map((o) => {
        const data = months[o.items[0]?.goalMonth || o.createdAt?.slice(0, 7)]?.live;
        return data && M.itemFor(data.items, o.items[0])?.name;
      }),
      ...rows.map((w) => months[w.publishedAt?.slice(0, 7)]?.live.items.find((t) => M.matchId(t, w.goalId))?.name),
    ]);
    const urls = unique(
      rows
        .filter((w) => w.linkStatus !== 'invalid' && w.publishedAt && w.publishedAt <= S.todayIso())
        .map((w) => M.linkKey(w.workUrl || '')),
    );
    return `<div class="crmv3-dcard"><div class="crmv3-dcard-title">重点品合作</div>累计寄样 ${orders.filter(M.sent).length} 单　有效作品 ${urls.length} 篇<small style="display:block;margin-top:8px">${esc(products.join('、') || '暂无重点品合作')}</small></div>`;
  }
  window.CrmGoals = { recordSale, appendSale, render, bindItem, linkFields, openProduct, profile };
})();
