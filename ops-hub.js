/* 抖音电商「运营中台」独立视图与事件委托控制器 */
(() => {
  'use strict';

  const Seed = window.OpsHubSeed;
  const StoreLib = window.OpsHubStore;
  if (!Seed || !StoreLib) return;

  const esc = StoreLib.escapeHtml;
  const store = window.__opsHubStore || (window.__opsHubStore = StoreLib.createStore());

  const INSPECTION_TYPES = {
    all: '全部问题节点',
    low_discount: '低 6 折订单巡查',
    listing: '上架巡检',
    promo: '活动巡检',
    qianchuan: '千川巡检',
    competitor: '竞店价格巡检'
  };

  const RESOLUTION_LABELS = {
    resolved: '已解决',
    false_positive: '误报忽略',
    watching: '持续观察'
  };

  const MODULES = [
    {
      id: 'datacenter',
      label: '数据中心（品类线）',
      icon: '<path d="M4 19h16M7 16V9m5 7V5m5 11v-4"/>'
    },
    {
      id: 'inspection',
      label: '每日巡店',
      icon: '<path d="M9 11l3 3L20 6"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>'
    },
    {
      id: 'search',
      label: '操作自动化',
      icon: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>'
    },
    {
      id: 'reviews',
      label: '评价分析工作台',
      icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
    }
  ];

  // 本地瞬态 UI 状态（无需持久化）
  const ui = {
    autoTab: 'search', // 'search' | 'upload'
    searchProductId: 'prod-pig',
    titleDraft: '',
    selectedMaterials: new Set(['mat-02', 'mat-03']),
    selectedAccounts: new Set(['qc-008', 'qc-015']),
    namingTemplate: '{品类}_{单品}_{卖点}_{日期}',
    reviewTab: 'bad_reviews', // 'bad_reviews' | 'video_comments'
    reviewProductId: 'prod-pig',
    reviewReasonFilter: 'all',
    selectedVideoId: 'vid-01',
    confirmItemId: null
  };

  let navEl = null;
  let footerEl = null;
  let rootEl = null;
  let modalEl = null;
  let toastEl = null;
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'ops-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.append(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2600);
  }

  function shopNameById(shopId) {
    return Seed.SHOPS.find((s) => s.id === shopId)?.name || '未知店铺';
  }

  function svgIcon(path) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  function mountShell() {
    const sidebar = document.querySelector('.sidebar');
    const main = document.querySelector('.main');
    if (!sidebar || !main) return false;

    if (!document.querySelector('.ops-nav')) {
      navEl = document.createElement('nav');
      navEl.className = 'ops-nav';
      navEl.setAttribute('aria-label', '运营中台导航');
      const crmNav = sidebar.querySelector('.crm-nav');
      if (crmNav) crmNav.after(navEl);
      else sidebar.append(navEl);
    } else {
      navEl = document.querySelector('.ops-nav');
    }

    if (!document.querySelector('.ops-sidebar-footer')) {
      footerEl = document.createElement('div');
      footerEl.className = 'ops-sidebar-footer';
      footerEl.innerHTML =
        '<strong>运营风控闭环中</strong><br>支持多店铺（自营+品牌方代运营）实时巡检、费比止损与飞书群强触达。';
      sidebar.append(footerEl);
    } else {
      footerEl = document.querySelector('.ops-sidebar-footer');
    }

    if (!document.getElementById('ops-hub')) {
      rootEl = document.createElement('section');
      rootEl.id = 'ops-hub';
      rootEl.className = 'ops-hub';
      rootEl.setAttribute('aria-label', '运营中台');
      const crmPage = document.getElementById('crm-preview');
      if (crmPage) crmPage.after(rootEl);
      else main.append(rootEl);
    } else {
      rootEl = document.getElementById('ops-hub');
    }

    if (!document.getElementById('opsHubDialog')) {
      modalEl = document.createElement('dialog');
      modalEl.id = 'opsHubDialog';
      modalEl.className = 'ops-dialog';
      document.body.append(modalEl);
    } else {
      modalEl = document.getElementById('opsHubDialog');
    }

    return true;
  }

  function renderNav() {
    if (!navEl) return;
    const state = store.getState();
    const products = store.getFilteredProducts();
    const plans = store.getFilteredPlans();
    const inspections = store.getFilteredInspections();

    const overFeeCount = products.filter((p) => {
      const m = StoreLib.getProductRangeMetrics(p, state.filters.range);
      return StoreLib.evaluateFeeStatus(StoreLib.calcFeeRatio(m.spend, m.gmv), p.targetFeeRatio) === 'over';
    }).length;
    const losingCount = StoreLib.evaluateLosingPlans(plans, state.losingRule).length;
    const dcAlertCount = overFeeCount + losingCount;
    const inspPending = StoreLib.computeInspectionStats(inspections).pending;

    navEl.innerHTML = MODULES.map((m) => {
      let badge = '';
      if (m.id === 'datacenter' && dcAlertCount > 0) {
        badge = `<span class="ops-nav-badge">${dcAlertCount}</span>`;
      } else if (m.id === 'inspection') {
        badge = `<span class="ops-nav-badge ${inspPending === 0 ? 'is-ok' : ''}">${inspPending === 0 ? '已清' : inspPending}</span>`;
      }
      return `<button type="button" class="ops-nav-btn ${state.activeModule === m.id ? 'active' : ''}" data-ops-mod="${m.id}">
        ${svgIcon(m.icon)}
        <span class="ops-nav-label">${esc(m.label)}</span>
        ${badge}
      </button>`;
    }).join('');
  }

  function renderFilterBar(state) {
    const { shopId, category, range } = state.filters;
    return `
      <div class="ops-filter-bar">
        <div class="ops-filter-group">
          <select class="ops-select" data-ops-filter="shopId" aria-label="切换店铺">
            <option value="all" ${shopId === 'all' ? 'selected' : ''}>全部店铺（自营 + 品牌方代运营）</option>
            ${Seed.SHOPS.map(
              (s) =>
                `<option value="${esc(s.id)}" ${shopId === s.id ? 'selected' : ''}>${esc(s.name)}（${esc(s.type)}）</option>`
            ).join('')}
          </select>
          <div class="ops-chip-row" role="group" aria-label="品类筛选">
            <button type="button" class="ops-chip ${category === 'all' ? 'active' : ''}" data-ops-cat="all">全部品类</button>
            ${Seed.CATEGORIES.map(
              (c) => `<button type="button" class="ops-chip ${category === c ? 'active' : ''}" data-ops-cat="${esc(c)}">${esc(c)}</button>`
            ).join('')}
          </div>
        </div>
        <div class="ops-filter-group">
          <div class="ops-segmented" role="group" aria-label="日期范围">
            ${[
              ['today', '今日实时'],
              ['yesterday', '昨日'],
              ['7d', '近 7 天']
            ]
              .map(
                ([k, label]) =>
                  `<button type="button" class="${range === k ? 'active' : ''}" data-ops-range="${k}">${label}</button>`
              )
              .join('')}
          </div>
          <button type="button" class="ops-btn" data-ops-open-push-log>群推送记录 (${state.pushLogs.length})</button>
          <button type="button" class="ops-btn" data-ops-reset>重置演示</button>
        </div>
      </div>
    `;
  }

  /* ==================== 模块 1：数据中心（品类线） ==================== */
  function renderDataCenter(state) {
    const products = store.getFilteredProducts();
    const plans = store.getFilteredPlans();
    const range = state.filters.range;
    const catSummary = StoreLib.computeCategorySummary(products, range);
    const losingPlans = StoreLib.evaluateLosingPlans(plans, state.losingRule);

    let totalGmv = 0;
    let totalSpend = 0;
    let overFeeCount = 0;
    for (const p of products) {
      const m = StoreLib.getProductRangeMetrics(p, range);
      totalGmv += m.gmv;
      totalSpend += m.spend;
      if (StoreLib.evaluateFeeStatus(StoreLib.calcFeeRatio(m.spend, m.gmv), p.targetFeeRatio) === 'over') {
        overFeeCount += 1;
      }
    }
    const overallRatio = StoreLib.calcFeeRatio(totalSpend, totalGmv);
    const overallRoi = StoreLib.calcRoi(totalGmv, totalSpend);
    const totalAlerts = overFeeCount + losingPlans.filter((p) => !p.handled).length;

    return `
      <div class="ops-kpi-grid">
        <div class="ops-kpi">
          <div class="ops-kpi-label">品类线总 GMV</div>
          <div class="ops-kpi-val">${esc(StoreLib.formatMoney(totalGmv))}</div>
          <div class="ops-kpi-foot">覆盖 ${products.length} 个重点单品 · 综合 ROI ${overallRoi}</div>
        </div>
        <div class="ops-kpi">
          <div class="ops-kpi-label">总推广消耗（千川）</div>
          <div class="ops-kpi-val">${esc(StoreLib.formatMoney(totalSpend))}</div>
          <div class="ops-kpi-foot">已对接 ${plans.length} 条在投计划</div>
        </div>
        <div class="ops-kpi">
          <div class="ops-kpi-label">整体推广费比（消耗 / GMV）</div>
          <div class="ops-kpi-val ${overallRatio > 26 ? 'is-danger' : 'is-good'}">${overallRatio}%</div>
          <div class="ops-kpi-foot">${overFeeCount > 0 ? `${overFeeCount} 个重点单品超费比红线` : '所有重点品费比健康'}</div>
        </div>
        <div class="ops-kpi">
          <div class="ops-kpi-label">待止损风控告警</div>
          <div class="ops-kpi-val ${totalAlerts > 0 ? 'is-danger' : 'is-good'}">${totalAlerts}</div>
          <div class="ops-kpi-foot">费比超标 ${overFeeCount} 项 · 亏损计划 ${losingPlans.filter((p) => !p.handled).length} 条</div>
        </div>
      </div>

      <section class="ops-card">
        <div class="ops-card-head">
          <div>
            <h2 class="ops-card-title">品类线经营总览</h2>
            <p class="ops-card-sub">点击任意品类行可快速下钻过滤下方重点单品与亏损计划</p>
          </div>
          ${state.filters.category !== 'all' ? '<button type="button" class="ops-btn ops-btn-sm" data-ops-cat="all">返回全部品类</button>' : ''}
        </div>
        ${
          catSummary.length
            ? `<div class="ops-table-wrap"><table class="ops-table">
                <thead><tr>
                  <th>品类线</th><th>重点 SKU 数</th><th>GMV</th><th>推广消耗</th><th>综合 ROI</th><th>实际费比 / 红线</th><th>费比超标品</th><th>健康状态</th>
                </tr></thead>
                <tbody>
                  ${catSummary
                    .map((c) => {
                      const tag =
                        c.status === 'over'
                          ? '<span class="ops-tag ops-tag-danger">费比超标</span>'
                          : c.status === 'warn'
                          ? '<span class="ops-tag ops-tag-warn">临近红线</span>'
                          : '<span class="ops-tag ops-tag-ok">健康</span>';
                      return `<tr class="is-clickable" data-ops-cat="${esc(c.category)}">
                        <td><strong>${esc(c.category)}</strong></td>
                        <td>${c.skuCount} 款</td>
                        <td><strong>${esc(StoreLib.formatMoney(c.gmv))}</strong></td>
                        <td>${esc(StoreLib.formatMoney(c.spend))}</td>
                        <td>${c.roi}</td>
                        <td><strong>${c.feeRatio}%</strong> / ${c.avgTarget}%</td>
                        <td>${c.overCount > 0 ? `<span class="ops-tag ops-tag-danger">${c.overCount} 款超标</span>` : '0'}</td>
                        <td>${tag}</td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table></div>`
            : '<div class="ops-empty">当前筛选条件下暂无品类数据</div>'
        }
      </section>

      <section class="ops-card">
        <div class="ops-card-head">
          <div>
            <h2 class="ops-card-title">重点单品推广费比监控提醒</h2>
            <p class="ops-card-sub">支持按单品自定义目标费比红线（%），超标即时标红并一键推送飞书/企微群</p>
          </div>
        </div>
        ${
          products.length
            ? `<div class="ops-table-wrap"><table class="ops-table">
                <thead><tr>
                  <th>重点单品 / 所属店铺</th><th>品类</th><th>GMV</th><th>推广费</th><th>实际费比</th><th>目标红线 (%)</th><th>状态</th><th>联动操作</th>
                </tr></thead>
                <tbody>
                  ${products
                    .map((p) => {
                      const m = StoreLib.getProductRangeMetrics(p, range);
                      const ratio = StoreLib.calcFeeRatio(m.spend, m.gmv);
                      const st = StoreLib.evaluateFeeStatus(ratio, p.targetFeeRatio);
                      const badge =
                        st === 'over'
                          ? `<span class="ops-tag ops-tag-danger">超标 +${StoreLib.round(ratio - p.targetFeeRatio, 1)}%</span>`
                          : st === 'warn'
                          ? '<span class="ops-tag ops-tag-warn">临近预警</span>'
                          : '<span class="ops-tag ops-tag-ok">正常</span>';
                      return `<tr>
                        <td>
                          <strong>${esc(p.name)}</strong>
                          <div style="font-size:11.5px;color:#667085">${esc(shopNameById(p.shopId))} · ${esc(p.skuCode)}</div>
                        </td>
                        <td><span class="ops-tag ops-tag-neutral">${esc(p.category)}</span></td>
                        <td>${esc(StoreLib.formatMoney(m.gmv))}</td>
                        <td>${esc(StoreLib.formatMoney(m.spend))}</td>
                        <td><strong style="color:${st === 'over' ? '#dc2626' : '#101828'}">${ratio}%</strong></td>
                        <td>
                          <input type="number" class="ops-num-input" min="5" max="80" step="0.5" value="${p.targetFeeRatio}" data-ops-fee-target="${esc(p.id)}" aria-label="${esc(p.name)}目标费比红线" /> %
                        </td>
                        <td>${badge}</td>
                        <td>
                          <button type="button" class="ops-btn ops-btn-sm ${st === 'over' ? 'ops-btn-danger' : ''}" data-ops-push-fee="${esc(p.id)}">推群提醒</button>
                          ${st === 'over' ? `<button type="button" class="ops-btn ops-btn-sm" data-ops-to-insp="${esc(p.id)}">转巡店待办</button>` : ''}
                        </td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table></div>`
            : '<div class="ops-empty">当前筛选下无重点单品</div>'
        }
      </section>

      <section class="ops-card">
        <div class="ops-card-head">
          <div>
            <h2 class="ops-card-title">亏损计划监控（千川实时止损）</h2>
            <p class="ops-card-sub">自动筛出「消耗 ≥ 门槛 且 实时 ROI &lt; 保本 ROI × 系数」的亏损计划</p>
          </div>
          <div class="ops-filter-group">
            <label style="font-size:12px;color:#475467">最小消耗 ¥
              <input type="number" class="ops-num-input" min="0" max="100000" step="100" value="${state.losingRule.minSpend}" data-ops-rule="minSpend" />
            </label>
            <label style="font-size:12px;color:#475467">保本系数
              <input type="number" class="ops-num-input" min="0.5" max="2" step="0.1" value="${state.losingRule.roiBuffer}" data-ops-rule="roiBuffer" />
            </label>
          </div>
        </div>
        ${
          losingPlans.length
            ? `<div class="ops-table-wrap"><table class="ops-table">
                <thead><tr>
                  <th>千川计划 / 所属账户</th><th>品类</th><th>消耗</th><th>成交 GMV</th><th>实时 ROI / 保本线</th><th>估算亏损</th><th>诊断原因</th><th>止损动作</th>
                </tr></thead>
                <tbody>
                  ${losingPlans
                    .map(
                      (pl) => `<tr>
                        <td>
                          <strong>${esc(pl.planName)}</strong>
                          <div style="font-size:11.5px;color:#667085">${esc(pl.accountName)}</div>
                        </td>
                        <td><span class="ops-tag ops-tag-neutral">${esc(pl.category)}</span></td>
                        <td>¥${pl.spend.toLocaleString('zh-CN')}</td>
                        <td>¥${pl.gmv.toLocaleString('zh-CN')}</td>
                        <td><strong style="color:#dc2626">${pl.roi}</strong> / ${pl.thresholdRoi}</td>
                        <td><span class="ops-tag ops-tag-danger">-¥${pl.estLoss.toLocaleString('zh-CN')}</span></td>
                        <td style="max-width:220px;font-size:12px;color:#475467">${esc(pl.issueNote)}</td>
                        <td>
                          <button type="button" class="ops-btn ops-btn-sm ${pl.handled ? '' : 'ops-btn-danger'}" data-ops-toggle-plan="${esc(pl.id)}">
                            ${pl.handled ? '已暂停止损（恢复）' : '一键暂停止损'}
                          </button>
                        </td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table></div>`
            : '<div class="ops-empty">太棒了！当前阈值下暂无触发亏损的千川计划。</div>'
        }
      </section>
    `;
  }

  /* ==================== 模块 2：每日巡店 ==================== */
  function renderInspection(state) {
    const allFiltered = store.getFilteredInspections();
    const stats = StoreLib.computeInspectionStats(allFiltered);
    const activeTab = state.activeInspectionTab || 'all';
    const visibleItems =
      activeTab === 'all' ? allFiltered : allFiltered.filter((i) => i.type === activeTab);

    return `
      <div class="ops-progress-banner">
        <div>
          <div style="font-size:15px;font-weight:800;color:#1e1b4b">今日自动巡店闭环进度（最近扫描：今日 09:30）</div>
          <div style="font-size:12.5px;color:#4338ca;margin-top:4px">
            共发现 <strong>${stats.total}</strong> 项异常 · 高危待处理 <strong style="color:#dc2626">${stats.highRiskPending}</strong> 项 · 已确认闭环 <strong style="color:#15803d">${stats.confirmed}</strong> 项（闭环率 <strong>${stats.closeRate}%</strong>）
          </div>
          <div class="ops-progress-track"><div class="ops-progress-fill" style="width:${stats.closeRate}%"></div></div>
        </div>
        <div class="ops-filter-group">
          <button type="button" class="ops-btn ops-btn-primary" data-ops-daily-report>生成今日巡店闭环日报</button>
        </div>
      </div>

      <section class="ops-card">
        <div class="ops-tabs" role="tablist" aria-label="巡店子项">
          ${Object.entries(INSPECTION_TYPES)
            .map(([key, label]) => {
              const cnt = key === 'all' ? stats.pending : stats.byType[key]?.pending || 0;
              return `<button type="button" class="ops-tab ${activeTab === key ? 'active' : ''}" data-ops-insp-tab="${key}">
                <span>${esc(label)}</span>
                ${cnt > 0 ? `<span class="ops-tab-count">${cnt}</span>` : ''}
              </button>`;
            })
            .join('')}
        </div>

        ${
          visibleItems.length
            ? `<div class="ops-issue-list">
                ${visibleItems
                  .map((item) => {
                    const isConfirmed = item.status === 'confirmed';
                    const typeName = INSPECTION_TYPES[item.type] || item.type;
                    const sevTag =
                      item.severity === 'high'
                        ? '<span class="ops-tag ops-tag-danger">高危</span>'
                        : '<span class="ops-tag ops-tag-warn">中危</span>';
                    return `<article class="ops-issue-item ${item.severity === 'medium' ? 'is-medium' : ''} ${isConfirmed ? 'is-confirmed' : ''}">
                      <div class="ops-issue-main">
                        <div class="ops-issue-meta">
                          ${sevTag}
                          <span class="ops-tag ops-tag-info">${esc(typeName)}</span>
                          <span class="ops-tag ops-tag-neutral">${esc(item.category)}</span>
                          <span>${esc(shopNameById(item.shopId))}</span>
                          <span>· 责任人：${esc(item.owner)}</span>
                          <span>· 发现于 ${esc(item.detectedAt)}</span>
                        </div>
                        <h3 class="ops-issue-title">${esc(item.title)}</h3>
                        <p class="ops-issue-desc">${esc(item.detail)}</p>
                        ${
                          isConfirmed
                            ? `<div class="ops-issue-audit">
                                <strong>[${esc(RESOLUTION_LABELS[item.resolution] || '已确认')}]</strong>
                                ${esc(item.note)} — 由 <strong>${esc(item.confirmedBy)}</strong> 于 ${esc(item.confirmedAt)} 确认闭环
                              </div>`
                            : ''
                        }
                      </div>
                      <div class="ops-issue-actions">
                        <span class="ops-tag ${isConfirmed ? 'ops-tag-ok' : 'ops-tag-danger'}">${esc(item.metric)}</span>
                        ${
                          isConfirmed
                            ? `<button type="button" class="ops-btn ops-btn-sm" data-ops-reopen="${esc(item.id)}">重新打开</button>`
                            : `<button type="button" class="ops-btn ops-btn-sm ops-btn-primary" data-ops-confirm-open="${esc(item.id)}">确认问题节点</button>
                               <button type="button" class="ops-btn ops-btn-sm" data-ops-push-issue="${esc(item.id)}">推群催办</button>`
                        }
                      </div>
                    </article>`;
                  })
                  .join('')}
              </div>`
            : '<div class="ops-empty">当前巡检项下暂无异常记录</div>'
        }
      </section>
    `;
  }

  /* ==================== 模块 3：操作自动化（搜索与看后搜 + 素材批量上传） ==================== */
  function renderUploadSubPanel(state) {
    const library = state.promoIntel.uploadLibrary || [];
    const accounts = state.promoIntel.qianchuanAccounts || [];
    const queue = state.uploadQueue || [];
    const sampleMat = library.find((m) => ui.selectedMaterials.has(m.id)) || library[0];
    const previewName = sampleMat ? StoreLib.buildUploadFileName(ui.namingTemplate, sampleMat) : '请先选择素材';

    return `
      <div class="ops-split">
        <section class="ops-card" style="margin-bottom:0">
          <div class="ops-card-head">
            <div>
              <h2 class="ops-card-title">1. 选择成片素材（已选 ${ui.selectedMaterials.size} 条）</h2>
              <p class="ops-card-sub">自动按命名规则重命名，一键批量推送到多个巨量千川账户素材库</p>
            </div>
          </div>
          <div class="ops-kw-list">
            ${library
              .map((m) => {
                const checked = ui.selectedMaterials.has(m.id);
                return `<label class="ops-kw-row ${checked ? 'is-selected' : ''}" style="cursor:pointer">
                  <div style="display:flex;gap:10px;align-items:flex-start">
                    <input type="checkbox" ${checked ? 'checked' : ''} data-ops-mat-check="${esc(m.id)}" style="margin-top:3px" />
                    <div>
                      <div style="font-weight:700;font-size:13.5px">${esc(m.productName)} · ${esc(m.sellingPoint)}</div>
                      <div style="font-size:12px;color:#667085;margin-top:3px">
                        <span class="ops-tag ops-tag-neutral">${esc(m.category)}</span>
                        ${esc(m.duration)} · ${esc(m.resolution)} · ${m.sizeMb}MB · 来源：${esc(m.source)}
                      </div>
                      ${
                        m.uploadedAccounts.length
                          ? `<div style="font-size:11.5px;color:#15803d;margin-top:4px">已上传户：${esc(m.uploadedAccounts.join('、'))}</div>`
                          : '<div style="font-size:11.5px;color:#98a2b3;margin-top:4px">尚未推送到任何千川账户</div>'
                      }
                    </div>
                  </div>
                </label>`;
              })
              .join('')}
          </div>

          <div style="margin-top:16px;padding-top:14px;border-top:1px solid #eef2f6">
            <div class="ops-field">
              <label>2. 自动命名规则模板（支持 {品类} {单品} {卖点} {日期}）</label>
              <input type="text" class="ops-input" style="width:100%" value="${esc(ui.namingTemplate)}" data-ops-naming-tpl />
              <div class="promo-rename-preview" data-ops-rename-preview>命名预览：${esc(previewName)}</div>
            </div>
            <div class="ops-field">
              <label>3. 勾选目标巨量千川账户（已选 ${ui.selectedAccounts.size} 个）</label>
              <div class="ops-chip-row">
                ${accounts
                  .map((a) => {
                    const on = ui.selectedAccounts.has(a.id);
                    return `<button type="button" class="ops-chip ${on ? 'active' : ''}" data-ops-acc-toggle="${esc(a.id)}">${esc(a.name)}</button>`;
                  })
                  .join('')}
              </div>
            </div>
            <button type="button" class="ops-btn ops-btn-primary" style="width:100%;padding:10px" data-ops-run-upload>
              一键批量上传至千川素材库（预计生成 ${ui.selectedMaterials.size * ui.selectedAccounts.size} 条任务）
            </button>
          </div>
        </section>

        <section class="ops-card" style="margin-bottom:0">
          <div class="ops-card-head">
            <div>
              <h2 class="ops-card-title">自动上传队列与回执日志（${queue.length}）</h2>
              <p class="ops-card-sub">对接巨量千川素材上传 API，自动去重并写入投放映射</p>
            </div>
          </div>
          ${
            queue.length
              ? `<div class="ops-kw-list" style="max-height:460px;overflow-y:auto">
                  ${queue
                    .map(
                      (q) => `<div class="ops-kw-row" style="flex-direction:column;align-items:stretch">
                        <div style="display:flex;justify-content:space-between;gap:8px;font-size:12px">
                          <span class="ops-tag ops-tag-ok">上传成功</span>
                          <span style="color:#667085">${esc(q.at)}</span>
                        </div>
                        <div style="font-size:12.5px;font-weight:700;margin-top:4px;word-break:break-all">${esc(q.fileName)}</div>
                        <div style="font-size:11.5px;color:#475467;margin-top:2px">目标户：${esc(q.accountName)}</div>
                      </div>`
                    )
                    .join('')}
                </div>`
              : '<div class="ops-empty">暂无上传任务，在左侧选择成片与千川账户后点击一键批量上传即可体验。</div>'
          }
        </section>
      </div>
    `;
  }

  function renderSearchAutomation(state) {
    const tabsBar = `
      <div class="ops-tabs" role="tablist" aria-label="操作自动化子功能">
        <button type="button" class="ops-tab ${ui.autoTab === 'search' ? 'active' : ''}" data-ops-auto-tab="search">看后搜匹配 &amp; 搜索词标题优化</button>
        <button type="button" class="ops-tab ${ui.autoTab === 'upload' ? 'active' : ''}" data-ops-auto-tab="upload">素材上传自动化（批量推千川）</button>
      </div>
    `;
    if (ui.autoTab === 'upload') {
      return tabsBar + renderUploadSubPanel(state);
    }

    const products = store.getFilteredProducts();
    const activeProd =
      products.find((p) => p.id === ui.searchProductId) ||
      products[0] ||
      state.focusProducts[0];
    if (!activeProd) return tabsBar + '<div class="ops-empty">暂无可优化商品</div>';
    ui.searchProductId = activeProd.id;

    const watchWords = state.watchSearchConfig[activeProd.id] || state.watchSearchConfig['prod-pig'] || [];
    const searchKws = Seed.SEARCH_KEYWORDS_BY_PRODUCT[activeProd.id] || Seed.SEARCH_KEYWORDS_BY_PRODUCT['prod-pig'] || [];
    const draft = ui.titleDraft || activeProd.currentTitle;
    const compliance = StoreLib.checkTitleCompliance(draft, Seed.FORBIDDEN_WORDS);
    const candidates = StoreLib.generateOptimizedTitles(activeProd, searchKws, Seed.FORBIDDEN_WORDS);
    const history = state.titleHistory.filter((h) => h.productId === activeProd.id).slice(0, 4);

    return tabsBar + `
      <div class="ops-card" style="padding:14px 18px">
        <div class="ops-card-head" style="margin-bottom:0">
          <div class="ops-filter-group">
            <strong style="font-size:13.5px">当前优化重点品：</strong>
            <select class="ops-select" data-ops-search-prod aria-label="选择重点商品">
              ${(products.length ? products : state.focusProducts)
                .map(
                  (p) =>
                    `<option value="${esc(p.id)}" ${p.id === activeProd.id ? 'selected' : ''}>${esc(p.name)}（${esc(p.category)}）</option>`
                )
                .join('')}
            </select>
            <span class="ops-tag ops-tag-info">核心卖点：${esc((activeProd.sellingPoints || []).join(' / '))}</span>
          </div>
        </div>
      </div>

      <div class="ops-split">
        <section class="ops-card">
          <div class="ops-card-head">
            <div>
              <h2 class="ops-card-title">看后搜关键词自动匹配（小蓝词防截流）</h2>
              <p class="ops-card-sub">结合商品卖点与抖音搜索热词自动匹配，防竞品截胡视频看后搜自然流量</p>
            </div>
            <button type="button" class="ops-btn ops-btn-sm ops-btn-primary" data-ops-sync-watch="${esc(activeProd.id)}">同步选中词 (${watchWords.filter((w) => w.selected).length})</button>
          </div>
          <div class="ops-kw-list">
            ${watchWords
              .map(
                (w) => `<label class="ops-kw-row ${w.selected ? 'is-selected' : ''}" style="cursor:pointer">
                  <div style="display:flex;gap:10px;align-items:flex-start">
                    <input type="checkbox" ${w.selected ? 'checked' : ''} data-ops-watch-toggle="${esc(w.word)}" style="margin-top:3px" />
                    <div>
                      <div style="font-weight:700;font-size:13.5px;color:#1e1b4b">🔍 ${esc(w.word)}</div>
                      <div style="font-size:12px;color:#475467;margin-top:3px">${esc(w.reason)}</div>
                    </div>
                  </div>
                  <span class="ops-tag ops-tag-info">热度 ${w.heat}</span>
                </label>`
              )
              .join('')}
          </div>
          <div style="margin-top:12px;padding:10px 12px;border-radius:8px;background:#f8faff;font-size:12px;color:#475467">
            <strong>执行说明：</strong>选中的看后搜词将同步到视频评论区首评置顶引导 &amp; 千川搜索承接计划词库，避免人工逐条配置漏词。
          </div>
        </section>

        <section class="ops-card">
          <div class="ops-card-head">
            <div>
              <h2 class="ops-card-title">搜索词标题优化（人工审核闸门 + 违禁词拦截）</h2>
              <p class="ops-card-sub">实时检测抖店 60 字符上限与极限/违禁词，确认后安全更新商品标题</p>
            </div>
          </div>

          <div class="ops-field">
            <label>当前商品标题编辑框（${compliance.charLen} / 60 字符）</label>
            <div style="display:flex;gap:8px">
              <input type="text" class="ops-input" style="flex:1" value="${esc(draft)}" data-ops-title-input aria-label="商品标题编辑框" />
              <button type="button" class="ops-btn ops-btn-primary" data-ops-apply-title="${esc(activeProd.id)}">确认更新标题</button>
            </div>
            <div class="ops-compliance-box ${compliance.ok ? 'is-ok' : 'is-err'}">
              ${compliance.ok ? '✅ 合规校验通过：长度符合抖店规范，未命中极限/违禁词。' : '⚠️ ' + esc(compliance.issues.join('；'))}
            </div>
          </div>

          <div class="ops-field">
            <label>高转化 / 蓝海搜索词（点击插入标题）：</label>
            <div class="ops-chip-row">
              ${searchKws
                .map(
                  (k) => `<button type="button" class="ops-chip" data-ops-insert-kw="${esc(k.word)}">
                    + ${esc(k.word)}（转化 ${k.conversionRate}% · ${k.type === 'blue_ocean' ? '蓝海' : '热词'}）
                  </button>`
                )
                .join('')}
            </div>
          </div>

          <div class="ops-field">
            <label>AI 生成 3 版合规候选标题（点击「填入」预览后确认）：</label>
            ${candidates
              .map(
                (c, idx) => `<div class="ops-candidate-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <span class="ops-tag ops-tag-info">${esc(c.strategy)}</span>
                    <span style="font-size:11.5px;color:#667085">${c.compliance.charLen}/60 字符 · ${c.compliance.ok ? '合规' : '待调整'}</span>
                  </div>
                  <div class="ops-candidate-title">${esc(c.title)}</div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <span style="font-size:12px;color:#667085">${esc(c.desc)}</span>
                    <button type="button" class="ops-btn ops-btn-sm" data-ops-pick-candidate="${idx}">填入预览</button>
                  </div>
                </div>`
              )
              .join('')}
          </div>

          ${
            history.length
              ? `<div style="margin-top:10px;font-size:12px;color:#667085">
                  <strong>最近更新留痕：</strong>
                  ${history
                    .map((h) => `<div style="margin-top:4px">• ${esc(h.at)} ${esc(h.operator)} 更新为「${esc(h.newTitle)}」</div>`)
                    .join('')}
                </div>`
              : ''
          }
        </section>
      </div>
    `;
  }

  /* ==================== 模块 4：评价分析工作台 ==================== */
  function renderReviewsWorkbench(state) {
    return `
      <div class="ops-tabs" role="tablist" aria-label="评价分析子工作台">
        <button type="button" class="ops-tab ${ui.reviewTab === 'bad_reviews' ? 'active' : ''}" data-ops-review-tab="bad_reviews">重点品差评分析</button>
        <button type="button" class="ops-tab ${ui.reviewTab === 'video_comments' ? 'active' : ''}" data-ops-review-tab="video_comments">视频评论讨论总结（@豆包模式）</button>
      </div>
      ${ui.reviewTab === 'bad_reviews' ? renderBadReviewsPanel(state) : renderVideoCommentsPanel(state)}
    `;
  }

  function renderBadReviewsPanel(state) {
    const productsWithReviews = state.focusProducts.filter((p) => Boolean(Seed.PRODUCT_REVIEWS[p.id]));
    const activeProd =
      productsWithReviews.find((p) => p.id === ui.reviewProductId) || productsWithReviews[0];
    if (!activeProd) return '<div class="ops-empty">暂无差评样本</div>';
    ui.reviewProductId = activeProd.id;

    const revBundle = Seed.PRODUCT_REVIEWS[activeProd.id];
    const summary = StoreLib.summarizeReviews(revBundle.items);
    const filteredReviews =
      ui.reviewReasonFilter === 'all'
        ? revBundle.items
        : revBundle.items.filter((r) => r.reason === ui.reviewReasonFilter);
    const maxTrend = Math.max(...(activeProd.badReviewTrend || [4]), 4);

    return `
      <div class="ops-card" style="padding:14px 18px">
        <div class="ops-card-head" style="margin-bottom:0">
          <div class="ops-filter-group">
            <strong style="font-size:13.5px">选择重点品：</strong>
            <select class="ops-select" data-ops-review-prod aria-label="选择重点品查看差评">
              ${productsWithReviews
                .map(
                  (p) =>
                    `<option value="${esc(p.id)}" ${p.id === activeProd.id ? 'selected' : ''}>${esc(p.name)}（当前差评率 ${p.badReviewRate}%）</option>`
                )
                .join('')}
            </select>
            <span class="ops-tag ${activeProd.badReviewRate >= 3.0 ? 'ops-tag-danger' : 'ops-tag-warn'}">近 7 日差评率 ${activeProd.badReviewRate}%</span>
            <span class="ops-tag ops-tag-neutral">店铺体验分参考 ${activeProd.rating}</span>
          </div>
          <button type="button" class="ops-btn ops-btn-sm" data-ops-push-review="${esc(activeProd.id)}">推送差评归因周报到群</button>
        </div>
      </div>

      <div class="ops-split">
        <section class="ops-card">
          <h3 class="ops-card-title" style="margin-bottom:4px">AI 差评原因聚类（点击原因反查原差评）</h3>
          <p class="ops-card-sub" style="margin-bottom:12px">已聚类近 7 日共 ${summary.total} 条重点差评</p>
          <div>
            <div class="ops-bar-row ${ui.reviewReasonFilter === 'all' ? 'active' : ''}" data-ops-reason="all">
              <strong>全部差评</strong>
              <div class="ops-bar-track"><div class="ops-bar-fill" style="width:100%;background:#4f46e5"></div></div>
              <span style="text-align:right;font-size:12px">${summary.total} 条 (100%)</span>
            </div>
            ${summary.breakdown
              .map(
                (b) => `<div class="ops-bar-row ${ui.reviewReasonFilter === b.reason ? 'active' : ''}" data-ops-reason="${esc(b.reason)}">
                  <span style="font-size:12.5px;font-weight:600">${esc(b.reason)}</span>
                  <div class="ops-bar-track"><div class="ops-bar-fill" style="width:${b.percent}%"></div></div>
                  <span style="text-align:right;font-size:12px">${b.count} 条 (${b.percent}%)</span>
                </div>`
              )
              .join('')}
          </div>

          <div style="margin-top:18px;padding-top:14px;border-top:1px solid #eef2f6">
            <div style="font-size:12.5px;font-weight:700;color:#344054;margin-bottom:6px">近 7 日差评率走势 (%)</div>
            <div class="ops-trend-bars">
              ${(activeProd.badReviewTrend || [])
                .map(
                  (v, idx) => `<div class="ops-trend-col">
                    <span>${v}%</span>
                    <div class="ops-trend-pill" style="height:${Math.max(12, Math.round((v / maxTrend) * 44))}px"></div>
                    <span>D-${6 - idx}</span>
                  </div>`
                )
                .join('')}
            </div>
          </div>
        </section>

        <section class="ops-card">
          <div class="ops-card-head">
            <div>
              <h3 class="ops-card-title">原始差评溯源（${ui.reviewReasonFilter === 'all' ? '全部' : esc(ui.reviewReasonFilter)} · ${filteredReviews.length} 条）</h3>
              <p class="ops-card-sub">每条归因都可直达原始买家反馈，避免大模型结论发虚</p>
            </div>
          </div>
          <div class="ops-kw-list" style="max-height:320px;overflow-y:auto">
            ${filteredReviews
              .map(
                (r) => `<div class="ops-kw-row" style="flex-direction:column;align-items:stretch">
                  <div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#667085">
                    <span><span class="ops-tag ops-tag-danger">${esc(r.reason)}</span> SKU：${esc(r.sku)}</span>
                    <span>${esc(r.date)} ${r.hasImage ? '· 含买家晒图' : ''}</span>
                  </div>
                  <div style="font-size:13px;color:#101828;line-height:1.55;margin-top:4px">「${esc(r.text)}」</div>
                </div>`
              )
              .join('')}
          </div>
        </section>
      </div>

      <section class="ops-card">
        <h3 class="ops-card-title">AI 跨部门行动建议（自动反哺品控、详情页与客服）</h3>
        <div class="ops-action-cards">
          <div class="ops-action-card">
            <strong>🏭 给品控 / 供应链</strong>
            ${esc(revBundle.actions.qc)}
          </div>
          <div class="ops-action-card">
            <strong>🖼️ 给详情页 / 美工</strong>
            ${esc(revBundle.actions.detailPage)}
          </div>
          <div class="ops-action-card">
            <strong>💬 给客服快捷回复话术</strong>
            ${esc(revBundle.actions.csScript)}
          </div>
        </div>
      </section>
    `;
  }

  function renderVideoCommentsPanel(state) {
    const videos = state.videoComments;
    const activeVideo = videos.find((v) => v.id === ui.selectedVideoId) || videos[0];
    if (!activeVideo) return '<div class="ops-empty">暂无视频评论样本</div>';
    ui.selectedVideoId = activeVideo.id;

    const chats = state.commentChats[activeVideo.id] || [];

    return `
      <div class="ops-split-asymmetric">
        <section class="ops-card" style="margin-bottom:0">
          <h3 class="ops-card-title" style="margin-bottom:8px">绑定视频 / 粘贴链接解析</h3>
          <form data-ops-parse-video style="display:flex;gap:6px;margin-bottom:12px">
            <input type="url" class="ops-input" name="videoUrl" placeholder="粘贴抖音视频链接 https://..." style="flex:1;min-width:0" />
            <button type="submit" class="ops-btn ops-btn-primary ops-btn-sm">解析</button>
          </form>
          <div class="ops-video-list">
            ${videos
              .map(
                (v) => `<button type="button" class="ops-video-card ${v.id === activeVideo.id ? 'active' : ''}" data-ops-video-select="${esc(v.id)}">
                  <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:4px">
                    <span class="ops-tag ops-tag-info">${esc(v.category)}</span>
                    <span style="font-size:11.5px;color:#667085">${v.commentCount} 评论</span>
                  </div>
                  <div style="font-size:13px;font-weight:700;color:#101828;line-height:1.4">${esc(v.title)}</div>
                  <div style="font-size:11.5px;color:#667085;margin-top:4px">${esc(v.author)} · 播放 ${esc(v.playCount)}</div>
                </button>`
              )
              .join('')}
          </div>
        </section>

        <section class="ops-card" style="margin-bottom:0">
          <div class="ops-card-head">
            <div>
              <h3 class="ops-card-title">${esc(activeVideo.title)}</h3>
              <p class="ops-card-sub">${esc(activeVideo.author)} · 播放 ${esc(activeVideo.playCount)} · 点赞 ${esc(activeVideo.likeCount)} · 评论 ${activeVideo.commentCount} 条</p>
            </div>
            <button type="button" class="ops-btn ops-btn-sm" data-ops-jump-search="${esc(activeVideo.productId)}">将痛点词带入搜索优化 →</button>
          </div>

          <div class="ops-summary-grid">
            <div class="ops-summary-box">
              <h4>❓ 大家最常问什么（高频提问）</h4>
              <ul>${(activeVideo.summary.topQuestions || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
            </div>
            <div class="ops-summary-box">
              <h4>👍 大家在夸什么（核心卖点）</h4>
              <ul>${(activeVideo.summary.praises || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
            </div>
            <div class="ops-summary-box">
              <h4>⚠️ 大家在吐槽 / 顾虑什么</h4>
              <ul>${(activeVideo.summary.complaints || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
            </div>
            <div class="ops-summary-box">
              <h4>🎬 下一条视频怎么拍（脚本建议）</h4>
              <ul>${(activeVideo.summary.scriptIdeas || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
            </div>
          </div>

          <div class="ops-doubao-chat">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <strong style="font-size:13.5px;color:#312e81">🤖 @豆包式评论区追问助手（基于本视频真实评论检索）</strong>
              <div class="ops-chip-row">
                ${['大家吐槽最多的是什么？', '评论区都在问什么问题？', '下一条视频应该怎么拍？', '有没有提到包装或礼盒？']
                  .map((q) => `<button type="button" class="ops-chip" data-ops-quick-ask="${esc(q)}">${esc(q)}</button>`)
                  .join('')}
              </div>
            </div>

            <div class="ops-chat-messages">
              ${
                chats.length
                  ? chats
                      .map(
                        (m) => `<div class="ops-chat-msg ${m.role === 'user' ? 'is-user' : 'is-ai'}">
                          ${esc(m.text)}
                          ${
                            m.citations && m.citations.length
                              ? `<div class="ops-chat-cite"><strong>引用高赞原评论：</strong><br>${m.citations.map((c) => esc(c)).join('<br>')}</div>`
                              : ''
                          }
                        </div>`
                      )
                      .join('')
                  : '<div style="font-size:12.5px;color:#667085;padding:8px 2px">点击上方快捷问题或直接输入追问（如“能机洗吗？”“有猫能用吗？”“排气孔怎么解释？”），AI 会基于高赞评论原文作答并附上出处。</div>'
              }
            </div>

            <form class="ops-chat-form" data-ops-ask-form>
              <input type="text" class="ops-input" name="question" placeholder="像在评论区 @豆包 一样继续追问，例如：大家觉得尺寸偏小吗？" />
              <button type="submit" class="ops-btn ops-btn-primary">追问 AI</button>
            </form>
          </div>

          <details style="margin-top:12px">
            <summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:#475467">查看本视频高赞原评论样本（${activeVideo.comments.length} 条）</summary>
            <div class="ops-kw-list" style="margin-top:8px">
              ${activeVideo.comments
                .map(
                  (c) => `<div class="ops-kw-row">
                    <div><strong>@${esc(c.user)}</strong>：${esc(c.text)}</div>
                    <span class="ops-tag ops-tag-neutral">👍 ${c.likes}</span>
                  </div>`
                )
                .join('')}
            </div>
          </details>
        </section>
      </div>
    `;
  }

  /* ==================== 弹窗：节点确认 / 推群记录 / 巡店日报 ==================== */
  function openConfirmDialog(itemId) {
    const item = store.getState().inspections.find((i) => i.id === itemId);
    if (!item || !modalEl) return;
    ui.confirmItemId = itemId;
    modalEl.innerHTML = `
      <form data-ops-confirm-form>
        <div class="ops-dialog-head">
          <h3>确认巡店问题节点</h3>
          <button type="button" class="ops-btn ops-btn-sm" data-ops-dialog-close>关闭</button>
        </div>
        <div class="ops-dialog-body">
          <div style="padding:10px 12px;border-radius:8px;background:#f8faff;border:1px solid #e0e7ff;margin-bottom:14px;font-size:12.5px">
            <strong>${esc(item.title)}</strong>
            <div style="color:#475467;margin-top:4px">${esc(item.detail)}</div>
          </div>
          <div class="ops-field">
            <label>处理结论 *</label>
            <select class="ops-select" name="resolution" style="width:100%">
              <option value="resolved">已解决（已修正配置 / 止损关闭）</option>
              <option value="watching">持续观察（已同步相关方跟进）</option>
              <option value="false_positive">误报忽略（经核实属正常活动策略）</option>
            </select>
          </div>
          <div class="ops-field">
            <label>处理人 *</label>
            <input type="text" class="ops-input" name="confirmedBy" value="${esc(item.owner || '林嘉琪')}" style="width:100%" />
          </div>
          <div class="ops-field">
            <label>处理动作与留痕备注 *</label>
            <textarea class="ops-textarea" name="note" placeholder="请填写具体处理动作，如：已关闭叠加满减券并核对前台到手价恢复为 ¥59.9"></textarea>
            <div class="ops-error-msg" data-ops-form-err></div>
          </div>
        </div>
        <div class="ops-dialog-foot">
          <button type="button" class="ops-btn" data-ops-dialog-close>取消</button>
          <button type="submit" class="ops-btn ops-btn-primary">提交确认并闭环</button>
        </div>
      </form>
    `;
    modalEl.showModal();
  }

  function openPushLogsDialog() {
    if (!modalEl) return;
    const logs = store.getState().pushLogs;
    modalEl.innerHTML = `
      <div class="ops-dialog-head">
        <h3>飞书 / 企微群推送记录（强触达日志）</h3>
        <button type="button" class="ops-btn ops-btn-sm" data-ops-dialog-close>关闭</button>
      </div>
      <div class="ops-dialog-body">
        ${
          logs.length
            ? `<div class="ops-kw-list">
                ${logs
                  .map(
                    (l) => `<div class="ops-kw-row" style="flex-direction:column;align-items:stretch">
                      <div style="display:flex;justify-content:space-between;font-size:11.5px;color:#4338ca;font-weight:700">
                        <span>📣 ${esc(l.channel)}</span>
                        <span style="color:#667085">${esc(l.at)}</span>
                      </div>
                      <div style="font-size:13px;font-weight:700;margin-top:4px">${esc(l.title)}</div>
                      <div style="font-size:12px;color:#475467;margin-top:2px">${esc(l.summary)}</div>
                    </div>`
                  )
                  .join('')}
              </div>`
            : '<div class="ops-empty">暂无推送记录</div>'
        }
      </div>
      <div class="ops-dialog-foot">
        <button type="button" class="ops-btn ops-btn-primary" data-ops-dialog-close>知道了</button>
      </div>
    `;
    modalEl.showModal();
  }

  function openDailyReportDialog() {
    if (!modalEl) return;
    const items = store.getFilteredInspections();
    const stats = StoreLib.computeInspectionStats(items);
    const pendingList = items.filter((i) => i.status !== 'confirmed');
    const summaryText = `【今日抖音巡店闭环日报】共巡检 6 大项，发现异常 ${stats.total} 条，已确认闭环 ${stats.confirmed} 条（闭环率 ${stats.closeRate}%），当前剩余 ${stats.pending} 条待处理（含高危 ${stats.highRiskPending} 条）。`;

    modalEl.innerHTML = `
      <div class="ops-dialog-head">
        <h3>今日巡店闭环日报预览（飞书群卡片）</h3>
        <button type="button" class="ops-btn ops-btn-sm" data-ops-dialog-close>关闭</button>
      </div>
      <div class="ops-dialog-body">
        <div style="padding:14px;border-radius:10px;background:#f8faff;border:1px solid #c7d2fe;font-size:13px;line-height:1.65">
          <strong>📊 ${esc(summaryText)}</strong>
          ${
            pendingList.length
              ? `<div style="margin-top:10px"><strong>待催办清单：</strong><ul style="margin:6px 0 0;padding-left:18px">
                  ${pendingList.map((p) => `<li>[${esc(INSPECTION_TYPES[p.type])}] ${esc(p.title)}（@${esc(p.owner)}）</li>`).join('')}
                </ul></div>`
              : '<div style="margin-top:10px;color:#15803d"><strong>✅ 今日全部巡店异常节点均已确认闭环！</strong></div>'
          }
        </div>
      </div>
      <div class="ops-dialog-foot">
        <button type="button" class="ops-btn" data-ops-dialog-close>关闭</button>
        <button type="button" class="ops-btn ops-btn-primary" data-ops-send-daily-report="${esc(summaryText)}">立即推送到经营管理群</button>
      </div>
    `;
    modalEl.showModal();
  }

  function render() {
    if (!rootEl || !navEl) return;
    const state = store.getState();
    renderNav();

    let bodyHtml = '';
    if (state.activeModule === 'datacenter') bodyHtml = renderDataCenter(state);
    else if (state.activeModule === 'inspection') bodyHtml = renderInspection(state);
    else if (state.activeModule === 'search') bodyHtml = renderSearchAutomation(state);
    else if (state.activeModule === 'reviews') bodyHtml = renderReviewsWorkbench(state);

    rootEl.innerHTML = renderFilterBar(state) + bodyHtml;
  }

  /* ==================== 单点事件委托 ==================== */
  function bindEvents() {
    navEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ops-mod]');
      if (!btn) return;
      store.setActiveModule(btn.dataset.opsMod);
    });

    rootEl.addEventListener('click', (e) => {
      const target = e.target;

      const catBtn = target.closest('[data-ops-cat]');
      if (catBtn) {
        store.setFilters({ category: catBtn.dataset.opsCat });
        return;
      }

      const rangeBtn = target.closest('[data-ops-range]');
      if (rangeBtn) {
        store.setFilters({ range: rangeBtn.dataset.opsRange });
        return;
      }

      if (target.closest('[data-ops-open-push-log]')) {
        openPushLogsDialog();
        return;
      }

      if (target.closest('[data-ops-reset]')) {
        ui.titleDraft = '';
        ui.reviewReasonFilter = 'all';
        store.reset();
        showToast('已重置为最新演示数据');
        return;
      }

      const pushFee = target.closest('[data-ops-push-fee]');
      if (pushFee) {
        const prod = store.getState().focusProducts.find((p) => p.id === pushFee.dataset.opsPushFee);
        if (prod) {
          const m = StoreLib.getProductRangeMetrics(prod, store.getState().filters.range);
          const ratio = StoreLib.calcFeeRatio(m.spend, m.gmv);
          store.recordPushLog(
            '飞书 · 品类投放风控群',
            `重点品推广费比提醒：${prod.name}`,
            `当前费比 ${ratio}%（目标红线 ${prod.targetFeeRatio}%），请对应运营与投手复核出价。`
          );
          showToast(`已将「${prod.name}」费比提醒推送至飞书群`);
        }
        return;
      }

      const toInsp = target.closest('[data-ops-to-insp]');
      if (toInsp) {
        const prod = store.getState().focusProducts.find((p) => p.id === toInsp.dataset.opsToInsp);
        if (prod) {
          const m = StoreLib.getProductRangeMetrics(prod, store.getState().filters.range);
          const ratio = StoreLib.calcFeeRatio(m.spend, m.gmv);
          store.addInspectionFromAlert({
            type: 'qianchuan',
            shopId: prod.shopId,
            category: prod.category,
            productId: prod.id,
            title: `重点品「${prod.name}」推广费比超红线（${ratio}%）`,
            detail: `目标红线 ${prod.targetFeeRatio}%，当前消耗 ${StoreLib.formatMoney(m.spend)}，请核查低效计划。`,
            metric: `费比 ${ratio}%`,
            owner: Seed.SHOPS.find((s) => s.id === prod.shopId)?.owner || '运营负责人'
          });
          store.setActiveModule('inspection');
          store.setInspectionTab('qianchuan');
          showToast('已转入「每日巡店」待办节点');
        }
        return;
      }

      const togglePlan = target.closest('[data-ops-toggle-plan]');
      if (togglePlan) {
        store.togglePlanHandled(togglePlan.dataset.opsTogglePlan);
        showToast('已更新该千川计划止损状态');
        return;
      }

      const inspTab = target.closest('[data-ops-insp-tab]');
      if (inspTab) {
        store.setInspectionTab(inspTab.dataset.opsInspTab);
        return;
      }

      const confirmOpen = target.closest('[data-ops-confirm-open]');
      if (confirmOpen) {
        openConfirmDialog(confirmOpen.dataset.opsConfirmOpen);
        return;
      }

      const reopenBtn = target.closest('[data-ops-reopen]');
      if (reopenBtn) {
        store.reopenInspectionNode(reopenBtn.dataset.opsReopen);
        showToast('已重新打开该巡店问题节点');
        return;
      }

      const pushIssue = target.closest('[data-ops-push-issue]');
      if (pushIssue) {
        const item = store.getState().inspections.find((i) => i.id === pushIssue.dataset.opsPushIssue);
        if (item) {
          store.recordPushLog('飞书 · 店铺风控告警群', `巡店异常催办：${item.title}`, `责任人 @${item.owner}，请尽快处理并在中台确认闭环。`);
          showToast(`已向 @${item.owner} 发送飞书群催办提醒`);
        }
        return;
      }

      if (target.closest('[data-ops-daily-report]')) {
        openDailyReportDialog();
        return;
      }

      const autoTab = target.closest('[data-ops-auto-tab]');
      if (autoTab) {
        ui.autoTab = autoTab.dataset.opsAutoTab;
        render();
        return;
      }

      const accBtn = target.closest('[data-ops-acc-toggle]');
      if (accBtn) {
        const id = accBtn.dataset.opsAccToggle;
        if (ui.selectedAccounts.has(id)) ui.selectedAccounts.delete(id);
        else ui.selectedAccounts.add(id);
        render();
        return;
      }

      if (target.closest('[data-ops-run-upload]')) {
        try {
          const jobs = store.enqueueBatchUpload({
            materialIds: [...ui.selectedMaterials],
            accountIds: [...ui.selectedAccounts],
            template: ui.namingTemplate
          });
          store.recordPushLog(
            '巨量千川 · 素材上传自动化',
            `批量上传完成（共 ${jobs.length} 条素材任务）`,
            `命名规则：${ui.namingTemplate}，已同步至 ${ui.selectedAccounts.size} 个千川账户。`
          );
          showToast(`批量上传完成！共推送 ${jobs.length} 条素材到千川账户`);
        } catch (err) {
          showToast(err.message);
        }
        return;
      }

      const syncWatch = target.closest('[data-ops-sync-watch]');
      if (syncWatch) {
        const pid = syncWatch.dataset.opsSyncWatch;
        const selected = (store.getState().watchSearchConfig[pid] || []).filter((w) => w.selected);
        if (!selected.length) {
          showToast('请至少勾选 1 个看后搜关键词');
          return;
        }
        store.recordPushLog(
          '运营中台 · 搜索词同步日志',
          `已同步 ${selected.length} 个看后搜小蓝词`,
          `关键词：${selected.map((s) => s.word).join('、')}`
        );
        showToast(`已同步 ${selected.length} 个看后搜关键词并记录日志`);
        return;
      }

      const insertKw = target.closest('[data-ops-insert-kw]');
      if (insertKw) {
        const prod = store.getState().focusProducts.find((p) => p.id === ui.searchProductId);
        const cur = ui.titleDraft || prod?.currentTitle || '';
        const word = insertKw.dataset.opsInsertKw;
        if (!cur.includes(word)) {
          ui.titleDraft = cur + word;
          render();
        }
        return;
      }

      const pickCand = target.closest('[data-ops-pick-candidate]');
      if (pickCand) {
        const prod = store.getState().focusProducts.find((p) => p.id === ui.searchProductId);
        const kws = Seed.SEARCH_KEYWORDS_BY_PRODUCT[prod.id] || Seed.SEARCH_KEYWORDS_BY_PRODUCT['prod-pig'] || [];
        const cands = StoreLib.generateOptimizedTitles(prod, kws, Seed.FORBIDDEN_WORDS);
        const chosen = cands[Number(pickCand.dataset.opsPickCandidate)];
        if (chosen) {
          ui.titleDraft = chosen.title;
          render();
          showToast(`已填入「${chosen.strategy}」，确认无误后点击更新`);
        }
        return;
      }

      const applyTitle = target.closest('[data-ops-apply-title]');
      if (applyTitle) {
        const input = rootEl.querySelector('[data-ops-title-input]');
        try {
          store.applyProductTitle(applyTitle.dataset.opsApplyTitle, input?.value || '', '林嘉琪');
          ui.titleDraft = '';
          showToast('商品标题已通过合规校验并更新留痕');
        } catch (err) {
          showToast(err.message);
        }
        return;
      }

      const revTab = target.closest('[data-ops-review-tab]');
      if (revTab) {
        ui.reviewTab = revTab.dataset.opsReviewTab;
        render();
        return;
      }

      const reasonBtn = target.closest('[data-ops-reason]');
      if (reasonBtn) {
        ui.reviewReasonFilter = reasonBtn.dataset.opsReason;
        render();
        return;
      }

      const pushRev = target.closest('[data-ops-push-review]');
      if (pushRev) {
        const prod = store.getState().focusProducts.find((p) => p.id === pushRev.dataset.opsPushReview);
        if (prod) {
          store.recordPushLog(
            '飞书 · 品控与体验分优化群',
            `重点品差评归因推送：${prod.name}`,
            `近7日差评率 ${prod.badReviewRate}%，已附品控、详情页及客服话术改进建议。`
          );
          showToast('已推送差评归因与整改建议至品控群');
        }
        return;
      }

      const vidCard = target.closest('[data-ops-video-select]');
      if (vidCard) {
        ui.selectedVideoId = vidCard.dataset.opsVideoSelect;
        render();
        return;
      }

      const quickAsk = target.closest('[data-ops-quick-ask]');
      if (quickAsk) {
        try {
          store.askVideoCommentAi(ui.selectedVideoId, quickAsk.dataset.opsQuickAsk);
        } catch (err) {
          showToast(err.message);
        }
        return;
      }

      const jumpSearch = target.closest('[data-ops-jump-search]');
      if (jumpSearch) {
        ui.searchProductId = jumpSearch.dataset.opsJumpSearch;
        ui.titleDraft = '';
        store.setActiveModule('search');
      }
    });

    rootEl.addEventListener('change', (e) => {
      const t = e.target;
      if (t.matches('[data-ops-filter="shopId"]')) {
        store.setFilters({ shopId: t.value });
      } else if (t.matches('[data-ops-fee-target]')) {
        try {
          store.updateProductFeeTarget(t.dataset.opsFeeTarget, t.value);
          showToast('已更新重点品费比红线并重算告警状态');
        } catch (err) {
          showToast(err.message);
          render();
        }
      } else if (t.matches('[data-ops-rule]')) {
        try {
          store.updateLosingRule({ [t.dataset.opsRule]: t.value });
        } catch (err) {
          showToast(err.message);
          render();
        }
      } else if (t.matches('[data-ops-search-prod]')) {
        ui.searchProductId = t.value;
        ui.titleDraft = '';
        render();
      } else if (t.matches('[data-ops-watch-toggle]')) {
        store.toggleWatchSearchWord(ui.searchProductId, t.dataset.opsWatchToggle);
      } else if (t.matches('[data-ops-mat-check]')) {
        const id = t.dataset.opsMatCheck;
        if (t.checked) ui.selectedMaterials.add(id);
        else ui.selectedMaterials.delete(id);
        render();
      } else if (t.matches('[data-ops-review-prod]')) {
        ui.reviewProductId = t.value;
        ui.reviewReasonFilter = 'all';
        render();
      }
    });

    rootEl.addEventListener('input', (e) => {
      if (e.target.matches('[data-ops-naming-tpl]')) {
        ui.namingTemplate = e.target.value;
        const lib = store.getState().promoIntel.uploadLibrary || [];
        const sample = lib.find((m) => ui.selectedMaterials.has(m.id)) || lib[0];
        const preview = rootEl.querySelector('[data-ops-rename-preview]');
        if (preview && sample) {
          preview.textContent = '命名预览：' + StoreLib.buildUploadFileName(ui.namingTemplate, sample);
        }
      } else if (e.target.matches('[data-ops-title-input]')) {
        ui.titleDraft = e.target.value;
        const compliance = StoreLib.checkTitleCompliance(ui.titleDraft, Seed.FORBIDDEN_WORDS);
        const box = rootEl.querySelector('.ops-compliance-box');
        const label = e.target.closest('.ops-field')?.querySelector('label');
        if (label) label.textContent = `当前商品标题编辑框（${compliance.charLen} / 60 字符）`;
        if (box) {
          box.className = `ops-compliance-box ${compliance.ok ? 'is-ok' : 'is-err'}`;
          box.textContent = compliance.ok
            ? '✅ 合规校验通过：长度符合抖店规范，未命中极限/违禁词。'
            : '⚠️ ' + compliance.issues.join('；');
        }
      }
    });

    rootEl.addEventListener('submit', (e) => {
      if (e.target.matches('[data-ops-parse-video]')) {
        e.preventDefault();
        const urlInput = e.target.querySelector('input[name="videoUrl"]');
        try {
          const added = store.addCustomVideoUrl(urlInput?.value || '');
          ui.selectedVideoId = added.id;
          if (urlInput) urlInput.value = '';
          render();
          showToast('视频评论区解析完成，已生成结构化总结');
        } catch (err) {
          showToast(err.message);
        }
      } else if (e.target.matches('[data-ops-ask-form]')) {
        e.preventDefault();
        const input = e.target.querySelector('input[name="question"]');
        try {
          store.askVideoCommentAi(ui.selectedVideoId, input?.value || '');
          if (input) input.value = '';
        } catch (err) {
          showToast(err.message);
        }
      }
    });

    modalEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-ops-dialog-close]')) {
        modalEl.close();
        return;
      }
      const sendBtn = e.target.closest('[data-ops-send-daily-report]');
      if (sendBtn) {
        store.recordPushLog('飞书 · 店铺经营管理群', '今日巡店闭环日报', sendBtn.dataset.opsSendDailyReport);
        modalEl.close();
        showToast('已推送《今日巡店闭环日报》至经营管理群');
      }
    });

    modalEl.addEventListener('submit', (e) => {
      if (!e.target.matches('[data-ops-confirm-form]')) return;
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        store.confirmInspectionNode(ui.confirmItemId, {
          resolution: String(fd.get('resolution') || ''),
          confirmedBy: String(fd.get('confirmedBy') || ''),
          note: String(fd.get('note') || '')
        });
        modalEl.close();
        showToast('巡店问题节点已确认闭环');
      } catch (err) {
        const errBox = modalEl.querySelector('[data-ops-form-err]');
        if (errBox) errBox.textContent = err.message;
      }
    });
  }

  function init() {
    if (!mountShell()) return;
    bindEvents();
    store.subscribe(render);
    window.addEventListener('chaoren:platform-change', render);
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
