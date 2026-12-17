/* 超韧AI CRM · 独立业务履约模块：【样品管理】（样品订单 / 新增申样 3 步表单 / 样品审批 / 退样记录）与【返链管理】
 * 设计原则：
 * 1. 【样品管理】对标飞瓜智星工业级架构：支持项目管理一键发起多达人、多 SKU 组合申样 → 主管批量审批 → 巨益 ERP 导出与回填物流单号 → 自动核查返链超期 → 退样回库闭环
 * 2. 【返链管理】专管“稿”：跨项目收集抖音返链、自动抓数、404/0互动异常预警、行内一键切换授权与扒用，填完立刻消除样品管理催稿提醒
 */
(() => {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmt = n => Number(n || 0).toLocaleString('zh-CN');
  const num = v => Number(v || 0) || 0;
  const money = v => `¥${(Number(v || 0) || 0).toFixed(2)}`;
  const store = () => window.CRMStore;
  const bridge = () => window.__crmBridge;
  const toast = msg => bridge()?.showToast(msg);
  const openModal = (title, html, w) => window.__crmV3.openModalShell(title, html, w);

  const OPS_NAV_KEY = 'chaoren-crm-ops-nav-v1';
  const savedOps = (() => {
    try { return JSON.parse(localStorage.getItem(OPS_NAV_KEY) || 'null') || {}; } catch { return {}; }
  })();
  const ui = {
    sampleSubView: ['orders', 'approve', 'refund'].includes(savedOps.sampleSubView) ? savedOps.sampleSubView : 'orders',
    projFilter: savedOps.projFilter || '',
    subFilter: savedOps.subFilter || '',
    ownerFilter: '',
    orderStatus: [],
    ordDateStart: '',
    ordDateEnd: '',
    ordIdQuery: '',
    ordCreatorQuery: '',
    ordGoodsQuery: '',
    ordAuditStatus: '',          // '' | 草稿 | 待审核 | 已通过 | 已驳回
    ordLogisticsStatus: '',      // '' | 待发货 | 已发货 | 已签收
    ordTrackQuery: '',
    apprDateStart: '',
    apprDateEnd: '',
    apprIdQuery: '',
    apprKeyword: '',
    apprApprover: '',
    apprTab: 'todo',             // todo(待我审批) | done(我已审批) | mine(我发起的) | all(全部记录)
    apprStateFilter: '',         // '' | 待审核 | 已通过 | 已驳回 | 已撤回
    selectedApproveDetailId: null,
    refundStatus: [],
    refundDateStart: '',
    refundDateEnd: '',
    refundIdQuery: '',
    refundTrackQuery: '',
    refundQuery: '',
    blStatus: [],
    blDateStart: '',
    blDateEnd: '',
    blCreatorQuery: '',
    blContentType: [],
    blOwner: '',
    blCategory: [],
    blProductQuery: '',
    grouping: {
      Ord: { mode: 'date', collapsed: new Set() },
      Bl: { mode: 'date', collapsed: new Set() },
      Cp: { mode: 'date', collapsed: new Set() }
    },
    blSelectedIds: new Set(),
    cpQuery: '',
    cpOwner: [],
    cpStatus: [],
    cpTag: [],
    editingTrackOrderId: null,
    editingRefundTrackId: null,
    editingLinkRowId: null,
    selectedApproveIds: new Set(),
    selectedRefundIds: new Set(),
    applyDraft: null             // 新增申样 3 步表单内存态
  };
  // 三张表共用分组逻辑，分组只改变当前筛选结果的展示方式。
  function groupTable(id, rows, columns, summary, extra = {}) {
    const state = ui.grouping[id];
    const { mode, collapsed } = state;
    const options = { date: '按日期', ...(id === 'Ord' ? {} : { minute: '按分钟' }), ...Object.fromEntries(
      Object.entries(extra).map(([key, [label]]) => [key, label])
    ), none: '不分组' };
    const timed = mode === 'date' || mode === 'minute';
    const parts = new Map();
    // 返链的日期视图与合作时间筛选一致，分钟视图按实际录入时间查找批次。
    const byCoopDate = id === 'Bl' && mode === 'date';
    const stamp = row => String((byCoopDate ? row.coopDate : row.createdAt) || '').replace('T', ' ').slice(0, 16);
    if (mode !== 'none') {
      const ordered = timed ? [...rows].sort((a,b) => stamp(b).localeCompare(stamp(a))) : rows;
      for (const row of ordered) {
        const key = timed ? stamp(row).slice(0, mode === 'date' ? 10 : 16) : extra[mode][1](row);
        if (!parts.has(key)) parts.set(key, []);
        parts.get(key).push(row);
      }
    }
    const isClosed = () => [...parts.keys()].every(key => collapsed.has(key));
    const controls = `<div class="crmv6-bl-group-ctrl">
      <label for="f${id}GroupBy" class="crmv6-bl-glabel">分组</label>
      <select id="f${id}GroupBy" class="crmv6-group-select" aria-label="分组方式" title="${id === 'Cp' ? '按达人入库时间' : id === 'Ord' ? '按样品申请时间' : '按日期使用合作时间，按分钟使用记录创建时间'}">
        ${Object.entries(options).map(([key,label]) => `<option value="${key}" ${mode === key ? 'selected' : ''}>${label}</option>`).join('')}
      </select>
      <span class="crmv6-bl-gcount">${mode === 'none' ? '共' : parts.size + ' 组 ·'} ${rows.length} 条记录</span>
      ${parts.size ? `<button type="button" class="crmv4-op-a" data-toggle-groups>${isClosed() ? '全部展开' : '全部收起'}</button>` : ''}
    </div>`;

    function render(renderRow) {
      if (mode === 'none') return rows.map(renderRow).join('');
      return [...parts].map(([key, items]) => {
        const closed = collapsed.has(key);
        const title = mode === 'uid'
          ? `<span class="crmv6-grp-uid">UID ${esc(key)}</span><span class="crmv6-grp-name">${esc(items[0].creatorName)}</span>`
          : `<span class="crmv6-grp-name">${esc(key || '日期未记录')}${mode === 'minute' && key.length === 10 ? ' · 时间未记录' : ''}</span>`;
        return `<tr class="crmv6-group-row"><td colspan="${columns}">
          <button type="button" class="crmv6-group-bar" aria-expanded="${!closed}">
            <span class="crmv6-grp-caret" aria-hidden="true">${closed ? '▸' : '▾'}</span>
            ${title}<span class="crmv6-grp-stat">${items.length} 条记录</span>
            <span class="crmv6-grp-meta">${summary(items)}</span>
          </button>
        </td></tr>${items.map(renderRow).join('')}`;
      }).join('');
    }

    function bind(root, redraw) {
      root.querySelector(`#f${id}GroupBy`).addEventListener('change', e => {
        state.mode = e.target.value;
        collapsed.clear();
        redraw();
      });
      // 原位折叠，保留尚未提交的物流单号、返链和勾选状态。
      const all = root.querySelector('[data-toggle-groups]');
      const keys = [...parts.keys()];
      const headers = root.querySelectorAll('.crmv6-group-row');
      function toggle(header, index, close) {
        if (close) collapsed.add(keys[index]);
        else collapsed.delete(keys[index]);
        header.querySelector('button').setAttribute('aria-expanded', String(!close));
        header.querySelector('.crmv6-grp-caret').textContent = close ? '▸' : '▾';
        for (let tr = header.nextElementSibling; tr && !tr.classList.contains('crmv6-group-row'); tr = tr.nextElementSibling) {
          tr.hidden = close;
        }
      }
      headers.forEach((header, index) => {
        if (collapsed.has(keys[index])) toggle(header, index, true);
        header.addEventListener('click', () => {
          toggle(header, index, !collapsed.has(keys[index]));
          all.textContent = isClosed() ? '全部展开' : '全部收起';
        });
      });
      all?.addEventListener('click', () => {
        const close = !isClosed();
        headers.forEach((header, index) => toggle(header, index, close));
        all.textContent = close ? '全部展开' : '全部收起';
      });
    }
    return { controls, render, bind };
  }

  function saveOpsNav() {
    try {
      localStorage.setItem(OPS_NAV_KEY, JSON.stringify({
        sampleSubView: ui.sampleSubView === 'apply' ? 'orders' : ui.sampleSubView,
        projFilter: ui.projFilter,
        subFilter: ui.subFilter
      }));
    } catch {}
  }

  function askBear(recordId, prompt) {
    if (window.__crmOpenAi) window.__crmOpenAi(recordId || null, prompt);
  }

  function toneBadgeClass(tone) {
    return {
      green: 'crmi-t-green',
      amber: 'crmi-t-amber',
      red: 'crmi-t-red',
      blue: 'crmi-t-brand',
      purple: 'crmv4-t-purple',
      cyan: 'crmv4-t-cyan',
      gray: 'crmi-t-gray'
    }[tone] || 'crmi-t-gray';
  }

  function projSubSelectorsHtml(prefix) {
    const projects = store().getProjects();
    const subs = ui.projFilter ? store().getSubProjectsByProject(ui.projFilter) : store().getSubProjects();
    return `
      <select id="${prefix}ProjSel" class="crmv4-select" aria-label="按项目筛选">
        <option value="">全部项目</option>
        ${projects.map(p => `<option value="${esc(p.id)}" ${ui.projFilter === p.id ? 'selected' : ''}>【${esc(p.brand)}】${esc(p.name)}</option>`).join('')}
      </select>
      <select id="${prefix}SubSel" class="crmv4-select" aria-label="按子项目筛选">
        <option value="">全部子项目</option>
        ${subs.map(s => `<option value="${esc(s.id)}" ${ui.subFilter === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
      </select>
    `;
  }

  // Render outside the scrollable table/modal so the suggestions stay visible.
  function installUserSearch() {
    const popup = document.createElement('div');
    popup.id = 'crmPersonMatches';
    popup.setAttribute('role', 'listbox');
    popup.hidden = true;
    document.body.append(popup);
    let field, matches, active;
    function close() {
      if (!field) return;
      field.setAttribute('aria-expanded', 'false');
      field.removeAttribute('aria-activedescendant');
      popup.hidden = true;
      field = null;
    }
    function position() {
      if (!field) return;
      const r = field.getBoundingClientRect();
      if (!field.isConnected || !r.width || r.bottom < 0 || r.top > innerHeight) return close();
      const width = Math.min(innerWidth - 16, Math.max(242, r.width));
      popup.style.width = width + 'px';
      popup.style.left = Math.max(8, Math.min(r.left, innerWidth - width - 8)) + 'px';
      const above = innerHeight - r.bottom < 230 && r.top > innerHeight - r.bottom;
      popup.style.top = (above ? r.top - popup.offsetHeight - 5 : r.bottom + 5) + 'px';
    }
    function show(input, initial = false) {
      if (field !== input) close();
      field = input;
      field.setAttribute('role','combobox');
      field.setAttribute('aria-controls',popup.id);
      field.setAttribute('aria-autocomplete','list');
      field.setAttribute('aria-expanded','true');
      field.removeAttribute('aria-activedescendant');
      const query = initial ? '' : input.value.trim().toLowerCase();
      const review = input.dataset.person === 'approver';
      matches = store().getDemoAccounts().filter(a =>
        (!review || a.role === 'approver') && a.name.toLowerCase().includes(query));
      active = -1;
      popup.innerHTML = matches.map((a,i) => `
        <div role="option" id="crmMatch${i}" data-index="${i}" aria-selected="false">
          <b>${esc(a.name)}</b><small>${esc(a.dept || a.roleLabel)}${a.tail ? ' · 尾号 ' + esc(a.tail) : ''}</small>
        </div>`).join('') || `<p>${review ? '未匹配审批账号，手填姓名仅作记录，需管理员代审。' : '未匹配用户，可直接保留手填姓名。'}</p>`;
      popup.hidden = false;
      position();
    }
    function choose(i) {
      const input = field, account = matches[i];
      if (!input || !account) return;
      close();
      input.value = account.name;
      input.dataset.accountId = account.id;
      input.dispatchEvent(new Event('input', {bubbles:true}));
      input.dispatchEvent(new Event('change', {bubbles:true}));
    }
    popup.addEventListener('pointerdown', e => {
      const option = e.target.closest('[data-index]');
      if (option) { e.preventDefault(); choose(Number(option.dataset.index)); }
    });
    document.addEventListener('focusin', e => {
      if (!e.target.matches('input[data-person]')) return;
      e.target.autocomplete = 'off';
      show(e.target, true);
    });
    document.addEventListener('focusout', e => { if (e.target === field) close(); });
    document.addEventListener('click', e => {
      if (e.target.matches('input[data-person]') && !field) show(e.target, true);
    });
    document.addEventListener('input', e => {
      if (!e.target.matches('input[data-person]') || (!field && !e.isTrusted)) return;
      delete e.target.dataset.accountId;
      show(e.target);
    }, true);
    document.addEventListener('keydown', e => {
      if (e.isComposing || !e.target.matches('input[data-person]')) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!field) show(e.target);
        if (!matches.length) return;
        const step = e.key === 'ArrowDown' ? 1 : -1;
        active = active < 0 ? (step === 1 ? 0 : matches.length-1) : (active+step+matches.length)%matches.length;
        Array.from(popup.children).forEach((node,i)=>node.setAttribute('aria-selected',String(i===active)));
        field.setAttribute('aria-activedescendant', popup.children[active].id);
        popup.children[active].scrollIntoView({block:'nearest'});
      } else if (field && e.key === 'Enter') {
        e.preventDefault();
        if (active >= 0) choose(active);
        else if (matches.length === 1) choose(0);
        else close();
      } else if (field && e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation(); close();
      }
    }, true);
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
  }
  installUserSearch();

  const formatOptions = ['种草-视频', '种草-图文', '带货-视频', '带货-直播','带货-图文'];
  const splitFormats = value => (value || '').split('、').map(v => v.trim()).filter(Boolean);

  const cooperationModes = value => [...new Set(splitFormats(value).map(m => m.includes('图文') ? '图文' : m.includes('直播') ? '直播' : '短视频'))].join('、');

  function formatTags(value) {
    return splitFormats(value || formatOptions[0]).map(ct => {
      const tone = ct.includes('图文') ? 'crmv4-t-purple' : ct.includes('直播') ? 'crmi-t-amber' : ct.includes('带货') ? 'crmv4-t-cyan' : 'crmi-t-brand';
      return `<span class="crmi-tag ${tone}">${esc(ct)}</span>`;
    }).join('<br>');
  }

  function formatPicker(value, choices) {
    const selected = splitFormats(choices ? value : value || formatOptions[0]);
    return `<div class="crmv6-radio-group" role="group" aria-label="内容形式，可多选">
      <input type="hidden" name="contentType" value="${esc(selected.join('、'))}">
      ${(choices || formatOptions).map(m => `<button type="button" class="crmv6-radio-pill ${selected.includes(m) ? 'active' : ''}"
        aria-pressed="${selected.includes(m)}" data-ap-ct="${m}">${m}</button>`).join('')}
    </div>`;
  }

  function bindFormatPicker(el, onChange) {
    el.querySelectorAll('[data-ap-ct]').forEach(button => button.addEventListener('click', () => {
      const group = button.parentElement;
      const input = group.querySelector('[name="contentType"]');
      const selected = new Set(splitFormats(input.value));
      const type = button.dataset.apCt;
      if (selected.has(type) && selected.size === 1 && !input.form?.matches('#crmv6BlForm')) return toast('请至少选择一种内容形式');
      if (!selected.delete(type)) selected.add(type);
      button.classList.toggle('active', selected.has(type));
      button.setAttribute('aria-pressed', String(selected.has(type)));
      input.value = formatOptions.filter(m => selected.has(m)).join('、');
      el.querySelectorAll('.cp-sample, .crmv6-edit-table tr').forEach(row=>row.syncGoal?.());
      input.onchange?.();onChange?.(input.value);
    }));
  }

  function createFreshApplyDraft(opts = {}) {
    const isFromSub = opts.source === 'subproject';
    const projects = store().getProjects();
    const pid = opts.projectId || projects[0]?.id || '';
    const subs = pid ? store().getSubProjectsByProject(pid) : [];
    const sid = opts.subProjectId || subs[0]?.id || '';
    const activeSub = subs.find(s => s.id === sid);
    const defaultSku = opts.defaultSku || activeSub?.monthPlan?.sku || '';
    return {
      source: isFromSub ? 'subproject' : 'samples', // 'subproject'(锁定子项目) | 'samples'(自由选择)
      pickMode: opts.item ? 'pool' : 'project',
      projectId: pid,
      subProjectId: sid,
      batch: isFromSub,
      targets: Array.isArray(opts.targets) ? opts.targets.map(t => ({
        creatorRecordId: t.creatorRecordId || '',
        creatorUid: t.creatorUid || '', collabId: t.collabId || '',
        creatorName: t.creatorName || '',
        track: t.track || '泛好物',
        profileUrl: t.profileUrl || '',
        recipientName: t.recipientName || '',
        recipientPhone: t.recipientPhone || '',
        recipientAddress: t.recipientAddress || ''
      })) : [],
      preset:opts.item,
      items: [
        opts.item ? {...opts.item} : { sku: defaultSku, spec: '常规装', qty: 1 }
      ],
      coopMode: '短视频',
      contentType: opts.contentType || '种草-视频',
      category: 'miniso-毛绒',
      barcode69: '',
      approvalMode: 'approve',   // 'approve' | 'auto'
      approver: '廖露露',
      note: ''
    };
  }

  function openNewSampleApply(opts = {}) {
    ui.applyDraft = createFreshApplyDraft(opts);
    ui.sampleSubView = 'apply';
    ui._pendingApply = ['subproject','commerce'].includes(opts.source);
    if (opts.projectId) ui.projFilter = opts.projectId;
    if (opts.subProjectId) ui.subFilter = opts.subProjectId;
  }

  // ==================== 1. 独立模块：【样品管理】（样品管理 / 新增申样 / 样品审批 / 退样管理） ====================
  function renderSamples(el, forcedSubView) {
    if (!el || !store()) return;
    if (forcedSubView) {
      if (forcedSubView === 'orders' && ui._pendingApply) {
        ui.sampleSubView = 'apply';
        ui._pendingApply = false;
      } else {
        ui._pendingApply = false;
        ui.sampleSubView = forcedSubView;
        ui.selectedApproveIds.clear();
        ui.selectedRefundIds.clear();
      }
    }
    saveOpsNav();
    const allOrders = store().getSampleOrders();
    const allRefunds = store().getRefundSamples();
    const pendingShipCount = allOrders.filter(o => o.status === '待发货').length;

    const titleMap = {
      orders: '样品管理',
      apply: '新增申样',
      approve: '样品审批',
      refund: '退样管理'
    };
    const isApply = ui.sampleSubView === 'apply';
    const curAcc = store().getCurrentAccount ? store().getCurrentAccount() : { id: 'u_lulu', name: '廖露露', role: 'approver', roleLabel: '审核主管' };
    const demoAccounts = store().getDemoAccounts ? store().getDemoAccounts() : [curAcc];
    const allowedApprTabs = curAcc.role === 'admin'
      ? ['todo', 'done', 'mine', 'all']
      : (curAcc.role === 'approver' ? ['todo', 'done', 'mine'] : ['mine']);
    if (!allowedApprTabs.includes(ui.apprTab)) {
      ui.apprTab = curAcc.role === 'staff' ? 'mine' : (curAcc.role === 'admin' ? 'all' : 'todo');
    }
    el.innerHTML = `
      <div class="crmi-head">
        <div class="${isApply ? 'apply-title' : ''}">
          <h1>${titleMap[ui.sampleSubView] || '样品管理'}</h1>
        </div>
        <div class="crmi-actions">
          ${isApply ? `
            <button type="button" class="crmi-btn" id="crmv6BackOrders">← 返回样品管理</button>
            ${ui.applyDraft?.source !== 'subproject' ? `<button type="button" class="crmi-btn" id="apSwitchMode">${ui.applyDraft?.batch ? '单人申样' : '批量 / 按项目申样'}</button>` : ''}
          ` : ui.sampleSubView === 'orders' ? `
            <button type="button" class="crmi-btn crmi-btn-primary" id="crmv6BtnNewApply">+ 新增</button>
          ` : ui.sampleSubView === 'approve' ? `
            ${curAcc.role === 'approver' ? `<label>演示审批人 <select class="crmv4-select" id="demoReviewer">
              ${demoAccounts.filter(a=>a.role==='approver').map(a=>`<option value="${esc(a.id)}" ${a.id===curAcc.id?'selected':''}>${esc(a.name)}</option>`).join('')}
            </select></label>` : ''}
          ` : `
            <button type="button" class="crmi-btn" id="crmv6BtnExportRefund">导出</button>
            <button type="button" class="crmi-btn crmi-btn-primary" id="crmv6BtnNewRefund">+ 新建退样</button>
          `}
        </div>
      </div>

      <div id="crmOpsSampleBody"></div>
    `;

    el.querySelector('#demoReviewer')?.addEventListener('change', e => {
      ui.apprTab = 'todo';
      ui.selectedApproveIds.clear();
      ui.apprApprover = ui.apprStateFilter = ui.apprKeyword = ui.apprDateStart = ui.apprDateEnd = '';
      store().setCurrentAccount(e.target.value);
    });
    el.querySelector('#apSwitchMode')?.addEventListener('click', () => {
      const d = ui.applyDraft;
      if (d.batch) {
        d.batch = false;
        if (!d.singleForm) return renderSamples(el);
        el.querySelector('#crmOpsSampleBody').replaceChildren(d.singleForm);
        d.singleForm = null;
        el.querySelector('#apSwitchMode').textContent = '批量 / 按项目申样';
      } else {
        d.singleForm = el.querySelector('.uid-apply');
        d.batch = true;
        renderSamples(el);
      }
    });
    el.querySelector('#crmv6BackOrders')?.addEventListener('click', () => {
      ui.applyDraft = null;
      ui.sampleSubView = 'orders';
      renderSamples(el);
    });
    el.querySelector('#crmv6BtnNewApply')?.addEventListener('click', () => {
      openNewSampleApply({});
      renderSamples(el);
    });

    const body = el.querySelector('#crmOpsSampleBody');
    if (ui.sampleSubView === 'apply') renderNewSampleApplyView(body, el);
    else if (ui.sampleSubView === 'approve') renderSampleApproveView(body, el, allOrders);
    else if (ui.sampleSubView === 'refund') renderSampleRefundView(body, el, allRefunds);
    else renderSampleOrdersView(body, el, allOrders);
  }

  const noteField = (note = '') =>
    `<label class="bz-full"><span>备注</span><textarea name="note" rows="2" maxlength="300" placeholder="填写备注（选填）">${esc(note)}</textarea></label>`;

  function editRecordNote(label, note, save) {
    const {body, close} = openModal('编辑备注 · ' + label, `
      <form class="crmv3-gift-form">
        ${noteField(note)}
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">保存</button>
        </div>
      </form>`, 460);
    const form = body.querySelector('form');
    form.querySelector('[data-cancel]').onclick = close;
    form.onkeydown = ev => { if (ev.key === 'Escape') close(); };
    form.onsubmit = ev => {
      ev.preventDefault();
      try {
        save(form.elements.note.value.trim());
        close();
        toast('备注已保存');
      } catch (error) { toast(error.message); }
    };
    form.elements.note.focus();
  }

  function noteCell(row, locked = false, placeholder = '+ 添加备注') {
    const value = esc(row.note || '');
    if (locked) return `<span class="sample-note" title="${value}">${value || placeholder}</span>`;
    return `<button type="button" class="sample-note" data-record-note="${esc(row.id)}" title="${value || '添加备注'}">${value || placeholder}</button>`;
  }

  function bindRecordNotes(container, rootEl, rows, update) {
    container.querySelectorAll('[data-record-note]').forEach(button => {
      button.onclick = () => {
        const row = rows.find(r => r.id === button.dataset.recordNote);
        if (!row) return;
        editRecordNote(row.id, row.note, note => {
          if (!update(row.id, {note})) throw Error('记录不存在，请刷新后重试');
          renderSamples(rootEl);
        });
      };
    });
  }

  // ---------- 子视图 1：样品订单 ----------
  // 窄屏会将辅助列合并到主列，分组标题和空状态也要跨越相同的可见列数。
  function syncOrderColumns(table) {
    const count = [...table.tHead.rows[0].cells].filter(cell => cell.offsetWidth).length;
    if (count) table.querySelectorAll('td[colspan]').forEach(cell => {
      if (cell.colSpan !== count) cell.colSpan = count;
    });
  }
  const orderTableObserver = new ResizeObserver(entries => {
    for (const {target} of entries) {
      if (target.isConnected) syncOrderColumns(target);
      else orderTableObserver.unobserve(target);
    }
  });

  function renderSampleOrdersView(container, rootEl, allOrders) {
    // 审核状态推导：待发货/已发货/已签收 均属于「已通过」
    const deriveAuditStatus = st => {
      if (st === '草稿') return '草稿';
      if (st === '待审核') return '待审核';
      if (st === '已驳回') return '已驳回';
      return '已通过';
    };
    const deriveLogisticsStatus = st => {
      if (st === '待发货' || st === '已发货' || st === '已签收') return st;
      return '';
    };

    const goalItems=window.GoalModel.get(window.GoalModel.current()).live.items;
    const matchesFilters = o => {
      const createdDay = String(o.createdAt || '').slice(0, 10);
      if (ui.ordDateStart && createdDay && createdDay < ui.ordDateStart) return false;
      if (ui.ordDateEnd && createdDay && createdDay > ui.ordDateEnd) return false;
      if (ui.ordIdQuery.trim() && !String(o.id || '').toLowerCase().includes(ui.ordIdQuery.trim().toLowerCase())) return false;
      if (ui.ordCreatorQuery.trim()) {
        const cq = ui.ordCreatorQuery.trim().toLowerCase();
        if (!`${o.creatorName || ''} ${o.creatorUid || ''}`.toLowerCase().includes(cq)) return false;
      }
      if (ui.ordGoodsQuery.trim()) {
        const gq = ui.ordGoodsQuery.trim().toLowerCase();
        const itemTxt = (o.items || []).map(i => `${i.sku || ''} ${i.spec || ''} ${i.merchantCode || ''}`).join(' ').toLowerCase();
        if (!itemTxt.includes(gq)) return false;
      }
      if (ui.ordAuditStatus && deriveAuditStatus(o.status) !== ui.ordAuditStatus) return false;
      if (ui.ordLogisticsStatus && deriveLogisticsStatus(o.status) !== ui.ordLogisticsStatus) return false;
      if (ui.ordTrackQuery.trim() && !String(o.trackingNo || '').toLowerCase().includes(ui.ordTrackQuery.trim().toLowerCase())) return false;
      return true;
    };

    const filteredBase = allOrders.filter(matchesFilters);
    const projMap = new Map(store().getProjects().map(p => [p.id, p]));
    const subMap = new Map(store().getSubProjects().map(s => [s.id, s]));
    const { rows, statusControl } = statusFilter('fOrdStatus', '样品状态', filteredBase, ui.orderStatus,
      ['待审核', '待发货', '已发货', '已签收', '已驳回']);

    const grouping = groupTable('Ord', rows, 13, items => {
      const shipped = items.filter(o => ['已发货','已签收'].includes(o.status)).length;
      return `待审核 ${items.filter(o => o.status === '待审核').length} · 已寄出 <b>${shipped}/${items.length}</b>`;
    }, { owner: ['跟进人', o => o.sender || '未分配'] });

    const statusMeta = {
      '草稿': { label: '草稿', cls: 'crmi-t-gray' },
      '待审核': { label: '待审核', cls: 'crmi-t-amber' },
      '待发货': { label: '待发货', cls: 'crmv4-t-cyan' },
      '已发货': { label: '已发货', cls: 'crmi-t-brand' },
      '已签收': { label: '已签收', cls: 'crmi-t-green' },
      '已驳回': { label: '已驳回', cls: 'crmi-t-red' }
    };

    container.innerHTML = `
      <!-- 规整优雅的 4 列栅格筛选卡 -->
      <div class="crmi-card crmv6-filter-card ord-filters">
        <div class="crmv6-filter-grid">
          <label class="crmv6-fitem crmv6-fitem-date">
            <span>申请时间</span>
            <div class="crmv6-date-pair">
              <input type="date" id="fOrdDateStart" value="${esc(ui.ordDateStart)}" aria-label="开始日期" />
              <em>~</em>
              <input type="date" id="fOrdDateEnd" value="${esc(ui.ordDateEnd)}" aria-label="结束日期" />
            </div>
          </label>
          <label class="crmv6-fitem">
            <span>申请 ID</span>
            <input type="text" id="fOrdId" value="${esc(ui.ordIdQuery)}" placeholder="输入申请 ID" />
          </label>
          <label class="crmv6-fitem">
            <span>达人 / UID</span>
            <input type="text" id="fOrdCreator" value="${esc(ui.ordCreatorQuery)}" placeholder="输入达人名称或 UID" />
          </label>
          <label class="crmv6-fitem">
            <span>商品信息</span>
            <input type="text" id="fOrdGoods" value="${esc(ui.ordGoodsQuery)}" placeholder="商品名称、规格或编码" />
          </label>
          <label class="crmv6-fitem">
            <span>审核状态</span>
            <select id="fOrdAudit">
              <option value="">全部审核状态</option>
              ${['待审核', '已通过', '已驳回'].map(s => `<option value="${s}" ${ui.ordAuditStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </label>
          <label class="crmv6-fitem">
            <span>物流状态</span>
            <select id="fOrdLogistics">
              <option value="">全部物流状态</option>
              ${['待发货', '已发货', '已签收'].map(s => `<option value="${s}" ${ui.ordLogisticsStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </label>
          <label class="crmv6-fitem">
            <span>物流单号</span>
            <input type="text" id="fOrdTrack" value="${esc(ui.ordTrackQuery)}" placeholder="输入快递单号" />
          </label>
          <div class="crmv6-factions">
            <button type="button" class="crmi-btn crmi-btn-primary" id="fOrdSearchBtn">搜索</button>
            <button type="button" class="crmi-btn" id="fOrdResetBtn">重置</button>
          </div>
        </div>
      </div>

      <!-- 样品订单 -->
      <div class="crmi-card ord-list">
        <div class="crmv6-bl-topbar">
          ${statusControl}
          ${grouping.controls}
        </div>

        <div class="crmi-table-wrap crmv4-table-wrap">
          <table class="crmi-table crmv4-exec-table crmv6-order-table ord-table">
            <thead>
              <tr>
                <th class="ord-id">申请 ID / 状态</th>
                <th class="ord-creator">达人信息</th>
                <th class="ord-project">子项目 / 所属项目</th>
                <th class="ord-format">内容形式</th>
                <th>申请样品 / 规格及数量</th>
                <th class="ord-category">品类 / 69 码</th>
                <th class="ord-recipient">收件信息</th>
                <th class="ord-shipping">物流信息</th>
                <th class="ord-feedback">反馈</th>
                <th class="ord-note">备注</th>
                <th class="ord-owner">跟进人</th>
                <th class="ord-time">创建时间</th>
                <th class="ord-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              ${grouping.render(o => {
                const sm = statusMeta[o.status] || { label: o.status || '草稿', cls: 'crmi-t-gray' };
                const [date, time] = (o.createdAt || '—').split(' ');
                const formats = formatTags(o.contentType);
                const category = esc(o.category || '—');
                const barcode = esc(o.barcode69 || '—');
                const isEditingTrack = ui.editingTrackOrderId === o.id;
                const items = o.items || [];
                const pObj = projMap.get(o.projectId);
                const sObj = subMap.get(o.subProjectId);
                const fbImgs = Array.isArray(o.feedbackImages) ? o.feedbackImages : [];
                const hasFb = !!(o.feedbackText || fbImgs.length);
                return `
                  <tr>
                    <td>
                      <code class="crmv6-ord-id">${esc(o.id)}</code>
                      <span class="crmi-tag ${sm.cls}">${esc(sm.label)}</span>
                      <div class="ord-sub ord-inline-time" title="创建时间">${esc(o.createdAt || '—')}</div>
                    </td>
                    <td>
                      <button type="button" class="crmv3-creator-link ord-title" title="${esc(o.creatorName)}" data-crmv3-profile="${esc(o.creatorRecordId || o.creatorName)}">${esc(o.creatorName)}</button>
                      <div class="ord-sub ord-code">UID ${esc(o.creatorUid || '—')}</div>
                      <div class="ord-sub ord-inline-owner">跟进人 · ${esc(o.sender || '—')}</div>
                    </td>
                    <td>
                      ${sObj || pObj ? `
                        <div class="ord-title" title="${esc(sObj?.name || pObj?.name)}">${esc(sObj?.name || pObj?.name)}</div>
                        ${sObj && pObj ? `<div class="ord-sub ord-truncate" title="${esc(pObj.name)}">${esc(pObj.name)}</div>` : ''}
                      ` : '<span class="ord-sub">独立申样</span>'}
                      <div class="ord-inline-format">${formats}</div>
                    </td>
                    <td class="ord-format">${formats}</td>
                    <td>
                      ${items.map(it => `<div class="ord-product">
                        <div class="ord-title" title="${esc(it.sku)}">${esc(it.sku)}${it.warehouse?`<small style="display:block;color:#66758b">${esc(it.warehouse)} · ${o.loanDue?'借样至 '+esc(o.loanDue):'赠样'}</small>`:''}</div>
                        <div class="ord-sub">${esc(it.spec || '常规')} <b>× ${num(it.qty) || 1}</b></div>
                      </div>`).join('')}
                      ${items.map(it=>{const t=window.GoalModel.itemFor(goalItems,it);return t||it.goalId?`<div class="ord-sub" style="color:#5655d8">${esc([it.goalMonth||window.GoalModel.current(),'重点品',o.contentType?.includes('种草')&&'种草 '+(it.goalOwner||o.sender),it.goalSaleOwner&&'带货 '+it.goalSaleOwner,it.goalDir].filter(Boolean).join(' · '))}</div>`:''}).join('')}
                      <div class="ord-sub ord-inline-category">${category} · ${barcode}</div>
                    </td>
                    <td class="ord-category">
                      <div class="ord-truncate" title="${category}">${category}</div>
                      <div class="ord-sub ord-code">${barcode}</div>
                    </td>
                    <td>
                      <strong>${esc(o.recipientName || o.creatorName)}</strong>
                      <span class="ord-phone">${esc(o.recipientPhone)}</span>
                      <div class="ord-sub" title="${esc(o.recipientAddress)}">${esc(o.recipientAddress || '待补充收货地址')}</div>
                    </td>
                    <td>
                      ${o.status === '待发货' || isEditingTrack ? `
                        <div class="crmv4-inline-editor">
                          <input type="text" class="crmv4-inline-input" data-ord-trk-inp="${esc(o.id)}" value="${esc(o.trackingNo || '')}" placeholder="输入物流单号" />
                          <button type="button" class="crmv4-inline-ok" data-ord-trk-save="${esc(o.id)}">保存</button>
                          ${isEditingTrack ? `<button type="button" class="crmv4-inline-cancel" data-ord-trk-cancel>取消</button>` : ''}
                        </div>
                      ` : (o.status === '已发货' || o.status === '已签收') ? `
                        <div class="crmv6-trk-box">
                          <div class="crmv6-trk-line1">
                            <code class="crmv6-trk-no" title="${esc(o.trackingNo)}">${esc(o.trackingNo)}</code>
                            <button type="button" class="crmv6-trk-act" data-ord-copy="${esc(o.trackingNo)}" title="复制单号">复制</button>
                            <button type="button" class="crmv6-trk-act" data-ord-trk-edit="${esc(o.id)}" title="修改单号">修改</button>
                          </div>
                          <div class="crmv6-trk-line2">
                            <span class="ord-carrier">${esc(o.carrier || '快递')}</span>
                            <span class="${o.signedAt ? 'crmv6-trk-signed' : 'crmv6-trk-transit'}">
                              ${o.signedAt ? `✓ ${esc(o.signedAt.slice(5))} 已签收` : '● 运输中'}
                            </span>
                            <button type="button" class="crmv6-trk-sync" data-ord-sync-log="${esc(o.id)}" title="调用物流接口同步最新状态">↻ 同步</button>
                          </div>
                        </div>
                      ` : o.status === '已驳回' ? `
                        <span style="font-size:11.5px;color:#DC2626" title="${esc(o.rejectReason || '')}">已驳回：${esc(o.rejectReason || '请修改重提')}</span>
                      ` : '<span style="color:#CBD5E1">—</span>'}
                    </td>
                    <td>
                      <div class="crmv6-fb-cell" data-ord-fb="${esc(o.id)}" title="点击填写或上传反馈图文">
                        ${hasFb ? `
                          ${o.feedbackText ? `<div class="crmv6-fb-txt">${esc(o.feedbackText)}</div>` : ''}
                          ${fbImgs.length ? `
                            <div class="crmv6-fb-thumbs">
                              ${fbImgs.slice(0, 3).map(src => `<img src="${esc(src)}" alt="反馈图" />`).join('')}
                              ${fbImgs.length > 3 ? `<span class="crmv6-fb-more">+${fbImgs.length - 3}</span>` : ''}
                            </div>
                          ` : ''}
                        ` : `<span class="crmv6-fb-add">+ 添加反馈</span>`}
                      </div>
                    </td>
                    <td>${noteCell(o)}</td>
                    <td class="ord-owner">${esc(o.sender || '—')}</td>
                    <td class="ord-time">${esc(date)}<div class="ord-sub">${esc(time)}</div></td>
                    <td class="ord-actions">
                      <div>
                        <button type="button" class="crmv4-op-a" data-ord-edit="${esc(o.id)}">编辑</button>
                        ${o.shippedAt?`<button type="button" class="crmv4-op-a" data-ord-return="${esc(o.id)}">退样</button>`:`<button type="button" class="crmv4-op-a is-del" data-ord-del="${esc(o.id)}">删除</button>`}
                      </div>
                    </td>
                  </tr>
                `;
              }) || '<tr><td colspan="13" style="text-align:center;color:#9CA3AF;padding:42px">暂无符合筛选条件的样品订单</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    rootEl.querySelector('#crmv6BtnExportErp')?.addEventListener('click', () => exportOrderCsv(rows));
    rootEl.querySelector('#crmv6BtnBatchTrack')?.addEventListener('click', () => openBatchOrderTrackingModal(rootEl));

    bindRecordNotes(container, rootEl, allOrders, store().updateSampleOrder);
    const orderTable = container.querySelector('.ord-table');
    syncOrderColumns(orderTable);
    orderTableObserver.observe(orderTable);
    grouping.bind(container, () => renderSamples(rootEl));
    const applyFilterValues = () => {
      ui.orderStatus = checkedValues(container, 'fOrdStatus');
      ui.ordDateStart = container.querySelector('#fOrdDateStart')?.value || '';
      ui.ordDateEnd = container.querySelector('#fOrdDateEnd')?.value || '';
      ui.ordIdQuery = container.querySelector('#fOrdId')?.value || '';
      ui.ordCreatorQuery = container.querySelector('#fOrdCreator')?.value || '';
      ui.ordGoodsQuery = container.querySelector('#fOrdGoods')?.value || '';
      ui.ordAuditStatus = container.querySelector('#fOrdAudit')?.value || '';
      ui.ordLogisticsStatus = container.querySelector('#fOrdLogistics')?.value || '';
      ui.ordTrackQuery = container.querySelector('#fOrdTrack')?.value || '';
      renderSamples(rootEl);
    };
    container.querySelector('#fOrdSearchBtn')?.addEventListener('click', applyFilterValues);
    container.querySelector('#fOrdResetBtn')?.addEventListener('click', () => {
      ui.ordDateStart = '';
      ui.ordDateEnd = '';
      ui.ordIdQuery = '';
      ui.ordCreatorQuery = '';
      ui.ordGoodsQuery = '';
      ui.ordAuditStatus = '';
      ui.ordLogisticsStatus = '';
      ui.ordTrackQuery = '';
      ui.orderStatus = [];
      renderSamples(rootEl);
    });
    ['#fOrdDateStart', '#fOrdDateEnd', '#fOrdAudit', '#fOrdLogistics'].forEach(sel => {
      container.querySelector(sel)?.addEventListener('change', applyFilterValues);
    });
    ['#fOrdId', '#fOrdCreator', '#fOrdGoods', '#fOrdTrack'].forEach(sel => {
      container.querySelector(sel)?.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); applyFilterValues(); }
      });
    });
    bindMultiFilters(rootEl, applyFilterValues);

    const saveOrderTrack = orderId => {
      const inp = container.querySelector(`[data-ord-trk-inp="${CSS.escape(orderId)}"]`);
      if (!inp) return;
      const val = inp.value.trim();
      if (!val) { toast('请输入快递单号'); inp.focus(); return; }
      const updated = store().fillSampleOrderTracking(orderId, val);
      if(!updated)return toast('请先完成审批');
      ui.editingTrackOrderId = null;
      renderSamples(rootEl);
      toast(`已更新 ${updated.carrier || '快递'} ${val}，样品已出库`);
    };
    container.querySelectorAll('[data-ord-trk-save]').forEach(b => b.addEventListener('click', () => saveOrderTrack(b.dataset.ordTrkSave)));
    container.querySelectorAll('[data-ord-trk-inp]').forEach(inp => inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); saveOrderTrack(inp.dataset.ordTrkInp); }
      if (e.key === 'Escape') { ui.editingTrackOrderId = null; renderSamples(rootEl); }
    }));
    container.querySelectorAll('[data-ord-trk-edit]').forEach(b => b.addEventListener('click', () => {
      ui.editingTrackOrderId = b.dataset.ordTrkEdit;
      renderSamples(rootEl);
    }));
    container.querySelectorAll('[data-ord-trk-cancel]').forEach(b => b.addEventListener('click', () => {
      ui.editingTrackOrderId = null;
      renderSamples(rootEl);
    }));
    container.querySelectorAll('[data-ord-sync-log]').forEach(b => b.addEventListener('click', () => {
      const updated = store().syncSampleOrderLogistics(b.dataset.ordSyncLog);
      renderSamples(rootEl);
      toast(updated?.signedAt ? `物流接口已同步：${updated.carrier} ${updated.trackingNo} 已签收` : '物流接口已同步最新轨迹');
    }));
    container.querySelectorAll('[data-ord-copy]').forEach(b => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.ordCopy); } catch {}
      toast(`已复制单号：${b.dataset.ordCopy}`);
    }));
    container.querySelectorAll('[data-ord-fb]').forEach(elFb => elFb.addEventListener('click', () => {
      const ord = allOrders.find(x => x.id === elFb.dataset.ordFb);
      if (ord) openSampleFeedbackModal(rootEl, ord);
    }));
    container.querySelectorAll('[data-ord-edit]').forEach(b => b.addEventListener('click', () => {
      const ord = allOrders.find(x => x.id === b.dataset.ordEdit);
      if (ord) openEditSampleOrderModal(rootEl, ord);
    }));
    container.querySelectorAll('[data-ord-return]').forEach(b=>b.onclick=()=>openNewRefundModal(rootEl,allOrders.find(o=>o.id===b.dataset.ordReturn)));
    container.querySelectorAll('[data-ord-del]').forEach(b => b.addEventListener('click', () => {
      const ord = allOrders.find(x => x.id === b.dataset.ordDel);
      if (!ord) return;
      if (!window.confirm(`确定删除样品订单「${ord.id} · ${ord.creatorName}」吗？删除后无法恢复。`)) return;
      if(!store().deleteSampleOrder(ord.id))return toast('已出库的订单请通过退样管理处理');
      renderSamples(rootEl);
      toast(`已删除样品订单 ${ord.id}`);
    }));
  }

  function openSampleFeedbackModal(rootEl, ord) {
    let imgs = Array.isArray(ord.feedbackImages) ? [...ord.feedbackImages] : [];
    let txt = ord.feedbackText || '';
    const { body, close } = openModal(`样品反馈 · ${ord.id} (${ord.creatorName})`, '', 520);

    const draw = () => {
      body.innerHTML = `
        <div class="crmv3-gift-form">
          <label>
            <span>反馈文字</span>
            <textarea id="crmv6FbText" rows="3" placeholder="记录达人收样后的产品反馈、包装情况、拍摄建议或问题说明…">${esc(txt)}</textarea>
          </label>
          <div>
            <div style="font-size:12.5px;font-weight:600;color:#374151;margin-bottom:8px">反馈图片（最多 6 张）</div>
            <div class="crmv6-voucher-list">
              ${imgs.map((src, idx) => `
                <div class="crmv6-voucher-thumb">
                  <img src="${esc(src)}" alt="反馈图片" />
                  <button type="button" class="crmv6-voucher-del" data-fb-img-del="${idx}" title="删除图片">×</button>
                </div>
              `).join('')}
              ${imgs.length < 6 ? `
                <label class="crmv6-voucher-add">
                  <input type="file" id="crmv6FbFile" accept="image/*" multiple style="display:none" />
                  <span class="crmv6-voucher-plus">+</span>
                  <span>上传图片</span>
                </label>
              ` : ''}
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px">
            <button type="button" class="crmi-btn" data-cancel>取消</button>
            <button type="button" class="crmi-btn crmi-btn-primary" id="crmv6FbSave">保存反馈</button>
          </div>
        </div>
      `;
      body.querySelector('#crmv6FbText')?.addEventListener('input', e => { txt = e.target.value; });
      body.querySelector('#crmv6FbFile')?.addEventListener('change', e => {
        const files = [...(e.target.files || [])].slice(0, 6 - imgs.length);
        if (!files.length) return;
        let done = 0;
        files.forEach(f => {
          const reader = new FileReader();
          reader.onload = () => {
            imgs.push(String(reader.result || ''));
            done++;
            if (done === files.length) draw();
          };
          reader.readAsDataURL(f);
        });
      });
      body.querySelectorAll('[data-fb-img-del]').forEach(b => b.addEventListener('click', () => {
        imgs.splice(Number(b.dataset.fbImgDel), 1);
        draw();
      }));
      body.querySelector('[data-cancel]')?.addEventListener('click', close);
      body.querySelector('#crmv6FbSave')?.addEventListener('click', () => {
        store().updateSampleOrder(ord.id, { feedbackText: txt, feedbackImages: imgs });
        close();
        renderSamples(rootEl);
        toast(`已保存「${ord.creatorName}」样品反馈`);
      });
    };
    draw();
  }

  function openEditSampleOrderModal(rootEl, ord) {
    const first = (ord.items || [])[0] || { sku: '', spec: '', qty: 1 };
    const { body, close } = openModal(`编辑样品订单 · ${ord.id}`, `
      <form id="crmv6EditOrderForm" class="crmv3-gift-form">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label><span>达人名称 *</span><input name="creatorName" value="${esc(ord.creatorName)}" required /></label>
          <label><span>达人 UID</span><input name="creatorUid" value="${esc(ord.creatorUid || '')}" placeholder="输入抖音 UID" /></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div style="grid-column:1/-1"><span style="display:block;margin-bottom:6px">内容形式（多选）</span>${formatPicker(ord.contentType)}</div>
          <label><span>品类</span><input name="category" value="${esc(ord.category || 'miniso-毛绒')}" placeholder="如：miniso-毛绒" /></label>
          <label><span>寄样产品69码</span><input name="barcode69" value="${esc(ord.barcode69 || '')}" placeholder="如：6977653621576" /></label>
        </div>
        <div style="display:grid;grid-template-columns:1.6fr 1fr 0.6fr;gap:10px">
          <label><span>申请样品 *</span><input name="sku" value="${esc(first.sku)}" required /></label>
          <label><span>规格</span><input name="spec" value="${esc(first.spec || '')}" /></label>
          <label><span>数量</span><input type="number" name="qty" min="1" value="${num(first.qty) || 1}" /></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label><span>收件人</span><input name="recipientName" value="${esc(ord.recipientName || '')}" required /></label>
          <label><span>收件手机号</span><input name="recipientPhone" value="${esc(ord.recipientPhone || '')}" /></label>
        </div>
        <label><span>收货地址</span><input name="recipientAddress" value="${esc(ord.recipientAddress || '')}" /></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label><span>跟进人</span><input data-person="sender" name="sender" value="${esc(ord.sender || '')}" /></label>
          <label><span>订单状态</span>
            <select name="status">
              ${['草稿', '待审核', '待发货', '已发货', '已签收', '已驳回'].map(s => `<option value="${s}" ${ord.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </label>
        </div>
        ${noteField(ord.note)}
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">保存修改</button>
        </div>
      </form>
    `, 560);
    body.querySelector('[data-cancel]')?.addEventListener('click', close);
    bindFormatPicker(body);
    body.querySelector('[name=status]').disabled=true;
    body.querySelectorAll('[name=sku],[name=spec],[name=barcode69],[name=category]').forEach(n=>n.readOnly=true);
    if(ord.shippedAt)body.querySelector('[name=qty]').readOnly=true;
    body.querySelector('#crmv6EditOrderForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.senderId = e.target.elements.sender.dataset.accountId;
      if(!store().updateSampleOrder(ord.id, fd))return toast('库存不足或样品已出库，无法修改');
      close();
      renderSamples(rootEl);
      toast(`已保存样品订单 ${ord.id} 的修改`);
    });
  }

  // ---------- 子视图 2：新增申样（按入口清晰分离：子项目锁定模式 vs 样品管理自由选人模式） ----------
  function renderNewSampleApplyView(container, rootEl) {
    if (!ui.applyDraft) ui.applyDraft = createFreshApplyDraft({ source: 'samples' });
    const d = ui.applyDraft;
    if (!d.batch) return renderUidApply(container, rootEl);
    const isLockedSub = d.source === 'subproject';
    const isProjectMode = isLockedSub || d.pickMode === 'project';
    const projects = store().getProjects();
    if (isProjectMode && !d.projectId && projects.length) d.projectId = projects[0].id;
    const subs = d.projectId ? store().getSubProjectsByProject(d.projectId) : [];
    if (isProjectMode && subs.length && !subs.some(s => s.id === d.subProjectId)) d.subProjectId = subs[0].id;
    const activeProj = projects.find(p => p.id === d.projectId);
    const activeSub = subs.find(s => s.id === d.subProjectId);

    const totalSkuQty = (d.items || []).reduce((sum, it) => sum + (num(it.qty) || 1), 0);

    const existingOrders = store().getSampleOrders();
    const dupWarnings = [];
    d.targets.forEach(t => {
      if (t.recipientPhone) {
        const hit = existingOrders.find(o => o.recipientPhone === t.recipientPhone && o.creatorName !== t.creatorName);
        if (hit) dupWarnings.push(`达人「${t.creatorName}」与「${hit.creatorName}」收货手机号一致，请注意核实`);
      }
      if (t.creatorName && isProjectMode && d.subProjectId) {
        const recent = existingOrders.find(o => o.creatorName === t.creatorName && o.subProjectId === d.subProjectId && o.status !== '已驳回');
        if (recent) dupWarnings.push(`达人「${t.creatorName}」在本子项目已有申样单 ${recent.id}`);
      }
    });

    container.innerHTML = `
      <!-- 第 1 步：选择合作对象 -->
      <div class="crmi-card crmv6-form-card">
        <div class="crmv6-sec-head">
          <div class="crmv6-sec-title"><i></i>1. 选择合作对象</div>
        </div>

        ${isLockedSub ? `
          <div class="crmv6-locked-bar">
            <span class="crmv6-lock-pill">来自子项目 · 已锁定归属</span>
            <span class="crmv6-lock-path">【${esc(activeProj?.brand || '')}】${esc(activeProj?.name || '')} <b>/</b> ${esc(activeSub?.name || '')}</span>
            <span class="crmv6-lock-tip">仅可为当前子项目合作达人发起申样</span>
          </div>
        ` : `
          <div class="crmv6-source-panel">
            <div class="crmv6-mode-tabs" role="tablist">
              <button type="button" class="crmv6-mode-tab ${d.pickMode === 'project' ? 'active' : ''}" data-ap-pmode="project">
                <strong>按项目 / 子项目选人</strong>
                <span>选择所属项目后，从该子项目合作达人中勾选</span>
              </button>
              <button type="button" class="crmv6-mode-tab ${d.pickMode === 'pool' ? 'active' : ''}" data-ap-pmode="pool">
                <strong>从达人库选人</strong>
                <span>不绑定子项目，直接从达人库中勾选达人发起申样</span>
              </button>
            </div>
            ${d.pickMode === 'project' ? `
              <div class="crmv6-proj-row">
                <label>
                  <span>所属项目</span>
                  <select id="apProjSel" class="crmv4-select">
                    ${projects.map(p => `<option value="${esc(p.id)}" ${p.id === d.projectId ? 'selected' : ''}>【${esc(p.brand)}】${esc(p.name)}</option>`).join('')}
                  </select>
                </label>
                <label>
                  <span>所属子项目</span>
                  <select id="apSubSel" class="crmv4-select">
                    ${subs.map(s => `<option value="${esc(s.id)}" ${s.id === d.subProjectId ? 'selected' : ''}>${esc(s.name)}</option>`).join('') || '<option value="">暂无子项目</option>'}
                  </select>
                </label>
              </div>
            ` : ''}
          </div>
        `}

        ${dupWarnings.length ? `
          <div class="crmv6-warn-banner">⚠ 提示：${dupWarnings.map(w => esc(w)).join('；')}</div>
        ` : ''}

        ${d.targets.length ? `
          <div class="crmi-table-wrap">
            <table class="crmi-table crmv6-edit-table">
              <thead>
                <tr>
                  <th style="width:170px">合作达人 *</th>
                  <th style="width:110px">收件人 *</th>
                  <th style="width:130px">手机号 *</th>
                  <th>详细收货地址 *</th>
                  <th style="width:122px;text-align:center">操作</th>
                </tr>
              </thead>
              <tbody>
                ${d.targets.map((t, idx) => `
                  <tr>
                    <td>
                      <strong>${esc(t.creatorName)}</strong>
                      <div class="crmi-sub">UID ${esc(t.creatorUid || '—')}</div>
                    </td>
                    <td><input type="text" class="crmv6-cell-inp" data-t-field="recipientName" data-t-idx="${idx}" value="${esc(t.recipientName)}" placeholder="姓名" /></td>
                    <td><input type="text" class="crmv6-cell-inp" data-t-field="recipientPhone" data-t-idx="${idx}" value="${esc(t.recipientPhone)}" placeholder="11位手机号" /></td>
                    <td><input type="text" class="crmv6-cell-inp" data-t-field="recipientAddress" data-t-idx="${idx}" value="${esc(t.recipientAddress)}" placeholder="省市区 + 街道门牌号" /></td>
                    <td style="text-align:center">
                      <div style="display:inline-flex;gap:8px">
                        <button type="button" class="crmv4-op-a" data-t-parse="${idx}">粘贴地址</button>
                        <button type="button" class="crmv4-op-a is-del" data-t-del="${idx}">移除</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div class="crmv6-sec-foot">
            <div style="display:flex;gap:14px;align-items:center">
              ${isProjectMode
                ? `<button type="button" class="crmv6-add-link" id="apPickFromSub">+ 补充本子项目其他达人</button>`
                : `<button type="button" class="crmv6-add-link" id="apPickFromPool">+ 从达人库继续添加</button>`}
            </div>
            <span style="font-size:12px;color:#8B95A5">已选 <b>${d.targets.length}</b> 位合作达人</span>
          </div>
        ` : `
          <div class="crmv6-empty-cta">
            <p>${isProjectMode ? `尚未选择「${esc(activeSub?.name || '当前子项目')}」的申样达人` : '尚未选择申样达人，请从达人库中勾选'}</p>
            <div style="display:flex;gap:10px;justify-content:center">
              ${isProjectMode
                ? `<button type="button" class="crmi-btn crmi-btn-sm crmi-btn-primary" id="apEmptyPickSub" ${d.subProjectId ? '' : 'disabled'}>+ 选择本子项目达人</button>`
                : `<button type="button" class="crmi-btn crmi-btn-sm crmi-btn-primary" id="apEmptyPickPool">+ 从达人库选人</button>`}
            </div>
          </div>
        `}
      </div>

      <!-- 第 2 步：选择合作商品（精简 4 列） -->
      <div class="crmi-card crmv6-form-card">
        <div class="crmv6-sec-head">
          <div class="crmv6-sec-title"><i></i>2. 选择合作商品 <span class="crmv6-sec-chip">已添加 ${d.items.length} 个商品 / 共 ${totalSkuQty} 件</span></div>
        </div>

        <div class="crmi-table-wrap">
          <table class="crmi-table crmv6-edit-table">
            <thead>
              <tr>
                <th>商品名称 (SKU) *</th>
                <th style="width:200px">寄样规格</th>
                <th style="width:100px;text-align:center">申样数量</th>
                <th style="width:140px">样品跟进人</th>
                ${d.approvalMode==='approve'?'<th style="width:148px">审批人</th>':''}
                <th style="width:86px;text-align:center">操作</th>
              </tr>
            </thead>
            <tbody>
              ${d.items.map((it, idx) => `
                <tr>
                  <td><input type="text" class="crmv6-cell-inp" data-i-field="sku" data-i-idx="${idx}" value="${esc(it.sku)}" placeholder="输入商品名称" /></td>
                  <td><input type="text" class="crmv6-cell-inp" data-i-field="spec" data-i-idx="${idx}" value="${esc(it.spec)}" placeholder="如：常规礼盒装" /></td>
                  <td><input type="number" min="1" class="crmv6-cell-inp" style="text-align:center" data-i-field="qty" data-i-idx="${idx}" value="${num(it.qty) || 1}" /></td>
                  <td><input class="crmv6-cell-inp" data-person="sender" data-i-field="sender" data-i-idx="${idx}" value="${esc(it.sender||'')}" placeholder="输入姓名搜索"></td>
                  ${d.approvalMode==='approve'?`<td><input class="crmv6-cell-inp" data-person="approver" data-i-field="approver" data-i-idx="${idx}" value="${esc(it.approver||'')}" placeholder="默认 · ${esc(d.approver)}"></td>`:''}
                  <td style="text-align:center">
                    <button type="button" class="crmv4-op-a is-del" data-i-del="${idx}">移除</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="crmv6-sec-foot">
          <span style="color:#64748b;font-size:12px">提交审批时，每位达人每行商品单独成单，跟进人留空时使用当前账号，审批人留空时使用默认审批人。</span>
          <button type="button" class="crmv6-add-link" id="apAddSku">+ 添加商品 (${d.items.length}/10)</button>
        </div>
      </div>

      <!-- 第 3 步：确认合作约定 -->
      <div class="crmi-card crmv6-form-card">
        <div class="crmv6-sec-head">
          <div class="crmv6-sec-title"><i></i>3. 确认合作约定</div>
        </div>
        <div class="crmv6-agree-grid">
          <div class="crmv6-agree-row">
            <div class="crmv6-agree-label"><span class="crmv6-req">*</span>内容形式</div>
            ${formatPicker(d.contentType)}
            <span style="font-size:12px;color:#64748b;align-self:center;white-space:nowrap">可多选</span>
          </div>

          <div class="crmv6-agree-row">
            <div class="crmv6-agree-label">寄样方式</div>
            <select id="apSampleMode" class="crmv6-cell-inp" style="max-width:120px"><option>赠样</option><option ${d.loan?'selected':''}>借样</option></select>
            <label id="apDueBox" style="display:${d.loan?'flex':'none'};align-items:center;gap:8px">应还日期<input type="date" id="apDue" class="crmv6-cell-inp" min="${store().todayIso()}" value="${esc(d.loanDue)}"></label>
          </div>
          <div class="crmv6-agree-row">
            <div class="crmv6-agree-label">审批流向</div>
            <div class="crmv6-radio-group">
              <button type="button" class="crmv6-radio-pill ${d.approvalMode === 'approve' ? 'active' : ''}" data-ap-appr="approve">提交主管审批（进入样品审批）</button>
              <button type="button" class="crmv6-radio-pill ${d.approvalMode === 'auto' ? 'active' : ''}" data-ap-appr="auto">免审直达待发货</button>
            </div>
          </div>

          ${d.approvalMode === 'approve' ? `
            <div class="crmv6-agree-row">
              <div class="crmv6-agree-label"><span class="crmv6-req">*</span>默认审批人</div>
              <input id="apReviewer" data-person="approver" class="crmv4-select" value="${esc(d.approver)}" placeholder="输入姓名搜索">
            </div>
          ` : ''}

          <div class="crmv6-agree-row">
            <div class="crmv6-agree-label">补充备注</div>
            <div style="flex:1;min-width:0">
              <textarea id="apNote" class="crmv6-textarea" maxlength="200" rows="3" placeholder="请填写补充约定、发布时间要求、品牌红线或寄样包装备注…">${esc(d.note)}</textarea>
              <div style="text-align:right;font-size:11px;color:#9CA3AF;margin-top:3px"><span id="apNoteCount">${(d.note || '').length}</span> / 200</div>
            </div>
          </div>
        </div>

        <div class="crmv6-submit-bar">
          <button type="button" class="crmi-btn" id="apBtnCancel">取消</button>
          <button type="button" class="crmi-btn crmi-btn-primary" id="apBtnSubmit">确认申样</button>
        </div>
      </div>
    `;

    // 模式切换（仅样品管理入口可用）
    container.querySelectorAll('[data-ap-pmode]').forEach(b => b.addEventListener('click', () => {
      const next = b.dataset.apPmode;
      if (d.pickMode === next) return;
      d.pickMode = next;
      d.targets = [];
      renderSamples(rootEl);
    }));
    container.querySelector('#apProjSel')?.addEventListener('change', e => {
      d.projectId = e.target.value;
      const nextSubs = d.projectId ? store().getSubProjectsByProject(d.projectId) : [];
      d.subProjectId = nextSubs[0]?.id || '';
      d.targets = [];
      renderSamples(rootEl);
    });
    container.querySelector('#apSubSel')?.addEventListener('change', e => {
      d.subProjectId = e.target.value;
      d.targets = [];
      renderSamples(rootEl);
    });
    container.querySelectorAll('[data-t-field]').forEach(inp => inp.addEventListener('input', () => {
      const idx = Number(inp.dataset.tIdx);
      if (d.targets[idx]) d.targets[idx][inp.dataset.tField] = inp.value;
    }));
    container.querySelectorAll('[data-t-del]').forEach(b => b.addEventListener('click', () => {
      d.targets.splice(Number(b.dataset.tDel), 1);
      renderSamples(rootEl);
    }));
    container.querySelectorAll('[data-t-parse]').forEach(b => b.addEventListener('click', () => {
      const idx = Number(b.dataset.tParse);
      openWechatAddrParseModal(d.targets[idx], () => renderSamples(rootEl));
    }));

    const pickSub = () => openPickSubCreatorsForSampleModal(d, () => renderSamples(rootEl));
    const pickPool = () => openPickPoolForSampleModal(d, () => renderSamples(rootEl));
    ['#apPickFromSub', '#apPickFromSubTop', '#apEmptyPickSub'].forEach(s => container.querySelector(s)?.addEventListener('click', pickSub));
    ['#apPickFromPool', '#apPickFromPoolTop', '#apEmptyPickPool'].forEach(s => container.querySelector(s)?.addEventListener('click', pickPool));

    container.querySelectorAll('[data-i-field]').forEach(inp => inp.addEventListener('input', () => {
      const idx = Number(inp.dataset.iIdx);
      const f = inp.dataset.iField;
      if (d.items[idx]) {
        if (inp.dataset.person) d.items[idx][f + 'Id'] = inp.dataset.accountId;
        d.items[idx][f] = f === 'qty' ? Number(inp.value || 1) : inp.value;
      }
    }));
    container.querySelector('#apSampleMode').onchange=ev=>{
      d.loan=ev.target.value==='借样';
      container.querySelector('#apDueBox').style.display=d.loan?'flex':'none';
    };
    container.querySelector('#apDue').onchange=ev=>{d.loanDue=ev.target.value;};
    container.querySelectorAll('[data-i-field=sku]').forEach((n,i)=>window.CrmCommerce.bindStock(n.closest('tr'),d.items[i],d.targets.length||1));
    container.querySelectorAll('[data-i-del]').forEach(b => b.addEventListener('click', () => {
      const idx = Number(b.dataset.iDel);
      if (d.items.length > 1) d.items.splice(idx, 1);
      else d.items[0] = { sku: '', spec: '常规装', qty: 1 };
      renderSamples(rootEl);
    }));
    container.querySelector('#apAddSku')?.addEventListener('click', () => {
      if (d.items.length >= 10) { toast('单次最多添加 10 个商品'); return; }
      d.items.push({ sku: '', spec: '常规装', qty: 1 });
      renderSamples(rootEl);
    });
    container.querySelector('#apUseSubSku')?.addEventListener('click', () => {
      if (activeSub?.monthPlan?.sku) {
        d.items[0].stockId='';d.items[0].sku = activeSub.monthPlan.sku;
        renderSamples(rootEl);
        toast('已填入本子项目主打单品');
      }
    });

    bindFormatPicker(container, value => {
      d.contentType = value;
      d.coopMode = cooperationModes(value);
    });
    container.querySelector('#apCategory')?.addEventListener('input', e => { d.category = e.target.value; });
    container.querySelector('#apBarcode69')?.addEventListener('input', e => { d.barcode69 = e.target.value; });
    container.querySelectorAll('[data-ap-appr]').forEach(b => b.addEventListener('click', () => {
      d.approvalMode = b.dataset.apAppr;
      renderSamples(rootEl);
    }));
    container.querySelector('#apReviewer')?.addEventListener('input', e => {
      d.approver = e.target.value;
      d.approverId = e.target.dataset.accountId;
      container.querySelectorAll('[data-i-field=approver]').forEach(input => input.placeholder = '默认 · ' + d.approver);
    });
    container.querySelector('#apNote')?.addEventListener('input', e => {
      d.note = e.target.value;
      const c = container.querySelector('#apNoteCount');
      if (c) c.textContent = String(d.note.length);
    });

    container.querySelector('#apBtnCancel')?.addEventListener('click', () => {
      ui.applyDraft = null;
      ui.sampleSubView = 'orders';
      renderSamples(rootEl);
    });
    container.querySelector('#apBtnSubmit')?.addEventListener('click', () => {
      const validTargets = d.targets.filter(t => (t.creatorName || '').trim());
      if (!validTargets.length) { toast('请至少选择 1 位合作达人'); return; }
      const validItems = d.items.filter(it => (it.sku || '').trim());
      if (!validItems.length) { toast('请至少填写 1 个合作商品'); return; }
      if(d.loan && (!d.loanDue || d.loanDue<store().todayIso()))return toast('请填写有效的应还日期');
      const missingGoal=container.querySelector('.g-assignment select:invalid');
      if(missingGoal){missingGoal.focus();return toast('请选择重点品的负责商务和方向');}
      const problem=window.CrmCommerce.validate(validItems,validTargets.length,undefined,d.contentType);
      if(problem)return toast(problem);
      const missingAddr = validTargets.find(t => !(t.recipientPhone || '').trim() || !(t.recipientAddress || '').trim());
      if (missingAddr) { toast(`请完善达人「${missingAddr.creatorName}」的手机号与收货地址`); return; }
      if (d.approvalMode === 'approve' && validItems.some(it => !it.approver?.trim() && !d.approver?.trim())) { toast('请填写样品审批人或默认审批人'); return; }

      const created = store().createSampleOrdersBatch({
        projectId: isProjectMode ? (d.projectId || '') : '',
        subProjectId: isProjectMode ? (d.subProjectId || '') : '',
        targets: validTargets, approverId: d.approverId,
        splitItems:true, loanDue:d.loan?d.loanDue:'',
        items: validItems.map(it=>({...it,...window.CrmCommerce.itemInfo(it.stockId)})),
        coopMode: d.coopMode,
        contentType: d.contentType || '种草-视频',
        category: d.category || 'miniso-毛绒',
        barcode69: d.barcode69 || '',
        feeCost: 0,
        otherCost: 0,
        note: d.note,
        isDraft: false,
        approvalMode: d.approvalMode === 'auto' ? 'direct' : 'approve',
        approver: d.approvalMode === 'approve' ? (d.approver || '廖露露') : ''
      });
      if (!created.length) return toast('申样保存失败，请检查本地存储');
      ui.applyDraft = null;
      ui.orderStatus = [];
      const goApprove = d.approvalMode === 'approve';
      if (window.__crmSwitchExtView) {
        window.__crmSwitchExtView(goApprove ? 'sample-approve' : 'samples');
      } else {
        ui.sampleSubView = goApprove ? 'approve' : 'orders';
        renderSamples(rootEl);
      }
      toast(goApprove
        ? `已提交 ${created.length} 条申样单进入【样品审批】`
        : `已生成 ${created.length} 条待发货样品单`);
    });
  }

  // ---------- 子视图 3：样品审批（精简高颜值表格版 · 三角色权限隔离） ----------
  function renderSampleApproveView(container, rootEl, allOrders) {
    const curAcc = store().getCurrentAccount ? store().getCurrentAccount() : { id: 'u_lulu', name: '廖露露', role: 'approver', roleLabel: '审核主管' };
    const projMap = new Map(store().getProjects().map(p => [p.id, p]));
    const subMap = new Map(store().getSubProjects().map(s => [s.id, s]));
    const approvers = (store().getApprovers ? store().getApprovers() : [
      { name: '廖露露', role: '商务主管' },
      { name: '李娅', role: '媒介组长' },
      { name: '王钰冰', role: '媒介组长' }
    ]);

    const deriveApprState = o => {
      if (o.status === '待审核') return '待审核';
      if (o.status === '已驳回') return '已驳回';
      if (o.status === '已撤回') return '已撤回';
      return '已通过';
    };

    const isInitiatedByMe = o => (o.createdBy || o.sender) === curAcc.name;
    const isTodoForMe = o => o.status === '待审核' && (curAcc.role === 'admin' ? true : store().assignedTo(o, curAcc));
    const isDoneByMe = o => {
      if (o.status === '待审核' || o.status === '已撤回') return false;
      if (curAcc.role === 'admin') return Boolean(o.approvedBy && o.approvedBy !== '自动免审');
      return (o.approvedBy === curAcc.name) || ((store().assignedTo(o, curAcc)) && o.approvedBy !== '自动免审');
    };

    // 1. 按角色生成可见视角 Tab
    const tabDefs = [];
    if (curAcc.role === 'approver' || curAcc.role === 'admin') {
      tabDefs.push({ key: 'todo', label: '待我审批', count: allOrders.filter(isTodoForMe).length, warn: true });
      tabDefs.push({ key: 'done', label: '我已审批', count: allOrders.filter(isDoneByMe).length });
    }
    tabDefs.push({ key: 'mine', label: '我发起的', count: allOrders.filter(isInitiatedByMe).length });
    if (curAcc.role === 'admin') {
      tabDefs.push({ key: 'all', label: '全部记录', count: allOrders.length });
    }
    if (!tabDefs.some(t => t.key === ui.apprTab)) ui.apprTab = tabDefs[0].key;

    // 2. 当前视角基础数据集
    const scopeOrders = allOrders.filter(o => {
      if (ui.apprTab === 'todo') return isTodoForMe(o);
      if (ui.apprTab === 'done') return isDoneByMe(o);
      if (ui.apprTab === 'mine') return isInitiatedByMe(o);
      return true;
    });

    // 3. 单行筛选栏过滤
    const rows = scopeOrders.filter(o => {
      const d = String(o.createdAt || '').slice(0, 10);
      if (ui.apprDateStart && d && d < ui.apprDateStart) return false;
      if (ui.apprDateEnd && d && d > ui.apprDateEnd) return false;
      if (ui.apprKeyword.trim()) {
        const kw = ui.apprKeyword.trim().toLowerCase();
        const skuTxt = (o.items || []).map(i => `${i.sku || ''} ${i.spec || ''} ${i.barcode69 || ''}`).join(' ');
        if (!`${o.id || ''} ${o.creatorName || ''} ${o.creatorUid || ''} ${skuTxt} ${o.note || ''} ${o.createdBy || ''} ${o.sender || ''}`.toLowerCase().includes(kw)) return false;
      }
      if (ui.apprApprover && (o.approver || '廖露露') !== ui.apprApprover) return false;
      if (ui.apprStateFilter && deriveApprState(o) !== ui.apprStateFilter) return false;
      return true;
    });

    const canSelectBatch = ui.apprTab === 'todo' || (ui.apprTab === 'all' && curAcc.role === 'admin');
    const selectableRows = canSelectBatch ? rows.filter(o => o.status === '待审核') : [];
    [...ui.selectedApproveIds].forEach(id => {
      if (!selectableRows.some(w => w.id === id)) ui.selectedApproveIds.delete(id);
    });


    const stateBadgeHtml = o => {
      const st = deriveApprState(o);
      if (st === '待审核') return `<span class="crmi-tag crmi-t-amber">审批中</span>`;
      if (st === '已通过') return `<span class="crmi-tag crmi-t-green">已通过</span>`;
      if (st === '已驳回') return `<span class="crmi-tag crmi-t-red">已驳回</span>`;
      return `<span class="crmi-tag crmi-t-gray">已撤回</span>`;
    };

    container.innerHTML = `
      <!-- 样品审批筛选 -->
      <div class="crmi-card crmv6-filter-card crmv7-appr-fcard">
        <div class="crmv7-appr-frow">
          <label class="crmv7-af-item">
            <span>申请时间</span>
            <div class="crmv6-date-pair">
              <input type="date" id="fApprDateStart" value="${esc(ui.apprDateStart)}" aria-label="开始日期" />
              <em>~</em>
              <input type="date" id="fApprDateEnd" value="${esc(ui.apprDateEnd)}" aria-label="结束日期" />
            </div>
          </label>
          <label class="crmv7-af-item is-keyword">
            <span>关键词</span>
            <input type="text" id="fApprKw" value="${esc(ui.apprKeyword)}" placeholder="申请 ID、达人、商品或发起人" />
          </label>
          ${ui.apprTab !== 'todo' ? `
            <label class="crmv7-af-item">
              <span>审批状态</span>
              <select id="fApprState">
                <option value="">全部状态</option>
                ${['待审核', '已通过', '已驳回', '已撤回'].map(s => `<option value="${s}" ${ui.apprStateFilter === s ? 'selected' : ''}>${s === '待审核' ? '审批中' : s}</option>`).join('')}
              </select>
            </label>
          ` : curAcc.role === 'admin' ? `
            <label class="crmv7-af-item">
              <span>指定审批人</span>
              <select id="fApprApprover">
                <option value="">全部审批人</option>
                ${approvers.map(a => `<option value="${esc(a.name)}" ${ui.apprApprover === a.name ? 'selected' : ''}>${esc(a.name)}（${esc(a.role)}）</option>`).join('')}
              </select>
            </label>
          ` : ''}
          <div class="crmv7-af-actions">
            <button type="button" class="crmi-btn crmi-btn-primary" id="fApprSearchBtn">搜索</button>
            <button type="button" class="crmi-btn" id="fApprResetBtn">重置</button>
          </div>
        </div>
      </div>

      <!-- 主表格卡片 -->
      <div class="crmi-card crmv7-appr-tcard">
        ${tabDefs.length > 1 ? `<div class="crmv7-appr-tabbar">
          <div class="crmv7-appr-tabs" role="tablist">
            ${tabDefs.map(t => `
              <button type="button" class="crmv7-appr-tab ${ui.apprTab === t.key ? 'active' : ''}" data-appr-tab="${t.key}">
                <span>${t.label}</span>
                <em class="${t.warn && t.count > 0 ? 'is-warn' : ''}">${t.count}</em>
              </button>
            `).join('')}
          </div>
          <div class="crmv7-appr-bar-right">
            ${canSelectBatch && selectableRows.length ? `
              <button type="button" class="crmi-btn crmi-btn-sm" id="crmv6BatchReject" ${ui.selectedApproveIds.size ? '' : 'disabled'}>批量驳回</button>
              <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-primary" id="crmv6BatchPass" ${ui.selectedApproveIds.size ? '' : 'disabled'}>批量通过${ui.selectedApproveIds.size ? ` (${ui.selectedApproveIds.size})` : ''}</button>
            ` : `<span class="crmv6-bl-gcount">共 ${rows.length} 条记录</span>`}
          </div>
        </div>` : ''}

        <div class="crmi-table-wrap">
          <table class="crmi-table crmv4-exec-table crmv6-order-table crmv7-appr-table">
            <thead>
              <tr>
                ${canSelectBatch ? `<th style="width:42px;text-align:center"><input type="checkbox" id="apprCheckAll" ${selectableRows.length && ui.selectedApproveIds.size === selectableRows.length ? 'checked' : ''} ${selectableRows.length ? '' : 'disabled'} aria-label="全选待审批申样单" /></th>` : ''}
                <th class="ap-id">申请 ID / 状态</th>
                <th class="ap-creator">达人名称</th>
                <th>所属项目 / 子项目</th>
                <th class="ap-format">内容形式</th>
                <th>申请样品 / 数量</th>
                <th class="ap-progress">${ui.apprTab === 'mine' ? '当前审批进度' : '审批流转'}</th>
                <th>备注 / 审批意见</th>
                <th class="ap-time">${ui.apprTab === 'done' ? '审批时间' : '提交时间'}</th>
                <th class="ap-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(o => {
                const s = subMap.get(o.subProjectId);
                const p = projMap.get(o.projectId);
                const checked = ui.selectedApproveIds.has(o.id);
                const apName = o.approver || '廖露露';
                const initName = o.createdBy || o.sender || '—';
                const st = deriveApprState(o);
                const formatTag = formatTags(o.contentType);
                const isPending = o.status === '待审核';
                return `
                  <tr class="${checked ? 'is-row-checked' : ''}">
                    ${canSelectBatch ? `<td style="text-align:center">${isPending ? `<input type="checkbox" class="crmv6-appr-chk" data-appr-id="${esc(o.id)}" ${checked ? 'checked' : ''} />` : '<span style="color:#E2E8F0">—</span>'}</td>` : ''}
                    <td>
                      <code class="crmv7-appr-id">${esc(o.id)}</code>
                      <div style="margin-top:5px">${stateBadgeHtml(o)}</div>
                    </td>
                    <td>
                      <button type="button" class="crmv3-creator-link" data-crmv3-profile="${esc(o.creatorRecordId || o.creatorName)}">${esc(o.creatorName)}</button>
                      <div class="crmv7-appr-uid">UID ${esc(o.creatorUid || '—')}</div>
                      <div class="ap-mobile-format">${formatTag}</div>
                    </td>
                    <td>
                      ${s ? `
                        <div class="crmv7-appr-sub" title="${esc(s.name)}">${esc(s.name)}</div>
                        <div class="crmv7-appr-proj" title="${esc(p?.name || '')}">${esc(p ? `【${p.brand}】${p.name}` : '')}</div>
                      ` : '<span class="crmv7-appr-proj">独立申样</span>'}
                    </td>
                    <td class="ap-format">${formatTag}</td>
                    <td>
                      <div class="crmv7-sku-list">
                        ${(o.items || []).map(it => `
                          <div class="crmv7-sku-row">
                            <span class="crmv7-sku-title" title="${esc(it.sku)}">${esc(it.sku)}</span>
                            <span class="crmv7-sku-pill">${esc(it.spec || '常规')} ×<b>${num(it.qty) || 1}</b></span>
                          </div>
                        `).join('')}
                      </div>
                      <div class="ap-sender">跟进人 · ${esc(o.sender || '—')}</div>
                    </td>
                    <td>
                      ${ui.apprTab === 'mine' ? `
                        <div class="crmv7-flow-cell">
                          ${st === '待审核'
                            ? `<span class="crmv6-ap-badge"><i class="crmv6-ap-dot">${esc(apName.slice(0, 1))}</i>${o.approverId === '' ? '待管理员代审 · ' : '等待 '}${esc(apName)}</span>`
                            : st === '已通过'
                              ? `<span class="crmv7-flow-ok">✓ ${esc(o.approvedBy || apName)} 已通过</span>`
                              : st === '已驳回'
                                ? `<span class="crmv7-flow-rej">✕ ${esc(o.approvedBy || apName)} 已驳回</span>`
                                : `<span class="crmv7-flow-muted">已撤回申请</span>`}
                        </div>
                      ` : `
                        <div class="crmv7-flow-pair">
                          <span class="crmi-owner-pill">${esc(initName)}</span>
                          <span class="crmv7-flow-arr">→</span>
                          <span class="crmv6-ap-badge"><i class="crmv6-ap-dot">${esc(apName.slice(0, 1))}</i>${esc(apName)}</span>
                        </div>
                      `}
                    </td>
                    <td>
                      ${st === '已驳回' && o.rejectReason
                        ? `<div class="crmv7-rej-note">驳回：${esc(o.rejectReason)}</div>`
                        : `<div class="crmv7-appr-note" title="${esc(o.note || '')}">${esc(o.note || '无特殊备注')}</div>`}
                      ${st === '已通过' && o.approvedAt ? `<div class="crmv7-appr-proj" style="margin-top:3px">已转【样品管理 · ${esc(o.status)}】</div>` : ''}
                    </td>
                    <td class="crmv7-appr-time">${esc((ui.apprTab === 'done' && o.approvedAt) ? o.approvedAt : (o.createdAt || '—'))}</td>
                    <td style="text-align:center">
                      <div class="crmv7-appr-ops">
                        ${(ui.apprTab === 'todo' || (ui.apprTab === 'all' && curAcc.role === 'admin' && isPending)) ? `
                          <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-primary" data-appr-pass="${esc(o.id)}">${ui.apprTab === 'all' && apName !== curAcc.name ? '代审' : '通过'}</button>
                          <button type="button" class="crmi-btn crmi-btn-sm" data-appr-reject="${esc(o.id)}">驳回</button>
                          <button type="button" class="crmv4-op-a" data-appr-trail="${esc(o.id)}">轨迹</button>
                        ` : ui.apprTab === 'mine' ? (
                          isPending ? `
                            <button type="button" class="crmv4-op-a is-del" data-appr-withdraw="${esc(o.id)}">撤回</button>
                          ` : (st === '已驳回' || st === '已撤回') ? `
                            <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-soft" data-appr-resubmit="${esc(o.id)}">修改重提</button>
                            <button type="button" class="crmv4-op-a" data-appr-trail="${esc(o.id)}">轨迹</button>
                          ` : `
                            <button type="button" class="crmv4-op-a" data-appr-trail="${esc(o.id)}">查看轨迹</button>
                          `
                        ) : `
                          <button type="button" class="crmv4-op-a" data-appr-trail="${esc(o.id)}">查看轨迹</button>
                        `}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('') || `<tr><td colspan="${canSelectBatch ? 10 : 9}" style="text-align:center;color:#9CA3AF;padding:48px">${ui.apprTab === 'todo' ? '🎉 当前没有待您审批的申样单' : (ui.apprTab === 'mine' ? '暂未发起申样审批，请从样品管理新增' : '暂无符合条件的审批记录')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    // Tab 切换
    container.querySelectorAll('[data-appr-tab]').forEach(btn => btn.addEventListener('click', () => {
      ui.apprTab = btn.dataset.apprTab;
      ui.apprStateFilter = '';
      ui.selectedApproveIds.clear();
      renderSamples(rootEl);
    }));

    const applyApprFilters = () => {
      ui.apprDateStart = container.querySelector('#fApprDateStart')?.value || '';
      ui.apprDateEnd = container.querySelector('#fApprDateEnd')?.value || '';
      ui.apprKeyword = container.querySelector('#fApprKw')?.value || '';
      ui.apprApprover = container.querySelector('#fApprApprover')?.value || '';
      ui.apprStateFilter = container.querySelector('#fApprState')?.value || '';
      renderSamples(rootEl);
    };
    container.querySelector('#fApprSearchBtn')?.addEventListener('click', applyApprFilters);
    container.querySelector('#fApprApprover')?.addEventListener('change', applyApprFilters);
    container.querySelector('#fApprState')?.addEventListener('change', applyApprFilters);
    container.querySelector('#fApprKw')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); applyApprFilters(); }
    });
    container.querySelector('#fApprResetBtn')?.addEventListener('click', () => {
      ui.apprDateStart = '';
      ui.apprDateEnd = '';
      ui.apprKeyword = '';
      ui.apprApprover = '';
      ui.apprStateFilter = '';
      renderSamples(rootEl);
    });

    const syncBarBatchBtns = () => {
      const btnPass = container.querySelector('#crmv6BatchPass');
      const btnRej = container.querySelector('#crmv6BatchReject');
      const n = ui.selectedApproveIds.size;
      if (btnPass) { btnPass.disabled = n === 0; btnPass.textContent = n ? `批量通过 (${n})` : '批量通过'; }
      if (btnRej) btnRej.disabled = n === 0;
    };

    container.querySelector('#apprCheckAll')?.addEventListener('change', e => {
      if (e.target.checked) selectableRows.forEach(w => ui.selectedApproveIds.add(w.id));
      else ui.selectedApproveIds.clear();
      container.querySelectorAll('.crmv6-appr-chk').forEach(c => {
        c.checked = e.target.checked;
        c.closest('tr')?.classList.toggle('is-row-checked', e.target.checked);
      });
      syncBarBatchBtns();
    });
    container.querySelectorAll('.crmv6-appr-chk').forEach(c => c.addEventListener('change', () => {
      if (c.checked) ui.selectedApproveIds.add(c.dataset.apprId);
      else ui.selectedApproveIds.delete(c.dataset.apprId);
      c.closest('tr')?.classList.toggle('is-row-checked', c.checked);
      const chkAll = container.querySelector('#apprCheckAll');
      if (chkAll) chkAll.checked = selectableRows.length > 0 && ui.selectedApproveIds.size === selectableRows.length;
      syncBarBatchBtns();
    }));

    const doApprove = (ids, decision) => {
      if (!ids.length) return;
      if (decision === 'reject') {
        openRejectReasonModal(reason => {
          const cnt = store().approveSampleOrders(ids, false, reason, curAcc.name);
          ids.forEach(id => ui.selectedApproveIds.delete(id));
          renderSamples(rootEl);
          toast(`已驳回 ${cnt} 条申样单，发起人可在「样品审批」查看驳回原因`);
        });
      } else {
        const cnt = store().approveSampleOrders(ids, true, '', curAcc.name);
        ids.forEach(id => ui.selectedApproveIds.delete(id));
        renderSamples(rootEl);
        toast(`已通过 ${cnt} 条申样单，已流转至【样品管理 · 待发货】`);
      }
    };

    container.querySelector('#crmv6BatchPass')?.addEventListener('click', () => doApprove([...ui.selectedApproveIds], 'pass'));
    container.querySelector('#crmv6BatchReject')?.addEventListener('click', () => doApprove([...ui.selectedApproveIds], 'reject'));
    container.querySelectorAll('[data-appr-pass]').forEach(b => b.addEventListener('click', () => doApprove([b.dataset.apprPass], 'pass')));
    container.querySelectorAll('[data-appr-reject]').forEach(b => b.addEventListener('click', () => doApprove([b.dataset.apprReject], 'reject')));

    container.querySelectorAll('[data-appr-withdraw]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.apprWithdraw;
      if (!confirm(`确定撤回申样单 ${id} 的审批申请吗？撤回后可修改重新提交。`)) return;
      if (store().withdrawSampleOrder(id)) {
        renderSamples(rootEl);
        toast(`已撤回申样单 ${id}`);
      }
    }));
    container.querySelectorAll('[data-appr-resubmit]').forEach(b => b.addEventListener('click', () => {
      const o = allOrders.find(x => x.id === b.dataset.apprResubmit);
      if (o) openResubmitApproveModal(rootEl, o);
    }));
    container.querySelectorAll('[data-appr-trail]').forEach(b => b.addEventListener('click', () => {
      const o = allOrders.find(x => x.id === b.dataset.apprTrail);
      if (o) openApprovalTrailModal(o);
    }));
  }

  function openApprovalTrailModal(order) {
    const history = Array.isArray(order.approvalHistory) && order.approvalHistory.length
      ? order.approvalHistory
      : [{ time: order.createdAt || '—', actor: order.createdBy || order.sender || '—', action: '发起申样', note: `指定审批人：${order.approver || '廖露露'}` }];
    const isPending = order.status === '待审核';
    const { body, close } = openModal(`审批流转轨迹 · ${order.id}`, `
      <div class="crmv7-trail-wrap">
        <div class="crmv7-trail-meta">
          <div><span>申样达人</span><strong>${esc(order.creatorName)}</strong></div>
          <div><span>发起人</span><strong>${esc(order.createdBy || order.sender || '—')}</strong></div>
          <div><span>指定审批人</span><strong>${esc(order.approver || '廖露露')}</strong></div>
          <div><span>当前状态</span><strong>${esc(order.status)}</strong></div>
        </div>
        <div class="crmv7-trail-timeline">
          ${history.map((h, idx) => {
            const isRej = h.action.includes('驳回');
            const isOk = h.action.includes('通过');
            const dotCls = isRej ? 'is-red' : (isOk ? 'is-green' : (idx === 0 ? 'is-brand' : 'is-amber'));
            return `
              <div class="crmv7-trail-node">
                <span class="crmv7-trail-dot ${dotCls}"></span>
                <div class="crmv7-trail-content">
                  <div class="crmv7-trail-top">
                    <strong>${esc(h.action)}</strong>
                    <span class="crmv7-trail-actor">${esc(h.actor)}</span>
                    <span class="crmv7-trail-time">${esc(h.time)}</span>
                  </div>
                  ${h.note ? `<div class="crmv7-trail-note">${esc(h.note)}</div>` : ''}
                </div>
              </div>
            `;
          }).join('')}
          ${isPending ? `
            <div class="crmv7-trail-node is-waiting">
              <span class="crmv7-trail-dot is-pulse"></span>
              <div class="crmv7-trail-content">
                <div class="crmv7-trail-top">
                  <strong>${order.approverId === '' ? '待管理员代审' : '等待审批'}</strong>
                  <span class="crmv7-trail-actor">${esc(order.approver || '廖露露')}</span>
                  <span class="crmv7-trail-time">处理中</span>
                </div>
                <div class="crmv7-trail-note">审批通过后将自动流转至【样品管理 · 待发货】</div>
              </div>
            </div>
          ` : ''}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:14px">
          <button type="button" class="crmi-btn crmi-btn-primary" data-close>知道了</button>
        </div>
      </div>
    `, 540);
    body.querySelector('[data-close]')?.addEventListener('click', close);
  }

  function openResubmitApproveModal(rootEl, order) {
    const firstItem = (order.items || [])[0] || { sku: '', spec: '', qty: 1 };
    const { body, close } = openModal(`修改并重新提交审批 · ${order.id}`, `
      <form id="crmv7ResubmitForm" class="crmv3-gift-form">
        ${order.rejectReason ? `<div class="crmv7-rej-banner">上次驳回原因：${esc(order.rejectReason)}</div>` : ''}
        <div style="display:grid;grid-template-columns:1.4fr 0.8fr 0.6fr;gap:10px">
          <label><span>申请商品 *</span><input name="sku" value="${esc(firstItem.sku || '')}" required /></label>
          <label><span>规格</span><input name="spec" value="${esc(firstItem.spec || '')}" /></label>
          <label><span>数量</span><input type="number" min="1" name="qty" value="${num(firstItem.qty) || 1}" /></label>
        </div>
        <label><span>指定审批人 *</span>
          <input name="approver" data-person="approver" required pattern=".*\\S.*" value="${esc(order.approver || '')}" placeholder="输入姓名搜索">
        </label>
        <label><span>补充备注 / 修改说明</span><textarea name="note" rows="2" placeholder="说明本次调整内容…">${esc(order.note || '')}</textarea></label>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">确认重新提交审批</button>
        </div>
      </form>
    `, 540);
    body.querySelector('[data-cancel]')?.addEventListener('click', close);
    body.querySelectorAll('[name=sku],[name=spec]').forEach(n=>n.readOnly=true);
    body.querySelector('#crmv7ResubmitForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      const problem=window.CrmCommerce.validate([{...firstItem,qty:fd.qty},...order.items.slice(1)],1,order.id);
      if(problem)return toast(problem);
      store().updateSampleOrder(order.id, { sku: fd.sku, spec: fd.spec, qty: fd.qty, note: fd.note });
      store().resubmitSampleOrder(order.id, fd.approver, e.target.elements.approver.dataset.accountId);
      close();
      renderSamples(rootEl);
      toast(`已重新提交申样单 ${order.id} 至「${fd.approver}」审批`);
    });
  }

  // ---------- 子视图 4：退样管理 ----------
  function renderSampleRefundView(container, rootEl, allRefunds) {
    const projMap = new Map(store().getProjects().map(p => [p.id, p]));
    const subMap = new Map(store().getSubProjects().map(s => [s.id, s]));

    const baseRows = allRefunds.filter(r => {
      const d = String(r.createdAt || '').slice(0, 10);
      if (ui.refundDateStart && d && d < ui.refundDateStart) return false;
      if (ui.refundDateEnd && d && d > ui.refundDateEnd) return false;
      if (ui.refundIdQuery.trim()) {
        const iq = ui.refundIdQuery.trim().toLowerCase();
        if (!`${r.id || ''} ${r.sampleOrderId || ''}`.toLowerCase().includes(iq)) return false;
      }
      if (ui.refundQuery.trim()) {
        const q = ui.refundQuery.trim().toLowerCase();
        if (!`${r.creatorName || ''} ${r.itemsText || ''} ${r.reason || ''}`.toLowerCase().includes(q)) return false;
      }
      if (ui.refundTrackQuery.trim()) {
        const tq = ui.refundTrackQuery.trim().toLowerCase();
        if (!`${r.trackingNo || ''} ${r.carrier || ''}`.toLowerCase().includes(tq)) return false;
      }
      return true;
    });

    const { rows, statusControl } = statusFilter('fRfStatus', '退样状态', baseRows, ui.refundStatus,
      ['待退样', '退样中', '已退样', '已取消']);
    const stTag = st => st === '已退样' ? 'crmi-t-green' : (st === '退样中' ? 'crmi-t-brand' : (st === '待退样' ? 'crmi-t-amber' : 'crmi-t-gray'));

    // 清理不在当前可见列表中的勾选 ID
    const shownIdSet = new Set(rows.map(r => r.id));
    [...ui.selectedRefundIds].forEach(id => { if (!shownIdSet.has(id)) ui.selectedRefundIds.delete(id); });
    const allChecked = rows.length > 0 && rows.every(r => ui.selectedRefundIds.has(r.id));

    container.innerHTML = `
      <!-- 规整 4 列栅格筛选卡（与样品管理统一规范） -->
      <div class="crmi-card crmv6-filter-card">
        <div class="crmv6-filter-grid">
          <label class="crmv6-fitem">
            <span>退样时间</span>
            <div class="crmv6-date-pair">
              <input type="date" id="fRfDateStart" value="${esc(ui.refundDateStart)}" aria-label="开始日期" />
              <em>~</em>
              <input type="date" id="fRfDateEnd" value="${esc(ui.refundDateEnd)}" aria-label="结束日期" />
            </div>
          </label>
          <label class="crmv6-fitem">
            <span>关联单号</span>
            <input type="text" id="fRfId" value="${esc(ui.refundIdQuery)}" placeholder="输入关联申样单号或退样编号" />
          </label>
          <label class="crmv6-fitem">
            <span>达人/商品</span>
            <input type="text" id="fRfKw" value="${esc(ui.refundQuery)}" placeholder="输入退样达人、商品或退样原因" />
          </label>
          <label class="crmv6-fitem">
            <span>物流单号</span>
            <input type="text" id="fRfTrack" value="${esc(ui.refundTrackQuery)}" placeholder="输入退回快递单号" />
          </label>
          <div class="crmv6-factions" style="grid-column:4;margin-top:0">
            <button type="button" class="crmi-btn crmi-btn-primary" id="fRfSearchBtn">搜索</button>
            <button type="button" class="crmi-btn" id="fRfResetBtn">重置</button>
          </div>
        </div>
      </div>

      <div class="crmi-card">
        <div class="crmv6-bl-topbar">
          ${statusControl}
          <span class="crmv6-bl-gcount">共 ${rows.length} 条退样记录</span>
        </div>

        <div class="crmi-table-wrap">
          <table class="crmi-table crmv4-exec-table crmv6-order-table refund-table">
            <thead>
              <tr>
                <th style="width:115px">退样达人</th>
                <th style="width:135px">退样商品</th>
                <th style="width:175px">物流信息</th>
                <th style="width:94px;text-align:center">创建人</th>
                <th style="width:119px">退样原因</th>
                <th style="width:108px">备注</th>
                <th style="width:134px">关联申样单号</th>
                <th style="width:78px;text-align:center">状态</th>
                <th style="width:128px;text-align:center">操作</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => {
                const pObj = projMap.get(r.projectId);
                const sObj = subMap.get(r.subProjectId);
                const isEdTrk = ui.editingRefundTrackId === r.id;
                const reviewed = window.CrmCommerce.reviewed(r);
                return `
                  <tr>
                    <td>
                      <button type="button" class="crmv3-creator-link" data-crmv3-profile="${esc(r.creatorName)}">${esc(r.creatorName)}</button>
                      <div style="font-size:11px;color:#8B95A5;margin-top:2px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(r.id)}</div>
                    </td>
                    <td style="font-size:12.5px;color:#1F2937;font-weight:500;line-height:1.45">${esc(r.itemsText)}</td>
                    <td>
                      ${(r.status === '待退样' || isEdTrk) ? `
                        <div class="crmv4-inline-editor">
                          <input type="text" class="crmv4-inline-input" data-rf-trk-inp="${esc(r.id)}" value="${esc(r.trackingNo || '')}" placeholder="输入退回单号自动同步…" />
                          <button type="button" class="crmv4-inline-ok" data-rf-trk-save="${esc(r.id)}">保存</button>
                          ${isEdTrk ? `<button type="button" class="crmv4-inline-cancel" data-rf-trk-cancel>取消</button>` : ''}
                        </div>
                      ` : r.trackingNo ? `
                        <div class="crmv6-trk-box">
                          <div class="crmv6-trk-line1">
                            <span class="crmv4-carrier-tag">${esc(r.carrier || '快递')}</span>
                            <code class="crmv6-trk-no" title="${esc(r.trackingNo)}">${esc(r.trackingNo)}</code>
                            <button type="button" class="crmv6-trk-act" data-rf-copy="${esc(r.trackingNo)}" title="复制单号">复制</button>
                            <button type="button" class="crmv6-trk-act" data-rf-trk-edit="${esc(r.id)}" title="修改物流单号">✎</button>
                          </div>
                          <div class="crmv6-trk-line2">
                            ${r.receivedAt
                              ? `<span class="crmv6-trk-signed">✓ ${esc(r.receivedAt.slice(5))} 已签收</span>`
                              : `<span class="crmv6-trk-transit">● 退回运输中 · 自动同步</span>`}
                            <button type="button" class="crmv6-trk-sync" data-rf-sync="${esc(r.id)}" title="调用第三方物流接口同步最新状态">↻ 同步</button>
                          </div>
                        </div>
                      ` : '<span style="color:#CBD5E1">—</span>'}
                    </td>
                    <td style="text-align:center">
                      <span class="crmi-owner-pill">${esc(r.sender || '—')}</span>
                      <div style="font-size:11px;color:#9CA3AF;margin-top:3px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(String(r.createdAt || '').slice(0, 10) || '—')}</div>
                    </td>
                    <td style="font-size:12px;color:#4B5563;line-height:1.45">${esc(r.reason || '—')}</td>
                    <td>${noteCell(r, reviewed, '-')}</td>
                    <td>
                      <code style="font-size:11.5px;font-weight:700;color:#111827">${esc(r.sampleOrderId || '—')}</code>
                      ${sObj ? `<div style="font-size:11px;color:#8B95A5;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:160px" title="${esc(sObj.name)}">${esc(sObj.name)}</div>` : (pObj ? `<div style="font-size:11px;color:#8B95A5;margin-top:2px">${esc(pObj.name)}</div>` : '')}
                    </td>
                    <td style="text-align:center"><span class="crmi-tag ${stTag(r.status)}">${esc(r.status)}</span></td>
                    <td style="text-align:center">
                      <div style="display:inline-flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px">
                        ${reviewed?'已验收':`
                          ${r.status==='已退样'?`<button type="button" class="crmv4-op-a" data-inspect="${esc(r.id)}">验收</button>`:''}
                          <button type="button" class="crmv4-op-a" data-rf-edit="${esc(r.id)}">编辑</button>
                          <button type="button" class="crmv4-op-a is-del" data-rf-del="${esc(r.id)}">删除</button>`}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="9" style="text-align:center;color:#9CA3AF;padding:42px">暂无匹配的退样记录</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const syncTopRefundBtns = () => {
      const btnConfirm = rootEl.querySelector('#crmv6BatchConfirmRefund');
      if (!btnConfirm) return;
      const n = ui.selectedRefundIds.size;
      btnConfirm.disabled = n === 0;
      btnConfirm.classList.toggle('crmi-btn-soft', n > 0);
      btnConfirm.classList.toggle('crmv6-btn-muted', n === 0);
      btnConfirm.textContent = n ? `确认收货 (${n})` : '确认收货';
      btnConfirm.title = n ? `确认已勾选的 ${n} 条退样单收货，待验收` : '请先勾选退样记录后再确认收货';
    };

    rootEl.querySelector('#crmv6BtnNewRefund')?.addEventListener('click', () => openNewRefundModal(rootEl, null));
    rootEl.querySelector('#crmv6BtnExportRefund')?.addEventListener('click', () => exportRefundsCsv(rows));
    rootEl.querySelector('#crmv6BatchConfirmRefund')?.addEventListener('click', () => {
      const ids = [...ui.selectedRefundIds];
      if (!ids.length) return;
      const n = store().confirmRefundSamplesBatch(ids);
      ui.selectedRefundIds.clear();
      renderSamples(rootEl);
      toast(n ? `已确认 ${n} 条退样单收货，待验收` : '所选记录均已完成收货或已取消');
    });

    const applyRfFilters = () => {
      ui.refundStatus = checkedValues(container, 'fRfStatus');
      ui.refundDateStart = container.querySelector('#fRfDateStart')?.value || '';
      ui.refundDateEnd = container.querySelector('#fRfDateEnd')?.value || '';
      ui.refundIdQuery = container.querySelector('#fRfId')?.value || '';
      ui.refundQuery = container.querySelector('#fRfKw')?.value || '';
      ui.refundTrackQuery = container.querySelector('#fRfTrack')?.value || '';
      renderSamples(rootEl);
    };
    container.querySelector('#fRfSearchBtn')?.addEventListener('click', applyRfFilters);
    ['#fRfId', '#fRfKw', '#fRfTrack'].forEach(sel => {
      container.querySelector(sel)?.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); applyRfFilters(); }
      });
    });
    container.querySelector('#fRfResetBtn')?.addEventListener('click', () => {
      ui.refundDateStart = '';
      ui.refundDateEnd = '';
      ui.refundIdQuery = '';
      ui.refundQuery = '';
      ui.refundTrackQuery = '';
      ui.refundStatus = [];
      renderSamples(rootEl);
    });

    bindMultiFilters(rootEl, applyRfFilters);

    container.querySelector('#rfCheckAll')?.addEventListener('change', e => {
      if (e.target.checked) rows.forEach(r => ui.selectedRefundIds.add(r.id));
      else ui.selectedRefundIds.clear();
      container.querySelectorAll('.crmv6-rf-chk').forEach(c => {
        c.checked = e.target.checked;
        c.closest('tr')?.classList.toggle('is-row-checked', e.target.checked);
      });
      syncTopRefundBtns();
    });
    container.querySelectorAll('.crmv6-rf-chk').forEach(c => c.addEventListener('change', () => {
      if (c.checked) ui.selectedRefundIds.add(c.dataset.rfChk);
      else ui.selectedRefundIds.delete(c.dataset.rfChk);
      c.closest('tr')?.classList.toggle('is-row-checked', c.checked);
      const chkAll = container.querySelector('#rfCheckAll');
      if (chkAll) chkAll.checked = rows.length > 0 && ui.selectedRefundIds.size === rows.length;
      syncTopRefundBtns();
    }));

    container.querySelectorAll('[data-rf-copy]').forEach(b => b.addEventListener('click', () => {
      navigator.clipboard?.writeText(b.dataset.rfCopy).catch(() => {});
      toast('退回物流单号已复制');
    }));
    container.querySelectorAll('[data-rf-trk-edit]').forEach(b => b.addEventListener('click', () => {
      ui.editingRefundTrackId = b.dataset.rfTrkEdit;
      renderSamples(rootEl);
    }));
    container.querySelectorAll('[data-rf-trk-cancel]').forEach(b => b.addEventListener('click', () => {
      ui.editingRefundTrackId = null;
      renderSamples(rootEl);
    }));
    const saveRfTrack = id => {
      const inp = container.querySelector(`[data-rf-trk-inp="${CSS.escape(id)}"]`);
      if (!inp) return;
      const val = inp.value.trim();
      if (!val) { toast('请输入退回快递单号'); inp.focus(); return; }
      store().updateRefundSampleTracking(id, val);
      ui.editingRefundTrackId = null;
      renderSamples(rootEl);
      toast('退回物流单号已保存，第三方接口将自动同步物流状态');
    };
    container.querySelectorAll('[data-rf-trk-save]').forEach(b => b.addEventListener('click', () => saveRfTrack(b.dataset.rfTrkSave)));
    container.querySelectorAll('[data-rf-trk-inp]').forEach(inp => inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); saveRfTrack(inp.dataset.rfTrkInp); }
    }));
    container.querySelectorAll('[data-rf-sync]').forEach(b => b.addEventListener('click', () => {
      const res = store().syncRefundSampleLogistics(b.dataset.rfSync);
      renderSamples(rootEl);
      if (res) toast(`已同步退回物流：${res.logisticsNode || '已更新为最新状态'}`);
    }));
    bindRecordNotes(container, rootEl, allRefunds, store().updateRefundSample);
    container.querySelectorAll('[data-inspect]').forEach(b=>b.onclick=()=>window.CrmCommerce.inspect(allRefunds.find(r=>r.id===b.dataset.inspect),()=>renderSamples(rootEl)));
    container.querySelectorAll('[data-rf-edit]').forEach(b => b.addEventListener('click', () => {
      const item = allRefunds.find(x => x.id === b.dataset.rfEdit);
      if (item) openEditRefundModal(rootEl, item);
    }));
    container.querySelectorAll('[data-rf-del]').forEach(b => b.addEventListener('click', () => {
      const item = allRefunds.find(x => x.id === b.dataset.rfDel);
      if (!item) return;
      if (!confirm(`确定删除退样单「${item.id} · ${item.creatorName}」吗？删除后不可恢复。`)) return;
      store().deleteRefundSample(item.id);
      ui.selectedRefundIds.delete(item.id);
      renderSamples(rootEl);
      toast(`已删除退样单 ${item.id}`);
    }));
  }

  // ==================== 2. 独立模块：【返链管理】（严格对齐飞书台账字段） ====================
  // 数量基于其他条件过滤后的结果，允许继续勾选当前未显示的状态。
  function statusFilter(id, label, base, selected, defaults, read = row => row.status) {
    const names = new Map(defaults.map(v => Array.isArray(v) ? v : [v, v]));
    const counts = new Map();
    for (const row of base) {
      const key = read(row);
      if (key && !names.has(key)) names.set(key, key);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    for (const key of selected) if (!names.has(key)) names.set(key, key);
    const options = [...names].map(([key, name]) => [key, `${name} (${counts.get(key) || 0})`]);
    return {
      rows: selected.length ? base.filter(row => selected.includes(read(row))) : base,
      statusControl: multiFilter(id, label, `全部状态 (${base.length})`, options, selected)
    };
  }

  // Each field is a union of its selected options. Empty means unrestricted.
  function multiFilter(id, label, placeholder, options, selected) {
    const choices = options.map(item => typeof item === 'string' ? [item,item] : item);
    const names = choices.filter(([v]) => selected.includes(v)).map(([,name]) => name);
    const caption = names.length ? names.join('、') : placeholder;
    return `<div class="crmv6-fitem">
      <span>${label}</span>
      <details class="crm-multi" id="${id}">
        <summary aria-label="${label}，${esc(caption)}" title="${esc(caption)}">
          <span>${esc(caption)}</span>${names.length ? `<b>${names.length}</b>` : ''}
        </summary>
        <div class="crm-multi-menu">
          <div class="crm-multi-head"><span>已选 ${names.length} 项</span><button type="button" data-clear>清空</button></div>
          <div class="crm-multi-list">${choices.map(([v,name])=>`
            <label><input type="checkbox" value="${esc(v)}" ${selected.includes(v)?'checked':''}><span>${esc(name)}</span></label>
          `).join('') || '<span>暂无选项</span>'}</div>
        </div>
      </details>
    </div>`;
  }
  function bindMultiFilters(el, apply) {
    el.querySelectorAll('.crm-multi').forEach(menu => {
      const summary = menu.querySelector('summary');
      menu.addEventListener('keydown', e => {
        if (e.key === 'Escape') { menu.open = false; summary.focus(); }
      });
      menu.addEventListener('focusout', e => {
        if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
      });
      menu.querySelector('[data-clear]').onclick = () => {
        menu.querySelectorAll('input').forEach(box => box.checked = false);
        apply();
        el.querySelector('#' + menu.id + ' summary').focus({preventScroll:true});
      };
      menu.addEventListener('change', e => {
        const scroll = menu.querySelector('.crm-multi-list').scrollTop;
        const index = [...menu.querySelectorAll('input')].indexOf(e.target);
        apply();
        const next = el.querySelector('#' + menu.id);
        next.open = true;
        next.querySelector('.crm-multi-list').scrollTop = scroll;
        next.querySelectorAll('input')[index]?.focus({preventScroll:true});
      });
    });
  }
  document.addEventListener('pointerdown', e => {
    document.querySelectorAll('.crm-multi[open]').forEach(menu => {
      if (!menu.contains(e.target)) menu.open = false;
    });
  }, true);
  const checkedValues = (el,id) => [...el.querySelectorAll('#' + id + ' input:checked')].map(box => box.value);

  function renderBacklinks(el) {
    if (!el || !store()) return;
    saveOpsNav();
    const allCollabs = store().getAllCollabs();
    const projMap = new Map(store().getProjects().map(p => [p.id, p]));
    const subMap = new Map(store().getSubProjects().map(s => [s.id, s]));
    const contentTypes = [...new Set(['种草-视频', '种草-图文', '带货-视频', '带货-直播','带货-图文', ...allCollabs.flatMap(r => splitFormats(r.contentType))])];
    const owners = [...new Set(allCollabs.flatMap(r => [r.sender,r.goalSaleOwner]).filter(Boolean))];
    const categories = [...new Set(allCollabs.map(r => (r.category || '').trim()).filter(Boolean))];

    ui.blCategory = ui.blCategory.filter(v => categories.includes(v));
    ui.blContentType = ui.blContentType.filter(v => contentTypes.includes(v));
    const matchesBlFilters = r => {
      const d = String(r.coopDate || '').slice(0, 10);
      if (ui.blDateStart && d && d < ui.blDateStart) return false;
      if (ui.blDateEnd && d && d > ui.blDateEnd) return false;
      if (ui.blCreatorQuery.trim()) {
        const cq = ui.blCreatorQuery.trim().toLowerCase();
        if (!`${r.creatorName || ''} ${r.creatorUid || ''}`.toLowerCase().includes(cq)) return false;
      }
      if (ui.blContentType.length && !splitFormats(r.contentType).some(v => ui.blContentType.includes(v))) return false;
      if (ui.blOwner && ![r.sender,r.goalSaleOwner].includes(ui.blOwner)) return false;
      if (ui.blCategory.length && !ui.blCategory.includes((r.category || '').trim())) return false;
      if (ui.blProductQuery.trim()) {
        const pq = ui.blProductQuery.trim().toLowerCase();
        if (!`${r.mallProductId || ''} ${r.productShortName || ''} ${r.sku || ''}`.toLowerCase().includes(pq)) return false;
      }
      return true;
    };

    const baseRows = allCollabs.filter(matchesBlFilters);
    const liveOnly = r => store().backlinkState(r) === 'live';
    const linkState = r => liveOnly(r) ? 'live' : !r.workUrl?.trim() ? 'pending' :
      (r.linkStatus === 'invalid' || r.linkStatus === 'zero' || num(r.totalInteractions) <= 0 ? 'anomaly' : 'ok');
    const { rows: shown, statusControl } = statusFilter('fBlStatus', '返链状态', baseRows, ui.blStatus,
      [['pending', '待填返链'], ['ok', '已返链正常'], ['anomaly', '404/0互动异常'], ['live', '直播无需返链']], linkState);



    // 清理不在当前可见列表中的勾选 ID
    const shownIdSet = new Set(shown.map(r => r.id));
    [...ui.blSelectedIds].forEach(id => { if (!shownIdSet.has(id)) ui.blSelectedIds.delete(id); });
    const selectedWithLink = shown.filter(r => ui.blSelectedIds.has(r.id) && r.workUrl && r.workUrl.trim());
    const allChecked = shown.length > 0 && shown.every(r => ui.blSelectedIds.has(r.id));

    // 构建分组渲染结构（支持按达人 UID / 子项目 / 商务姓名 / 品类 / 不分组）
    const monthlyPlan=window.GoalModel.get(window.GoalModel.current()).live;
    const renderBacklinkRow = r => {
      const st = store().deriveRowStatus(r);
      const hasWork = !!(r.workUrl && r.workUrl.trim());
      const isEdLink = ui.editingLinkRowId === r.id;
      const isChecked = ui.blSelectedIds.has(r.id);
      const pObj = projMap.get(r.projectId);
      const sObj = subMap.get(r.subProjectId);
      return `
        <tr class="${st.key === 'invalid' ? 'is-row-danger' : (st.key === 'overdue' ? 'is-row-warn' : '')} ${isChecked ? 'is-row-checked' : ''}">
          <td style="text-align:center"><input type="checkbox" class="crmv6-bl-chk" data-bl-chk="${esc(r.id)}" ${isChecked ? 'checked' : ''} aria-label="选择返链记录" /></td>
          <td style="font-size:12px;color:#4B5563;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(String(r.coopDate || '').slice(0, 10) || '—')}</td>
          <td>
            <button type="button" class="crmv3-creator-link" data-crmv3-profile="${esc(r.creatorRecordId || r.creatorName)}">${esc(r.creatorName)}</button>
          </td>
          <td style="font-size:11.5px;color:#64748B;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(r.creatorUid || '—')}</td>
          <td>
            ${sObj ? `
              <div style="font-size:12px;font-weight:600;color:#1F2937;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:155px" title="${esc(sObj.name)}">${esc(sObj.name)}</div>
              <div style="font-size:11px;color:#8B95A5;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:155px" title="${esc(pObj?.name || '')}">${esc(pObj ? `【${pObj.brand}】${pObj.name}` : '')}</div>
            ` : `<span style="font-size:11.5px;color:#9CA3AF">独立返链</span>`}
          </td>
          <td style="text-align:center">${formatTags(r.contentType)}</td>
          <td style="text-align:center"><span class="crmi-owner-pill">${esc(r.sender || '—')}</span>${r.goalSaleOwner&&r.goalSaleOwner!==r.sender?`<small style="display:block">带货 · ${esc(r.goalSaleOwner)}</small>`:''}</td>
          <td style="font-size:12px;color:#374151">${esc(r.category || '—')}</td>
          <td style="font-size:11.5px;color:#4B5563;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(r.mallProductId || '—')}</td>
          <td style="font-size:12.5px;font-weight:500;color:#111827" title="${esc(r.sku || '')}">${esc(r.productShortName || r.sku || '—')}${r.goalId?`<small style="display:block;color:#5655d8">${esc([monthlyPlan.items.some(x=>window.GoalModel.matchId(x,r.goalId))?'本月重点品':'重点品',r.goalDir].filter(Boolean).join(' · '))}</small>`:''}${r.workUrl?`<small style="display:block;color:#687895">发布 ${esc(r.publishedAt||'待补充')}</small>`:''}</td>
          <td style="font-size:11.5px;color:#6B7280;max-width:124px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(r.note || '')}">${esc(r.note || '—')}</td>
          <td>
            ${liveOnly(r) ? '<span class="crmv6-muted">直播无需返链</span>' : (!hasWork || isEdLink) ? `
              <div class="crmv4-inline-editor">
                <input type="url" class="crmv4-inline-input" data-bl-input="${esc(r.id)}" value="${esc(r.workUrl || '')}" placeholder="粘贴抖音返链回车…" />
                <button type="button" class="crmv4-inline-ok is-brand" data-bl-save="${esc(r.id)}">填入</button>
                ${isEdLink ? `<button type="button" class="crmv4-inline-cancel" data-bl-cancel>取消</button>` : ''}
              </div>
            ` : `
              <div class="crmv4-link-display">
                <div class="crmv4-link-top">
                  <a href="${esc(r.workUrl)}" target="_blank" rel="noopener" class="crmv4-work-a" style="max-width:128px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-block" title="${esc(r.workUrl)}">${esc(r.workUrl)}</a>
                  <button type="button" class="crmv4-icon-act" data-bl-copy="${esc(r.workUrl)}">复制</button>
                  <button type="button" class="crmv4-icon-act" data-bl-edit="${esc(r.id)}">✎</button>
                </div>
                ${r.linkStatus === 'invalid'
                  ? `<div class="crmv4-link-meta"><span class="crmv4-anom-pill is-red">⚠ 链接失效 404</span></div>`
                  : (r.linkStatus === 'zero' || num(r.totalInteractions) === 0
                    ? `<div class="crmv4-link-meta"><span class="crmv4-anom-pill is-amber">⚠ 0 互动</span></div>`
                    : '')}
              </div>
            `}
          </td>
          <td style="text-align:center">
            ${!hasWork
              ? '<span style="color:#CBD5E1">—</span>'
              : (r.linkStatus === 'invalid'
                ? '<span style="color:#DC2626;font-size:11.5px;font-weight:600">同步异常</span>'
                : `<div class="crmv4-metric-cell">
                     <div class="crmv4-metric-total"><b>${fmt(r.totalInteractions)}</b><button type="button" class="crmv4-icon-act" data-bl-ref="${esc(r.id)}" title="立即刷新互动">↻</button></div>
                     <div class="crmv4-metric-sub">赞${fmt(r.likes)} 评${fmt(r.comments)} 转${fmt(r.shares)}</div>
                   </div>`)}
          </td>
          <td style="text-align:center">
            <button type="button" class="crmv4-flag-pill ${r.authorized === '是' ? 'is-auth-yes' : ''}" data-bl-auth="${esc(r.id)}" title="点击切换授权状态">${r.authorized === '是' ? '✓ 已授权' : '未授权'}</button>
          </td>
          <td style="font-size:11.5px;color:#64748B;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap">${esc(r.createdAt || '—')}</td>
          <td style="text-align:center">
            <div class="g-return-actions">
              ${!r.contentType?.includes('带货')?`<button type="button" class="crmv4-op-a" data-add-trade="${esc(r.id)}">追加带货</button>`:window.GoalModel.manager()?`<button type="button" class="crmv4-op-a" data-sale-report="${esc(r.id)}">录入销售</button>`:''}
              <button type="button" class="crmv4-op-a" data-bl-edit-row="${esc(r.id)}">编辑</button>
              <button type="button" class="crmv4-op-a" data-bl-bear="${esc(r.id)}">AI分析</button>
            </div>
          </td>
        </tr>
      `;
    };

    const grouping = groupTable('Bl', shown, 16, items => {
      const total = items.reduce((sum, x) => sum + (x.linkStatus === 'invalid' ? 0 : num(x.totalInteractions)), 0);
      const required = items.filter(x=>!liveOnly(x));
      const valid = required.filter(x => x.workUrl && x.linkStatus !== 'invalid').length;
      if(!required.length)return '直播无需返链';
      return `已返链 ${valid}/${required.length} · 累计互动 <b>${fmt(total)}</b>`;
    }, {
      uid: ['达人 UID', r => r.creatorUid || r.creatorName || '未知UID'],
      subproject: ['所属子项目', r => subMap.get(r.subProjectId)?.name || '独立返链（未关联子项目）'],
      owner: ['商务姓名', r => r.sender || '未分配商务'],
      category: ['品类', r => r.category || '未分类']
    });
    const tbodyHtml = grouping.render(renderBacklinkRow) ||
      '<tr><td colspan="16" style="text-align:center;color:#9CA3AF;padding:42px">暂无匹配的返链记录</td></tr>';

    el.innerHTML = `
      <div class="crmi-head">
        <div>
          <h1>返链管理</h1>
        </div>
        <div class="crmi-actions">
          <button type="button" class="crmi-btn" id="crmBlExportCsv">导出返链台账</button>
          <button type="button" class="crmi-btn ${selectedWithLink.length ? 'crmi-btn-soft' : 'crmv6-btn-muted'}" id="crmBlSyncSelected" ${selectedWithLink.length ? '' : 'disabled'} title="${selectedWithLink.length ? `同步已勾选的 ${selectedWithLink.length} 条作品链接互动数据` : '请先勾选含作品链接的记录后再同步'}">
            同步互动数据${selectedWithLink.length ? ` (${selectedWithLink.length})` : ''}
          </button>
          <button type="button" class="crmi-btn crmi-btn-primary" id="crmBlNewBtn">+ 新增返链记录</button>
        </div>
      </div>

      <!-- 规整 4 列栅格筛选卡 -->
      <div class="crmi-card crmv6-filter-card">
        <div class="crmv6-filter-grid">
          <label class="crmv6-fitem">
            <span>合作时间</span>
            <div class="crmv6-date-pair">
              <input type="date" id="fBlDateStart" value="${esc(ui.blDateStart)}" aria-label="开始日期" />
              <em>~</em>
              <input type="date" id="fBlDateEnd" value="${esc(ui.blDateEnd)}" aria-label="结束日期" />
            </div>
          </label>
          <label class="crmv6-fitem">
            <span>达人/UID</span>
            <input type="text" id="fBlCreator" value="${esc(ui.blCreatorQuery)}" placeholder="输入达人姓名或UID" />
          </label>
          ${multiFilter('fBlContentType', '内容形式', '全部内容形式', contentTypes, ui.blContentType)}
          <label class="crmv6-fitem">
            <span>商务姓名</span>
            <select id="fBlOwner">
              <option value="">全部商务</option>
              ${owners.map(o => `<option value="${esc(o)}" ${ui.blOwner === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
            </select>
          </label>
          ${multiFilter('fBlCategory', '品类', '全部品类', categories, ui.blCategory)}
          <label class="crmv6-fitem">
            <span>商品/ID</span>
            <input type="text" id="fBlProduct" value="${esc(ui.blProductQuery)}" placeholder="输入商城商品ID或产品简写" />
          </label>
          <div class="crmv6-factions">
            <button type="button" class="crmi-btn crmi-btn-primary" id="fBlSearchBtn">搜索</button>
            <button type="button" class="crmi-btn" id="fBlResetBtn">重置</button>
          </div>
        </div>
      </div>

      <!-- 返链管理主表（支持按达人 UID 分组） -->
      <div class="crmi-card">
        <div class="crmv6-bl-topbar">
          ${statusControl}
          ${grouping.controls}
        </div>

        <div class="crmi-table-wrap crmv4-table-wrap">
          <table class="crmi-table crmv4-exec-table crmv6-order-table" style="min-width:1750px">
            <thead>
              <tr>
                <th style="width:38px;text-align:center"><input type="checkbox" id="crmBlCheckAll" ${allChecked ? 'checked' : ''} aria-label="全选" /></th>
                <th style="width:100px">合作时间</th>
                <th style="width:112px">达人姓名</th>
                <th style="width:114px">达人uid</th>
                <th style="width:165px">所属项目 / 子项目</th>
                <th style="width:94px;text-align:center">内容形式</th>
                <th style="width:76px;text-align:center">商务姓名</th>
                <th style="width:104px">品类</th>
                <th style="width:130px">商城商品ID</th>
                <th style="width:134px">寄样产品名称（简写）</th>
                <th style="width:124px">备注</th>
                <th style="width:194px">作品返链</th>
                <th style="width:114px;text-align:center">互动数据</th>
                <th style="width:86px;text-align:center">是否授权</th>
                <th style="width:128px">创建时间</th>
                <th style="width:122px;text-align:center">操作</th>
              </tr>
            </thead>
            <tbody>
              ${tbodyHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;

    el.querySelector('#crmBlSyncSelected')?.addEventListener('click', () => {
      const targetIds = shown.filter(r => ui.blSelectedIds.has(r.id) && r.workUrl && r.workUrl.trim()).map(r => r.id);
      if (!targetIds.length) { toast('请先勾选已填写作品链接的记录'); return; }
      targetIds.forEach(id => store().refreshBacklinkMetrics(id, true));
      ui.blSelectedIds.clear();
      renderBacklinks(el);
      toast(`已同步刷新所勾选的 ${targetIds.length} 条作品互动数据`);
    });
    el.querySelector('#crmBlCheckAll')?.addEventListener('change', e => {
      if (e.target.checked) shown.forEach(r => ui.blSelectedIds.add(r.id));
      else ui.blSelectedIds.clear();
      renderBacklinks(el);
    });
    el.querySelectorAll('[data-bl-chk]').forEach(chk => chk.addEventListener('change', () => {
      if (chk.checked) ui.blSelectedIds.add(chk.dataset.blChk);
      else ui.blSelectedIds.delete(chk.dataset.blChk);
      renderBacklinks(el);
    }));
    el.querySelector('#crmBlExportCsv')?.addEventListener('click', () => exportBacklinksCsv(shown));
    el.querySelector('#crmBlNewBtn')?.addEventListener('click', () => openBacklinkRecordModal(el, null));

    const applyBlFilters = () => {
      ui.blDateStart = el.querySelector('#fBlDateStart')?.value || '';
      ui.blDateEnd = el.querySelector('#fBlDateEnd')?.value || '';
      ui.blCreatorQuery = el.querySelector('#fBlCreator')?.value || '';
      ui.blContentType = checkedValues(el, 'fBlContentType');
      ui.blOwner = el.querySelector('#fBlOwner')?.value || '';
      ui.blCategory = checkedValues(el, 'fBlCategory');
      ui.blProductQuery = el.querySelector('#fBlProduct')?.value || '';
      ui.blStatus = checkedValues(el, 'fBlStatus');
      renderBacklinks(el);
    };
    el.querySelector('#fBlSearchBtn')?.addEventListener('click', applyBlFilters);
    el.querySelector('#fBlResetBtn')?.addEventListener('click', () => {
      ui.blDateStart = '';
      ui.blDateEnd = '';
      ui.blCreatorQuery = '';
      ui.blContentType = [];
      ui.blOwner = '';
      ui.blCategory = [];
      ui.blProductQuery = '';
      ui.blStatus = [];
      renderBacklinks(el);
    });
    bindMultiFilters(el, applyBlFilters);
    ['#fBlDateStart', '#fBlDateEnd', '#fBlOwner'].forEach(sel => {
      el.querySelector(sel)?.addEventListener('change', applyBlFilters);
    });
    ['#fBlCreator', '#fBlProduct'].forEach(sel => {
      el.querySelector(sel)?.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); applyBlFilters(); }
      });
    });
    grouping.bind(el, () => renderBacklinks(el));

    const saveLink = rowId => {
      const inp = el.querySelector(`[data-bl-input="${CSS.escape(rowId)}"]`);
      if (!inp) return;
      const val = inp.value.trim();
      if (!val && ui.editingLinkRowId !== rowId) { toast('请先粘贴抖音作品链接'); inp.focus(); return; }
      if(val&&!window.GoalModel.linkKey(val))return toast('请填写有效作品链接');
      const updated = store().fillRowBacklink(rowId, val);
      ui.editingLinkRowId = null;
      renderBacklinks(el);
      toast(val ? `返链已录入（互动 ${updated?.totalInteractions || 0}）` : '已清空作品返链');
    };
    el.querySelectorAll('[data-bl-save]').forEach(b => b.addEventListener('click', () => saveLink(b.dataset.blSave)));
    el.querySelectorAll('[data-bl-input]').forEach(inp => inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); saveLink(inp.dataset.blInput); }
      if (e.key === 'Escape') { ui.editingLinkRowId = null; renderBacklinks(el); }
    }));
    el.querySelectorAll('[data-bl-edit]').forEach(b => b.addEventListener('click', () => {
      ui.editingLinkRowId = b.dataset.blEdit;
      renderBacklinks(el);
      el.querySelector(`[data-bl-input="${CSS.escape(ui.editingLinkRowId)}"]`)?.focus();
    }));
    el.querySelectorAll('[data-bl-cancel]').forEach(b => b.addEventListener('click', () => { ui.editingLinkRowId = null; renderBacklinks(el); }));
    el.querySelectorAll('[data-bl-ref]').forEach(b => b.addEventListener('click', () => {
      store().refreshBacklinkMetrics(b.dataset.blRef, true);
      renderBacklinks(el);
      toast('已刷新该条视频最新互动数据');
    }));
    el.querySelectorAll('[data-bl-auth]').forEach(b => b.addEventListener('click', () => {
      const updated = store().toggleRowFlag(b.dataset.blAuth, 'authorized');
      renderBacklinks(el);
      toast(`已更新「${updated?.creatorName || ''}」授权状态为：${updated?.authorized === '是' ? '已授权' : '未授权'}`);
    }));
    el.querySelectorAll('[data-bl-copy]').forEach(b => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.blCopy); } catch {}
      toast('作品链接已复制');
    }));
    el.querySelectorAll('[data-sale-report]').forEach(b => b.onclick = () => {
      const row = allCollabs.find(r => r.id === b.dataset.saleReport);
      if (row) window.CrmGoals.recordSale(row);
    });
    el.querySelectorAll('[data-add-trade]').forEach(b=>b.onclick=()=>{
      const row=allCollabs.find(r=>r.id===b.dataset.addTrade);
      if(row)window.CrmGoals.appendSale(row,()=>renderBacklinks(el));
    });
    el.querySelectorAll('[data-bl-edit-row]').forEach(b => b.addEventListener('click', () => {
      const row = allCollabs.find(x => x.id === b.dataset.blEditRow);
      if (row) openBacklinkRecordModal(el, row);
    }));
    el.querySelectorAll('[data-bl-bear]').forEach(b => b.addEventListener('click', () => {
      const row = allCollabs.find(x => x.id === b.dataset.blBear);
      if (!row) return;
      askBear(row.creatorRecordId || null, row.workUrl
        ? `请复盘达人「${row.creatorName}」的返链作品（产品：${row.productShortName || row.sku}，总互动 ${row.totalInteractions}，赞${row.likes}/评${row.comments}/转${row.shares}），判断复投价值与优化建议`
        : `达人「${row.creatorName}」合作单品「${row.productShortName || row.sku}」尚未提交返链，请帮我写一段高回复率的催返链微信话术`);
    }));
  }

  function openBacklinkRecordModal(rootEl, row, preset = {}, onSaved) {
    const registration = !!preset.goalId;
    const isEdit = Boolean(row);
    const projects = store().getProjects();
    const r = row ? {...row} : {
      projectId: registration ? '' : projects[0]?.id || '',
      subProjectId: !registration && projects[0] ? (store().getSubProjectsByProject(projects[0].id)[0]?.id || '') : '',
      coopDate: store().todayIso(),
      creatorName: '', creatorUid: '',
      contentType: '种草-视频', sender: '李娅',
      category: '迪士尼-种草', mallProductId: '',
      productShortName: '', workUrl: '', note: '', ...preset
    };
    const title = registration ? '登记合作' : isEdit ? `编辑返链记录 · ${r.creatorName}` : '新增返链记录';
    const { body, close } = openModal(title, '', 620);
    const goalMonth = registration ? preset.coopDate.slice(0, 7) : '';
    const plan = registration && window.GoalModel.get(goalMonth).live;
    const product = plan && plan.items.find(t => t.id === preset.goalId);
    const choices = window.GoalModel.registrationForms(product);
    body.innerHTML = `
      <form id="crmv6BlForm" class="crmv3-gift-form">
        ${registration ? `<div class="coop-product"><b>${esc(r.productShortName)}</b><span>${esc(r.category)}</span></div>` : ''}
        <div>
          <div class="coop-heading">合作形式（可多选）</div>
          ${formatPicker(r.contentType, choices)}
          <div class="coop-hint" role="status" data-coop-hint></div>
        </div>
        <div class="coop-grid">
          <label><span>合作时间 *</span><input type="date" name="coopDate" value="${esc(String(r.coopDate || store().todayIso()).slice(0, 10))}" required /></label>
          <label><span>达人姓名 *</span><input name="creatorName" value="${esc(r.creatorName)}" required placeholder="达人昵称" /></label>
          <label><span>达人 UID</span><input name="creatorUid" value="${esc(r.creatorUid || '')}" placeholder="抖音 UID" /></label>
        </div>
        <div class="coop-grid" ${registration ? 'hidden' : ''}>
          <label><span>主归属重点品</span><select name="goalId"></select></label>
          <label><span>品类</span><input name="category" value="${esc(r.category || '')}" placeholder="如：毛绒" /></label>
          <label><span>商品名称 *</span><input name="productShortName" value="${esc(r.productShortName || r.sku || '')}" required placeholder="如：草莓熊围巾挂件" /></label>
        </div>
        <div class="coop-grid" data-coop-owners>
          <label><span>种草商务 *</span><input name="sender" value="${esc(r.sender || '')}" required placeholder="输入姓名搜索" /></label>
          <label><span>带货商务 *</span><select name="goalSaleOwner" required></select></label>
          <label><span>商城商品 ID *</span><input name="mallProductId" value="${esc(r.mallProductId || '')}" placeholder="用于匹配销售数据" /></label>
        </div>
        <div class="coop-grid coop-work" data-coop-work>
          <label><span>作品返链</span><input type="url" name="workUrl" value="${esc(r.workUrl || '')}" placeholder="粘贴作品链接，可发布后补填" /></label>
          <label><span>发布日期</span><input type="date" name="publishedAt" max="${store().todayIso()}" value="${esc((r.publishedAt||store().todayIso()).slice(0,10))}"></label>
          <label><span>是否授权</span>
            <select name="authorized">
              <option value="否" ${r.authorized !== '是' ? 'selected' : ''}>未授权</option>
              <option value="是" ${r.authorized === '是' ? 'selected' : ''}>已授权</option>
            </select>
          </label>
        </div>
        <details class="coop-project" ${registration ? '' : 'open'}>
          <summary>关联项目（选填）</summary>
          <div class="coop-grid">
            <label><span>所属项目</span>
              <select name="projectId" id="blFormProj">
                <option value="">不关联项目</option>
                ${projects.map(p => `<option value="${esc(p.id)}" ${r.projectId === p.id ? 'selected' : ''}>【${esc(p.brand)}】${esc(p.name)}</option>`).join('')}
              </select>
            </label>
            <label><span>所属子项目</span><select name="subProjectId" id="blFormSub"></select></label>
          </div>
        </details>
        <label><span>备注</span><input name="note" value="${esc(r.note || '')}" placeholder="补充备注" /></label>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">
          <span style="font-size:11.5px;color:#8B95A5">${isEdit ? `系统创建时间：${esc(r.createdAt || '—')}` : '创建时间将由系统自动记录'}</span>
          <div style="display:flex;gap:8px">
            <button type="button" class="crmi-btn" data-cancel>取消</button>
            <button type="submit" class="crmi-btn crmi-btn-primary">${registration ? '确认登记' : isEdit ? '保存修改' : '确认新增'}</button>
          </div>
        </div>
      </form>
    `;
    const form = body.querySelector('#crmv6BlForm');
    const { projectId, subProjectId } = form.elements;
    function updateProjects(selected) {
      const subs = projectId.value ? store().getSubProjectsByProject(projectId.value) : [];
      subProjectId.disabled = !subs.length;
      subProjectId.innerHTML = subs.map(s =>
        `<option value="${esc(s.id)}" ${s.id === selected ? 'selected' : ''}>${esc(s.name)}</option>`
      ).join('') || `<option value="">${projectId.value ? '暂无子项目' : '—'}</option>`;
    }
    projectId.onchange = () => updateProjects('');
    updateProjects(r.subProjectId);
    body.querySelector('[data-cancel]')?.addEventListener('click', close);
    bindFormatPicker(body);
    window.CrmGoals.linkFields(form, r, goalMonth);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      if (!fd.contentType) return toast('请选择合作形式');
      if (!fd.sender) fd.sender = fd.goalSaleOwner;
      if(!fd.goalSaleOwner)fd.goalSaleOwner='';
      if(fd.contentType.includes('带货')){
        if(!fd.mallProductId.trim()||!fd.creatorUid.trim())return toast('带货合作需填写商城商品 ID 和达人 UID');
        const focus = product || window.GoalModel.get((fd.publishedAt || fd.coopDate).slice(0,7)).live.items.find(p => p.id === fd.goalId);
        if(focus?.trade?.status==='停止合作'&&!isEdit)return toast('该商品已停止带货合作');
        if(focus?.noLive&&fd.contentType.includes('直播'))return toast('该商品禁止直播');
        if(focus?.mall&&focus.mall!==fd.mallProductId.trim())return toast('请使用该重点品的商城商品 ID');
      }
      if(isEdit&&fd.contentType.includes('带货')&&!row.contentType?.includes('带货'))fd.tradeSince=store().todayIso();
      if(fd.workUrl&&!fd.publishedAt)return toast('请填写实际发布日期');
      if(fd.workUrl&&!window.GoalModel.linkKey(fd.workUrl))return toast('请填写有效作品链接');
      fd.subProjectId ||= '';
      if (isEdit) {
        store().updateRowSenderOrNote(row.id, fd);
        if ((fd.workUrl || '').trim() !== (row.workUrl || '').trim()) {
          store().fillRowBacklink(row.id, (fd.workUrl || '').trim());
        }
        toast('返链记录已更新');
      } else {
        store().createBacklinkRecord(fd);
        const pending = store().backlinkState(fd) === 'pending';
        toast(registration ? (pending ? '已登记合作，发布后请在返链管理补填链接' : '已登记合作') : '已新增返链记录');
      }
      close();
      if (onSaved) onSaved();
      else renderBacklinks(rootEl);
    });
  }

  function exportBacklinksCsv(rows) {
    if (!rows.length) { toast('当前列表没有可导出的返链记录'); return; }
    const projMap = new Map(store().getProjects().map(p => [p.id, p]));
    const subMap = new Map(store().getSubProjects().map(s => [s.id, s]));
    const header = ['合作时间', '达人姓名', '达人uid', '所属项目', '所属子项目', '内容形式', '商务姓名', '带货商务', '品类', '商城商品ID', '寄样产品名称（简写）', '备注', '作品返链', '总互动', '是否授权', '创建时间'];
    const lines = [
      header.join(','),
      ...rows.map(r => [
        String(r.coopDate || '').slice(0, 10), r.creatorName, r.creatorUid || '',
        projMap.get(r.projectId)?.name || '', subMap.get(r.subProjectId)?.name || '',
        r.contentType || '', r.sender || '', r.goalSaleOwner||'', r.category || '',
        r.mallProductId || '', r.productShortName || r.sku || '',
        r.note || '', r.workUrl || '', r.totalInteractions || 0, r.authorized === '是' ? '已授权' : '未授权', r.createdAt || ''
      ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `返链管理台账_${store().todayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast(`已导出 ${rows.length} 条返链记录（CSV）`);
  }

  // ==================== 样品管理弹窗与导出辅助 ====================
  function openPickSubCreatorsForSampleModal(draft, onDone) {
    if (!draft.subProjectId) { toast('请先选择所属子项目'); return; }
    const sub = store().getSubProjectById(draft.subProjectId);
    const subRows = store().getCollabsBySubProject(draft.subProjectId) || [];
    const chosen = new Set(draft.targets.map(t => t.collabId || t.creatorRecordId || t.creatorUid || t.creatorName));
    const items = subRows.map(r => {
      const added = chosen.has(r.id || r.creatorRecordId || r.creatorUid || r.creatorName);
      const addrTxt = r.recipientAddress ? `${r.recipientName || ''} ${r.recipientPhone || ''} · ${r.recipientAddress}` : '暂无收货地址，选入后补充';
      return {
        id: r.id,
        name: r.creatorName,
        uid: r.creatorUid || '',
        track: r.track || '泛好物',
        contactStatus: r.sender ? `跟进：${r.sender}` : '',
        inter: num(r.totalInteractions),
        subtitle: addrTxt,
        disabledType: added ? 'dup' : '',
        disabledReason: added ? '已在申样单' : '',
        raw: r
      };
    });

    window.__crmV3?.openShuttleCreatorPicker({
      title: '从本子项目选择合作达人',
      badge: sub?.name || '',
      items,
      confirmText: '加入申样列表',
      showOwnerAssign: false,
      emptyPoolText: '本子项目暂未添加合作达人',
      onConfirm: ({ items: picked, close }) => {
        picked.forEach(({ raw: r }) => {
          if (!r) return;
          draft.targets.push({
            creatorRecordId: r.creatorRecordId || '',
            creatorUid: r.creatorUid, collabId: r.id,
            creatorName: r.creatorName,
            track: r.track || '泛好物',
            profileUrl: r.profileUrl || '',
            recipientName: r.recipientName || r.creatorName,
            recipientPhone: r.recipientPhone || '',
            recipientAddress: r.recipientAddress || ''
          });
        });
        close();
        onDone();
        toast(`已从本子项目添加 ${picked.length} 位达人`);
      }
    });
  }

  function openPickPoolForSampleModal(draft, onDone) {
    const poolList = store().getCreatorPoolList ? store().getCreatorPoolList() : [];
    const existingUids = new Set(draft.targets.map(t => t.creatorUid));
    const items = poolList.map(p => {
      const added = existingUids.has(p.uid);
      const isBlack = p.contactStatus === '黑名单';
      return {
        id: p.id,
        name: p.creatorName,
        uid: p.uid || '',
        track: (p.tags && p.tags[0]) || '泛好物',
        contactStatus: p.contactStatus || '',
        inter: num(p.ai?.avgInter || p.ai?.maxInter || 0),
        subtitle: p.address ? `收货地址：${p.address}` : '暂未维护收货地址，选入后可补充',
        disabledType: isBlack ? 'block' : (added ? 'dup' : ''),
        disabledReason: isBlack ? '黑名单' : (added ? '已在申样单' : ''),
        raw: p
      };
    });

    window.__crmV3?.openShuttleCreatorPicker({
      title: '从达人库选择申样达人',
      badge: '独立申样',
      items,
      confirmText: '加入申样列表',
      showOwnerAssign: false,
      emptyPoolText: '达人库暂无匹配达人',
      onConfirm: ({ items: picked, close }) => {
        picked.forEach(({ raw: p }) => {
          if (!p) return;
          if (draft.targets.some(t => t.creatorUid === p.uid)) return;
          draft.targets.push({
            creatorRecordId: p.id, creatorUid: p.uid,
            creatorName: p.creatorName, track: p.track,
            profileUrl: p.profileUrl || '',
            recipientName: p.recipientName || p.creatorName,
            recipientPhone: p.phone || '',
            recipientAddress: p.address || ''
          });
        });
        close();
        onDone();
        toast(`已添加 ${picked.length} 位达人至本次申样`);
      }
    });
  }

  function openWechatAddrParseModal(target, onDone) {
    if (!target) return;
    const { body, close } = openModal(`微信收件信息一键拆解 · ${target.creatorName || '达人'}`, `
      <div class="crmv3-gift-form">
        <label>
          <span>粘贴达人发来的整段收件信息</span>
          <textarea id="wxRawAddrTxt" rows="3" placeholder="例如：林小兔 13800138120 浙江省杭州市滨江区网商路699号"></textarea>
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="button" class="crmi-btn crmi-btn-primary" id="wxParseOk">拆解并填入</button>
        </div>
      </div>
    `, 460);
    body.querySelector('[data-cancel]')?.addEventListener('click', close);
    body.querySelector('#wxParseOk')?.addEventListener('click', () => {
      const p = store().parseWechatAddress(body.querySelector('#wxRawAddrTxt').value);
      if (p.name) target.recipientName = p.name;
      if (p.phone) target.recipientPhone = p.phone;
      if (p.address) target.recipientAddress = p.address;
      close();
      onDone();
      toast('已自动拆解收件人、手机号与详细地址');
    });
  }

  function openRejectReasonModal(onConfirm) {
    const { body, close } = openModal('填写驳回原因', `
      <form id="crmv6RejForm" class="crmv3-gift-form">
        <label><span>驳回说明 *</span><textarea name="reason" rows="3" required placeholder="例如：稿费超出本波次预算上限，请调整为纯置换或降低稿费后重提"></textarea></label>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">确认驳回</button>
        </div>
      </form>
    `, 440);
    body.querySelector('[data-cancel]')?.addEventListener('click', close);
    body.querySelector('#crmv6RejForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const reason = new FormData(e.target).get('reason');
      close();
      onConfirm(String(reason || '').trim());
    });
  }

  function openNewRefundModal(rootEl, presetOrder) {
    const shippedOrders = store().getSampleOrders().filter(o => o.status === '已发货' || o.status === '已签收');
    const cur = presetOrder || shippedOrders[0] || null;
    const { body, close } = openModal('新建退样单', `
      <form id="crmv6RefundForm" class="crmv3-gift-form">
        <label>
          <span>关联申样单</span>
          <select name="sampleOrderId" id="rfOrderSel">
            ${shippedOrders.map(o => `<option value="${esc(o.id)}" ${cur?.id === o.id ? 'selected' : ''}>${esc(o.id)} · ${esc(o.creatorName)}（${esc((o.items || []).map(i => i.sku).join('+'))}）</option>`).join('') || '<option value="">无已发货申样单（手动填写）</option>'}
          </select>
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label><span>退样达人 *</span><input name="creatorName" id="rfCreatorInp" value="${esc(cur?.creatorName || '')}" required /></label>
          <label><span>创建商务</span><input name="sender" value="${esc(cur?.sender || '李娅')}" /></label>
        </div>
        <label><span>退样商品明细 *</span><input name="itemsText" id="rfSkuInp" value="${esc(cur ? (cur.items || []).map(i => `${i.sku}×${i.qty}`).join(' + ') : '')}" required /></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label><span>退回快递单号（选填）</span><input name="trackingNo" placeholder="达人已寄回可直接填单号" /></label>
          <label><span>退样原因 *</span>
            <select name="reason">
              <option value="高价值样机拍完寄回">高价值样机拍完寄回</option>
              <option value="达人档期取消未拍摄">达人档期取消未拍摄</option>
              <option value="包装破损退回换新">包装破损退回换新</option>
              <option value="其他原因">其他原因</option>
            </select>
          </label>
        </div>
        ${noteField()}
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">创建退样单</button>
        </div>
      </form>
    `, 500);

    const ordMap = new Map(shippedOrders.map(o => [o.id, o]));
    body.querySelector('#rfOrderSel')?.addEventListener('change', e => {
      const o = ordMap.get(e.target.value);
      if (o) {
        body.querySelector('#rfCreatorInp').value = o.creatorName;
        body.querySelector('#rfSkuInp').value = (o.items || []).map(i => `${i.sku}×${i.qty}`).join(' + ');
      }
    });
    body.querySelector('[data-cancel]')?.addEventListener('click', close);
    body.querySelector('#crmv6RefundForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      store().createRefundSample(fd);
      close();
      if (window.__crmSwitchExtView) window.__crmSwitchExtView('sample-refund');
      else { ui.sampleSubView = 'refund'; renderSamples(rootEl); }
      toast('退样单已创建');
    });
  }

  function openEditRefundModal(rootEl, refund) {
    const { body, close } = openModal(`编辑退样单 · ${refund.id}`, `
      <form id="crmv6EditRefundForm" class="crmv3-gift-form">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label><span>退样达人 *</span><input name="creatorName" value="${esc(refund.creatorName || '')}" required /></label>
          <label><span>关联申样单号</span><input name="sampleOrderId" value="${esc(refund.sampleOrderId || '')}" placeholder="如 SY2026120901" /></label>
        </div>
        <label><span>退样商品 *</span><input name="itemsText" value="${esc(refund.itemsText || '')}" required /></label>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px">
          <label><span>退回物流单号</span><input name="trackingNo" value="${esc(refund.trackingNo || '')}" placeholder="输入单号自动同步状态" /></label>
          <label><span>创建人</span><input name="sender" value="${esc(refund.sender || '')}" /></label>
          <label><span>退样状态</span>
            <select name="status">
              ${['待退样', '退样中', '已退样', '已取消'].map(st => `<option value="${st}" ${refund.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </label>
        </div>
        <label><span>退样原因</span><textarea name="reason" rows="2" placeholder="填写退样原因">${esc(refund.reason || '')}</textarea></label>
        ${noteField(refund.note)}
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">保存修改</button>
        </div>
      </form>
    `, 540);
    body.querySelector('[data-cancel]')?.addEventListener('click', close);
    body.querySelector('#crmv6EditRefundForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      store().updateRefundSample(refund.id, fd);
      close();
      renderSamples(rootEl);
      toast(`退样单 ${refund.id} 已更新`);
    });
  }

  function exportRefundsCsv(rows) {
    if (!rows.length) { toast('当前列表没有可导出的退样记录'); return; }
    const header = ['退样编号', '退样达人', '退样商品', '物流公司', '退回单号', '创建人', '退样原因', '关联申样单号', '状态', '创建时间', '备注'];
    const lines = [
      header.join(','),
      ...rows.map(r => [
        r.id, r.creatorName, r.itemsText, r.carrier || '', r.trackingNo || '',
        r.sender || '', r.reason || '', r.sampleOrderId || '', r.status || '', r.createdAt || '', r.note || ''
      ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `退样管理台账_${store().todayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast(`已导出 ${rows.length} 条退样记录（CSV）`);
  }

  function openBatchOrderTrackingModal(rootEl) {
    const waiting = store().getSampleOrders().filter(o => o.status === '待发货');
    const demo = waiting.slice(0, 5).map((o, i) => `${o.id}\tSF1509887${410 + i}`).join('\n');
    const { body, close } = openModal('批量回填物流单号（对接巨益 ERP / 仓库）', `
      <div class="crmv3-gift-form">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:12px;color:#4B5563">每行一条：<b>申请ID（或达人昵称/手机号）   快递单号</b></span>
          ${waiting.length ? `<button type="button" class="crmv4-op-a" id="opsFillDemo">填入 ${Math.min(5, waiting.length)} 条待发测试单号</button>` : ''}
        </div>
        <textarea id="opsBatchTxt" rows="6" placeholder="SY2026121004  SF1509887410&#10;绵绵拆礼物  YT7529981203" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace"></textarea>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="button" class="crmi-btn crmi-btn-primary" id="opsBatchOk">一键匹配并回填</button>
        </div>
      </div>
    `, 540);
    body.querySelector('[data-cancel]')?.addEventListener('click', close);
    body.querySelector('#opsFillDemo')?.addEventListener('click', () => { body.querySelector('#opsBatchTxt').value = demo; });
    body.querySelector('#opsBatchOk')?.addEventListener('click', () => {
      const txt = body.querySelector('#opsBatchTxt').value.trim();
      if (!txt) { toast('请先粘贴申请ID/达人与快递单号'); return; }
      const res = store().batchFillSampleOrderTracking(txt);
      close();
      renderSamples(rootEl);
      toast(`成功回填 ${res.matched} 条样品订单单号并同步【返链管理】${res.unmatched.length ? `（${res.unmatched.length} 条未匹配）` : ''}`);
    });
  }

  function exportOrderCsv(orders) {
    const ready = orders.filter(o => o.status === '待发货');
    if (!ready.length) { toast('当前没有「待发货」状态的样品订单可导出'); return; }
    const header = ['申请ID', '达人昵称', '收件人', '手机号', '收货地址', '商品明细(SKU/规格/数量)', '商家编码', '样品总金额', '跟进商务'];
    const lines = [
      header.join(','),
      ...ready.map(o => [
        o.id,
        o.creatorName,
        o.recipientName || o.creatorName,
        o.recipientPhone || '',
        o.recipientAddress || '',
        (o.items || []).map(i => `${i.sku}(${i.spec})×${i.qty}`).join(' / '),
        (o.items || []).map(i => i.merchantCode || i.erpCode).filter(Boolean).join('/'),
        (o.totalAmount || 0).toFixed(2),
        o.sender || ''
      ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `巨益ERP待发货样品单_${store().todayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast(`已导出 ${ready.length} 条待发货样品单（CSV）供巨益 ERP 打单`);
  }

  // ==================== 3. 独立模块：【达人库】（10 列私域资产池 + 5 操作 + 跟进记录抽屉） ====================
  const markLabels = { tags: '标签', note: '备注', group: '分组' };
  function markInput(c, key) {
    if (key === 'note') return `<textarea name="note" rows="2" maxlength="300" placeholder="填写合作情况，留空时展示合作摘要">${esc(c.note || '')}</textarea>`;
    if (key === 'group') return `<input name="group" maxlength="100" value="${esc(c.group || '')}" placeholder="未分组">`;
    return `<input name="tags" value="${esc(c.tags.join(' '))}" placeholder="多个标签用空格或逗号分隔">`;
  }
  function markCell(c) {
    const pencil = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 6M11 21h10"/></svg>';
    const values = {
      tags: c.tags.map(t => `<span class="crm-creator-mark-tag">${esc(t)}</span>`).join(''),
      note: esc(c.note || c.summary),
      group: esc(c.group)
    };
    return `<div class="crm-creator-mark cp-mark">${Object.entries(markLabels).map(([key,label]) => `
      <div class="crm-creator-mark-row">
        <button type="button" class="crm-creator-mark-label" data-cp-mark="${esc(c.id)}" data-field="${key}" aria-label="编辑${esc(c.creatorName)}的${label}">${label}${pencil}</button>
        <div class="${key === 'tags' ? 'crm-creator-mark-tags' : ''}">${values[key] || `<span class="crm-creator-missing">${key === 'group' ? '未分组' : '—'}</span>`}</div>
      </div>`).join('')}</div>`;
  }
  function editMark(root, c, key) {
    const label = markLabels[key];
    const {body,close} = openModal(`编辑${label} · ${c.creatorName}`, `
      <form class="crmv3-gift-form">
        <label>${label}${markInput(c,key)}</label>
        ${key === 'note' && c.summary ? `<small>合作摘要 · ${esc(c.summary)}</small>` : ''}
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">保存</button>
        </div>
      </form>`, 460);
    const form = body.querySelector('form');
    form.elements[key].focus();
    body.querySelector('[data-cancel]').onclick = close;
    form.onsubmit = e => {
      e.preventDefault();
      if (!store().updateCreatorMark(c.id, key, form.elements[key].value)) return toast('标记保存失败，请重试');
      close();
      renderCreatorPool(root);
      toast(`${label}已保存`);
    };
  }

  function renderCreatorPool(el) {
    if (!el || !store()) return;
    const all = store().getCreatorPoolList();
    const owners = [...new Set(all.map(c => (c.sender || '').trim()).filter(Boolean))];
    const allTags = [...new Set(all.flatMap(c => c.tags || []).filter(Boolean))];

    const groups = [...new Set(all.map(c => c.group).filter(Boolean))];
    const markOptions = [
      ...allTags.map(t=>['tag:'+t, t]),
      ...groups.map(g=>['group:'+g, '分组 · '+g]),
      ['untagged', '无标签'], ['ungrouped', '未分组']
    ];
    ui.cpTag = ui.cpTag.filter(v => markOptions.some(([key]) => key === v));
    ui.cpOwner = ui.cpOwner.filter(v => owners.includes(v));
    const baseFiltered = all.filter(c => {
      if (ui.cpOwner.length && !ui.cpOwner.includes((c.sender || '').trim())) return false;
      if (ui.cpTag.length && !ui.cpTag.some(v =>
        v === 'untagged' ? !c.tags.length : v === 'ungrouped' ? !c.group :
        v === 'group:' + c.group || c.tags.some(t => 'tag:' + t === v))) return false;
      if (ui.cpQuery.trim()) {
        const q = ui.cpQuery.trim().toLowerCase();
        if (!`${c.creatorName} ${c.douyinNo} ${c.uid} ${c.phone} ${c.address}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const { rows, statusControl } = statusFilter('fCpStatus', '建联状态', baseFiltered, ui.cpStatus,
      ['未建联', '建联中', '已建联', '暂不合作', '黑名单'], c => c.contactStatus);

    const grouping = groupTable('Cp', rows, 10, items =>
      `已建联 <b>${items.filter(c => c.contactStatus === '已建联').length}/${items.length}</b>`,
      { owner: ['跟进人', c => c.sender || '未分配'] });

    const statusCls = st => ({
      '已建联': 'crmi-t-green',
      '建联中': 'crmi-t-brand',
      '未建联': 'crmi-t-gray',
      '暂不合作': 'crmi-t-amber',
      '黑名单': 'crmi-t-red'
    }[st] || 'crmi-t-gray');

    const avPalette = [
      'linear-gradient(135deg,#6366F1,#8B5CF6)',
      'linear-gradient(135deg,#EC4899,#F43F5E)',
      'linear-gradient(135deg,#0EA5E9,#2563EB)',
      'linear-gradient(135deg,#10B981,#059669)',
      'linear-gradient(135deg,#F59E0B,#EA580C)',
      'linear-gradient(135deg,#8B5CF6,#EC4899)'
    ];
    const avBgOf = name => {
      let h = 0;
      for (let i = 0; i < String(name).length; i++) h = (h * 31 + String(name).charCodeAt(i)) % avPalette.length;
      return avPalette[Math.abs(h) % avPalette.length];
    };

    el.innerHTML = `
      <div class="crmi-head">
        <div>
          <h1>达人库</h1>
        </div>
      </div>

      <!-- 规整 4 列栅格筛选卡 -->
      <div class="crmi-card crmv6-filter-card">
        <div class="crmv6-filter-grid">
          <label class="crmv6-fitem">
            <span>达人搜索</span>
            <input type="text" id="fCpQuery" value="${esc(ui.cpQuery)}" placeholder="昵称 / 抖音号 / UID / 手机" />
          </label>
          ${multiFilter('fCpOwner', '跟进人', '全部跟进人', owners, ui.cpOwner)}
          ${multiFilter('fCpTag', '达人标记', '全部标记', markOptions, ui.cpTag)}
          <div class="crmv6-factions">
            <button type="button" class="crmi-btn crmi-btn-primary" id="fCpSearchBtn">搜索</button>
            <button type="button" class="crmi-btn" id="fCpResetBtn">重置</button>
          </div>
        </div>
      </div>

      <!-- 达人库 10 列私域资产表 -->
      <div class="crmi-card">
        <div class="crmv6-bl-topbar">
          ${statusControl}
          ${grouping.controls}
        </div>

        <div class="crmi-table-wrap crmv4-table-wrap">
          <table class="crmi-table crmv4-exec-table crmv6-order-table" style="min-width:1600px">
            <thead>
              <tr>
                <th style="width:210px">达人信息</th>
                <th style="width:146px">主页链接</th>
                <th style="width:74px;text-align:center">跟进人</th>
                <th style="width:312px">达人标记</th>
                <th style="width:225px">AI分析</th>
                <th style="width:116px">达人手机号</th>
                <th style="width:168px">收货地址</th>
                <th style="width:86px;text-align:center">建联状态</th>
                <th style="width:165px">最近跟进</th>
                <th style="width:136px;text-align:center">操作</th>
              </tr>
            </thead>
            <tbody>
              ${grouping.render(c => {
                const ai = c.aiAnalysis || {};
                const fu = c.latestFollowup;
                const isConnected = c.contactStatus === '已建联';
                return `
                  <tr>
                    <td>
                      <div class="crmv6-cp-info">
                        <span class="crmv6-cp-avatar" style="background:${avBgOf(c.creatorName)}">${esc(c.creatorName.slice(0, 1))}</span>
                        <div class="crmv6-cp-meta">
                          <button type="button" class="crmv3-creator-link crmv6-cp-name" data-cp-view="${esc(c.id)}">${esc(c.creatorName)}</button>
                          <div class="crmv6-cp-sub">
                            <span>抖音号：${esc(c.douyinNo)}</span>
                            <button type="button" class="crmv6-cp-copy" data-cp-copy="${esc(c.douyinNo)}" title="复制抖音号">❐</button>
                          </div>
                          <div class="crmv6-cp-sub">UID：${esc(c.uid)}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      ${c.profileUrl
                        ? `<div class="crmv6-url-cell">
                             <a href="${esc(c.profileUrl)}" target="_blank" rel="noopener" class="crmv6-url-a" title="${esc(c.profileUrl)}">${esc(c.profileUrl)}</a>
                             <button type="button" class="crmv6-copy-mini" data-cp-copy="${esc(c.profileUrl)}">复制</button>
                           </div>`
                        : '<span class="crmv6-dash">—</span>'}
                    </td>
                    <td style="text-align:center"><span class="crmi-owner-pill">${esc(c.sender || '—')}</span></td>
                    <td>${markCell(c)}</td>
                    <td>
                      <div class="crmv6-cp-ai" data-cp-ai="${esc(c.id)}" title="点击唤起小熊助手刷新AI分析">
                        <div class="crmv6-cp-ai-top">均 <b>${fmt(ai.avgInter || 0)}</b> · 最高 <b>${fmt(ai.maxInter || 0)}</b></div>
                        <div class="crmv6-cp-ai-line"><span>适合</span>${esc(ai.fit || '轻周边/治愈好物')}</div>
                        <div class="crmv6-cp-ai-line"><span>建议</span>${esc(ai.advice || '小成本测款复投')}</div>
                        <div class="crmv6-cp-ai-foot">${esc(ai.updatedAt || '12-09')} 更新 · AI分析 →</div>
                      </div>
                    </td>
                    <td>
                      <div style="display:flex;align-items:center;gap:4px">
                        <span style="font-size:12px;color:#374151;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(c.phone || '—')}</span>
                        ${c.phone ? `<button type="button" class="crmv6-cp-copy" data-cp-copy="${esc(c.phone)}" title="复制手机号">❐</button>` : ''}
                      </div>
                    </td>
                    <td>
                      <div style="font-size:12px;color:#4B5563;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden" title="${esc(c.address || '')}">${esc(c.address || '暂未填写')}</div>
                    </td>
                    <td style="text-align:center">
                      <span class="crmi-tag ${statusCls(c.contactStatus)}">${esc(c.contactStatus)}</span>
                    </td>
                    <td>
                      ${fu ? `
                        <div class="crmv6-cp-fu" data-cp-followup="${esc(c.id)}" title="点击查看全部跟进记录">
                          <div class="crmv6-cp-fu-time">${esc(fu.time)} · ${esc(fu.owner)}</div>
                          <div class="crmv6-cp-fu-txt">${esc(fu.content)}</div>
                        </div>
                      ` : `<button type="button" class="crmv4-op-a" style="color:#9CA3AF" data-cp-followup="${esc(c.id)}">暂无跟进 · 写一条</button>`}
                    </td>
                    <td style="text-align:center">
                      <div class="crmv6-cp-ops">
                        <div class="crmv6-cp-op-row">
                          ${isConnected
                            ? `<span class="crmv6-cp-done-tag">✓ 已建联</span>`
                            : `<button type="button" class="crmv6-cp-confirm-btn" data-cp-confirm="${esc(c.id)}">确认建联</button>`}
                          <button type="button" class="crmv4-op-a" data-cp-followup="${esc(c.id)}">跟进记录</button>
                        </div>
                        <div class="crmv6-cp-op-row">
                          <button type="button" class="crmv4-op-a" data-cp-view="${esc(c.id)}">查看</button>
                          <button type="button" class="crmv4-op-a" data-cp-edit="${esc(c.id)}">编辑</button>
                          <button type="button" class="crmv4-op-a is-del" data-cp-del="${esc(c.id)}">删除</button>
                        </div>
                      </div>
                    </td>
                  </tr>
                `;
              }) || '<tr><td colspan="10" style="text-align:center;color:#9CA3AF;padding:42px">暂无符合条件的达人</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    grouping.bind(el, () => renderCreatorPool(el));
    const applyCpFilters = () => {
      ui.cpStatus = checkedValues(el, 'fCpStatus');
      ui.cpQuery = el.querySelector('#fCpQuery')?.value || '';
      ui.cpOwner = checkedValues(el, 'fCpOwner');
      ui.cpTag = checkedValues(el, 'fCpTag');
      renderCreatorPool(el);
    };
    el.querySelector('#fCpSearchBtn')?.addEventListener('click', applyCpFilters);
    el.querySelector('#fCpResetBtn')?.addEventListener('click', () => {
      ui.cpQuery = ''; ui.cpOwner = []; ui.cpTag = []; ui.cpStatus = [];
      renderCreatorPool(el);
    });
    bindMultiFilters(el, applyCpFilters);
    el.querySelector('#fCpQuery')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyCpFilters(); } });

    el.querySelectorAll('[data-cp-copy]').forEach(b => b.addEventListener('click', async e => {
      e.stopPropagation();
      try { await navigator.clipboard.writeText(b.dataset.cpCopy); } catch {}
      toast(`已复制：${b.dataset.cpCopy}`);
    }));
    el.querySelectorAll('[data-cp-confirm]').forEach(b => b.addEventListener('click', () => {
      const c = all.find(x => x.id === b.dataset.cpConfirm);
      if (!c) return;
      store().confirmCreatorContact(c.id, c.sender);
      renderCreatorPool(el);
      toast(`已确认与「${c.creatorName}」建联，并自动写入跟进记录`);
    }));
    el.querySelectorAll('[data-cp-followup]').forEach(b => b.addEventListener('click', () => {
      const c = all.find(x => x.id === b.dataset.cpFollowup);
      if (c) openCreatorFollowupDrawer(el, c);
    }));
    el.querySelectorAll('[data-cp-view]').forEach(b => b.addEventListener('click', () => {
      const c = all.find(x => x.id === b.dataset.cpView);
      if (c && window.__crmV3?.openCreatorProfileDrawer) window.__crmV3.openCreatorProfileDrawer(c.id || c.creatorName);
    }));
    el.querySelectorAll('[data-cp-mark]').forEach(btn => btn.onclick = () => {
      const c = all.find(r => r.id === btn.dataset.cpMark);
      if (c) editMark(el, c, btn.dataset.field);
    });
    el.querySelectorAll('[data-cp-edit]').forEach(b => b.addEventListener('click', () => {
      const c = all.find(x => x.id === b.dataset.cpEdit);
      if (c) openCreatorEditModal(el, c);
    }));
    el.querySelectorAll('[data-cp-del]').forEach(b => b.addEventListener('click', () => {
      const c = all.find(x => x.id === b.dataset.cpDel);
      if (!c) return;
      if (!window.confirm(`确定从达人库删除「${c.creatorName}」吗？`)) return;
      store().deleteCreatorPoolRecord(c.id);
      renderCreatorPool(el);
      toast(`已删除达人「${c.creatorName}」`);
    }));
    el.querySelectorAll('[data-cp-ai]').forEach(b => b.addEventListener('click', () => {
      const c = all.find(x => x.id === b.dataset.cpAi);
      if (c) askBear(c.id, `请对达人「${c.creatorName}」（抖音号 ${c.douyinNo}，标记：${(c.tags || []).join('/')}，当前建联状态：${c.contactStatus}）做深度画像与名创优品适配单品分析，并给出建联/复投建议`);
    }));
  }

  function openCreatorFollowupDrawer(rootEl, creator) {
    const ownerPool = ['李娅', '王钰冰', '周湘', '廖露露', '洪樱瑞', '吴婷婷', '李艳玲'];
    const quickPhrases = ['已发产品手卡', '已加微信沟通', '待确认收货地址', '档期已锁定'];
    const statusCls = st => ({
      '已建联': 'crmi-t-green',
      '建联中': 'crmi-t-brand',
      '未建联': 'crmi-t-gray',
      '暂不合作': 'crmi-t-amber',
      '黑名单': 'crmi-t-red'
    }[st] || 'crmi-t-gray');
    const avPalette = [
      'linear-gradient(135deg,#6366F1,#8B5CF6)',
      'linear-gradient(135deg,#EC4899,#F43F5E)',
      'linear-gradient(135deg,#0EA5E9,#2563EB)',
      'linear-gradient(135deg,#10B981,#059669)',
      'linear-gradient(135deg,#F59E0B,#EA580C)'
    ];
    const avBgOf = name => {
      let h = 0;
      const s = String(name || '达');
      for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
      return avPalette[h % avPalette.length];
    };

    const { body, mask, close } = openModal('', '', 640);
    // 隐藏默认简单标题栏，使用定制高颜值居中弹窗头部
    const headEl = mask.querySelector('.crmv4-modal-head');
    if (headEl) headEl.style.display = 'none';

    const draw = () => {
      const latest = store().getCreatorPoolList().find(x => x.id === creator.id) || creator;
      const list = latest.followups || [];
      const curOwner = latest.sender || '李娅';
      const owners = [...new Set([curOwner, ...ownerPool].filter(Boolean))];

      body.innerHTML = `
        <div class="crmv7-fu-wrap">
          <!-- 弹窗顶部：达人头像 + 昵称 + 抖音号 + 状态 + 关闭 -->
          <div class="crmv7-fu-head">
            <div class="crmv7-fu-profile">
              <span class="crmv7-fu-av" style="background:${avBgOf(latest.creatorName)}">${esc(String(latest.creatorName || '达').slice(0, 1))}</span>
              <div class="crmv7-fu-meta">
                <div class="crmv7-fu-title-row">
                  <h3>${esc(latest.creatorName)}</h3>
                  <span class="crmi-tag ${statusCls(latest.contactStatus)}">${esc(latest.contactStatus || '未建联')}</span>
                </div>
                <div class="crmv7-fu-sub">
                  <span>抖音号：${esc(latest.douyinNo || '—')}</span>
                  ${latest.uid ? `<span>· UID：${esc(latest.uid)}</span>` : ''}
                </div>
              </div>
            </div>
            <button type="button" class="crmv3-icon-close" id="fuCloseBtn" aria-label="关闭">✕</button>
          </div>

          <!-- 极简一体式跟进输入盒（去掉跟进方式/更新建联状态） -->
          <form id="crmv6FuForm" class="crmv7-fu-composer">
            <textarea name="content" id="crmv7FuTextarea" rows="3" required placeholder="记录本次沟通重点、档期意愿、寄样地址确认情况…"></textarea>
            <div class="crmv7-fu-quick-row">
              ${quickPhrases.map(p => `<button type="button" class="crmv7-fu-chip" data-fu-chip="${esc(p)}">+ ${esc(p)}</button>`).join('')}
            </div>
            <div class="crmv7-fu-cbar">
              <label class="crmv7-fu-owner">
                <span>跟进人</span>
                <select name="owner">
                  ${owners.map(o => `<option value="${esc(o)}" ${o === curOwner ? 'selected' : ''}>${esc(o)}</option>`).join('')}
                </select>
              </label>
              <button type="submit" class="crmi-btn crmi-btn-sm crmi-btn-primary">保存跟进记录</button>
            </div>
          </form>

          <!-- 历史跟进时间轴 -->
          <div class="crmv7-fu-sec-title">
            <span>历史跟进</span>
            <b>${list.length} 条</b>
          </div>
          <div class="crmv7-fu-list">
            ${list.length ? list.map((it, idx) => `
              <div class="crmv7-fu-item ${idx === 0 ? 'is-latest' : ''}">
                <span class="crmv7-fu-dot"></span>
                <div class="crmv7-fu-card">
                  <div class="crmv7-fu-card-top">
                    <span class="crmv7-fu-mini-av" style="background:${avBgOf(it.owner)}">${esc(String(it.owner || '跟').slice(0, 1))}</span>
                    <strong class="crmv7-fu-card-owner">${esc(it.owner || '—')}</strong>
                    <span class="crmv7-fu-card-time">${esc(it.time || '')}</span>
                  </div>
                  <div class="crmv7-fu-card-txt">${esc(it.content)}</div>
                </div>
              </div>
            `).join('') : `
              <div class="crmv7-fu-empty">
                <p>暂无历史跟进记录</p>
                <small>在上方输入沟通内容，即可沉淀该达人的完整建联档案</small>
              </div>
            `}
          </div>
        </div>
      `;

      body.querySelector('#fuCloseBtn')?.addEventListener('click', close);
      const ta = body.querySelector('#crmv7FuTextarea');
      body.querySelectorAll('[data-fu-chip]').forEach(btn => btn.addEventListener('click', () => {
        if (!ta) return;
        const phrase = btn.dataset.fuChip;
        ta.value = ta.value.trim() ? `${ta.value.trim()}，${phrase}` : phrase;
        ta.focus();
      }));
      ta?.addEventListener('keydown', e => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
          e.preventDefault();
          body.querySelector('#crmv6FuForm')?.requestSubmit();
        }
      });
      body.querySelector('#crmv6FuForm')?.addEventListener('submit', e => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        if (!String(fd.content || '').trim()) return;
        store().addCreatorFollowup(creator.id, {
          owner: fd.owner || curOwner,
          type: '跟进记录',
          content: fd.content.trim()
        });
        draw();
        renderCreatorPool(rootEl);
        toast('跟进记录已保存');
      });
    };
    draw();
  }

  function contactOptions(value) {
    return ['未建联', '建联中', '已建联', '暂不合作', '黑名单'].map(s => `<option${value === s ? ' selected' : ''}>${s}</option>`).join('');
  }

  function creatorFields(c) {
    return `
        <div class="uid-fields">
          <label><span>达人昵称 *</span><input name="creatorName" value="${esc(c.creatorName || '')}" required placeholder="输入达人昵称" /></label>
          <label><span>抖音号</span><input name="douyinNo" value="${esc(c.douyinNo || '')}" placeholder="如：30044018278" /></label>
          <label><span>UID *</span><input required name="uid" value="${esc(c.uid)}"></label>
        </div>
        <label><span>主页链接</span><input type="url" name="profileUrl" value="${esc(c.profileUrl || '')}" placeholder="https://www.douyin.com/user/..."></label>
        <div class="uid-fields">
          <label><span>跟进人 *</span><input data-person="sender" name="sender" value="${esc(c.sender || '李娅')}" required /></label>
          <label><span>建联状态</span>
            <select name="contactStatus">
              ${contactOptions(c.contactStatus)}
            </select>
          </label>
          <label><span>达人手机号</span><input name="phone" value="${esc(c.phone || '')}" placeholder="11位手机号" /></label>
        </div>
        <section class="cp-mark-form">
          <strong>达人标记</strong>
          ${Object.entries(markLabels).map(([key,label]) => `<label><span>${label}</span>${markInput(c,key)}</label>`).join('')}
        </section>
        <section class="cp-address">
          <strong data-address-title>常驻收货地址</strong>
          <div data-address></div>
        </section>
    `;
  }

  function openCreatorEditModal(rootEl, c) {
    const {body,close} = openModal(`编辑达人 · ${c.creatorName}`, `
      <form id="crmv6CpForm" class="crmv3-gift-form">
        ${creatorFields(c)}
        <div class="uid-actions">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">保存修改</button>
        </div>
      </form>`, 820);
    const form = body.querySelector('form');
    const address = mountAddress(form, c);
    form.querySelector('[data-cancel]').onclick = close;
    form.onsubmit = e => {
      e.preventDefault();
      const fd = readCreator(form, address);
      if (!fd) return;
      if (store().getCreatorPoolList().some(r => r.uid === fd.uid && r.id !== c.id && c.uid !== fd.uid))
        return toast('该 UID 已有达人档案，请核对');
      if (!store().upsertCreatorPoolRecord(c.id,fd)) return toast('保存失败，请核对 UID 和本地存储');
      close();
      renderCreatorPool(rootEl);
      toast('达人资料已更新');
    };
  }

  function mountAddress(form, c) {
    return window.CreatorAddress.mount(form.querySelector('[data-address]'), {
      value: c.address || '', parts: c.addressParts, autoDetect: true, compact:form.classList.contains('uid-apply')
    });
  }

  function readCreator(form, address, shipping) {
    const fd = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(fd)) fd[key] = fd[key].trim();
    if (!fd.uid || !fd.creatorName || !fd.sender) {
      toast('请填写 UID、达人昵称和跟进人');
      return null;
    }
    const result = address.read();
    if (!result.ok) { result.focus.focus(); toast(result.message); return null; }
    if (shipping && (!fd.phone || !fd.address)) {
      toast('寄样时请填写手机号和详细地址');
      return null;
    }
    return { ...fd, address:result.address, addressParts:result.addressParts };
  }

  function bindApplyTags(field, pool) {
    const available = new Set(pool.flatMap(c=>c.tags || []));
    const selected = new Set();
    const menu = field.querySelector('details');
    const summary = menu.querySelector('summary span');
    const list = field.querySelector('[data-options]');
    const search = field.querySelector('input');
    const add = field.querySelector('[data-create]');
    const norm = v => v.trim().toLowerCase();
    function render() {
      const key = norm(search.value);
      const matches = [...available].filter(t=>norm(t).includes(key));
      summary.textContent = [...selected].join('、') || '请选择标签';
      summary.title = [...selected].join('、');
      menu.classList.toggle('has-tags',selected.size > 0);
      list.innerHTML = matches.map(t=>`<button type="button" role="checkbox" aria-checked="${selected.has(t)}" data-value="${esc(t)}">${esc(t)}</button>`).join('') || '<small>暂无匹配标签</small>';
      add.disabled = !key || matches.some(t=>norm(t)===key);
    }
    list.onclick = e => {
      const option = e.target.closest('[data-value]');
      if (!option) return;
      const tag = option.dataset.value;
      if (selected.has(tag)) selected.delete(tag);
      else selected.add(tag);
      option.setAttribute('aria-checked',String(selected.has(tag)));
      summary.textContent = [...selected].join('、') || '请选择标签';
      summary.title = [...selected].join('、');
      menu.classList.toggle('has-tags',selected.size > 0);
    };
    add.onclick = () => {
      const tag = search.value.trim();
      if (!tag || add.disabled) return;
      if (/[,，、]/.test(tag)) return toast('请一次新增一个标签');
      available.add(tag);
      selected.add(tag);
      search.value = '';
      render();
      search.focus();
    };
    search.oninput = render;
    search.onkeydown = e => {
      if (e.key==='Enter' && !e.isComposing) e.preventDefault();
    };
    menu.ontoggle = () => {
      if (menu.open) {
        search.value = '';
        render();
        search.focus();
      }
    };
    menu.onkeydown = e => {
      if (e.key==='Escape') { menu.open=false; menu.querySelector('summary').focus(); }
    };
    field.querySelector('[data-done]').onclick = () => { menu.open=false; };
    field.querySelector('[data-clear-tags]').onclick = () => { selected.clear(); render(); };
    return {
      set(tags) {
        menu.open = false;
        selected.clear();
        tags.forEach(t=>{available.add(t); selected.add(t);});
        render();
      },
      get: () => [...selected]
    };
  }


  function renderUidApply(container,rootEl) {
    const pool = store().getCreatorPoolList();
    const icon = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
    const search = icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6');
    const lookupField = (name, title, placeholder) => `
      <div class="apply-lookup">
        <label><span>${title}${name==='douyinNo'?'':'<i>*</i>'}</span>
          <span class="apply-query">${search}<input name="${name}" ${name==='douyinNo'?'':'required'} autocomplete="off" placeholder="${placeholder}"
            role="combobox" aria-autocomplete="list" aria-controls="matches-${name}" aria-expanded="false"></span>
        </label>
        <div class="apply-options" role="listbox" id="matches-${name}" aria-label="${title}匹配结果" hidden></div>
      </div>`;
    const options = rows => rows.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');
    container.innerHTML = `
      <form class="crmv3-gift-form uid-apply" id="crmv6CpForm">
        <section class="crmi-card apply-profile">
          <div class="uid-head">
            <h2><b>01</b>达人信息</h2>
            <div data-apply-mode role="radiogroup" aria-label="是否寄样">
              <label><input type="radio" name="shipping" value="yes" data-ship checked><span>寄样</span></label>
              <label><input type="radio" name="shipping" value="no"><span>不寄样</span></label>
            </div>
            <span class="uid-feedback" role="status"></span>
            <button type="button" class="crmv6-add-link" data-reset hidden>清空达人信息</button>
          </div>
          <div class="apply-details">
            ${lookupField('creatorName','达人昵称','输入昵称，自动匹配达人库')}
            ${lookupField('uid','达人 UID','输入或粘贴 UID')}
            <label><span>达人跟进人<i>*</i></span><input name="sender" required data-person="sender" placeholder="输入姓名搜索"></label>
                ${lookupField('douyinNo','抖音号','填写抖音号')}
                <label>建联状态<select name="contactStatus">${contactOptions()}</select></label>
                <label>主页链接<input type="url" name="profileUrl" placeholder="粘贴主页链接"></label>
                <div class="apply-tags">标签
                  <details class="crm-multi">
                    <summary aria-label="选择达人标签"><span>请选择标签</span></summary>
                    <div class="crm-multi-menu">
                      <div class="tag-tools"><input type="search" maxlength="40" aria-label="搜索或新增标签" placeholder="搜索或输入新标签"><button type="button" data-create class="crmv6-add-link">＋ 新增</button></div>
                      <div class="crm-multi-list" data-options></div>
                      <div class="crm-multi-head"><button type="button" data-clear-tags>清空</button><button type="button" data-done>完成</button></div>
                    </div>
                  </details>
                </div>
                <label>分组${markInput({},'group')}</label>
                <label>备注<textarea name="note" maxlength="300" placeholder="填写达人备注"></textarea></label>
          </div>
        </section>
        <section class="crmi-card apply-coop">
          <div class="uid-head"><h2><b>02</b>合作信息</h2>
          </div>
          <div class="apply-details">
            <label>所属项目<select name="projectId"><option value="">不关联项目</option>${options(store().getProjects())}</select></label>
            <label>所属子项目<select name="subProjectId"></select></label>
            <div class="apply-formats"><span>内容形式（可多选）</span>${formatPicker(ui.applyDraft?.contentType)}</div>
            <label>寄样方式<select name="sampleMode"><option>赠样</option><option>借样</option></select></label>
            <label hidden>应还日期<input type="date" name="loanDue" min="${store().todayIso()}"></label>
          </div>
        </section>
        <section class="crmi-card uid-shipment" hidden>
          <div class="uid-head"><h2><b>03</b>样品明细</h2><span>每件样品单独审批</span></div>
          <fieldset data-samples>
            <div data-lines></div>
            <button type="button" class="crmv6-add-link" data-add>＋ 添加样品</button>
            <label>申样备注<input name="sampleNote" placeholder="填写合作要求或寄样说明"></label>
          </fieldset>
        </section>
        <section class="crmi-card cp-address">
          <div class="uid-head"><h2><b>04</b>收货信息</h2><button type="button" class="crmv6-add-link" data-edit-address hidden>修改</button></div>
          <div data-address-summary></div>
          <div data-edit-fields>
            <div class="apply-contact">
              <label>收件人<input name="recipient" placeholder="默认使用达人名称"></label>
              <label data-phone><span>手机号<i>*</i></span><input name="phone" type="tel" placeholder="填写收件手机号"></label>
            </div>
            <div data-address></div>
          </div>
        </section>
        <div class="uid-actions">
          <span data-save-hint></span>
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary"></button>
        </div>
      </form>`;
    const mode = container.querySelector('[data-apply-mode]');

    const form = container.querySelector('form');
    bindFormatPicker(form);
    const uid = form.elements.uid;
    const name = form.elements.creatorName;
    const tags = bindApplyTags(form.querySelector('.apply-tags'),pool);
    const reset = form.querySelector('[data-reset]');
    const feedback = form.querySelector('.uid-feedback');
    const fields = form.querySelector('[data-samples]');
    const lines = form.querySelector('[data-lines]');
    const add = form.querySelector('[data-add]');
    const submit = form.querySelector('[type=submit]');
    const toggle = mode.querySelector('[data-ship]');
    const isBlocked = c => c && (c.contactStatus === '黑名单' || store().checkCreatorRisk(c.rawRecord).level === 'block');
    let selected = null, address;
    function refreshLines() {
      add.disabled = lines.children.length >= 10;
      lines.querySelectorAll('.apply-remove').forEach((btn,i) => {
        btn.disabled = lines.children.length === 1;
        btn.previousElementSibling.disabled = add.disabled;
        btn.setAttribute('aria-label','移除第' + (i+1) + '件样品');
      });
      submit.textContent = toggle.checked ? `提交审批（${lines.children.length}）` : '仅保存达人资料';
      submit.disabled = conflict || (toggle.checked && isBlocked(selected));
      form.querySelector('[data-save-hint]').textContent = toggle.checked
        ? `共 ${lines.children.length} 行样品，${[...lines.querySelectorAll('[data-key=qty]')].reduce((sum,n)=>sum+Number(n.value),0)} 件，将发起 ${lines.children.length} 条审批`
        : '只保存达人资料，不生成申样单';
    }
    function addLine(item = {}) {
      const row = document.createElement('div');
      row.className = 'cp-sample';
      row.innerHTML = `
        <label><span>样品名称<i>*</i></span><input required pattern=".*\\S.*" placeholder="商品名称 / SKU" data-key="sku"></label>
        <label><span>规格</span><input placeholder="默认规格" data-key="spec"></label>
        <label><span>数量<i>*</i></span><input required type="number" min="1" step="1" value="1" data-key="qty"></label>
        <label><span>品类</span><input data-key="category" placeholder="商品品类"></label>
        <label><span>69 码</span><input data-key="barcode69" placeholder="商品条码"></label>
        <label><span>样品跟进人<i>*</i></span><input required pattern=".*\\S.*" data-person="sender" data-key="sender" placeholder="输入姓名搜索"></label>
        <label><span>审批人<i>*</i></span><input required pattern=".*\\S.*" data-person="approver" data-key="approver" placeholder="输入姓名搜索"></label>
        <button type="button" class="crmv6-add-link" data-copy>复制</button>
        <button type="button" class="apply-remove" title="移除样品">${icon('M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7')}</button>`;
      row.querySelectorAll('[data-key]').forEach(n=>{
        const key=n.dataset.key;
        if (item[key] != null) n.value=item[key];
        if (item[key+'Id']) n.dataset.accountId=item[key+'Id'];
      });
      row.querySelector('[data-copy]').onclick = () => addLine(readLines()[[...lines.children].indexOf(row)]);
      row.querySelector('.apply-remove').onclick = () => { row.remove(); refreshLines(); };
      lines.append(row);
      window.CrmCommerce.bindStock(row,item);
      refreshLines();
    }
    function syncShipping() {
      const ship = toggle.checked;
      form.classList.toggle('no-shipment', !ship);
      form.querySelector('.apply-coop').hidden = !ship;
      form.elements.projectId.disabled = form.elements.contentType.disabled = !ship;
      form.elements.subProjectId.disabled = !ship || !form.elements.projectId.value;
      fields.disabled = !ship;
      el.loanDue.required=ship&&el.sampleMode.value==='借样';
      form.querySelector('.uid-shipment').hidden = !ship;
      form.querySelector('.cp-address h2 b').textContent = ship ? '04' : '02';
      form.elements.phone.required = form.elements.address.required = ship;
      form.querySelector('[data-phone] i').hidden = !ship;
      if (!ship) editAddress();
      refreshLines();
    }

    const q = s => form.querySelector(s);
    const el = form.elements;
    let conflict = false;
    const norm = v => String(v || '').trim().toLowerCase();
    let active = -1, results = [], current = null;
    const menuFor = input => form.querySelector('#matches-' + input.name);
    function dismiss() {
      if (!current) return;
      current.setAttribute('aria-expanded','false');
      current.removeAttribute('aria-activedescendant');
      menuFor(current).hidden = true;
      current = null;
      active = -1;
      results = [];
    }
    function status(message, state = '') {
      feedback.textContent = message;
      feedback.dataset.state = state;
      reset.hidden = !name.value && !uid.value;
      uid.title = uid.value;
      uid.classList.toggle('long-uid', uid.value.length > 14);
      name.title = name.value;
      refreshLines();
    }
    form.addEventListener('invalid', e => {
      if (e.target.closest('[data-edit-fields]')) editAddress();
    },true);
    function editAddress() {
      q('[data-edit-fields]').hidden = false;
      q('[data-address-summary]').hidden = q('[data-edit-address]').hidden = true;
    }
    q('[data-edit-address]').onclick = editAddress;
    function loadCreator(c, keep = null) {
      dismiss();
      selected = c;
      conflict = false;
      const values = c || {sender:store().getCurrentAccount().name,contactStatus:'未建联'};
      for (const key of ['creatorName','uid','douyinNo','sender','contactStatus','profileUrl','phone','group','note']) {
        const input = form.elements[key];
        if (input !== keep) input.value = values[key] || '';
      }
      delete form.elements.sender.dataset.accountId;
      tags.set(values.tags || []);
      form.elements.recipient.value = values.recipientName || '';
      address = mountAddress(form,values);
      editAddress();
      if (c?.phone && c.address && el.address.value.trim()) {
        q('[data-edit-fields]').hidden = true;
        q('[data-address-summary]').hidden = q('[data-edit-address]').hidden = false;
        q('[data-address-summary]').textContent = [c.recipientName || c.creatorName,c.phone.replace(/^(\d{3})\d{4}/,'$1****'),c.address].join('　');
      }
      syncShipping();
      if (isBlocked(c)) status('黑名单达人，无法寄样','error');
      else status(c ? '已回填 · 修改将同步至达人库' : '', c ? 'found' : '');
    }
    function pick(c) {
      if (pool.filter(r => r.uid === c.uid).length > 1) {
        dismiss();
        conflict = true;
        status('UID 重复，请在达人库核对','error');
        return;
      }
      loadCreator(c);
    }
    function suggest(input, rows) {
      dismiss();
      if (!rows.length) return;
      current = input;
      results = rows;
      const menu = menuFor(input);
      menu.innerHTML = rows.map((r,i) => `<div role="option" id="${menu.id}-${i}" aria-selected="false" data-index="${i}">
        <b>${esc(r.creatorName)}</b><span>UID ${esc(r.uid)}</span>
        <small>抖音号 ${esc(r.douyinNo || '—')} · ${esc(r.sender || '未分配')}</small>
      </div>`).join('');
      menu.hidden = false;
      input.setAttribute('aria-expanded','true');
    }
    function lookup(input) {
      const key = norm(input.value);
      dismiss();
      if (selected && (input === el.douyinNo || selected[input.name] === input.value.trim())) return;
      if (selected) {
        loadCreator(null, input);
      }
      conflict = false;
      const candidates = pool.filter(c => norm(c[input.name]).includes(key));
      const exact = candidates.filter(c => norm(c[input.name]) === key);
      // 新 UID 已填写时，保留同名新达人的建档意图。
      const hasNewUid = input !== uid && uid.value.trim() && !pool.some(c => norm(c.uid) === norm(uid.value));
      if (key && exact.length === 1 && !hasNewUid) return pick(exact[0]);
      if (key && exact.length > 1 && input === uid) {
        conflict = true;
        return status('UID 重复，请在达人库核对','error');
      }
      if (key && exact.length && input !== uid) {
        status(hasNewUid ? '同名新 UID' : '有同名达人，请核对 UID','warn');
      } else status(key && !candidates.length ? '新达人' : '');
      if (key) suggest(input, exact.length ? exact : candidates);
    }
    for (const input of [name,uid,el.douyinNo]) {
      const menu = menuFor(input);
      input.oninput = e => { if (!e.isComposing) lookup(input); };
      input.oncompositionend = () => lookup(input);
      input.onfocus = () => {
        if(input.readOnly)return;
        if (!selected && input.value.trim()) lookup(input);
      };
      input.onblur = dismiss;
      menu.onmousedown = e => e.preventDefault();
      menu.onclick = e => {
        const option = e.target.closest('[data-index]');
        if (option) pick(results[option.dataset.index]);
      };
      input.onkeydown = e => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'Escape') { dismiss(); return; }
        if (e.key === 'Enter') {
          e.preventDefault();
          if (active >= 0) pick(results[active]);
          else if (results.length === 1 && !(input !== uid && uid.value.trim())) pick(results[0]);
          else if (!results.length) (selected ? el.sender : input === name ? uid : name).focus();
          return;
        }
        if (!['ArrowDown','ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        if (!current) suggest(input,pool.filter(c => norm(c[input.name]).includes(norm(input.value))));
        if (!results.length) return;
        if (active >= 0) menu.children[active].setAttribute('aria-selected','false');
        active = e.key === 'ArrowDown' ? (active + 1) % results.length : (active <= 0 ? results.length : active) - 1;
        const option = menu.children[active];
        option.setAttribute('aria-selected','true');
        input.setAttribute('aria-activedescendant',option.id);
        option.scrollIntoView({block:'nearest'});
      };
    }
    reset.onclick = () => { loadCreator(null); name.focus(); };
    mode.onchange = syncShipping;
    el.sampleMode.onchange=()=>{
      const loan=el.sampleMode.value==='借样';
      el.loanDue.parentElement.hidden=!loan;
      el.loanDue.required=loan&&toggle.checked;
    };
    el.projectId.onchange = () => {
      const id = el.projectId.value;
      el.subProjectId.disabled = !id;
      el.subProjectId.required = !!id;
      el.subProjectId.innerHTML = '<option value="">请选择子项目</option>' + (id ? options(store().getSubProjectsByProject(id)) : '');
    };
    el.projectId.onchange();
    add.onclick = () => { addLine(); lines.lastElementChild.querySelector('input').focus(); };
    q('[data-cancel]').onclick = () => rootEl.querySelector('#crmv6BackOrders').click();
    lines.oninput = refreshLines;
    addLine({...ui.applyDraft?.preset});
    loadCreator(null);
    const readLines = () => [...lines.children].map(row =>
      ({...Object.fromEntries([...row.querySelectorAll('[data-key]')].flatMap(input => [
        [input.dataset.key, input.value.trim()], ...(input.dataset.person ? [[input.dataset.key + 'Id', input.dataset.accountId]] : [])
      ])),...window.CrmCommerce.itemFromRow(row)}));
    form.onsubmit = e => {
      e.preventDefault();
      const fd = readCreator(form,address,toggle.checked);
      if (!fd) return;
      fd.tags = tags.get();
      const matches = store().getCreatorPoolList().filter(c => c.uid === fd.uid);
      if (matches.length > 1 || matches[0]?.id !== selected?.id) {
        toast('达人档案已变化，请重新选择达人后核对资料');
        return;
      }
      if (toggle.checked && (isBlocked(matches[0]) || fd.contactStatus === '黑名单'))
        return toast('黑名单达人无法提交寄样');
      const items = fields.disabled ? [] : readLines();
      if(items.length){
        const problem=window.CrmCommerce.validate(items,1,undefined,fd.contentType);
        if(problem)return toast(problem);
      }
      const id = store().upsertCreatorPoolRecord(selected?.id || null, fd);
      if (!id) return toast('保存失败，请检查 UID 和本地存储');
      if (items.length) {
        const created = store().createSampleOrdersBatch({
          projectId:fd.projectId, subProjectId:fd.subProjectId||'',
          loanDue:fd.sampleMode==='借样'?fd.loanDue:'', approvalMode:'approve', splitItems:true, items,
          contentType:fd.contentType, note:fd.sampleNote,
          coopMode: cooperationModes(fd.contentType),
          targets:[{creatorRecordId:id,creatorName:fd.creatorName,creatorUid:fd.uid,
            track:selected?.track,profileUrl:fd.profileUrl,recipientName:fd.recipient || fd.creatorName,
            recipientPhone:fd.phone,recipientAddress:fd.address}]
        });
        if (!created.length) {
          selected = store().getCreatorPoolList().find(r => r.id === id);
          if (selected && !pool.some(r => r.id === id)) pool.push(selected);
          refreshLines();
          return toast('达人已保存，申样失败，请检查本地存储');
        }
        ui.apprTab = 'mine';
        ui.apprApprover = ui.apprStateFilter = ui.apprKeyword = ui.apprDateStart = ui.apprDateEnd = '';
      } else {
        ui.cpOwner = []; ui.cpTag = []; ui.cpStatus = []; ui.cpQuery = fd.uid;
      }
      ui.applyDraft = null;
      window.__crmSwitchExtView(items.length ? 'sample-approve' : 'creators');
      toast(items.length ? `已保存达人并提交 ${items.length} 条样品审批` : '达人资料已保存，未生成申样单');
    };
  }

  window.__crmOps = {
    editRecordNote, noteField,
    renderSamples,
    renderBacklinks,
    renderCreatorPool,
    openNewSampleApply,
    goalOrder(id){
      Object.assign(ui,{ordIdQuery:id,ordCreatorQuery:'',ordGoodsQuery:'',ordAuditStatus:'',ordLogisticsStatus:'',ordTrackQuery:'',ordDateStart:'',ordDateEnd:'',orderStatus:[]});
      window.__crmSwitchExtView('samples');
    },
    registerCooperation(preset, onSaved) {
      openBacklinkRecordModal(null, null, preset, onSaved);
    },
    goalLinks(uid,collabId){
      Object.assign(ui,{blCreatorQuery:uid,blStatus:[],blContentType:[],blOwner:'',blCategory:[],blDateStart:'',blDateEnd:'',blProductQuery:''});
      window.__crmSwitchExtView('backlinks');
      const linked=collabId&&store().getAllCollabs().find(w=>w.id===collabId);
      if(linked)openBacklinkRecordModal(document.getElementById('crmi-ext-page'),linked);
    },
    newReturn:o=>openNewRefundModal(document.getElementById('crmi-ext-page'),o),
    setProjectFilter: (projId, subId) => {
      ui.projFilter = projId || '';
      ui.subFilter = subId || '';
    }
  };
})();
