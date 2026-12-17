/* 超韧AI CRM · 三级项目管理（大项目 → 子项目列表 → 子项目合作规划）+ 达人全息档案 + 策略与素材 */
(() => {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmt = n => Number(n || 0).toLocaleString('zh-CN');
  const num = v => Number(v || 0) || 0;
  const store = () => window.CRMStore;
  const bridge = () => window.__crmBridge;
  const toast = msg => bridge()?.showToast(msg);

  const NAV_STATE_KEY = 'chaoren-crm-v3-nav-v1';
  const savedNav = (() => {
    try { return JSON.parse(localStorage.getItem(NAV_STATE_KEY) || 'null') || {}; } catch { return {}; }
  })();
  const ui = {
    brandFilter: savedNav.brandFilter || '',
    activeProjectId: savedNav.activeProjectId || null,
    activeSubProjectId: savedNav.activeSubProjectId || null,
    subTab: ['plan', 'daily', 'creators'].includes(savedNav.subTab) ? savedNav.subTab : 'plan',
    planViewMode: ['table', 'gantt'].includes(savedNav.planViewMode) ? savedNav.planViewMode : 'table',
    ganttScale: ['week', 'month', 'quarter', 'year'].includes(savedNav.ganttScale) ? savedNav.ganttScale : 'month',
    ganttAnchor: savedNav.ganttAnchor || '',
    ganttAnchorSubId: savedNav.ganttAnchorSubId || '',
    assetMainTab: ['pool', 'strategy'].includes(savedNav.assetMainTab) ? savedNav.assetMainTab : 'pool',
    assetPoolFilter: 'all',
    strategyBrand: '全部',
    selectedStrategyIds: new Set()
  };
  function saveUiNav() {
    try {
      localStorage.setItem(NAV_STATE_KEY, JSON.stringify({
        brandFilter: ui.brandFilter,
        activeProjectId: ui.activeProjectId,
        activeSubProjectId: ui.activeSubProjectId,
        subTab: ui.subTab,
        planViewMode: ui.planViewMode,
        ganttScale: ui.ganttScale,
        ganttAnchor: ui.ganttAnchor,
        ganttAnchorSubId: ui.ganttAnchorSubId,
        assetMainTab: ui.assetMainTab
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

  function openModalShell(title, bodyHtml, maxWidth = 540, badgeText = '') {
    let mask = document.getElementById('crmv3DynamicModal');
    if (!mask) {
      mask = document.createElement('div');
      mask.id = 'crmv3DynamicModal';
      mask.className = 'crmi-modal-mask';
      document.body.appendChild(mask);
      mask.addEventListener('click', e => {
        if (e.target === mask) mask.classList.remove('open');
      });
    }
    mask.innerHTML = `
      <div class="crmi-modal" style="max-width:${maxWidth}px;width:94vw">
        <div class="crmv4-modal-head">
          <div class="crmv7-mhead-title">
            <h3 style="margin:0">${esc(title)}</h3>
            ${badgeText ? `<span class="crmv7-mhead-badge">${esc(badgeText)}</span>` : ''}
          </div>
          <button type="button" class="crmv3-icon-close" data-modal-close aria-label="关闭">✕</button>
        </div>
        <div id="crmv3ModalBody">${bodyHtml}</div>
      </div>
    `;
    const close = () => mask.classList.remove('open');
    mask.querySelector('[data-modal-close]').addEventListener('click', close);
    mask.classList.add('open');
    return { mask, body: mask.querySelector('#crmv3ModalBody'), close };
  }

  // ==================== 1. 三级项目管理路由 ====================
  function renderCampaigns(el) {
    if (!el || !store()) return;
    saveUiNav();
    if (ui.activeProjectId && ui.activeSubProjectId) {
      const proj = store().getProjectById(ui.activeProjectId);
      const sub = store().getSubProjectById(ui.activeSubProjectId);
      if (proj && sub) { renderSubProjectWorkbench(el, proj, sub); return; }
      ui.activeSubProjectId = null;
    }
    if (ui.activeProjectId) {
      const proj = store().getProjectById(ui.activeProjectId);
      if (proj) { renderProjectDetail(el, proj); return; }
      ui.activeProjectId = null;
    }
    renderProjectCards(el);
  }

  // ---------- Level 1：大项目卡片总览 ----------
  const projectQueries = new Map();
  function projectSearchBox(key, placeholder) {
    return `<label class="crm-project-search">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input type="search" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(projectQueries.get(key) || '')}">
    </label>`;
  }
  function bindProjectSearch(el, key, rows, selector) {
    const input = el.querySelector('.crm-project-search input');
    const nodes = [...el.querySelectorAll(selector)];
    const index = rows.map(r => [r.brand, r.name, r.briefNote].join(' ').toLowerCase());
    const empty = el.querySelector('[data-search-empty]');
    const filter = () => {
      const query = input.value.trim().toLowerCase();
      projectQueries.set(key, input.value);
      let hits = 0;
      nodes.forEach((node,i) => {
        node.hidden = !index[i].includes(query);
        if (!node.hidden) hits++;
      });
      empty.hidden = !rows.length || hits > 0;
    };
    input.addEventListener('input',filter);
    filter();
  }

  function renderProjectCards(el) {
    const allProjects = store().getProjects();
    const allBrands = [...new Set(allProjects.map(p => p.brand).filter(Boolean))];
    const shown = ui.brandFilter ? allProjects.filter(p => p.brand === ui.brandFilter) : allProjects;

    el.innerHTML = `
      <div class="crmi-head crm-project-toolbar">
        <h1>项目管理</h1>
        ${projectSearchBox('projects','搜索项目名称、品牌或简介')}
        <button type="button" class="crmi-btn crmi-btn-primary" id="crmv5BtnNewProj">+ 新建项目</button>
      </div>

      <div class="crmv3-brand-strip">
        <button type="button" class="crmv3-brand-chip ${!ui.brandFilter ? 'active' : ''}" data-pbrand="">
          <strong>全部品牌</strong><span>${allProjects.length} 个项目</span>
        </button>
        ${allBrands.map(b => {
          const cnt = allProjects.filter(p => p.brand === b).length;
          return `<button type="button" class="crmv3-brand-chip ${ui.brandFilter === b ? 'active' : ''}" data-pbrand="${esc(b)}">
            <strong>${esc(b)}</strong><span>${cnt} 个项目</span>
          </button>`;
        }).join('')}
      </div>

      <div class="crmv4-proj-grid">
        ${shown.map(p => {
          const st = store().getProjectStats(p.id);
          const brandTheme = p.brand.includes('迪士尼')
            ? 'is-disney'
            : (p.brand.includes('名创') || p.brand.toLowerCase().includes('miniso')
              ? 'is-miniso'
              : (p.brand.toUpperCase().includes('ASAP') ? 'is-asap' : 'is-default'));
          const initial = (p.brand || p.name || '项').slice(0, 1).toUpperCase();
          const linkRate = st.targetPosts ? Math.min(100, Math.round((st.validPosts / st.targetPosts) * 100)) : 0;
          return `
            <article class="crmv5-pcard ${brandTheme}" data-open-proj="${esc(p.id)}">
              <div class="crmv5-pcard-accent"></div>
              <div class="crmv5-pcard-head">
                <div class="crmv5-pcard-brand">
                  <div class="crmv5-pcard-ava">${esc(initial)}</div>
                  <div class="crmv5-pcard-bmeta">
                    <span class="crmv5-pcard-bname">${esc(p.brand)}</span>
                    <span class="crmv5-pcard-subcnt">${st.subCount} 个子项目</span>
                  </div>
                </div>
                ${st.overdueCount > 0
                  ? `<span class="crmv5-pcard-status is-warn"><i></i>${st.overdueCount} 单待催返链</span>`
                  : `<span class="crmv5-pcard-status is-ok"><i></i>推进正常</span>`}
              </div>

              <h3 class="crmv5-pcard-title">${esc(p.name)}</h3>
              <p class="crmv5-pcard-brief">${esc(p.briefNote || '暂无项目简介，点击进入查看子项目规划与数据总览。')}</p>

              <div class="crmv5-pcard-metrics">
                <div class="crmv5-pm-cell">
                  <span>合作达人</span>
                  <strong>${fmt(st.totalCreators)}</strong>
                </div>
                <div class="crmv5-pm-cell">
                  <span>已寄样品</span>
                  <strong>${fmt(st.shippedCount)}</strong>
                </div>
                <div class="crmv5-pm-cell">
                  <span>有效返链</span>
                  <strong>${fmt(st.validPosts)}</strong>
                </div>
                <div class="crmv5-pm-cell is-brand">
                  <span>累计互动</span>
                  <strong>${fmt(st.totalInter)}</strong>
                </div>
              </div>

              <div class="crmv5-pcard-foot">
                <div class="crmv5-pcard-prog">
                  <div class="crmv5-pcard-prog-txt">
                    <span>返链目标进度</span>
                    <b>${st.validPosts} / ${st.targetPosts || 0} 篇 (${linkRate}%)</b>
                  </div>
                  <div class="crmv5-pcard-bar"><div style="width:${linkRate}%"></div></div>
                </div>
                <span class="crmv5-pcard-go">进入项目 →</span>
              </div>
            </article>
          `;
        }).join('') || '<div class="crmi-card" style="grid-column:1/-1;text-align:center;color:#9CA3AF;padding:44px">暂无项目，点击右上角「+ 新建项目」创建</div>'}
        <div class="crmi-card crm-query-empty" data-search-empty hidden>没有匹配的项目，请更换关键词或品牌</div>
      </div>
    `;

    bindProjectSearch(el, 'projects', shown, 'article[data-open-proj]');
    el.querySelectorAll('[data-pbrand]').forEach(b => b.addEventListener('click', () => {
      ui.brandFilter = b.dataset.pbrand;
      renderProjectCards(el);
    }));
    el.querySelectorAll('[data-jump-sub]').forEach(item => item.addEventListener('click', e => {
      e.stopPropagation();
      ui.activeProjectId = item.dataset.jumpProj;
      ui.activeSubProjectId = item.dataset.jumpSub;
      ui.subTab = 'plan';
      renderCampaigns(el);
    }));
    el.querySelectorAll('[data-open-proj]').forEach(card => card.addEventListener('click', () => {
      ui.activeProjectId = card.dataset.openProj;
      ui.activeSubProjectId = null;
      renderCampaigns(el);
    }));
    el.querySelector('#crmv5BtnNewProj')?.addEventListener('click', () => openNewProjectModal(el));
  }

  // ---------- Level 2：大项目总览数据 + 子项目列表 ----------
  function renderProjectDetail(el, proj) {
    const st = store().getProjectStats(proj.id);
    const subs = store().getSubProjectsByProject(proj.id);

    el.innerHTML = `
      <div class="crmv4-wb-header">
        <div class="crmv4-wb-head-left">
          <button type="button" class="crmi-btn crmi-btn-sm" id="crmv5BackCards">← 返回项目列表</button>
          <span class="crmi-tag crmi-t-brand">${esc(proj.brand)}</span>
          <h1 class="crmv4-wb-title">${esc(proj.name)}</h1>
        </div>
      </div>

      <!-- 大项目下所有子项目的数据总览 -->
      <div class="crmi-kpi-4">
        <div class="crmi-kpi-card">
          <div class="crmi-kpi-top"><span class="crmi-kpi-label">子项目 / 合作达人</span></div>
          <div class="crmi-kpi-val">${st.subCount}<span class="crmi-kpi-unit">个子项目</span></div>
          <div class="crmi-kpi-sub">累计选入 <b>${st.totalCreators}</b> 位达人</div>
        </div>
        <div class="crmi-kpi-card">
          <div class="crmi-kpi-top"><span class="crmi-kpi-label">寄样履约进度</span></div>
          <div class="crmi-kpi-val">${st.shippedCount}<span class="crmi-kpi-unit">单已寄出</span></div>
          <div class="crmi-kpi-sub">${st.pendingShipCount ? `还有 <b>${st.pendingShipCount}</b> 单待填单发货` : '地址已齐单均已发出'}</div>
        </div>
        <div class="crmi-kpi-card">
          <div class="crmi-kpi-top"><span class="crmi-kpi-label">有效返链 / 目标篇数</span></div>
          <div class="crmi-kpi-val" style="color:var(--ci-brand)">${st.validPosts}<span class="crmi-kpi-unit">/ ${st.targetPosts || 0} 篇</span></div>
          <div class="crmi-kpi-sub">${st.overdueCount ? `<span class="crmi-tag crmi-t-red">${st.overdueCount} 单签收超期未返链</span>` : '<span class="crmi-tag crmi-t-green">无超期催稿异常</span>'}</div>
        </div>
        <div class="crmi-kpi-card">
          <div class="crmi-kpi-top"><span class="crmi-kpi-label">项目累计总互动</span></div>
          <div class="crmi-kpi-val">${fmt(st.totalInter)}</div>
          <div class="crmi-kpi-sub">由【返链管理】实时汇总回写</div>
        </div>
      </div>

      <!-- 子项目汇总数据表 + 入口卡片 -->
      <div class="crmi-card">
        <div class="crmi-card-head crm-project-toolbar">
          <div class="crmi-card-title" title="点击子项目可查看月规划、甘特图和日常规划，或添加合作达人">子项目列表与交付总览</div>
          ${projectSearchBox(proj.id,'搜索子项目名称或简介')}
          <button type="button" class="crmi-btn crmi-btn-primary" id="crmv5BtnNewSub2">+ 新建子项目</button>
        </div>

        <div class="crmi-table-wrap">
          <table class="crmi-table">
            <thead>
              <tr>
                <th style="width:24%">子项目名称</th>
                <th style="width:36%">简介</th>
                <th style="text-align:center;width:18%">周期时间</th>
                <th style="text-align:center;width:10%">状态</th>
                <th style="text-align:center;width:12%">操作</th>
              </tr>
            </thead>
            <tbody>
              ${subs.map(sub => {
                const sst = store().getSubProjectStats(sub.id);
                return `
                  <tr data-open-sub="${esc(sub.id)}" style="cursor:pointer">
                    <td><strong style="color:#111827;font-size:13.5px">${esc(sub.name)}</strong></td>
                    <td style="font-size:12.5px;color:#6B7280">${esc(sub.briefNote || '暂无简介')}</td>
                    <td style="text-align:center;font-size:12.5px;color:#4B5563;white-space:nowrap">${esc(sub.startDate)} ~ ${esc(sub.endDate)}</td>
                    <td style="text-align:center"><span class="crmi-tag ${toneBadgeClass(sst.state.tone)}">${esc(sst.state.label)}</span></td>
                    <td style="text-align:center">
                      <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-soft" data-open-sub="${esc(sub.id)}">进入规划 →</button>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="5" style="text-align:center;color:#9CA3AF;padding:36px">当前项目下暂无子项目，点击右上角「+ 新建子项目」开始拆解</td></tr>'}
              <tr data-search-empty hidden><td colspan="5" class="crm-query-empty">没有匹配的子项目，请更换关键词</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    bindProjectSearch(el, proj.id, subs, 'tr[data-open-sub]');
    el.querySelector('#crmv5BackCards')?.addEventListener('click', () => {
      ui.activeProjectId = null;
      renderCampaigns(el);
    });
    el.querySelector('#crmv5JumpSamples')?.addEventListener('click', () => {
      if (window.__crmOps?.setProjectFilter) window.__crmOps.setProjectFilter(proj.id, '');
      if (window.__crmSwitchExtView) window.__crmSwitchExtView('samples');
    });
    const openSubNew = () => openNewSubProjectModal(el, proj);
    el.querySelector('#crmv5BtnNewSub')?.addEventListener('click', openSubNew);
    el.querySelector('#crmv5BtnNewSub2')?.addEventListener('click', openSubNew);
    el.querySelectorAll('[data-open-sub]').forEach(node => node.addEventListener('click', e => {
      e.stopPropagation();
      ui.activeSubProjectId = node.dataset.openSub;
      ui.subTab = 'plan';
      renderCampaigns(el);
    }));
  }

  // ---------- Level 3：子项目合作规划工作台（月规划 + 甘特排期 + 日常规划 + 本期达人） ----------
  function renderSubProjectWorkbench(el, proj, sub) {
    const sst = store().getSubProjectStats(sub.id);
    const mp = sub.monthPlan || {};
    const rows = store().getCollabsBySubProject(sub.id);
    const dailyTasks = sub.dailyTasks || [];
    const undoneDaily = dailyTasks.filter(t => !t.done).length;

    const todayIso = store().todayIso();
    const subStatusLabel = sub.endDate && sub.endDate < todayIso ? '已结束' : (sub.startDate && sub.startDate > todayIso ? '待启动' : '推进中');
    const subStatusCls = subStatusLabel === '已结束' ? 'crmi-t-gray' : (subStatusLabel === '待启动' ? 'crmi-t-amber' : 'crmi-t-brand');

    el.innerHTML = `
      <div class="crmv6-sub-header">
        <div class="crmv6-sub-crumb">
          <button type="button" class="crmv6-back-link" id="crmv5BackProj">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
            <span>${esc(proj.name)}</span>
          </button>
          <span class="crmv6-crumb-sep">/</span>
          <span class="crmv6-crumb-cur">${esc(sub.name)}</span>
        </div>
        <div class="crmv6-sub-title-row">
          <div class="crmv6-sub-title-left">
            <h2>${esc(sub.name)}</h2>
            <span class="crmi-tag ${subStatusCls}">${subStatusLabel}</span>
            <span class="crmv6-sub-period">${esc(sub.startDate || '')} ~ ${esc(sub.endDate || '')}</span>
          </div>
        </div>
        <div class="crmv6-sub-tabs">
          <button type="button" class="crmv6-sub-tab ${ui.subTab === 'plan' ? 'active' : ''}" data-subtab="plan">月规划 & 甘特图排期</button>
          <button type="button" class="crmv6-sub-tab ${ui.subTab === 'daily' ? 'active' : ''}" data-subtab="daily">日常规划 & 材料输出</button>
          <button type="button" class="crmv6-sub-tab ${ui.subTab === 'creators' ? 'active' : ''}" data-subtab="creators">本期合作达人 <span class="crmv6-tab-cnt">${rows.length}</span></button>
        </div>
      </div>

      <div id="crmv5SubBody"></div>
    `;

    el.querySelector('#crmv5BackProj')?.addEventListener('click', () => {
      ui.activeSubProjectId = null;
      renderCampaigns(el);
    });
    el.querySelector('#crmv5SubToSamples')?.addEventListener('click', () => {
      if (window.__crmOps?.setProjectFilter) window.__crmOps.setProjectFilter(proj.id, sub.id);
      if (window.__crmSwitchExtView) window.__crmSwitchExtView('samples');
    });
    el.querySelector('#crmv5SubToBacklinks')?.addEventListener('click', () => {
      if (window.__crmOps?.setProjectFilter) window.__crmOps.setProjectFilter(proj.id, sub.id);
      if (window.__crmSwitchExtView) window.__crmSwitchExtView('backlinks');
    });
    el.querySelector('#crmv5SubPickCreator')?.addEventListener('click', () => {
      openPickCreatorsModal(el, proj, sub);
    });
    el.querySelectorAll('[data-subtab]').forEach(b => b.addEventListener('click', () => {
      ui.subTab = b.dataset.subtab;
      saveUiNav();
      renderSubProjectWorkbench(el, proj, sub);
    }));

    const body = el.querySelector('#crmv5SubBody');
    if (ui.subTab === 'plan') renderSubPlanAndGantt(body, el, proj, sub, mp, sst);
    else if (ui.subTab === 'daily') renderSubDailyPlan(body, el, proj, sub, dailyTasks);
    else renderSubCreatorsList(body, el, proj, sub, rows);
  }

  // Tab 1：极简高颜值上下双卡（上：月规划表 ｜ 下：同源联动甘特图排期）
  function renderSubPlanAndGantt(container, rootEl, proj, sub) {
    store().ensureSubSopPlan(sub.id);
    const stages = sub.ganttStages || [];
    const today = store().todayIso();
    const launchDate = sub.launchDate || sub.endDate || today;

    if (ui.ganttAnchorSubId !== sub.id || !ui.ganttAnchor) {
      ui.ganttAnchorSubId = sub.id;
      ui.ganttAnchor = launchDate || today;
    }

    const pad2 = n => String(n).padStart(2, '0');
    const toIso = dt => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
    const anchorDt = new Date((ui.ganttAnchor || today) + 'T00:00:00');
    const yr = anchorDt.getFullYear(), mo = anchorDt.getMonth();

    let rangeStart, rangeEnd, periodLabel = '', ticks = [];
    if (ui.ganttScale === 'week') {
      const dow = (anchorDt.getDay() + 6) % 7;
      rangeStart = new Date(yr, mo, anchorDt.getDate() - dow);
      rangeEnd = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate() + 7);
      const endShow = new Date(rangeEnd.getTime() - 86400000);
      periodLabel = `${rangeStart.getFullYear()}年${rangeStart.getMonth() + 1}月${rangeStart.getDate()}日 - ${endShow.getMonth() + 1}月${endShow.getDate()}日`;
      const weekNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
      ticks = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate() + i);
        return { pct: ((i + 0.5) / 7) * 100, align: '-50%', label: `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${weekNames[i]}` };
      });
    } else if (ui.ganttScale === 'quarter') {
      const qIdx = Math.floor(mo / 3);
      const qStartM = qIdx * 3;
      rangeStart = new Date(yr, qStartM, 1);
      rangeEnd = new Date(yr, qStartM + 3, 1);
      periodLabel = `${yr}年 Q${qIdx + 1}`;
      const span = rangeEnd.getTime() - rangeStart.getTime();
      ticks = [0, 1, 2].flatMap(offset => {
        const m1 = new Date(yr, qStartM + offset, 1);
        const m15 = new Date(yr, qStartM + offset, 15);
        return [
          { pct: ((m1.getTime() - rangeStart.getTime()) / span) * 100, align: offset === 0 ? '0%' : '-50%', label: `${qStartM + offset + 1}月1日` },
          { pct: ((m15.getTime() - rangeStart.getTime()) / span) * 100, align: '-50%', label: `${qStartM + offset + 1}月15日` }
        ];
      });
    } else if (ui.ganttScale === 'year') {
      rangeStart = new Date(yr, 0, 1);
      rangeEnd = new Date(yr + 1, 0, 1);
      periodLabel = `${yr}年`;
      const span = rangeEnd.getTime() - rangeStart.getTime();
      ticks = Array.from({ length: 12 }, (_, m) => {
        const mid = new Date(yr, m, 15);
        return { pct: ((mid.getTime() - rangeStart.getTime()) / span) * 100, align: '-50%', label: `${m + 1}月` };
      });
    } else {
      rangeStart = new Date(yr, mo, 1);
      rangeEnd = new Date(yr, mo + 1, 1);
      const daysInM = Math.round((rangeEnd.getTime() - rangeStart.getTime()) / 86400000);
      periodLabel = `${yr}年${mo + 1}月`;
      const marks = [1, 6, 11, 16, 21, 26, daysInM];
      ticks = marks.map((day, idx) => ({
        pct: ((day - 1) / Math.max(1, daysInM - 1)) * 100,
        align: idx === 0 ? '0%' : (idx === marks.length - 1 ? '-100%' : '-50%'),
        label: `${pad2(mo + 1)}-${pad2(day)}`
      }));
    }

    const minMs = rangeStart.getTime();
    const maxMs = rangeEnd.getTime();
    const spanMs = Math.max(86400000, maxMs - minMs);
    const todayMs = Date.parse(today + 'T12:00:00');
    const showToday = todayMs >= minMs && todayMs <= maxMs;
    const todayPct = ((todayMs - minMs) / spanMs) * 100;

    const barGeom = (startIso, endIso) => {
      const sMs = Date.parse((startIso || today) + 'T00:00:00');
      const eMs = Date.parse((endIso || startIso || today) + 'T00:00:00') + 86400000;
      if (!Number.isFinite(sMs) || !Number.isFinite(eMs) || eMs <= minMs || sMs >= maxMs) return null;
      const visStart = Math.max(minMs, sMs);
      const visEnd = Math.min(maxMs, eMs);
      const left = ((visStart - minMs) / spanMs) * 100;
      const width = Math.max(2.8, ((visEnd - visStart) / spanMs) * 100);
      return { left: left.toFixed(2), width: Math.min(100 - left, width).toFixed(2) };
    };

    const statusTone = st => st === '已完成' ? 'is-done' : (st === '进行中' ? 'is-prog' : 'is-todo');

    container.innerHTML = `
      <!-- 上卡：月规划（极简干净，新建自带标准模板，支持自由增删改） -->
      <section class="crmv6-panel" style="margin-bottom:18px">
        <div class="crmv6-panel-head">
          <div class="crmv6-panel-title">
            <h2>月规划</h2>
            <span class="crmv6-count-pill">${stages.length} 个节点</span>
          </div>
        </div>

        <div class="crmv6-table-scroll">
          <table class="crmv6-clean-table">
            <thead>
              <tr>
                <th style="width:94px">时间节点</th>
                <th style="width:128px">对应日期</th>
                <th style="width:124px">阶段</th>
                <th>执行动作</th>
                <th style="width:190px">需求</th>
                <th style="width:136px;text-align:center">负责角色</th>
                <th style="width:98px;text-align:center">状态</th>
                <th style="width:72px;text-align:center"></th>
              </tr>
            </thead>
            <tbody>
              ${stages.map(g => `
                <tr class="crmv6-sop-row">
                  <td><span class="crmv6-tbadge ${g.tNode === 'T-0' ? 'is-t0' : ''}">${esc(g.tNode || '自定义')}</span></td>
                  <td class="crmv6-date-cell">${esc(g.start.slice(5))}${g.end && g.end !== g.start ? ` ~ ${esc(g.end.slice(5))}` : ''}</td>
                  <td><strong class="crmv6-stage-name">${esc(g.name)}</strong></td>
                  <td class="crmv6-action-cell">${esc(g.action || '—')}</td>
                  <td>
                    ${g.highlight
                      ? `<span class="crmv5-redline-mark">${esc(g.requirement || '重点要求')}</span>`
                      : `<span class="crmv6-req-cell">${esc(g.requirement || '—')}</span>`}
                  </td>
                  <td style="text-align:center"><span class="crmv6-role-text">${esc(g.owner || '运营')}</span></td>
                  <td style="text-align:center">
                    <select class="crmv6-status-sel ${statusTone(g.status)}" data-sop-status="${esc(g.id)}">
                      ${['未开始', '进行中', '已完成'].map(opt => `<option value="${opt}" ${g.status === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                    </select>
                  </td>
                  <td class="crmv6-row-ops">
                    <button type="button" class="crmv6-op-icon" data-edit-stage="${esc(g.id)}" title="编辑">✎</button>
                    <button type="button" class="crmv6-op-icon is-del" data-del-stage="${esc(g.id)}" title="删除">✕</button>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="8" style="text-align:center;color:#9CA3AF;padding:34px">暂无规划节点，点击下方「+ 添加节点」</td></tr>'}
            </tbody>
          </table>
        </div>

        <div class="crmv6-add-bar">
          <button type="button" class="crmv6-add-btn" data-add-stage-btn>
            <i>+</i><span>添加节点</span>
          </button>
        </div>
      </section>

      <!-- 下卡：甘特图排期（与上方月规划同源联动，极简时间轴） -->
      <section class="crmv6-panel">
        <div class="crmv6-panel-head">
          <div class="crmv6-panel-title">
            <h2>甘特图排期</h2>
            <span class="crmv6-period-badge">${esc(periodLabel)}</span>
          </div>
          <div class="crmv5-gantt-toolbar" role="toolbar" aria-label="甘特图时间维度切换">
            <div class="crmv5-gscale-group">
              ${[['week', '周'], ['month', '月'], ['quarter', '季'], ['year', '年']].map(([k, lbl]) => `
                <button type="button" class="${ui.ganttScale === k ? 'active' : ''}" data-gscale="${k}">${lbl}</button>
              `).join('')}
            </div>
            <span class="crmv5-gtool-div"></span>
            <button type="button" class="crmv5-gtool-btn" id="crmv5GanttToday">今天</button>
            <div class="crmv5-gnav-group">
              <button type="button" class="crmv5-gtool-btn is-icon" id="crmv5GanttPrev" title="上一周期">‹</button>
              <button type="button" class="crmv5-gtool-btn is-icon" id="crmv5GanttNext" title="下一周期">›</button>
            </div>
          </div>
        </div>

        <div class="crmv6-gantt-grid">
          <div class="crmv6-ghead">
            <div class="crmv6-gleft">节点与阶段</div>
            <div class="crmv6-gright is-scale">
              ${ticks.map(t => `<span class="crmv4-gtick" style="left:${t.pct.toFixed(2)}%;transform:translateX(${t.align})">${t.label}</span>`).join('')}
            </div>
          </div>

          ${stages.map(g => {
            const stCls = g.status === '已完成' ? 'is-done' : (g.status === '进行中' ? 'is-active' : 'is-todo');
            const geom = barGeom(g.start, g.end);
            return `
              <div class="crmv6-grow">
                <div class="crmv6-gleft">
                  <div class="crmv6-gleft-main">
                    <span class="crmv6-tbadge ${g.tNode === 'T-0' ? 'is-t0' : ''}">${esc(g.tNode || '自定义')}</span>
                    <strong class="crmv6-gleft-name" title="${esc(g.name)}">${esc(g.name)}</strong>
                  </div>
                  <button type="button" class="crmv6-op-icon" data-edit-stage="${esc(g.id)}" title="编辑排期">✎</button>
                </div>
                <div class="crmv6-gright">
                  <div class="crmv6-glane">
                    ${showToday ? `<div class="crmv4-gtoday-line" style="left:${todayPct.toFixed(2)}%" title="今日 ${today}"></div>` : ''}
                    ${geom ? `
                      <div class="crmv6-gbar ${stCls}" style="left:${geom.left}%;width:${geom.width}%" title="${esc(g.name)}：${esc(g.start)} ~ ${esc(g.end)}">
                        <span>${esc(g.start.slice(5))}${g.end !== g.start ? ` ~ ${esc(g.end.slice(5))}` : ''}</span>
                      </div>
                    ` : `<span class="crmv6-gout">${esc(g.start.slice(5))}${g.end !== g.start ? ` ~ ${esc(g.end.slice(5))}` : ''}</span>`}
                  </div>
                </div>
              </div>
            `;
          }).join('') || '<div class="crmv4-empty-box">暂无排期节点</div>'}
        </div>

        <div class="crmv6-add-bar">
          <button type="button" class="crmv6-add-btn" data-add-stage-btn>
            <i>+</i><span>添加排期阶段</span>
          </button>
        </div>
      </section>
    `;

    const shiftAnchor = dir => {
      const d = new Date((ui.ganttAnchor || today) + 'T00:00:00');
      if (ui.ganttScale === 'week') d.setDate(d.getDate() + dir * 7);
      else if (ui.ganttScale === 'quarter') d.setMonth(d.getMonth() + dir * 3);
      else if (ui.ganttScale === 'year') d.setFullYear(d.getFullYear() + dir);
      else d.setMonth(d.getMonth() + dir);
      ui.ganttAnchor = toIso(d);
      saveUiNav();
      renderCampaigns(rootEl);
    };

    container.querySelectorAll('[data-gscale]').forEach(b => b.addEventListener('click', () => {
      ui.ganttScale = b.dataset.gscale;
      saveUiNav();
      renderCampaigns(rootEl);
    }));
    container.querySelector('#crmv5GanttToday')?.addEventListener('click', () => {
      ui.ganttAnchor = today;
      saveUiNav();
      renderCampaigns(rootEl);
    });
    container.querySelector('#crmv5GanttPrev')?.addEventListener('click', () => shiftAnchor(-1));
    container.querySelector('#crmv5GanttNext')?.addEventListener('click', () => shiftAnchor(1));
    container.querySelectorAll('[data-add-stage-btn]').forEach(btn => btn.addEventListener('click', () => openEditGanttStageModal(rootEl, sub, null)));
    container.querySelectorAll('[data-edit-stage]').forEach(btn => btn.addEventListener('click', () => {
      const g = (sub.ganttStages || []).find(x => x.id === btn.dataset.editStage);
      if (g) openEditGanttStageModal(rootEl, sub, g);
    }));
    container.querySelectorAll('[data-del-stage]').forEach(btn => btn.addEventListener('click', () => {
      store().deleteSubGanttStage(sub.id, btn.dataset.delStage);
      renderCampaigns(rootEl);
      toast('已删除该节点');
    }));
    container.querySelectorAll('[data-sop-status]').forEach(sel => sel.addEventListener('change', () => {
      store().upsertSubGanttStage(sub.id, { id: sel.dataset.sopStatus, status: sel.value });
      renderCampaigns(rootEl);
    }));
  }

  // Tab 2：日常规划（上半区：6 项结构化信息收集 ｜ 下半区：4 大核心材料准备与输出 + AI 一键生成）
  let editingInfoMode = false;
  function renderSubDailyPlan(container, rootEl, proj, sub) {
    const brief = store().getSubDailyBrief(sub.id);
    const info = brief.infoCollection;
    const dels = brief.deliverables;

    const infoSchema = [
      { key: 'productBasic', label: '产品基本信息', role: '运营', ph: '填写：名称、系列、规格、价格、产品链接' },
      { key: 'sellingPoints', label: '产品卖点', role: '运营 / 品牌', ph: '填写：外观、材质、类型、设计亮点、故事背景、活动机制', highlight: true },
      { key: 'mediaGoal', label: '媒介目标', role: '运营', ph: '填写：种草 / 带货 / 种草和带货、目标数量' },
      { key: 'platform', label: '合作平台', role: '—', ph: '例如：抖音（可补充小红书等）' },
      { key: 'schedule', label: '时间周期', role: '媒介 / 运营', ph: '填写：开始时间、筹备时间、发布时间、产品上新时间' },
      { key: 'creatorReq', label: '达人要求', role: '媒介', ph: '填写：账号调性、创作方向、粉丝画像要求' }
    ];
    const filledCount = infoSchema.filter(f => Boolean((info[f.key] || '').trim())).length;

    const delOrder = [
      { key: 'detailSheet', statusOpts: ['未开始', '编写中', '已定稿'], aiPrompt: '' },
      { key: 'mediaPlan', statusOpts: ['未开始', '编写中', '待品牌审核', '品牌已通过'], aiPrompt: '请严格基于以上子项目信息收集内容，帮我输出一份可直接提报品牌审核的《产品媒介方案》（含达人矩阵配比、内容切入方向、排期节奏与KPI预估）' },
      { key: 'creatorBrief', statusOpts: ['未开始', '编写中', '待品牌审核', '已定稿'], aiPrompt: '请严格基于以上子项目信息收集内容，帮我生成一份可直接发给抖音种草 KOC/KOL 的《达人合作 Brief》（含产品核心卖点、黄金前3秒钩子、必带话题/评论区蓝词、避坑违禁词）' },
      { key: 'productCard', statusOpts: ['未开始', '制作中', '待品牌审核', '已定稿'], aiPrompt: '请严格基于以上子项目信息收集内容，帮我提炼一份带货达人专用的《产品手卡》核心文案（含核心价格机制、3大差异化卖点、常见买家Q&A话术）' }
    ];

    const statusTone = st => {
      if (st === '已定稿' || st === '品牌已通过') return 'is-done';
      if (st === '待品牌审核') return 'is-warn';
      if (st === '编写中' || st === '制作中') return 'is-prog';
      return 'is-todo';
    };

    container.innerHTML = `
      <!-- 上半区：信息收集（基础信息结构化表） -->
      <div class="crmi-card" style="margin-bottom:16px">
        <div class="crmi-card-head">
          <div>
            <div style="display:flex;align-items:center;gap:8px">
              <div class="crmi-card-title">信息收集</div>
              <span class="crmi-tag ${filledCount === 6 ? 'crmi-t-green' : 'crmi-t-amber'}">已完善 ${filledCount} / 6 项</span>
            </div>
            <div class="crmi-card-desc">运营、品牌与媒介按职责共同补齐基础信息，填齐后可直接交给小熊一键生成下方媒介方案、Brief 与手卡</div>
          </div>
          <div style="display:flex;gap:8px">
            ${editingInfoMode
              ? `<button type="button" class="crmi-btn crmi-btn-sm" id="crmv5CancelInfo">取消</button>
                 <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-primary" id="crmv5SaveInfo">保存信息收集</button>`
              : `<button type="button" class="crmi-btn crmi-btn-sm crmi-btn-primary" id="crmv5EditInfo">✎ 编辑基础信息</button>`}
          </div>
        </div>

        <form id="crmv5InfoForm" class="crmv5-info-table-wrap">
          <table class="crmv5-info-table">
            <thead>
              <tr>
                <th style="width:154px">信息维度</th>
                <th>具体内容</th>
                <th style="width:118px;text-align:center">对接角色</th>
              </tr>
            </thead>
            <tbody>
              ${infoSchema.map(f => {
                const val = info[f.key] || '';
                return `
                  <tr>
                    <td class="crmv5-info-k">${esc(f.label)}</td>
                    <td class="crmv5-info-v">
                      ${editingInfoMode
                        ? `<textarea name="${esc(f.key)}" rows="${f.key === 'platform' ? 1 : 2}" class="crmv5-info-textarea" placeholder="${esc(f.ph)}">${esc(val)}</textarea>`
                        : (val
                          ? `<div class="crmv5-info-text">${esc(val)}</div>`
                          : `<span class="crmv5-info-empty">${esc(f.ph)}</span>`)}
                    </td>
                    <td style="text-align:center">
                      ${f.role === '—' ? '<span style="color:#CBD5E1">—</span>' : `<span class="crmv5-role-pill">${esc(f.role)}</span>`}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </form>
      </div>

      <!-- 下半区：材料准备与输出（4 大核心交付物） -->
      <div class="crmi-card">
        <div class="crmi-card-head">
          <div>
            <div class="crmi-card-title">材料准备与输出</div>
            <div class="crmi-card-desc">统一管理本子项目的 4 项核心交付产出物，支持上传文件/手卡图、贴飞书文档链接及 AI 一键生成初稿</div>
          </div>
        </div>

        <div class="crmv5-del-grid">
          ${delOrder.map(item => {
            const d = dels[item.key];
            return `
              <div class="crmv5-del-card ${d.starred ? 'is-starred' : ''}">
                <div class="crmv5-del-top">
                  <div class="crmv5-del-title-wrap">
                    <strong class="crmv5-del-title">${esc(d.title)}${d.starred ? '<span class="crmv5-star-badge">★ 品牌审核重点</span>' : ''}</strong>
                    <span class="crmv5-del-purpose">${esc(d.purpose)}</span>
                  </div>
                  <select class="crmv5-del-status ${statusTone(d.status)}" data-del-status="${esc(item.key)}" aria-label="${esc(d.title)}状态">
                    ${item.statusOpts.map(opt => `<option value="${esc(opt)}" ${d.status === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
                  </select>
                </div>

                <div class="crmv5-del-body">
                  ${d.isImage ? `
                    <div class="crmv5-card-thumb-row">
                      <label class="crmv5-thumb-box" title="点击上传或更换产品手卡图片">
                        ${d.previewDataUrl
                          ? `<img src="${esc(d.previewDataUrl)}" alt="产品手卡预览" />`
                          : `<div class="crmv5-thumb-ph"><span>🖼️</span><small>${d.fileName ? '已关联手卡' : '上传手卡图'}</small></div>`}
                        <input type="file" accept="image/*" data-upload-card-img="${esc(item.key)}" hidden />
                      </label>
                      <div class="crmv5-del-file-meta">
                        <div class="crmv5-del-fname">${esc(d.fileName || '暂未上传产品手卡图片或文档')}</div>
                        <div class="crmv5-del-fnote">${esc(d.note || '面向带货达人，突出核心价格机制与卖点 Q&A')}</div>
                      </div>
                    </div>
                  ` : `
                    <div class="crmv5-del-file-box">
                      <div class="crmv5-del-file-row">
                        <span class="crmv5-file-ico">📄</span>
                        ${d.fileUrl
                          ? `<a href="${esc(d.fileUrl)}" target="_blank" rel="noopener" class="crmv5-del-link" title="${esc(d.fileUrl)}">${esc(d.fileName || d.fileUrl)} ↗</a>`
                          : `<span class="crmv5-del-fname is-empty">${esc(d.fileName || '暂未上传附件或关联文档链接')}</span>`}
                      </div>
                      ${d.note ? `<div class="crmv5-del-fnote">${esc(d.note)}</div>` : ''}
                    </div>
                  `}
                </div>

                <div class="crmv5-del-foot">
                  <button type="button" class="crmi-btn crmi-btn-sm" data-edit-del="${esc(item.key)}">📎 上传文件 / 填链接</button>
                  ${item.aiPrompt ? `<button type="button" class="crmi-btn crmi-btn-sm crmi-btn-soft" data-ai-del="${esc(item.key)}">✨ AI 一键生成</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    // 上半区：信息收集编辑与保存
    container.querySelector('#crmv5EditInfo')?.addEventListener('click', () => {
      editingInfoMode = true;
      renderCampaigns(rootEl);
    });
    container.querySelector('#crmv5CancelInfo')?.addEventListener('click', () => {
      editingInfoMode = false;
      renderCampaigns(rootEl);
    });
    container.querySelector('#crmv5SaveInfo')?.addEventListener('click', () => {
      const form = container.querySelector('#crmv5InfoForm');
      if (form) {
        store().updateSubInfoCollection(sub.id, Object.fromEntries(new FormData(form).entries()));
      }
      editingInfoMode = false;
      renderCampaigns(rootEl);
      toast('子项目基础信息收集已保存');
    });

    // 下半区：材料状态秒切、产品手卡本地图片上传预览、文档链接编辑、AI 一键生成
    container.querySelectorAll('[data-del-status]').forEach(sel => sel.addEventListener('change', () => {
      store().updateSubDeliverable(sub.id, sel.dataset.delStatus, { status: sel.value });
      renderCampaigns(rootEl);
      toast(`已更新交付物状态为：${sel.value}`);
    }));

    container.querySelectorAll('[data-upload-card-img]').forEach(inp => inp.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        store().updateSubDeliverable(sub.id, inp.dataset.uploadCardImg, {
          fileName: file.name,
          previewDataUrl: String(reader.result || ''),
          status: '待品牌审核'
        });
        renderCampaigns(rootEl);
        toast(`已上传产品手卡图片：${file.name}`);
      };
      reader.readAsDataURL(file);
    }));

    container.querySelectorAll('[data-edit-del]').forEach(btn => btn.addEventListener('click', () => {
      const key = btn.dataset.editDel;
      const cur = dels[key];
      const { body, close } = openModalShell(`维护产出材料 · ${cur.title}`, `
        <form id="crmv5EditDelForm" class="crmv3-gift-form">
          <div style="font-size:12px;color:#6B7280;background:#F8FAFC;padding:8px 11px;border-radius:8px;border:1px solid #EAEDF3">
            材料用途：<b>${esc(cur.purpose)}</b>
          </div>
          <label><span>文件 / 文档名称 *</span><input name="fileName" value="${esc(cur.fileName || '')}" required placeholder="例如：草莓熊波次_媒介投放方案v2.pdf" /></label>
          <label><span>飞书文档 / 云盘链接（选填）</span><input name="fileUrl" value="${esc(cur.fileUrl || '')}" placeholder="https://feishu.cn/docx/..." /></label>
          <label><span>选择本地文件自动填入文件名（选填）</span><input type="file" id="crmv5DelLocalFile" /></label>
          <label><span>审核与产出备注</span><textarea name="note" rows="2" placeholder="记录品牌审核意见、版本号或待确认问题">${esc(cur.note || '')}</textarea></label>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
            <button type="button" class="crmi-btn" data-cancel>取消</button>
            <button type="submit" class="crmi-btn crmi-btn-primary">保存产出材料</button>
          </div>
        </form>
      `, 500);
      body.querySelector('[data-cancel]').addEventListener('click', close);
      body.querySelector('#crmv5DelLocalFile')?.addEventListener('change', e => {
        const f = e.target.files?.[0];
        if (f) body.querySelector('input[name="fileName"]').value = f.name;
      });
      body.querySelector('#crmv5EditDelForm').addEventListener('submit', e => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        store().updateSubDeliverable(sub.id, key, {
          fileName: fd.fileName.trim(),
          fileUrl: fd.fileUrl.trim(),
          note: fd.note.trim(),
          status: cur.status === '未开始' ? '编写中' : cur.status
        });
        close();
        renderCampaigns(rootEl);
        toast(`已更新「${cur.title}」产出记录`);
      });
    }));

    container.querySelectorAll('[data-ai-del]').forEach(btn => btn.addEventListener('click', () => {
      const item = delOrder.find(x => x.key === btn.dataset.aiDel);
      if (!item) return;
      const summary = [
        `项目：${proj.name}（品牌：${proj.brand}） / 子项目：${sub.name}`,
        `1. 产品基本信息：${info.productBasic || '待补充'}`,
        `2. 产品卖点：${info.sellingPoints || '待补充'}`,
        `3. 媒介目标：${info.mediaGoal || '待补充'}`,
        `4. 合作平台：${info.platform || '抖音'}`,
        `5. 时间周期：${info.schedule || '待补充'}`,
        `6. 达人要求：${info.creatorReq || '待补充'}`
      ].join('\n');
      askBear(null, `${summary}\n\n${item.aiPrompt}`);
    }));
  }

  // 标准达人合作进度体系（贴合商务真实 SOP 闭环）
  const CREATOR_PROGRESS_STAGES = [
    { label: '待建联', tone: 'gray' },
    { label: '已建联', tone: 'blue' },
    { label: '已申样', tone: 'cyan' },
    { label: '已寄样', tone: 'indigo' },
    { label: '已签收', tone: 'purple' },
    { label: '拍摄中', tone: 'amber' },
    { label: '已发布', tone: 'green' },
    { label: '已结案', tone: 'emerald' },
    { label: '已取消', tone: 'red' }
  ];
  function resolveCreatorProgress(r) {
    if (r.progressStage && CREATOR_PROGRESS_STAGES.some(s => s.label === r.progressStage)) {
      return r.progressStage;
    }
    if (r.workUrl && r.workUrl.trim()) return r.authorized === '是' ? '已结案' : '已发布';
    if (r.signedAt) return '拍摄中';
    if (r.trackingNo) return '已寄样';
    if (r.recipientAddress) return '已申样';
    return '已建联';
  }
  function progressToneOf(label) {
    return (CREATOR_PROGRESS_STAGES.find(s => s.label === label) || CREATOR_PROGRESS_STAGES[0]).tone;
  }

  // Tab 3：本期合作达人（极简高颜值 7 列布局 + 标准进度下拉 + 抖音原链 + 精致互动数据）
  function renderSubCreatorsList(container, rootEl, proj, sub, rows) {
    const doneCount = rows.filter(r => store().backlinkState(r) === 'done').length;
    const pendingCount = rows.filter(r => store().backlinkState(r) === 'pending').length;

    container.innerHTML = `
      <div class="crmi-card crmv6-subc-card">
        <div class="crmv6-subc-toolbar">
          <div class="crmv6-subc-left">
            <div class="crmv6-subc-pills" id="crmv6SubcPills">
              <button type="button" class="crmv6-subc-pill active" data-sc-filter="all">全部 <span>${rows.length}</span></button>
              <button type="button" class="crmv6-subc-pill" data-sc-filter="done">已返链 <span>${doneCount}</span></button>
              <button type="button" class="crmv6-subc-pill" data-sc-filter="pending">待返链 <span>${pendingCount}</span></button>
            </div>
            <div class="crmv6-subc-search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
              <input type="search" id="crmv6SubcKw" placeholder="搜索达人名称 / 负责人" />
            </div>
          </div>
          <div class="crmv6-subc-right">
            <button type="button" class="crmi-btn crmi-btn-sm" id="crmv5BatchApplySample" disabled>批量发起申样</button>
            <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-primary" id="crmv5PickCreatorInTab">+ 从达人库选人</button>
          </div>
        </div>

        <div class="crmi-table-wrap">
          <table class="crmi-table crmv6-subc-table">
            <thead>
              <tr>
                <th style="width:42px;text-align:center"><input type="checkbox" id="crmv5SubCheckAll" aria-label="全选达人" /></th>
                <th style="width:14%">达人名称</th>
                <th style="width:18%">主页链接</th>
                <th style="width:12%;text-align:center">当前进度</th>
                <th style="width:20%">作品返链</th>
                <th style="width:18%;text-align:center">互动数据</th>
                <th style="width:9%;text-align:center">负责人</th>
                <th style="width:9%;text-align:center">操作</th>
              </tr>
            </thead>
            <tbody id="crmv6SubcTbody">
              ${rows.map(r => {
                const prog = resolveCreatorProgress(r);
                const pTone = progressToneOf(prog);
                const state = store().backlinkState(r);
                const hasWork = state === 'done';
                const totalInter = num(r.totalInteractions);
                return `
                  <tr data-sc-row="${esc(r.id)}" data-sc-state="${state}" data-sc-search="${esc(`${r.creatorName} ${r.sender || ''} ${prog}`.toLowerCase())}">
                    <td style="text-align:center"><input type="checkbox" class="crmv5-sub-chk" data-sub-chk-row="${esc(r.id)}" /></td>
                    <td>
                      <button type="button" class="crmv3-creator-link crmv6-cname" data-crmv3-profile="${esc(r.creatorRecordId || r.creatorName)}">${esc(r.creatorName)}</button>
                    </td>
                    <td>
                      ${r.profileUrl
                        ? `<div class="crmv6-url-cell">
                             <a href="${esc(r.profileUrl)}" target="_blank" rel="noopener" class="crmv6-url-a" title="${esc(r.profileUrl)}">${esc(r.profileUrl)}</a>
                             <button type="button" class="crmv6-copy-mini" data-sc-copy="${esc(r.profileUrl)}" title="复制主页链接">复制</button>
                           </div>`
                        : '<span class="crmv6-dash">—</span>'}
                    </td>
                    <td style="text-align:center">
                      <select class="crmv6-prog-sel is-tone-${pTone}" data-sc-prog="${esc(r.id)}" aria-label="当前进度">
                        ${CREATOR_PROGRESS_STAGES.map(s => `<option value="${s.label}" ${prog === s.label ? 'selected' : ''}>${s.label}</option>`).join('')}
                      </select>
                    </td>
                    <td>
                      ${hasWork
                        ? `<div class="crmv6-url-cell">
                             <a href="${esc(r.workUrl)}" target="_blank" rel="noopener" class="crmv6-url-a is-work" title="${esc(r.workUrl)}">${esc(r.workUrl)}</a>
                             <button type="button" class="crmv6-copy-mini" data-sc-copy="${esc(r.workUrl)}" title="复制作品链接">复制</button>
                           </div>`
                        : state === 'live' ? '直播无需返链' : '<span class="crmv6-dash">—</span>'}
                    </td>
                    <td style="text-align:center">
                      ${hasWork
                        ? `<div class="crmv6-inter-card">
                             <div class="crmv6-inter-top"><span>总互动</span><b>${fmt(totalInter)}</b></div>
                             <div class="crmv6-inter-chips">
                               <span>赞 ${fmt(r.likes)}</span>
                               <span>评 ${fmt(r.comments)}</span>
                               <span>转 ${fmt(r.shares)}</span>
                               <span>藏 ${fmt(r.collects)}</span>
                             </div>
                           </div>`
                        : '<span class="crmv6-dash">—</span>'}
                    </td>
                    <td style="text-align:center">
                      <span class="crmi-owner-pill">${esc(r.sender || '—')}</span>
                    </td>
                    <td style="text-align:center">
                      <div class="crmv6-op-pair">
                        <button type="button" class="crmv4-op-a" data-sub-edit-row="${esc(r.id)}">编辑</button>
                        <button type="button" class="crmv4-op-a is-del" data-sub-del-row="${esc(r.id)}">移除</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="8" style="text-align:center;color:#9CA3AF;padding:44px">暂未选入达人，请点击右上角「+ 从达人库选人」</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const rowMap = new Map(rows.map(r => [r.id, r]));
    const toTarget = r => ({
      creatorUid: r.creatorUid, collabId: r.id,
      creatorRecordId: r.creatorRecordId || '',
      creatorName: r.creatorName,
      track: r.track || '泛好物',
      profileUrl: r.profileUrl || '',
      recipientName: r.recipientName || '',
      recipientPhone: r.recipientPhone || '',
      recipientAddress: r.recipientAddress || ''
    });

    // 轻量本地筛选（状态胶囊 + 关键词）
    let activeFilter = 'all';
    const kwInp = container.querySelector('#crmv6SubcKw');
    const applySubcFilter = () => {
      const q = (kwInp?.value || '').trim().toLowerCase();
      container.querySelectorAll('#crmv6SubcTbody tr[data-sc-row]').forEach(tr => {
        const hitStatus = activeFilter === 'all' || tr.dataset.scState === activeFilter;
        const hitKw = !q || (tr.dataset.scSearch || '').includes(q);
        tr.style.display = (hitStatus && hitKw) ? '' : 'none';
      });
    };
    container.querySelectorAll('[data-sc-filter]').forEach(b => b.addEventListener('click', () => {
      activeFilter = b.dataset.scFilter;
      container.querySelectorAll('[data-sc-filter]').forEach(x => x.classList.toggle('active', x === b));
      applySubcFilter();
    }));
    kwInp?.addEventListener('input', applySubcFilter);

    // 行内快速切换进度
    container.querySelectorAll('[data-sc-prog]').forEach(sel => sel.addEventListener('change', () => {
      const id = sel.dataset.scProg;
      const val = sel.value;
      store().updateRowSenderOrNote(id, { progressStage: val });
      sel.className = `crmv6-prog-sel is-tone-${progressToneOf(val)}`;
      toast(`已更新当前进度为「${val}」`);
    }));

    // 复制链接
    container.querySelectorAll('[data-sc-copy]').forEach(btn => btn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(btn.dataset.scCopy); } catch {}
      toast('链接已复制');
    }));

    const batchBtn = container.querySelector('#crmv5BatchApplySample');
    const chkAll = container.querySelector('#crmv5SubCheckAll');
    const syncBatchState = () => {
      const checked = [...container.querySelectorAll('.crmv5-sub-chk:checked')];
      if (batchBtn) {
        batchBtn.disabled = checked.length === 0;
        batchBtn.textContent = checked.length ? `批量发起申样 (${checked.length})` : '批量发起申样';
      }
      if (chkAll) {
        const all = container.querySelectorAll('.crmv5-sub-chk').length;
        chkAll.checked = all > 0 && checked.length === all;
      }
    };
    chkAll?.addEventListener('change', () => {
      container.querySelectorAll('.crmv5-sub-chk').forEach(c => { c.checked = chkAll.checked; });
      syncBatchState();
    });
    container.querySelectorAll('.crmv5-sub-chk').forEach(c => c.addEventListener('change', syncBatchState));
    batchBtn?.addEventListener('click', () => {
      const selected = [...container.querySelectorAll('.crmv5-sub-chk:checked')].map(c => rowMap.get(c.dataset.subChkRow)).filter(Boolean);
      if (!selected.length) return;
      if (window.__crmOps?.openNewSampleApply) {
        window.__crmOps.openNewSampleApply({
          source: 'subproject',
          projectId: proj.id,
          subProjectId: sub.id,
          targets: selected.map(toTarget),
          defaultSku: sub.monthPlan?.sku || ''
        });
      }
      if (window.__crmSwitchExtView) window.__crmSwitchExtView('samples');
    });

    container.querySelector('#crmv5PickCreatorInTab')?.addEventListener('click', () => openPickCreatorsModal(rootEl, proj, sub));
    container.querySelectorAll('[data-sub-edit-row]').forEach(btn => btn.addEventListener('click', () => {
      const row = rowMap.get(btn.dataset.subEditRow);
      if (row) openEditSubCreatorModal(rootEl, row);
    }));
    container.querySelectorAll('[data-sub-del-row]').forEach(btn => btn.addEventListener('click', () => {
      const row = rowMap.get(btn.dataset.subDelRow);
      if (!row) return;
      if (!window.confirm(`确定将达人「${row.creatorName}」从本子项目中移除吗？`)) return;
      if (store().removeCollabRow(row.id)) {
        renderCampaigns(rootEl);
        toast(`已移除达人「${row.creatorName}」`);
      } else {
        toast('该记录来自生产演示基线，暂不可直接移除');
      }
    }));
  }

  function openEditSubCreatorModal(rootEl, row) {
    const curProg = resolveCreatorProgress(row);
    const { body, close } = openModal(`编辑合作达人 · ${row.creatorName}`, `
      <form id="crmv6EditSubCreatorForm" class="crmv3-gift-form">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label><span>负责人 *</span><input name="sender" value="${esc(row.sender || '')}" required placeholder="例如：李娅" /></label>
          <label><span>当前进度</span>
            <select name="progressStage">
              ${CREATOR_PROGRESS_STAGES.map(s => `<option value="${s.label}" ${curProg === s.label ? 'selected' : ''}>${s.label}</option>`).join('')}
            </select>
          </label>
        </div>
        <label><span>主页链接</span><input type="url" name="profileUrl" value="${esc(row.profileUrl || '')}" placeholder="https://www.douyin.com/user/..." /></label>
        <label><span>作品返链</span><input type="url" name="workUrl" value="${esc(row.workUrl || '')}" placeholder="https://www.douyin.com/video/..." /></label>
        <label><span>备注</span><textarea name="note" rows="2" placeholder="合作补充说明">${esc(row.note || '')}</textarea></label>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">保存修改</button>
        </div>
      </form>
    `, 500);
    body.querySelector('[data-cancel]')?.addEventListener('click', close);
    body.querySelector('#crmv6EditSubCreatorForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      store().updateRowSenderOrNote(row.id, { sender: fd.sender, note: fd.note, profileUrl: fd.profileUrl, progressStage: fd.progressStage });
      if ((fd.workUrl || '').trim() !== (row.workUrl || '').trim()) {
        store().fillRowBacklink(row.id, (fd.workUrl || '').trim());
      }
      close();
      renderCampaigns(rootEl);
      toast(`已更新达人「${row.creatorName}」信息`);
    });
  }

  // ==================== 项目管理弹窗集 ====================
  // 1. 极简新建项目（自由填写品牌 + 项目名称 + 项目简介）
  function openNewProjectModal(rootEl) {
    const existingBrands = [...new Set(['名创优品', '迪士尼', 'ASAP', '多爱', ...store().getProjects().map(p => p.brand)])];
    const { body, close } = openModalShell('新建项目', `
      <form id="crmv5NewProjForm" class="crmv3-gift-form">
        <label><span>项目名称 *</span><input name="name" required placeholder="例如：迪士尼 2026 圣诞季毛绒种草项目" /></label>
        <label>
          <span>所属品牌（自由填写）*</span>
          <input name="brand" list="crmv5BrandDatalist" required placeholder="请直接输入品牌名称，如：迪士尼、名创优品、三丽鸥…" />
          <datalist id="crmv5BrandDatalist">
            ${existingBrands.map(b => `<option value="${esc(b)}"></option>`).join('')}
          </datalist>
        </label>
        <label><span>项目简介</span><textarea name="briefNote" rows="3" placeholder="简要说明项目目标、核心节点或合作要求（选填）"></textarea></label>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">创建项目卡片</button>
        </div>
      </form>
    `, 450);

    body.querySelector('[data-cancel]').addEventListener('click', close);
    body.querySelector('#crmv5NewProjForm').addEventListener('submit', e => {
      e.preventDefault();
      const proj = store().createProject(Object.fromEntries(new FormData(e.target).entries()));
      close();
      renderCampaigns(rootEl);
      toast(`已创建项目卡片「${proj.name}」，点击卡片可进入新建子项目`);
    });
  }

  // 2. 极简新建子项目（仅名称、简介、开始时间、结束时间）
  function openNewSubProjectModal(rootEl, proj) {
    const today = store().todayIso();
    const { body, close } = openModalShell(`新建子项目 · ${proj.name}`, `
      <form id="crmv5NewSubForm" class="crmv3-gift-form">
        <label><span>子项目名称 *</span><input name="name" required placeholder="例如：草莓熊冬日围巾挂件·圣诞波次" /></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label><span>开始时间 *</span><input type="date" name="startDate" value="${today}" required /></label>
          <label><span>结束时间 *</span><input type="date" name="endDate" value="${store().addDays(today, 20)}" required /></label>
        </div>
        <label><span>子项目简介</span><textarea name="briefNote" rows="3" placeholder="简要说明本子项目的主推单品、波次目标等（进去后再细化月规划与甘特排期）"></textarea></label>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">创建并进入合作规划</button>
        </div>
      </form>
    `, 470);

    body.querySelector('[data-cancel]').addEventListener('click', close);
    body.querySelector('#crmv5NewSubForm').addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      if (fd.startDate && fd.endDate && fd.startDate > fd.endDate) {
        toast('开始时间不能晚于结束时间');
        return;
      }
      const sub = store().createSubProject({ ...fd, projectId: proj.id });
      close();
      ui.activeSubProjectId = sub.id;
      ui.subTab = 'plan';
      renderCampaigns(rootEl);
      toast(`已创建子项目「${sub.name}」，现在可完善月规划与甘特排期`);
    });
  }

  // 3. 编辑月规划弹窗
  function openEditMonthPlanModal(rootEl, sub) {
    const mp = sub.monthPlan || {};
    const { body, close } = openModalShell(`编辑月规划 · ${sub.name}`, `
      <form id="crmv5MonthPlanForm" class="crmv3-gift-form">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label><span>规划月份</span><input name="monthLabel" value="${esc(mp.monthLabel || '2026年12月')}" /></label>
          <label><span>合作模式</span>
            <select name="bizMode">
              <option value="种草" ${mp.bizMode === '种草' ? 'selected' : ''}>种草</option>
              <option value="带货" ${mp.bizMode === '带货' ? 'selected' : ''}>带货</option>
              <option value="种草 + 带货" ${mp.bizMode === '种草 + 带货' ? 'selected' : ''}>种草 + 带货</option>
            </select>
          </label>
        </div>
        <label><span>主打寄样单品 (SKU) *</span><input name="sku" value="${esc(mp.sku || '')}" required /></label>
        <div style="display:grid;grid-template-columns:1fr 1fr 1.2fr;gap:10px">
          <label><span>目标达人数</span><input type="number" name="targetCreators" value="${num(mp.targetCreators) || 8}" min="1" /></label>
          <label><span>目标返链篇数</span><input type="number" name="targetPosts" value="${num(mp.targetPosts) || 6}" min="1" /></label>
          <label><span>负责商务</span><input name="owners" value="${esc(mp.owners || '')}" placeholder="如：李娅、王钰冰" /></label>
        </div>
        <label><span>月规划与预算备注</span><textarea name="budgetNote" rows="2">${esc(mp.budgetNote || '')}</textarea></label>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
          <button type="button" class="crmi-btn" data-cancel>取消</button>
          <button type="submit" class="crmi-btn crmi-btn-primary">保存月规划</button>
        </div>
      </form>
    `, 520);

    body.querySelector('[data-cancel]').addEventListener('click', close);
    body.querySelector('#crmv5MonthPlanForm').addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      store().updateSubProjectPlan(sub.id, { monthPlan: fd });
      close();
      renderCampaigns(rootEl);
      toast('子项目月规划已保存');
    });
  }

  // 4. 添加 / 编辑 SOP 规划与排期节点弹窗
  function openEditGanttStageModal(rootEl, sub, stage) {
    const isEdit = Boolean(stage);
    const g = stage || { tNode: 'T-7', name: '', action: '', requirement: '', highlight: false, start: sub.startDate, end: sub.endDate, owner: '媒介', status: '未开始' };
    const { body, close } = openModalShell(isEdit ? '编辑规划节点' : '添加自定义规划节点', `
      <form id="crmv5StageForm" class="crmv3-gift-form">
        <div style="display:grid;grid-template-columns:0.8fr 1.6fr;gap:12px">
          <label><span>时间节点 (如 T-15)</span><input name="tNode" value="${esc(g.tNode || '')}" placeholder="如：T-15 或 T+3" /></label>
          <label><span>阶段名称 *</span><input name="name" value="${esc(g.name)}" required placeholder="例如：内容审核 / 线下探店" /></label>
        </div>
        <label><span>执行动作</span><input name="action" value="${esc(g.action || '')}" placeholder="例如：内部一审、品牌二审、定稿" /></label>
        <div style="display:grid;grid-template-columns:1.6fr 0.9fr;gap:12px;align-items:end">
          <label><span>需求 / 交付物</span><input name="requirement" value="${esc(g.requirement || '')}" placeholder="例如：严格注意品牌红线 / 发布链接" /></label>
          <label style="flex-direction:row;align-items:center;gap:6px;height:38px;cursor:pointer">
            <input type="checkbox" name="highlight" ${g.highlight ? 'checked' : ''} style="width:16px;height:16px" />
            <span>标黄红线提醒</span>
          </label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label><span>开始日期 *</span><input type="date" name="start" value="${esc(g.start)}" required /></label>
          <label><span>结束日期 *</span><input type="date" name="end" value="${esc(g.end)}" required /></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label><span>负责角色 / 人员</span><input name="owner" value="${esc(g.owner)}" placeholder="如：运营 / 媒介、品牌" /></label>
          <label><span>当前状态</span>
            <select name="status">
              <option value="未开始" ${g.status === '未开始' ? 'selected' : ''}>未开始</option>
              <option value="进行中" ${g.status === '进行中' ? 'selected' : ''}>进行中</option>
              <option value="已完成" ${g.status === '已完成' ? 'selected' : ''}>已完成</option>
            </select>
          </label>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
          ${isEdit ? `<button type="button" class="crmi-btn" style="color:#DC2626" id="crmv5DelStage">删除节点</button>` : '<span></span>'}
          <div style="display:flex;gap:8px">
            <button type="button" class="crmi-btn" data-cancel>取消</button>
            <button type="submit" class="crmi-btn crmi-btn-primary">保存节点</button>
          </div>
        </div>
      </form>
    `, 540);

    body.querySelector('[data-cancel]').addEventListener('click', close);
    body.querySelector('#crmv5DelStage')?.addEventListener('click', () => {
      store().deleteSubGanttStage(sub.id, g.id);
      close();
      renderCampaigns(rootEl);
      toast('已删除该规划节点');
    });
    body.querySelector('#crmv5StageForm').addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.highlight = Boolean(body.querySelector('input[name="highlight"]')?.checked);
      store().upsertSubGanttStage(sub.id, { ...fd, id: g.id });
      close();
      renderCampaigns(rootEl);
      toast('规划节点已保存，表格与甘特图已同步更新');
    });
  }

  // 通用高颜值双栏穿梭式选人器（860px，左待选池 + 右已选清单，项目管理 / 新增申样全站复用）
  function openShuttleCreatorPicker(opts = {}) {
    const {
      title = '从达人库选人加入',
      badge = '',
      items = [],              // [{ id, name, uid, track, contactStatus, inter, subtitle, disabledReason, disabledType, warnTag, warnReason, raw }]
      confirmText = '确认加入',
      showOwnerAssign = false,
      defaultOwner = '李娅',
      ownerOptions = ['李娅', '王钰冰', '周湘', '廖露露', '洪樱瑞', '吴婷婷', '李艳玲'],
      emptyPoolText = '暂无匹配的达人',
      onConfirm
    } = opts;

    let kw = '';
    let trackFilter = '';
    let statusFilter = '';
    let onlySelectable = false;
    let selectedOwner = defaultOwner || ownerOptions[0] || '李娅';
    const pickedIds = new Set();

    const itemMap = new Map(items.map(it => [String(it.id), it]));
    const tracks = [...new Set(items.map(it => it.track).filter(Boolean))];
    const statuses = [...new Set(items.map(it => it.contactStatus).filter(Boolean))];
    const allOwners = [...new Set([selectedOwner, ...ownerOptions].filter(Boolean))];

    const avPalette = [
      'linear-gradient(135deg,#6366F1,#8B5CF6)',
      'linear-gradient(135deg,#EC4899,#F43F5E)',
      'linear-gradient(135deg,#0EA5E9,#2563EB)',
      'linear-gradient(135deg,#10B981,#059669)',
      'linear-gradient(135deg,#F59E0B,#EA580C)',
      'linear-gradient(135deg,#8B5CF6,#6D28D9)'
    ];
    const avBgOf = name => {
      let h = 0;
      const s = String(name || '达');
      for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
      return avPalette[h % avPalette.length];
    };
    const statusTone = st => {
      if (st === '已建联') return 'is-green';
      if (st === '建联中') return 'is-brand';
      if (st === '暂不合作') return 'is-amber';
      if (st === '黑名单') return 'is-red';
      return 'is-gray';
    };

    const { body, close } = openModalShell(title, '', 860, badge);

    const draw = () => {
      const q = kw.trim().toLowerCase();
      const filtered = items.filter(it => {
        if (onlySelectable && it.disabledType) return false;
        if (trackFilter && it.track !== trackFilter) return false;
        if (statusFilter && it.contactStatus !== statusFilter) return false;
        if (q && !`${it.name} ${it.uid || ''} ${it.track || ''} ${it.subtitle || ''}`.toLowerCase().includes(q)) return false;
        return true;
      });
      const selectableFiltered = filtered.filter(it => !it.disabledType);
      const allSelChecked = selectableFiltered.length > 0 && selectableFiltered.every(it => pickedIds.has(String(it.id)));
      const pickedList = [...pickedIds].map(id => itemMap.get(id)).filter(Boolean);

      body.innerHTML = `
        <div class="crmv7-shuttle">
          <!-- 左栏：待选达人池 -->
          <div class="crmv7-sh-left">
            <div class="crmv7-sh-filters">
              <div class="crmv7-sh-search-box">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
                <input type="search" id="shKw" value="${esc(kw)}" placeholder="搜索达人昵称 / UID / 历史合作品…" />
              </div>
              <div class="crmv7-sh-filter-sub">
                ${tracks.length ? `
                  <select id="shTrack" class="crmv7-sh-sel" aria-label="按赛道筛选">
                    <option value="">全部赛道</option>
                    ${tracks.map(t => `<option value="${esc(t)}" ${trackFilter === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
                  </select>
                ` : ''}
                ${statuses.length ? `
                  <select id="shStatus" class="crmv7-sh-sel" aria-label="按建联状态筛选">
                    <option value="">全部建联状态</option>
                    ${statuses.map(s => `<option value="${esc(s)}" ${statusFilter === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
                  </select>
                ` : ''}
                <label class="crmv7-sh-only-chk">
                  <input type="checkbox" id="shOnlyOk" ${onlySelectable ? 'checked' : ''} />
                  <span>仅看可加入</span>
                </label>
              </div>
            </div>

            <div class="crmv7-sh-bar">
              <label class="crmv7-sh-all-chk">
                <input type="checkbox" id="shCheckAll" ${allSelChecked ? 'checked' : ''} ${selectableFiltered.length ? '' : 'disabled'} />
                <span>全选当前可加入 (${selectableFiltered.length})</span>
              </label>
              <span class="crmv7-sh-total">共 ${filtered.length} 位</span>
            </div>

            <div class="crmv7-sh-list">
              ${filtered.map(it => {
                const sid = String(it.id);
                const disabled = Boolean(it.disabledType);
                const checked = pickedIds.has(sid);
                const interNum = num(it.inter);
                return `
                  <label class="crmv7-sh-row ${disabled ? 'is-disabled' : ''} ${checked ? 'is-checked' : ''}">
                    <input type="checkbox" class="crmv7-sh-chk" data-sh-chk="${esc(sid)}" ${disabled ? 'disabled' : ''} ${checked ? 'checked' : ''} />
                    <span class="crmv7-sh-av" style="background:${avBgOf(it.name)}">${esc(String(it.name || '达').slice(0, 1))}</span>
                    <div class="crmv7-sh-main">
                      <div class="crmv7-sh-line1">
                        <strong class="crmv7-sh-name" title="${esc(it.name)}">${esc(it.name)}</strong>
                        ${it.track ? `<span class="crmv7-sh-track">${esc(it.track)}</span>` : ''}
                        ${it.contactStatus ? `<span class="crmv7-sh-st ${statusTone(it.contactStatus)}">${esc(it.contactStatus)}</span>` : ''}
                        ${it.warnTag ? `<span class="crmi-tag crmi-t-amber" title="${esc(it.warnReason || '')}">⚠ ${esc(it.warnTag)}</span>` : ''}
                      </div>
                      <div class="crmv7-sh-line2" title="${esc(it.subtitle || '')}">${esc(it.subtitle || '暂无历史合作记录')}</div>
                    </div>
                    <div class="crmv7-sh-right">
                      ${it.disabledType === 'block'
                        ? `<span class="crmv7-sh-badge is-block">⊘ ${esc(it.disabledReason || '黑名单')}</span>`
                        : it.disabledType === 'dup'
                          ? `<span class="crmv7-sh-badge is-dup">${esc(it.disabledReason || '已在名单')}</span>`
                          : interNum >= 100
                            ? `<span class="crmv7-sh-metric is-hot">🔥 ${fmt(interNum)}</span>`
                            : `<span class="crmv7-sh-metric">互动 ${fmt(interNum)}</span>`}
                    </div>
                  </label>
                `;
              }).join('') || `<div class="crmv7-sh-empty-left">${esc(emptyPoolText)}</div>`}
            </div>
          </div>

          <!-- 右栏：已选达人汇总 -->
          <div class="crmv7-sh-right-pane">
            <div class="crmv7-sh-rhead">
              <span>已选达人 <b>${pickedList.length}</b></span>
              ${pickedList.length ? `<button type="button" class="crmv7-sh-clear" id="shClearAll">清空</button>` : ''}
            </div>
            <div class="crmv7-sh-rlist">
              ${pickedList.length ? pickedList.map(it => `
                <div class="crmv7-sh-picked-item">
                  <span class="crmv7-sh-av is-sm" style="background:${avBgOf(it.name)}">${esc(String(it.name || '达').slice(0, 1))}</span>
                  <div class="crmv7-sh-picked-info">
                    <strong title="${esc(it.name)}">${esc(it.name)}</strong>
                    <span>${esc(it.track || '泛好物')} · 互动 ${fmt(num(it.inter))}</span>
                  </div>
                  <button type="button" class="crmv7-sh-rm" data-sh-rm="${esc(String(it.id))}" title="移出">×</button>
                </div>
              `).join('') : `
                <div class="crmv7-sh-rempty">
                  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#CBD5E1" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/></svg>
                  <p>在左侧勾选达人加入名单</p>
                  <small>切换赛道或搜索时，已选达人会自动保留</small>
                </div>
              `}
            </div>
          </div>
        </div>

        <!-- 底部操作栏：左下角分配跟进人，右下角取消/确认 -->
        <div class="crmv7-sh-foot">
          <div class="crmv7-sh-foot-left">
            ${showOwnerAssign ? `
              <label class="crmv7-sh-owner-wrap">
                <span>本次分配跟进人</span>
                <select id="shOwnerSel" class="crmv7-sh-owner-sel">
                  ${allOwners.map(o => `<option value="${esc(o)}" ${selectedOwner === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
                </select>
              </label>
            ` : `<span class="crmv7-sh-foot-tip">${pickedList.length ? `已选 <b>${pickedList.length}</b> 位达人，确认后加入列表` : '请至少勾选 1 位可加入的达人'}</span>`}
          </div>
          <div class="crmv7-sh-foot-right">
            <button type="button" class="crmi-btn" data-cancel>取消</button>
            <button type="button" class="crmi-btn crmi-btn-primary" id="shConfirmBtn" ${pickedList.length ? '' : 'disabled'}>${esc(confirmText)} (${pickedList.length})</button>
          </div>
        </div>
      `;

      body.querySelector('[data-cancel]')?.addEventListener('click', close);
      body.querySelector('#shKw')?.addEventListener('input', e => {
        kw = e.target.value;
        const pos = e.target.selectionStart;
        draw();
        const inp = body.querySelector('#shKw');
        if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch {} }
      });
      body.querySelector('#shTrack')?.addEventListener('change', e => { trackFilter = e.target.value; draw(); });
      body.querySelector('#shStatus')?.addEventListener('change', e => { statusFilter = e.target.value; draw(); });
      body.querySelector('#shOnlyOk')?.addEventListener('change', e => { onlySelectable = e.target.checked; draw(); });
      body.querySelector('#shOwnerSel')?.addEventListener('change', e => { selectedOwner = e.target.value; });

      body.querySelector('#shCheckAll')?.addEventListener('change', e => {
        if (e.target.checked) selectableFiltered.forEach(it => pickedIds.add(String(it.id)));
        else selectableFiltered.forEach(it => pickedIds.delete(String(it.id)));
        draw();
      });
      body.querySelectorAll('[data-sh-chk]').forEach(chk => chk.addEventListener('change', () => {
        if (chk.checked) pickedIds.add(chk.dataset.shChk);
        else pickedIds.delete(chk.dataset.shChk);
        draw();
      }));
      body.querySelectorAll('[data-sh-rm]').forEach(btn => btn.addEventListener('click', () => {
        pickedIds.delete(btn.dataset.shRm);
        draw();
      }));
      body.querySelector('#shClearAll')?.addEventListener('click', () => {
        pickedIds.clear();
        draw();
      });
      body.querySelector('#shConfirmBtn')?.addEventListener('click', () => {
        if (!pickedIds.size) return;
        const chosenItems = [...pickedIds].map(id => itemMap.get(id)).filter(Boolean);
        if (typeof onConfirm === 'function') {
          onConfirm({ ids: [...pickedIds], items: chosenItems, owner: selectedOwner, close });
        } else {
          close();
        }
      });
    };
    draw();
  }

  // 5. 从【达人库】选达人加入本子项目（复用 860px 双栏穿梭式选人器）
  function openPickCreatorsModal(rootEl, proj, sub) {
    const allCreators = bridge()?.getCreators() || [];
    const poolList = store().getCreatorPoolList ? store().getCreatorPoolList() : [];
    const poolMap = new Map(poolList.map(p => [String(p.id), p]));
    const defaultSender = (sub.monthPlan?.owners || '李娅').split(/[、,，\s]+/)[0] || '李娅';

    const items = allCreators.map(c => {
      const risk = store().checkCreatorRisk(c, sub.id);
      const pool = poolMap.get(String(c.id));
      const inter = num(c.totalInteractions) || (num(c.likes) + num(c.comments) + num(c.shares) + num(c.collects));
      const prod = (c.productName || '').split('\n')[0];
      return {
        id: c.id,
        name: c.name,
        uid: pool?.uid || '',
        track: c.track || '泛好物',
        contactStatus: pool?.contactStatus || '',
        inter,
        subtitle: prod ? `曾合作：${prod}` : (pool?.sender ? `原跟进人：${pool.sender}` : '达人库沉淀达人'),
        disabledType: risk.level === 'block' ? 'block' : (risk.level === 'dup' ? 'dup' : ''),
        disabledReason: risk.level === 'block' ? (risk.tag || '黑名单') : (risk.level === 'dup' ? '已在名单' : ''),
        warnTag: risk.level === 'warn' ? risk.tag : '',
        warnReason: risk.level === 'warn' ? risk.reason : '',
        raw: c
      };
    });

    openShuttleCreatorPicker({
      title: '从达人库选人加入',
      badge: sub.name,
      items,
      confirmText: '确认加入',
      showOwnerAssign: true,
      defaultOwner: defaultSender,
      onConfirm: ({ ids, owner, close }) => {
        const res = store().addLibraryCreatorsToSubProject(ids, sub.id, owner || defaultSender);
        close();
        ui.subTab = 'creators';
        renderCampaigns(rootEl);
        toast(`已加入 ${res.added.length} 位达人至本子项目（跟进人：${owner || defaultSender}）`);
      }
    });
  }

  // ==================== 2. 达人库联动：批量加入子项目 + 360° 全息档案抽屉 ====================
  function openBatchJoinCampaignModal(creatorIds) {
    const projects = store().getProjects();
    if (!projects.length) { toast('请先去项目管理新建项目'); return; }
    let projId = projects[0].id;
    let subId = store().getSubProjectsByProject(projId)[0]?.id || '';
    const { body, close } = openModalShell(`将已勾选的 ${creatorIds.length} 位达人加入子项目`, '', 540);

    const draw = () => {
      const subs = store().getSubProjectsByProject(projId);
      if (!subs.some(s => s.id === subId)) subId = subs[0]?.id || '';
      const activeSub = subs.find(s => s.id === subId);
      const defaultSender = (activeSub?.monthPlan?.owners || '李娅').split(/[、,，\s]+/)[0] || '李娅';
      const creators = (bridge()?.getCreators() || []).filter(r => creatorIds.includes(r.id));

      body.innerHTML = `
        <div class="crmv3-gift-form">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <label><span>1. 所属项目</span>
              <select id="crmv5JoinProj">
                ${projects.map(p => `<option value="${esc(p.id)}" ${p.id === projId ? 'selected' : ''}>【${esc(p.brand)}】${esc(p.name)}</option>`).join('')}
              </select>
            </label>
            <label><span>2. 目标子项目 *</span>
              <select id="crmv5JoinSub">
                ${subs.map(s => `<option value="${esc(s.id)}" ${s.id === subId ? 'selected' : ''}>${esc(s.name)}</option>`).join('') || '<option value="">该项目暂无子项目</option>'}
              </select>
            </label>
          </div>
          <label><span>跟进负责商务</span><input id="crmv5JoinSender" value="${esc(defaultSender)}" /></label>
          <div class="crmv4-pick-list" style="max-height:200px">
            ${creators.map(c => {
              const risk = activeSub ? store().checkCreatorRisk(c, activeSub.id) : { level: 'ok' };
              return `
                <div class="crmv4-pick-item">
                  <div class="crmv4-pick-item-main"><strong>${esc(c.name)}</strong> <span class="crmv4-mini-track">${esc(c.track || '泛好物')}</span></div>
                  <div class="crmv4-pick-item-risk">
                    ${risk.level === 'block' ? `<span class="crmi-tag crmi-t-red">🚫 ${esc(risk.tag)}</span>` : ''}
                    ${risk.level === 'dup' ? `<span class="crmi-tag crmi-t-gray">已在子项目</span>` : ''}
                    ${risk.level === 'warn' ? `<span class="crmi-tag crmi-t-amber">⚠ ${esc(risk.tag)}</span>` : ''}
                    ${risk.level === 'ok' ? `<span class="crmi-tag crmi-t-green">✓ 可加入</span>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
            <button type="button" class="crmi-btn" data-cancel>取消</button>
            <button type="button" class="crmi-btn crmi-btn-primary" id="crmv5JoinGo" ${activeSub ? '' : 'disabled'}>确认加入子项目</button>
          </div>
        </div>
      `;

      body.querySelector('[data-cancel]').addEventListener('click', close);
      body.querySelector('#crmv5JoinProj').addEventListener('change', e => { projId = e.target.value; draw(); });
      body.querySelector('#crmv5JoinSub').addEventListener('change', e => { subId = e.target.value; draw(); });
      body.querySelector('#crmv5JoinGo')?.addEventListener('click', () => {
        const sender = body.querySelector('#crmv5JoinSender').value.trim() || defaultSender;
        const res = store().addLibraryCreatorsToSubProject(creatorIds, subId, sender);
        bridge()?.clearSelection?.();
        close();
        ui.activeProjectId = projId;
        ui.activeSubProjectId = subId;
        ui.subTab = 'creators';
        if (window.__crmSwitchExtView) window.__crmSwitchExtView('campaigns');
        toast(`已将 ${res.added.length} 位达人加入「${activeSub.name}」，同步至【样品管理】`);
      });
    };
    draw();
  }

  function openCreatorProfileDrawer(recordIdOrName) {
    const prof = store().getCreatorFullProfile(recordIdOrName);
    const r = prof.record;
    const st = prof.stats;
    let mask = document.getElementById('crmv3ProfileDrawerMask');
    if (!mask) {
      mask = document.createElement('div');
      mask.id = 'crmv3ProfileDrawerMask';
      mask.className = 'crmv3-drawer-mask';
      document.body.appendChild(mask);
      mask.addEventListener('click', e => { if (e.target === mask) mask.classList.remove('open'); });
    }
    const aiLines = (r.aiAnalysis || '').split('\n').filter(Boolean);
    mask.innerHTML = `
      <aside class="crmv3-drawer" role="dialog" aria-label="${esc(r.name)} 全息档案">
        <div class="crmv3-drawer-head">
          <div style="display:flex;align-items:center;gap:11px">
            <div class="crmv3-avatar">${esc((r.name || '达').slice(0, 1))}</div>
            <div>
              <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
                <strong style="font-size:16px;color:#111827">${esc(r.name)}</strong>
                <span class="crmi-tag crmi-t-brand">${esc(r.track || '泛好物')}</span>
                ${r.authorized === '是' ? '<span class="crmi-tag crmi-t-green">已授权</span>' : ''}
              </div>
              <div style="font-size:12px;color:#6B7280;margin-top:3px">
                日常对接：<b>${esc(r.sender || '未分配')}</b>
                ${r.profileUrl ? ` · <a href="${esc(r.profileUrl)}" target="_blank" rel="noopener" style="color:var(--ci-brand)">抖音主页 ↗</a>` : ''}
              </div>
            </div>
          </div>
          <button type="button" class="crmv3-icon-close" data-close-drawer>✕</button>
        </div>
        <div class="crmv3-drawer-body">
          <div class="crmv3-stat-strip">
            <div><span>合作次数</span><strong>${st.coopCount} 次</strong></div>
            <div><span>有效返链</span><strong>${st.validWorkCount} 篇</strong></div>
            <div><span>篇均互动</span><strong style="color:var(--ci-brand)">${fmt(st.avgInter)}</strong></div>
            <div><span>单篇最高</span><strong>${fmt(st.maxInter)}</strong></div>
          </div>
          ${window.CrmGoals.profile(r,prof.historyCollabs)}
          <div class="crmv3-dcard is-ai">
            <div class="crmv3-dcard-title">
              <span>✨ 小熊 AI 选品与复投诊断</span>
              <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-soft" data-drawer-ai>深度诊断</button>
            </div>
            ${aiLines.length
              ? `<div style="font-size:12.5px;color:#374151;line-height:1.75">${aiLines.map(l => `<div>${esc(l)}</div>`).join('')}</div>`
              : `<div style="font-size:12.5px;color:#9CA3AF">暂无存档，点击「深度诊断」立即生成。</div>`}
          </div>
          <div class="crmv3-dcard">
            <div class="crmv3-dcard-title"><span>📦 跨项目寄样与返链轨迹（${prof.historyCollabs.length}）</span></div>
            <div class="crmv3-timeline">
              ${prof.historyCollabs.map(c => {
                const cst = store().deriveRowStatus(c);
                const sub = store().getSubProjectById(c.subProjectId);
                return `
                  <div class="crmv3-tl-item">
                    <div class="crmv3-tl-top">
                      <strong>${esc(sub?.name || `${c.brand}项目`)}</strong>
                      <span class="crmi-tag ${toneBadgeClass(cst.tone)}">${esc(cst.label)}</span>
                    </div>
                    <div style="font-size:12px;color:#4B5563;margin-top:4px">${esc(c.sku)}（商务：${esc(c.sender)}）</div>
                    ${c.trackingNo ? `<div style="font-size:11.5px;color:#6B7280;margin-top:3px">${esc(c.carrier)} <code>${esc(c.trackingNo)}</code> ${c.signedAt ? `· ${esc(c.signedAt)} 签收` : '· 在途'}</div>` : ''}
                    ${c.workUrl ? `<div style="font-size:12px;margin-top:4px;display:flex;justify-content:space-between"><a href="${esc(c.workUrl)}" target="_blank" rel="noopener" style="color:var(--ci-brand)">查看返链 ↗</a><span>互动 <b>${fmt(c.totalInteractions)}</b></span></div>` : ''}
                  </div>
                `;
              }).join('') || '<div style="color:#9CA3AF;font-size:12.5px">暂无历史记录</div>'}
            </div>
          </div>
        </div>
        <div class="crmv3-drawer-foot">
          ${r.id ? `<button type="button" class="crmi-btn crmi-btn-primary" style="width:100%;justify-content:center" data-drawer-join="${esc(r.id)}">+ 加入子项目</button>` : ''}
        </div>
      </aside>
    `;
    mask.querySelector('[data-close-drawer]').addEventListener('click', () => mask.classList.remove('open'));
    mask.querySelector('[data-drawer-ai]')?.addEventListener('click', () => {
      mask.classList.remove('open');
      askBear(r.id || null, `请结合达人「${r.name}」的历史合作战绩（合作 ${st.coopCount} 次，篇均互动 ${st.avgInter}），分析他接下来适合推什么品？`);
    });
    mask.querySelector('[data-drawer-join]')?.addEventListener('click', e => {
      const cid = e.currentTarget.dataset.drawerJoin;
      mask.classList.remove('open');
      openBatchJoinCampaignModal([cid]);
    });
    mask.classList.add('open');
  }

  // ==================== 3. 策略与素材（授权视频池 + 爆款策略要素库） ====================
  function renderAssets(el) {
    if (!el || !store()) return;
    saveUiNav();
    const creators = bridge()?.getCreators() || [];
    const authWorks = creators.filter(r => r.workUrl && r.linkStatus !== 'invalid' && r.authorized === '是');
    const unAuthHigh = creators.filter(r => r.workUrl && r.linkStatus !== 'invalid' && r.authorized !== '是' && num(r.totalInteractions) >= 50);

    el.innerHTML = `
      <div class="crmi-head">
        <div><h1>策略与素材</h1></div>
        <div class="crmi-mini-tabs">
          <button type="button" class="${ui.assetMainTab === 'pool' ? 'active' : ''}" data-amtab="pool">授权视频扒取池 (${authWorks.length})</button>
          <button type="button" class="${ui.assetMainTab === 'strategy' ? 'active' : ''}" data-amtab="strategy">爆款策略要素库</button>
        </div>
      </div>
      <div id="crmv3AssetBody"></div>
    `;
    el.querySelectorAll('[data-amtab]').forEach(b => b.addEventListener('click', () => { ui.assetMainTab = b.dataset.amtab; renderAssets(el); }));
    const body = el.querySelector('#crmv3AssetBody');
    if (ui.assetMainTab === 'pool') renderAuthorizedPool(body, el, authWorks, unAuthHigh);
    else renderStrategyLibrary(body, el);
  }

  function renderAuthorizedPool(container, rootEl, authWorks, unAuthHigh) {
    const shown = authWorks.filter(r => ui.assetPoolFilter === 'todo' ? r.scraped !== '是' : (ui.assetPoolFilter === 'done' ? r.scraped === '是' : true));
    container.innerHTML = `
      <div class="crmi-card">
        <div class="crmi-card-head">
          <div>
            <div class="crmi-card-title">已授权可二创 / 投千川视频资产池</div>
            <div class="crmi-card-desc">自动承接【返链管理】中已标记「已授权」的返链作品，支持合规无水印扒取</div>
          </div>
          <div class="crmi-mini-tabs">
            <button type="button" class="${ui.assetPoolFilter === 'all' ? 'active' : ''}" data-apf="all">全部 (${authWorks.length})</button>
            <button type="button" class="${ui.assetPoolFilter === 'todo' ? 'active' : ''}" data-apf="todo">待扒取 (${authWorks.filter(x => x.scraped !== '是').length})</button>
            <button type="button" class="${ui.assetPoolFilter === 'done' ? 'active' : ''}" data-apf="done">已扒用 (${authWorks.filter(x => x.scraped === '是').length})</button>
          </div>
        </div>
        <div class="crmi-table-wrap">
          <table class="crmi-table">
            <thead>
              <tr><th>达人 / 赛道</th><th>合作单品</th><th style="text-align:center">作品总互动</th><th style="text-align:center">发布日期</th><th style="text-align:center">扒用状态</th><th style="text-align:center">操作</th></tr>
            </thead>
            <tbody>
              ${shown.map(r => `
                <tr>
                  <td><button type="button" class="crmv3-creator-link" data-crmv3-profile="${esc(r.id)}">${esc(r.name)}</button><div style="font-size:11px;color:#8B95A5">${esc(r.track || '泛好物')} · ${esc(r.sender)}</div></td>
                  <td>${esc((r.productName || '').split('\n')[0])}</td>
                  <td style="text-align:center"><b style="color:var(--ci-brand)">${fmt(r.totalInteractions)}</b></td>
                  <td style="text-align:center">${esc(r.publishedAt || r.date)}</td>
                  <td style="text-align:center">${r.scraped === '是' ? '<span class="crmi-tag crmi-t-green">✓ 已扒用</span>' : '<span class="crmi-tag crmi-t-amber">待扒取</span>'}</td>
                  <td style="text-align:center">
                    <div style="display:inline-flex;gap:6px">
                      <a href="${esc(r.workUrl)}" target="_blank" rel="noopener" class="crmi-btn crmi-btn-sm">看原片 ↗</a>
                      <button type="button" class="crmi-btn crmi-btn-sm ${r.scraped === '是' ? '' : 'crmi-btn-primary'}" data-do-scrape="${esc(r.id)}">${r.scraped === '是' ? '重新下载' : '无水印扒取'}</button>
                    </div>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="6" style="text-align:center;color:#9CA3AF;padding:28px">暂无已授权视频</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
      ${unAuthHigh.length ? `
        <div class="crmi-card" style="margin-top:14px">
          <div class="crmi-card-head"><div><div class="crmi-card-title">高互动未授权提醒（建议补签授权）</div></div></div>
          <div class="crmi-work-list">
            ${unAuthHigh.map(r => `
              <div class="crmi-work-item">
                <div class="crmi-work-main">
                  <div class="crmi-work-title"><strong>${esc(r.name)}</strong><span class="crmi-tag crmi-t-amber">高潜未授权</span><span class="crmi-owner-pill">${esc(r.sender)}</span></div>
                  <div class="crmi-work-sub">${esc((r.productName || '').split('\n')[0])} · 总互动 <b>${fmt(r.totalInteractions)}</b></div>
                </div>
                <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-soft" data-ask-auth="${esc(r.id)}" data-ask-name="${esc(r.name)}" data-ask-prod="${esc((r.productName || '').split('\n')[0])}">生成补签话术</button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;
    container.querySelectorAll('[data-apf]').forEach(b => b.addEventListener('click', () => { ui.assetPoolFilter = b.dataset.apf; renderAssets(rootEl); }));
    container.querySelectorAll('[data-do-scrape]').forEach(b => b.addEventListener('click', () => {
      store().markCreatorScraped(b.dataset.doScrape);
      renderAssets(rootEl);
      toast('已解析 1080P 无水印原片并同步标记「已扒用」');
    }));
    container.querySelectorAll('[data-ask-auth]').forEach(b => b.addEventListener('click', () => {
      askBear(b.dataset.askAuth, `达人「${b.dataset.askName}」发布的「${b.dataset.askProd}」表现优秀但尚未授权二创，请写一段高通过率补签授权话术`);
    }));
  }

  function renderStrategyLibrary(container, rootEl) {
    const strat = store().getStrategies();
    const brands = ['全部', '名创优品', '迪士尼', 'ASAP'];
    const shownCombos = ui.strategyBrand === '全部' ? strat.combos : strat.combos.filter(c => c.brand === ui.strategyBrand);
    const shownElements = ui.strategyBrand === '全部' ? strat.elements : strat.elements.filter(e => e.brand === ui.strategyBrand);
    const selCount = ui.selectedStrategyIds.size;

    container.innerHTML = `
      <div class="crmv3-brand-strip" style="margin-bottom:14px">
        ${brands.map(b => `<button type="button" class="crmv3-brand-chip ${ui.strategyBrand === b ? 'active' : ''}" data-sbrand="${esc(b)}" style="min-width:100px;padding:8px 14px"><strong>${esc(b)}</strong></button>`).join('')}
      </div>
      <div class="crmv3-combo-grid">
        ${shownCombos.map(c => `
          <div class="crmv3-combo-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <span class="crmi-tag crmi-t-brand">${esc(c.brand)} · 爆款公式</span>
              <span style="font-size:11.5px;color:#059669;font-weight:600">优质率 ${esc(c.hitRate)} · 均互动 ${fmt(c.avgInter)}</span>
            </div>
            <h4>${esc(c.title)}</h4>
            <div class="crmv3-combo-tags">${c.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>
            <div class="crmv3-combo-foot">
              <small>${esc(c.source)}</small>
              <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-soft" data-combo-gen="${esc(c.title)}" data-combo-tags="${esc(c.tags.join(' + '))}">✨ 生成脚本</button>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="crmi-card" style="margin-top:16px">
        <div class="crmi-card-head">
          <div><div class="crmi-card-title">品牌爆款策略要素资产库</div></div>
          <div style="display:flex;gap:8px">
            <button type="button" class="crmi-btn crmi-btn-sm" id="crmv3AddStrategyEl">+ 沉淀新要素</button>
            <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-primary" id="crmv3GenFromSelected" ${selCount ? '' : 'disabled'}>✨ 组合生成脚本${selCount ? ` (${selCount})` : ''}</button>
          </div>
        </div>
        <div class="crmi-table-wrap">
          <table class="crmi-table">
            <thead><tr><th style="width:48px;text-align:center">勾选</th><th>二级策略要素</th><th style="text-align:center">一级维度</th><th style="text-align:center">品牌</th><th>来源</th><th style="text-align:center">沉淀人</th></tr></thead>
            <tbody>
              ${shownElements.map(e => `
                <tr>
                  <td style="text-align:center"><input type="checkbox" data-sel-el="${esc(e.id)}" ${ui.selectedStrategyIds.has(e.id) ? 'checked' : ''} /></td>
                  <td><strong>${esc(e.lv2)}</strong></td>
                  <td style="text-align:center"><span class="crmi-tag crmi-t-amber">${esc(e.lv1)}</span></td>
                  <td style="text-align:center"><span class="crmi-tag crmi-t-brand">${esc(e.brand)}</span></td>
                  <td style="color:#4B5563">${esc(e.source)}</td>
                  <td style="text-align:center">${esc(e.author)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    container.querySelectorAll('[data-sbrand]').forEach(b => b.addEventListener('click', () => { ui.strategyBrand = b.dataset.sbrand; renderAssets(rootEl); }));
    container.querySelectorAll('[data-combo-gen]').forEach(b => b.addEventListener('click', () => askBear(null, `按爆款策略「${b.dataset.comboGen}」（${b.dataset.comboTags}）生成一条 30 秒抖音分镜脚本`)));
    container.querySelectorAll('[data-sel-el]').forEach(chk => chk.addEventListener('change', () => {
      if (chk.checked) ui.selectedStrategyIds.add(chk.dataset.selEl); else ui.selectedStrategyIds.delete(chk.dataset.selEl);
      renderAssets(rootEl);
    }));
    container.querySelector('#crmv3GenFromSelected')?.addEventListener('click', () => {
      const picked = shownElements.filter(e => ui.selectedStrategyIds.has(e.id)).map(e => `${e.lv1}：${e.lv2}`).join('；');
      askBear(null, `融合以下品牌策略要素（${picked}），生成达人拍摄脚本与 Brief`);
    });
    container.querySelector('#crmv3AddStrategyEl')?.addEventListener('click', () => {
      const { body, close } = openModalShell('沉淀品牌爆款策略要素', `
        <form id="crmv3AddElForm" class="crmv3-gift-form">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <label><span>所属品牌</span><input name="brand" value="名创优品" /></label>
            <label><span>一级维度</span><select name="lv1"><option value="黄金前3秒钩子">黄金前3秒钩子</option><option value="核心卖点可视化">核心卖点可视化</option><option value="后链路搜索承接">后链路搜索承接</option><option value="带货转化钩子">带货转化钩子</option></select></label>
          </div>
          <label><span>二级策略要素 *</span><input name="lv2" required placeholder="例如：闺蜜盲猜价格反差开场" /></label>
          <label><span>要素来源</span><input name="source" value="高赞返链视频拆解" /></label>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
            <button type="button" class="crmi-btn" data-cancel>取消</button>
            <button type="submit" class="crmi-btn crmi-btn-primary">保存入库</button>
          </div>
        </form>
      `, 450);
      body.querySelector('[data-cancel]').addEventListener('click', close);
      body.querySelector('#crmv3AddElForm').addEventListener('submit', e => {
        e.preventDefault();
        store().addStrategyElement(Object.fromEntries(new FormData(e.target).entries()));
        close();
        renderAssets(rootEl);
        toast('新爆款策略要素已入库');
      });
    });
  }

  document.addEventListener('click', e => {
    const profBtn = e.target.closest('[data-crmv3-profile]');
    if (profBtn) { e.preventDefault(); openCreatorProfileDrawer(profBtn.dataset.crmv3Profile); return; }
    const joinBtn = e.target.closest('[data-crmv3-join-project]');
    if (joinBtn && !joinBtn.disabled) {
      const ids = bridge()?.getSelectedIds() || [];
      if (!ids.length) { toast('请先勾选要加入子项目的达人'); return; }
      openBatchJoinCampaignModal(ids);
    }
  });

  window.__crmV3 = {
    openModalShell,
    openShuttleCreatorPicker,
    renderCampaigns,
    renderAssets,
    openCreatorProfileDrawer,
    openBatchJoinCampaignModal
  };
})();
