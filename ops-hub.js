/* 抖音电商「运营中台」独立视图与事件委托控制器 */
(() => {
  'use strict';

  const Seed = window.OpsHubSeed;
  const StoreLib = window.OpsHubStore;
  if (!Seed || !StoreLib) return;

  const esc = StoreLib.escapeHtml;
  const Creatives = window.OpsTitleCreatives;
  const store = window.__opsHubStore || (window.__opsHubStore = StoreLib.createStore(undefined, Creatives?.examples));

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
      label: '口碑洞察',
      icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
      children: [
        { id: 'bad_reviews', label: '商品分析' },
        { id: 'video_comments', label: '视频分析' }
      ]
    },
    {
      id: 'titles',
      label: '标题优化',
      icon: '<path d="M12 3l1.9 4.6L19 9.5l-4.2 3.2L16 18l-4-2.6L8 18l1.2-5.3L5 9.5l5.1-1.9L12 3z"/>'
    }
  ];

  // 本地瞬态 UI 状态（无需持久化）
  const ui = {
    autoTab: 'search', // 'search' | 'upload'
    searchProductId: 'prod-pig',
    titleDraft: '',
    titleId: '',
    titleKind: 'product',
    titleFilters: {},
    adPending: readAdPending(),
    selectedMaterials: new Set(['mat-02', 'mat-03']),
    selectedAccounts: new Set(['qc-008', 'qc-015']),
    namingTemplate: '{品类}_{单品}_{卖点}_{日期}',
    reviewTab: 'bad_reviews', // 'bad_reviews' | 'video_comments'
    reviewsNavOpen: true,
    reviewSelectedId: '',
    reviewSku: '', reviewDimension: 'issues', reviewFocus: 0,
    reviewFilters: newReviewFilters(),
    videoFilters: { query: '', platform: '' },
    selectedVideoId: '',
    confirmItemId: null
  };

  function copyToClipboard(text, okMsg = '已复制到剪贴板') {
    const val = String(text || '').trim();
    if (!val) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(() => showToast(okMsg)).catch(() => {
        fallbackCopy(val, okMsg);
      });
    } else {
      fallbackCopy(val, okMsg);
    }
  }

  function fallbackCopy(val, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = val;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
    showToast(okMsg);
  }

  function downloadRowsAsExcel(filename, sheetName, rows) {
    if (window.XLSX && window.XLSX.utils) {
      const ws = window.XLSX.utils.json_to_sheet(rows);
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, sheetName || 'Sheet1');
      window.XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : filename + '.xlsx');
      return;
    }
    const headers = Object.keys(rows[0] || {});
    const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename.replace(/\.xlsx$/i, '') + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function parseUploadedSheet(file, callback, preserveText = false, readSheet) {
    const reader = new FileReader();
    const isCsv = /\.csv$/i.test(file.name);
    reader.onload = (ev) => {
      try {
        if (window.XLSX) {
          const wb = isCsv
            ? window.XLSX.read(ev.target.result, { type: 'string', raw: preserveText })
            : window.XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
          const firstSheet = wb.Sheets[wb.SheetNames[0]];
          const rows = readSheet ? readSheet(firstSheet, window.XLSX.utils)
            : window.XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
          callback(null, rows);
        } else {
          const text = String(ev.target.result || '');
          const lines = text.split(/\r?\n/).filter((l) => l.trim());
          const headers = (lines[0] || '').split(',').map((h) => h.replace(/^"|"$/g, '').trim());
          const rows = lines.slice(1).map((line) => {
            const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
            const obj = {};
            headers.forEach((h, i) => { obj[h] = cols[i] || ''; });
            return obj;
          });
          callback(null, rows);
        }
      } catch (err) {
        callback(err);
      }
    };
    reader.onerror = () => callback(new Error('读取文件失败'));
    if (isCsv) reader.readAsText(file, 'utf-8');
    else reader.readAsArrayBuffer(file);
  }

  function pickColVal(row, patterns) {
    const keys = Object.keys(row || {});
    for (const pat of patterns) {
      const k = keys.find((key) => pat.test(key));
      if (k && String(row[k] ?? '').trim()) return String(row[k]).trim();
    }
    return '';
  }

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
      if (Array.isArray(m.children) && m.children.length) {
        const isActive = state.activeModule === m.id;
        const isOpen = ui.reviewsNavOpen;
        return `
          <div class="ops-nav-group ${isOpen ? 'is-open' : ''}">
            <button type="button" class="ops-nav-btn ops-nav-parent ${isActive ? 'active' : ''}" data-ops-mod="${m.id}" aria-expanded="${isOpen ? 'true' : 'false'}">
              ${svgIcon(m.icon)}
              <span class="ops-nav-label">${esc(m.label)}</span>
              <svg class="ops-nav-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="ops-subnav" role="group" aria-label="${esc(m.label)}子导航">
              ${m.children
                .map((sub) => {
                  const subActive = isActive && ui.reviewTab === sub.id;
                  return `<button type="button" class="ops-subnav-btn ${subActive ? 'active' : ''}" data-ops-mod="${m.id}" data-ops-sub="${sub.id}">
                    <span class="ops-subnav-dot" aria-hidden="true"></span>
                    <span>${esc(sub.label)}</span>
                  </button>`;
                })
                .join('')}
            </div>
          </div>`;
      }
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
    // 这里只显示实际更新过的商品标题，保留旧版示例原有的商品和时间。
    const history = state.titleHistory
      .map(h => h.appliedTitle || h)
      .filter(h => !h.kind && h.productId === activeProd.id)
      .slice(0, 4);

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

  /* 暂停短视频标题入口，保留已存记录。未标注类型的旧记录属于商品卡。 */
  const Titles = window.OpsTitles;
  const activeTitleModes = ['product','ad'];
  function titleRecords(state) {
    return state.titleHistory.filter(r=>activeTitleModes.includes(titleKind(r))).map(r => {
      if (r.productName || r.kind) return r;
      const product = state.focusProducts.find(p => p.id === r.productId);
      const date = new Date();
      if (r.at?.startsWith('昨日')) date.setDate(date.getDate()-1);
      return {...r, productName:product?.name || r.oldTitle || r.newTitle, source:'历史记录',
        at:(r.at || '').replace(/^(今日|昨日)/,StoreLib.localDate(date)),
        sellingPoints:r.productInfo || '', productId:r.productId === 'manual' ? '' : r.productId};
    });
  }

  const titleKinds = {
    product: {
      label:'商品卡', description:'根据商品资料，推荐标题和关键词', action:'生成标题',
      search:'搜索商品名称或 ID', columns:['商品信息','原标题','推荐标题']
    },
    video: {
      label:'短视频', description:'根据视频内容，生成标题和话题', action:'生成视频标题',
      search:'搜索视频主题或标题', columns:['视频主题','发布目的','发布标题']
    },
    ad: {
      label:'千川创意', description:'按千川计划，批量生成推广标题', action:'批量生成标题',
      search:'搜索商品、链接、要求或标题', columns:['计划商品','标题示例','生成数量']
    }
  };
  function currentTitleFilters() {
    return ui.titleFilters[ui.titleKind] ??= { query:'', period:'', batch:'' };
  }
  function titleKind(r) { return r.kind || 'product'; }
  function titleName(r) { return r.kind==='video' ? r.subject : r.productName; }
  function titleThumb(r) {
    if (r.kind==='video') return videoThumb({platforms:['multi']});
    if (r.kind==='ad') {
      const cover=Creatives.adPhoto(r) || r.media;
      if (cover?.thumb) return reviewThumb({image:cover.thumb});
    }
    if (r.kind==='ad') return `<span class="voc-thumb ttl-ad-icon">${svgIcon('<path d="M4 11h3l12-6v14l-12-6H4zM8 14l1.5 5h3l-1.5-4M21 10v4"/>')}</span>`;
    return reviewThumb(r.photos?.length ? {...r,image:r.photos[0]} : r);
  }

  function filteredTitles(rows) {
    const {query,period,batch} = currentTitleFilters();
    const since = new Date(StoreLib.localDate() + 'T00:00:00Z');
    since.setUTCDate(since.getUTCDate() - Number(period || 1) + 1);
    const day = since.toISOString().slice(0,10);
    const result=rows.filter(r => titleKind(r)===ui.titleKind && (!period || r.at.slice(0,10) >= day) && (!batch || batch === r.batch) &&
      [r.productName,r.productId,r.oldTitle,r.newTitle,r.subject,r.assetName,r.planName,r.accountName,...(r.kind==='ad'?[r.productUrl,r.requirement,...(r.products || []).map(p=>p.productId+' '+p.productUrl),Creatives.adType(r)]:[]),...(r.variants || [])]
        .join(' ').toLowerCase().includes(query.trim().toLowerCase()));
    if (batch && ui.titleKind==='ad') result.sort((a,b)=>a.importLine-b.importLine);
    return result;
  }

  function productTitleMode(r) { return r.oldTitle ? '优化原标题' : '新建标题'; }

  function titleList(rows) {
    const kind = ui.titleKind;
    return `<div class="voc-scroll"><table class="voc-table ttl-table ttl-${kind}">
      <thead><tr>${titleKinds[kind].columns.map(s=>`<th>${s}</th>`).join('')}<th>${kind==='video'?'优化':'生成'}时间</th><th>操作</th></tr></thead>
      <tbody>${rows.map(r => {
        const meta = r.products ? '计划 '+r.importLine+' · '+r.products.length+' 款商品'
          : kind==='video' ? r.angle : [kind==='ad' && Creatives.archivedLive(r)?'历史直播标题':'',r.productId?'ID '+r.productId:''].filter(Boolean).join(' · ');
        const result = kind==='ad' ? r.variants.length+' 条标题' : r.newTitle || Titles.analyse(r).variants[0].text;
        return `<tr data-ttl-row="${esc(r.id)}">
        <td><div class="voc-product">${titleThumb(r)}<div><strong title="${esc(titleName(r))}">${esc(titleName(r))}</strong>
          <small>${kind==='product'?productTitleMode(r)+' · ':''}${esc(r.products ? [meta,r.requirement].filter(Boolean).join(' · ') : [r.source,meta].filter(Boolean).join(' · '))}</small></div></div></td>
        <td class="voc-muted">${esc(kind==='ad' ? r.variants[0] : kind==='video' ? r.goal : r.oldTitle || '—')}</td>
        <td><b>${esc(result)}</b>${kind==='ad'?`<small>${new Set(r.directions).size} 个方向${r.draft?.length?' · 已存 '+r.draft.length+' 条草稿':''}</small>`:''}</td>
        <td class="voc-muted">${esc(r.at)}</td>
        <td><div class="voc-row-tools"><button class="voc-link" data-ttl-view>查看详情${vocIcon.next}</button>
          <button class="voc-delete" data-ttl-delete title="删除优化记录" aria-label="删除${esc(titleName(r))}的优化记录">${ICONS.trash}</button></div>
        </td></tr>`;
      }).join('')}</tbody></table></div>
      ${rows.length ? '' : `<div class="voc-empty">${Object.values(currentTitleFilters()).some(Boolean) ? '没有符合条件的记录' : '暂无优化记录，点击上方「'+titleKinds[kind].action+'」开始。'}</div>`}`;
  }

  function renderTitleOptimization(state) {
    const records = titleRecords(state);
    const record = records.find(r => r.id === ui.titleId);
    if (record) return titleKind(record)==='product' ? titleReport(record) : creativeReport(record);
    return `<section class="voc-page ttl-page">
      <header class="voc-toolbar"><h2>标题优化</h2></header>
      <div class="ttl-modes" role="group" aria-label="选择优化模式">
        ${activeTitleModes.map(key=>{
          const info=titleKinds[key];
          return `
          <div class="ttl-mode ttl-mode-${key}">
            <input type="radio" name="title-kind" data-ttl-tab="${key}" value="${key}" ${ui.titleKind===key?'checked':''}
              aria-labelledby="ttl-label-${key}" aria-describedby="ttl-desc-${key}" aria-controls="ttl-records">
            <img src="./ops-assets/title-${key}.svg" alt="">
            <div class="ttl-mode-copy">
              <strong id="ttl-label-${key}"><span class="ttl-tick">${svgIcon('<path d="m5 12 4.5 4.5L19 7"/>')}</span>${info.label}</strong>
              <p id="ttl-desc-${key}">${info.description}</p>
            </div>
            <button type="button" class="ops-btn" data-ttl-new="${key}">${info.action}${svgIcon('<path d="M4 12h16m-6-6 6 6-6 6"/>')}</button>
          </div>`;
        }).join('')}
      </div>
      <section id="ttl-records" class="voc-panel voc-list" aria-labelledby="ttl-records-title">${titleHistory(records)}</section>
    </section>`;
  }

  function titleHistory(records) {
    const filters = currentTitleFilters(), rows = filteredTitles(records), {label,search:hint} = titleKinds[ui.titleKind];
    const product = ui.titleKind==='product', time = ui.titleKind==='video'?'优化时间':'生成时间';
    return `<div class="ttl-list-head">
        <h3 id="ttl-records-title">${label}${ui.titleKind==='video'?'优化':'标题'}记录<span class="voc-count" data-ttl-count>${rows.length}</span></h3>
        <div class="voc-filters">
          <label class="voc-search">${vocIcon.search}<input type="search" class="ops-input" placeholder="${hint}" aria-label="${hint}" data-ttl-filter="query" value="${esc(filters.query)}"></label>
          <select class="ops-select" data-ttl-filter="period" aria-label="${time}">
            <option value="">全部${time}</option>${videoOptions({'1':'今天','7':'近 7 天','30':'近 30 天'},filters.period)}
          </select>
          ${filters.batch ? `<span class="voc-count">${product?'本次导入':'本批次'}</span>` : ''}
          <button class="voc-link" data-ttl-reset ${Object.values(filters).some(Boolean)?'':'hidden'}>${!product && filters.batch?'查看全部':'重置'}</button>
        </div>
        <button class="ops-btn" data-ttl-export ${rows.length?'':'disabled'}>${ICONS.download}导出 Excel</button>
      </div>${product?`<div data-pc-drafts>${titleDraftNotice()}</div>`:''}${ui.titleKind==='ad'?ui.adPending.map((item,i)=>`<div class="pc-draft">
        <span>${item.count} 个计划未生成 · ${esc(item.reason)}</span>
        <button class="voc-link" data-qc-retry="${i}">继续处理${vocIcon.next}</button>
        <button class="voc-link" data-qc-dismiss="${i}">忽略</button></div>`).join(''):''}<div data-ttl-results>${titleList(rows)}</div>`;
  }

  function selectTitleMode(kind) {
    if (ui.titleKind === kind || !activeTitleModes.includes(kind)) return;
    ui.titleKind = kind;
    rootEl.querySelector(`[data-ttl-tab="${kind}"]`).checked = true;
    rootEl.querySelector('#ttl-records').innerHTML = titleHistory(titleRecords(store.getState()));
  }

  function filterTitleList(input) {
    currentTitleFilters()[input.dataset.ttlFilter] = input.value;
    const rows = filteredTitles(titleRecords(store.getState()));
    rootEl.querySelector('[data-ttl-results]').innerHTML = titleList(rows);
    rootEl.querySelector('[data-ttl-count]').textContent = rows.length;
    rootEl.querySelector('[data-ttl-export]').disabled = !rows.length;
    rootEl.querySelector('[data-ttl-reset]').hidden = !Object.values(currentTitleFilters()).some(Boolean);
  }

  function titleToolbar(product=false,archived=false) {
    return `<header class="voc-toolbar">
      <button class="voc-back" data-ttl-back>${vocIcon.back}返回优化列表</button>
      <div class="voc-tools">${archived?'':`<button class="ops-btn" data-ttl-again>${ICONS.refresh}${product?'修改资料':'重新优化'}</button>`}
        <button class="ops-btn" data-ttl-export>${ICONS.download}导出 Excel</button></div>
    </header>`;
  }

  function titleThread(r) {
    const [prompts,hint]={
      video:[['更口语化一点','改成问句','推荐相关话题'],'口语化一点，减少广告感'],
      ad:[['再来 3 条','改成互动提问','分析历史消耗'],'再生成 5 条送礼方向的标题']
    }[titleKind(r)];
    return `<section class="voc-panel voc-ask">
      <header><h3>${vocIcon.star}AI 调整 <small class="voc-muted">${r.qa?.[0]?.onDevice?'设备端 AI':'本地规则'}</small></h3>
        <div class="voc-tools">${prompts.map(q=>`<button class="ops-chip" data-ttl-quick="${q}">${q}</button>`).join('')}</div>
      </header>
      <div class="voc-thread" aria-live="polite">${(r.qa || []).map((h,j)=>`<article><b>${esc(h.q)}</b><p>${esc(h.a)}</p>
        ${(h.options || []).map((v,i)=>`<div class="ttl-suggestion"><span>${esc(v.text)}</span>${r.variants?.includes(v.text)?
          '<small class="voc-muted">已添加</small>':`<button class="voc-link" data-ttl-apply="${j},${i}">${r.kind==='ad'?'加入候选':'采用'}</button>`}</div>`).join('')}</article>`).join('')}</div>
      <form data-ttl-ask><input name="question" required maxlength="500" placeholder="输入调整要求，例如「${hint}」" aria-label="调整要求"><button class="ops-btn ops-btn-primary">${ICONS.send}发送</button></form>
    </section>`;
  }

  function titleActions(i) {
    return `<div class="voc-row-tools"><button class="voc-link" data-ttl-edit="${i}">编辑</button>
      <button class="voc-link" data-ttl-copy="${i}">${ICONS.copy}复制</button></div>`;
  }

  function videoTitleOptions(r) {
    return `<section class="voc-panel ttl-options">
      <header><h3>发布标题</h3><button class="ops-btn ops-btn-primary" data-ttl-caption>${ICONS.copy}复制标题和话题</button></header>
      ${r.oldTitle?`<div class="ttl-choice ttl-old"><span>原标题</span><p>${esc(r.oldTitle)}</p></div>`:''}
      ${r.variants.map((v,i)=>`<div class="ttl-choice ${r.newTitle===v?'ttl-best':''}">
        <label><input type="radio" name="ttl-post" aria-label="选用${esc(v)}" data-ttl-pick="${i}" ${r.newTitle===v?'checked':''}>${esc(r.directions[i])}</label>
        <b>${esc(v)}</b>${titleActions(i)}</div>`).join('')}
    </section><section class="voc-panel ttl-extras"><header><h3>发布信息</h3><button class="voc-link" data-ttl-meta>编辑</button></header>
      ${[['推荐话题',r.topics],['看后搜词',r.searchWords],['商品锚点标题',r.anchor?[r.anchor]:[]]].map(([label,values],i)=>
        `<div class="ttl-line"><b>${label}</b><div class="ttl-tags">${values.map(w=>`<span>${esc(w)}</span>`).join('') || '—'}</div>
          ${values.length?`<button class="voc-link" data-ttl-extra="${i}">复制</button>`:''}</div>`).join('')}
    </section>`;
  }

  function adTitleOptions(r) {
    return `<section class="voc-panel ttl-options ttl-ads">
      <header><h3>推荐创意标题 <span class="voc-count">${r.variants.length}</span></h3></header>
      <div class="voc-scroll"><table class="voc-table"><thead><tr>
        <th>方向</th><th>标题文案</th><th>操作</th></tr></thead>
        <tbody>${r.variants.map((v,i)=>`<tr>
          <td><span class="ttl-direction">${esc(r.directions[i])}</span></td><td>${esc(v)}</td>
          <td>${titleActions(i)}</td></tr>`).join('')}</tbody></table></div>
    </section>`;
  }

  function creativeReport(r) {
    const video = r.kind==='video';
    const detail = video ? [r.goal,r.assetName] : r.products ? ['计划 '+r.importLine,r.products.length+' 款商品'] : [r.productId?'ID '+r.productId:''];
    return `<section class="voc-page voc-report ttl-page">
      ${titleToolbar(!video,Creatives.archivedLive(r))}
      <section class="voc-panel voc-overview">
        <div class="voc-overview-head"><div class="voc-product">${titleThumb(r)}<div><h2>${esc(titleName(r))}</h2>
          <div class="voc-byline"><span class="ttl-direction">${titleKinds[r.kind].label}${video?'':' · '+Creatives.adType(r)}</span>
            ${esc([...detail,r.source,r.at].filter(Boolean).join(' · '))}
            ${!video && r.batch?`<button type="button" class="voc-link" data-qc-batch>查看同批计划${vocIcon.next}</button>`:''}${!video && !r.products && StoreLib.isSafeUrl(r.productUrl)?`<a class="voc-link" href="${esc(r.productUrl)}" target="_blank" rel="noopener noreferrer">查看商品${ICONS.ext}</a>`:''}${StoreLib.isSafeUrl(r.videoUrl)?`<a class="voc-link" href="${esc(r.videoUrl)}" target="_blank" rel="noopener noreferrer">查看作品${ICONS.ext}</a>`:''}
          </div></div></div></div>
        ${!video && r.products?`<div class="qc-report-plan">
          <div>${r.products.filter(p=>StoreLib.isSafeUrl(p.productUrl)).map(p=>`<a class="voc-link" href="${esc(p.productUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.productName)}${ICONS.ext}</a>`).join('')}</div>
          ${r.requirement?`<p><b>自定义要求</b> ${esc(r.requirement)}</p>`:''}
        </div>`:''}
        <div class="voc-summary"><header><h3>${vocIcon.star}${video?'优化总结':'创意策略'}</h3><small class="voc-muted">${r.onDevice?'设备端模型':'本地规则'}</small></header>
          <p>${esc(Creatives.summary(r))}</p></div>
      </section>
      ${video?videoTitleOptions(r):adTitleOptions(r)}
      ${video?titleThread(r):''}
    </section>`;
  }

  function titleReport(r) {
    const {keywordGroups,summary,variants} = Titles.analyse(r);

    return `<section class="voc-page voc-report ttl-page">
      ${titleToolbar(true)}
      <section class="voc-panel voc-overview">
        <div class="voc-overview-head"><div class="voc-product">${titleThumb(r)}<div>
          <h2>${esc(r.productName)}</h2><div class="voc-byline"><span class="ttl-direction">商品卡 · ${productTitleMode(r)}</span>
          ${r.productId ? 'ID ' + esc(r.productId) : ''}
          ${StoreLib.isSafeUrl(r.productUrl) ? `<a class="voc-link" href="${esc(r.productUrl)}" target="_blank" rel="noopener noreferrer">查看商品${ICONS.ext}</a>` : ''}
          <span>${esc(r.source)} · ${esc(r.at)}</span></div></div></div></div>
        <div class="voc-summary"><header><h3>${vocIcon.star}标题思路</h3><span class="voc-muted">${r.onDevice?'设备端 AI':'本地规则'}</span></header><p>${esc(summary)}</p></div>
      </section>
      <section class="voc-panel ttl-options"><header><h3>推荐标题</h3></header>
        ${r.oldTitle ? `<div class="ttl-choice ttl-old"><span>原标题</span><p>${esc(r.oldTitle)}</p></div>` : ''}
        ${[0,1,3,2].filter(i=>variants[i].text).map(i => {
          const v = variants[i];
          return `<div class="ttl-choice ${!i?'ttl-best':''}">
            <span>${i?'':vocIcon.star}${v.name}</span>
            <div><b>${esc(v.text)}</b><p class="voc-muted">${esc(v.reason)}</p></div>
            <div class="voc-row-tools">
              <button class="voc-link" data-ttl-edit="${i}">编辑</button>
              <button class="ops-btn ${i?'':'ops-btn-primary'}" data-ttl-copy="${i}">${ICONS.copy}复制</button>
            </div>
          </div>`;
        }).join('')}
      </section>
      <section class="voc-panel ttl-reading"><header><h3>推荐关键词</h3><small class="voc-muted">点击关键词可加入标题</small></header>
        ${keywordGroups.map(({label,words,example})=>`<div class="ttl-line"><b>${label}</b><div class="ttl-tags">
          ${words.map(w=>`<button class="ops-chip" data-ttl-word="${esc(w)}">${esc(w)}</button>`).join('')}
          ${!words.length ? '<span class="voc-muted">暂无数据</span>' : example ? '<span class="voc-muted">示例数据</span>' : ''}
        </div></div>`).join('')}
      </section>
    </section>`;
  }

  // 每个批次只保存待处理的原始行。图片保存链接，恢复时重新检查。
  const Batch = window.OpsTitleBatch;
  const draftKey = StoreLib.STORAGE_KEY + ':title-imports';
  function titleDrafts() {
    try {
      const drafts = JSON.parse(localStorage.getItem(draftKey) || '[]');
      return Array.isArray(drafts) ? drafts.filter(d=>d && Array.isArray(d.rows) && d.rows.length) : [];
    } catch { return []; }
  }
  function saveTitleDraft(batch, rows) {
    const drafts = titleDrafts().filter(d=>d.id!==batch.id);
    if (rows.length) drafts.unshift({id:batch.id, name:batch.name, rows:rows.map(({data,line})=>({data,line}))});
    try {
      localStorage.setItem(draftKey,JSON.stringify(drafts));
    } catch { throw new Error('浏览器存储空间不足，请清理待处理批次或分批导入。'); }
    const notice = rootEl.querySelector('[data-pc-drafts]');
    if (notice) notice.innerHTML = titleDraftNotice();
  }
  function titleDraftNotice() {
    const drafts = titleDrafts();
    if (!drafts.length) return '';
    const label = d=>esc(d.name)+' · '+d.rows.length+' 款未生成';
    return `<div class="pc-draft">${ICONS.table}${drafts.length===1 ? `<span>${label(drafts[0])}</span>` :
      `<select aria-label="待处理批次" class="ops-select">${drafts.map((d,i)=>`<option value="${i}">${label(d)}</option>`).join('')}</select>`}
      <button class="voc-link" data-pc-resume>继续处理${vocIcon.next}</button></div>`;
  }

  function checkTitleImage(url, signal) {
    return new Promise(resolve=>{
      const img=new Image();
      img.referrerPolicy='no-referrer';
      const timer=setTimeout(fail,8000);
      function done(result) {
        clearTimeout(timer);
        signal.removeEventListener('abort',fail);
        img.onload=img.onerror=null;
        if (!result.ok) img.removeAttribute('src');
        resolve(result);
      }
      function fail() { done({url,ok:false}); }
      signal.addEventListener('abort',fail,{once:true});
      img.onerror=fail;
      img.onload=()=>{
        let color;
        try { color=titlePhotoColor(img); } catch { /* 跨域图可预览时也未必能取色 */ }
        done({url,ok:true,color});
      };
      img.src=url;
    });
  }

  async function precheckTitleRows(entries,state,signal,progress) {
    const urls = [...new Set(entries.flatMap(row=>Batch.images(row.data.imageLinks)).filter(Batch.validUrl))];
    const results = new Map();
    let index=0;
    async function loadNext() {
      while (!signal.aborted && index<urls.length) {
        const url=urls[index++];
        results.set(url,await checkTitleImage(url,signal));
        progress(results.size,urls.length);
      }
    }
    await Promise.all(Array.from({length:Math.min(5,urls.length)},loadNext));
    if (signal.aborted) return [];
    return entries.map(({line,data})=>{
      const media=Batch.images(data.imageLinks).map(url=>results.get(url) || {url,ok:false});
      return {line,data,media,...Batch.inspect(data,state,media)};
    });
  }

  function openTitlePreview(batch) {
    const dlg=openReviewDialog('商品资料预检',`
      <div class="pc-inspect">
        <div class="pc-inspect-source"><span>${ICONS.table}<b>${esc(batch.name)}</b></span>
          <small>商品链接匹配本地商品分析，图片取色需确认</small></div>
        <div class="pc-inspect-bar"><div data-b-filters role="group" aria-label="按预检状态筛选"></div>
          <button class="voc-link" data-b-export hidden>${ICONS.download}导出待处理商品</button>
        </div>
        <div data-b-list class="voc-scroll" aria-live="polite"></div>
        <div role="alert" class="voc-error"></div>
      </div>
      <footer>
        <button class="voc-delete" data-b-clear aria-label="移除此批次" title="移除此批次">${ICONS.trash}</button>
        <small data-b-message></small>
        <button class="ops-btn" data-voc-close>稍后处理</button>
        <button class="ops-btn ops-btn-primary" data-b-generate disabled>正在预检…</button>
      </footer>`);
    dlg.classList.add('pc-preflight');
    const get=s=>dlg.querySelector(s);
    const actions={ready:'编辑',pending:'补充资料',error:'修改'};
    const list=get('[data-b-list]'), generate=get('[data-b-generate]'), error=get('.voc-error');
    const ctrl=new AbortController();
    dlg.addEventListener('close',()=>ctrl.abort(),{once:true});
    let entries=[],filter='all';
    function renderChecks() {
      const counts={all:entries.length,ready:0,pending:0,error:0};
      for (const row of entries) counts[row.status]++;
      if (!counts[filter]) filter='all';
      get('[data-b-filters]').innerHTML=Object.entries({all:'全部',...Batch.labels}).map(([key,label])=>
        `<button data-b-filter="${key}" aria-pressed="${key===filter}" ${counts[key]?'':'disabled'}>${label}<b>${counts[key]}</b></button>`).join('');
      get('[data-b-export]').hidden=counts.all===counts.ready;
      const rows=entries.filter(row=>filter==='all' || row.status===filter);
      list.innerHTML=`<table class="voc-table"><thead><tr><th>行号</th><th>商品信息</th><th>商品简介</th><th>预检结果</th><th>操作</th></tr></thead>
        <tbody>${rows.map(({line,data,media,status,record,matched,reason})=>{
          const name=record?.productName || data.productName || data.oldTitle || '未识别商品';
          const image=media.find(m=>m.ok)?.url;
          const meta=[data.oldTitle?'优化原标题':matched?'已匹配商品':data.productUrl&&!data.productName?'商品链接':'新建标题',
            media.length?`${media.filter(m=>m.ok).length}/${media.length} 张图片`:''].filter(Boolean);
          return `<tr><td>${Number(line)}</td><td><div class="voc-product">${reviewThumb({productName:name,category:record?.category,image})}
            <div><strong>${esc(name)}</strong><small>${meta.join(' · ')}</small></div></div></td>
            <td>${esc(data.sellingPoints || '—')}</td>
            <td><span class="pc-state" data-state="${status}">${Batch.labels[status]}</span>
              ${reason?`<small>${esc(reason)}</small>`:''}</td>
            <td><button class="voc-link" data-b-edit="${Number(line)}">${actions[status]}</button></td></tr>`;
        }).join('')}</tbody></table>`;
      get('[data-b-message]').textContent=counts.ready===counts.all ? '全部商品可生成' :
        counts.ready ? '仅生成通过预检的商品，其余 '+(counts.all-counts.ready)+' 款保留在本地' : '请先补充或修正商品资料';
      generate.disabled=!counts.ready;
      generate.innerHTML=vocIcon.star+'生成标题（'+counts.ready+'）';
    }
    async function load() {
      list.innerHTML='<p class="pc-loading">正在检查商品资料…</p>';
      const checked=await precheckTitleRows(batch.rows,store.getState(),ctrl.signal,(n,total)=>{
        list.firstChild.textContent='正在检查图片链接 '+n+' / '+total;
      });
      if (!dlg.open) return;
      entries=checked;
      renderChecks();
    }
    function edit(row) {
      const data=row.data, color=row.media.find(m=>m.color)?.color;
      const invalidImages=row.media.filter(m=>!m.ok);
      const extras=['productId','orderWords','trafficWords','compassWords','mustInclude','banWords'].filter(k=>data[k]);
      const modal=openReviewDialog('编辑商品资料 · 第 '+row.line+' 行',`
        <form><div class="voc-fields">
          ${row.reason?`<p class="pc-reminder">${esc(row.reason)}</p>`:''}
          ${titleFormField(data,'productName','商品名称','输入商品名称，或填写下方商品链接',300)}
          <label>商品简介<textarea class="ops-textarea" name="sellingPoints" rows="2" maxlength="600" placeholder="例如 500ml，304 不锈钢，适合日常通勤">${esc(data.sellingPoints || '')}</textarea></label>
          <div>
            <label>商品图片链接<textarea name="imageLinks" class="ops-textarea" rows="2" placeholder="一行一个图片链接">${esc(Batch.images(data.imageLinks).join('\n'))}</textarea></label>
            ${row.media.length?`<div class="pc-image-checks">
              ${row.media.map((m,i)=>m.ok?`<img src="${esc(m.url)}" alt="第 ${i+1} 张商品图" referrerpolicy="no-referrer">`:`<span>图 ${i+1}<br>失效</span>`).join('')}
              ${invalidImages.length?`<button type="button" class="voc-link" data-b-remove-images>移除失效链接（${invalidImages.length}）</button>`:''}
              ${color?`<button type="button" class="voc-link" data-b-color>确认并添加图片颜色「${color}」</button>`:''}
            </div>`:''}
          </div>
          ${titleFormField(data,'productUrl','商品链接','匹配本地商品分析',2048)}
          ${titleFormField(data,'oldTitle','原标题','填写后优化原标题，留空则新建',300)}
          ${extras.map(k=>titleFormField(data,k,Batch.fields[k][0],'')).join('')}
          <div role="alert" class="voc-error"></div>
        </div><footer><button type="button" class="ops-btn" data-voc-close>取消</button>
          <button type="submit" class="ops-btn ops-btn-primary">保存并重新检查</button></footer></form>`);
      const form=modal.querySelector('form'), controls=form.elements, button=form.querySelector('[type=submit]');
      const previews=form.querySelector('.pc-image-checks');
      if (previews) controls.imageLinks.oninput=()=>previews.remove();
      const remove=form.querySelector('[data-b-remove-images]');
      if (remove) remove.onclick=()=>{
        controls.imageLinks.value=row.media.filter(m=>m.ok).map(m=>m.url).join('\n');
        previews.querySelectorAll('span').forEach(node=>node.remove());
        remove.remove();
        controls.imageLinks.focus();
      };
      const add=form.querySelector('[data-b-color]');
      if (add) add.onclick=()=>{
        const field=controls.sellingPoints;
        if (!field.value.includes(color)) field.value=[field.value.trim(),color].filter(Boolean).join('，');
        add.hidden=true;
      };
      if (row.status==='pending') controls.sellingPoints.focus();
      const stop=new AbortController();
      modal.addEventListener('close',()=>stop.abort(),{once:true});
      form.onsubmit=async e=>{
        e.preventDefault();
        if (button.disabled) return;
        const next={source:data.source};
        for (const [key,value] of new FormData(form)) next[key]=value.trim();
        if (data.idImprecise && data.productId===next.productId) next.idImprecise=true;
        button.disabled=true;
        button.textContent='检查中…';
        try {
          const [checked]=await precheckTitleRows([{line:row.line,data:next}],store.getState(),stop.signal,()=>{});
          if (!modal.open) return;
          const updated=entries.map(item=>item===row?checked:item);
          saveTitleDraft(batch,updated);
          entries=updated;
          modal.close();
          renderChecks();
        } catch(err) {
          form.querySelector('.voc-error').textContent=err.message;
          button.disabled=false;
          button.textContent='保存并重新检查';
        }
      };
    }
    dlg.addEventListener('click',event=>{
      const btn=event.target.closest('button');
      if (!btn || btn.disabled) return;
      const data=btn.dataset;
      if (data.bFilter) {
        filter=data.bFilter;
        renderChecks();
        list.scrollTop=0;
      } else if (data.bEdit) edit(entries.find(row=>row.line===Number(data.bEdit)));
      else if ('bExport' in data) downloadRowsAsExcel('待处理商品.xlsx','待处理',Batch.exportProblems(entries));
      else if ('bClear' in data) {
        const confirm=openReviewDialog('移除待处理批次',`<p>确定移除「${esc(batch.name)}」中未生成的商品？已生成的标题会保留。</p>
          <footer><button class="ops-btn" data-voc-close>取消</button><button class="ops-btn ops-btn-primary" data-b-confirm>移除</button></footer>`);
        confirm.querySelector('[data-b-confirm]').onclick=()=>{
          confirm.close();
          try { saveTitleDraft(batch,[]); dlg.close(); }
          catch (err) { error.textContent=err.message; }
        };
      }
    });
    generate.onclick=()=>{
      const ready=entries.filter(row=>row.status==='ready');
      if (!ready.length || generate.disabled) return;
      generate.disabled=true;
      const remaining=entries.filter(row=>row.status!=='ready');
      try {
        saveTitleDraft(batch,remaining);
        const records=ready.map(row=>({...row.record,batch:batch.id,importLine:row.line}));
        saveNewTitles(records,batch.id);
        showToast('已生成 '+ready.length+' 款商品标题'+(remaining.length?'，还有 '+remaining.length+' 款待处理':''));
      } catch(err) {
        error.textContent=err.message;
        generate.disabled=false;
        try { saveTitleDraft(batch,entries); } catch { error.textContent+=' 请先导出待处理商品。'; }
      }
    };
    load().catch(err=>{ error.textContent=err.message; list.innerHTML=''; });
  }

  function exportTitles(rows) {
    if(!rows.length) return;
    if(ui.titleKind!=='product') {
      const output=Creatives.exportRows(rows);
      if (!output.length) return showToast('暂无可导出的标题');
      return downloadRowsAsExcel(titleKinds[ui.titleKind].label+'标题.xlsx','优化结果',output);
    }
    downloadRowsAsExcel('商品标题优化.xlsx','优化结果',rows.map(r=>{
      const {variants:v,keywordGroups,summary} = Titles.analyse(r);
      return {原行号:r.importLine || '',商品名称:r.productName,商品ID:r.productId || '',商品链接:r.productUrl || '',
        商品图片链接:(r.imageLinks || []).join('\n'),模式:productTitleMode(r),商品简介:r.sellingPoints || '',
        原标题:r.oldTitle || '',标题思路:summary,综合推荐:v[0].text,搜索优化:v[1].text,卖点突出:v[3].text,场景优化:v[2].text,
        ...Object.fromEntries(keywordGroups.map(({label,words,example})=>[label,
          (example && words.length?'（示例）':'')+words.join('、')])),生成时间:r.at,来源:r.source};
    }));
  }

  // 只存小图，避免把原图和拍摄信息写入浏览器历史。
  async function titlePhoto(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10*1024*1024) {
      throw new Error('请选择 10 MB 以内的 JPG、PNG 或 WebP 图片');
    }
    const img = await createImageBitmap(file).catch(()=>{ throw new Error('无法读取这张图片，请更换图片'); });
    try {
      const scale = Math.min(1,320/Math.max(img.width,img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(img.width*scale));
      canvas.height = Math.max(1,Math.round(img.height*scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/jpeg',0.78);
    } finally { img.close(); }
  }

  // 取首图中部的常见色，仅供用户确认，背景色不能自动成为商品属性。
  function titlePhotoColor(image) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 20;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image,0,0,20,20);
    const pixels = ctx.getImageData(4,4,12,12).data;
    const counts = new Map();
    const swatches = {黑色:[30,30,30],灰色:[140,140,140],粉色:[245,160,185],红色:[210,48,56],
      橙色:[232,123,40],黄色:[240,211,65],棕色:[130,78,41],米色:[222,204,175],绿色:[80,161,95],
      蓝色:[66,128,217],紫色:[153,90,197],青色:[73,185,184]};
    for (let i=0;i<pixels.length;i+=4) {
      const [r,g,b] = pixels.subarray(i,i+3);
      if (Math.min(r,g,b)>220) continue;
      let closest, distance = Infinity;
      for (const [name,[x,y,z]] of Object.entries(swatches)) {
        const diff = (x-r)**2 + (y-g)**2 + (z-b)**2;
        if (diff<distance) { closest = name; distance = diff; }
      }
      counts.set(closest,(counts.get(closest) || 0)+1);
    }
    return [...counts].filter(([,n])=>n>=30).sort((a,b)=>b[1]-a[1])[0]?.[0];
  }

  function openTitleForm(base) {
    const r = base || {}, state = store.getState();
    const original = r.oldTitle || r.productName || '';
    const dlg = openReviewDialog('商品卡标题',`
      <form class="pc-form"><div class="voc-fields">
        <div data-ttl-single class="ttl-fields">
          <div>
            <div class="voc-field-row"><label for="pc-title">${r.oldTitle?'原标题':'商品名称'}<i aria-hidden="true"> *</i></label></div>
            <textarea class="ops-textarea" id="pc-title" name="${r.oldTitle?'oldTitle':'productName'}" maxlength="300"
              rows="${r.oldTitle?2:1}" placeholder="输入商品名称、原标题或直接粘贴商品链接" required>${esc(original)}</textarea>
            <div id="pc-link-panel" ${r.productUrl?'':'hidden'}>
              <input class="ops-input" name="productUrl" aria-label="商品链接" placeholder="粘贴商品链接" value="${esc(r.productUrl || '')}">
              <small data-ttl-match role="status"></small>
            </div>
          </div>
          <label>商品简介<span>（选填）</span>
            <textarea name="sellingPoints" class="ops-textarea" rows="3" maxlength="600" placeholder="写下规格、材质、卖点或用途，例如 15cm，短毛绒，金属挂扣，适合挂在书包上">${esc(r.sellingPoints || '')}</textarea>
          </label>
          <div>
            <div class="voc-field-row"><div>商品图片<span>（选填）</span></div><small data-pc-count></small></div>
            <div class="pc-images">
              <div data-pc-images></div>
              <label class="voc-upload">${vocIcon.plus}<input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="添加商品图片"></label>
              <div class="pc-photo-info">
                <small data-pc-note></small>
                <button type="button" class="voc-link" data-pc-color hidden></button>
              </div>
            </div>
          </div>
        </div>
        <div class="pc-reminder" data-pc-warning hidden role="alert">
          <strong>商品信息较少，生成的标题可能与原文相似</strong>
          <p></p><button type="button" class="voc-link" data-pc-supplement>补充资料${vocIcon.next}</button>
        </div>
        <div data-ttl-batch hidden>
          <div class="ops-segmented" role="group" aria-label="批量录入方式">
            <button type="button" data-b-source="sheet">${ICONS.table}上传表格</button>
            <button type="button" data-b-source="links">${ICONS.link}粘贴商品链接</button>
          </div>
          <div data-b-sheet>
            <label class="voc-upload">${ICONS.upload}<strong>选择或拖入商品表格</strong><small>支持 Excel、CSV，每行一款商品</small>
              <input type="file" accept=".xls,.xlsx,.csv" aria-label="选择标题表格"></label>
            <div class="pc-template-download">
              <a class="voc-link" href="./ops-assets/product-title-template.xlsx" download="商品标题导入模板.xlsx">${ICONS.download}下载导入模板</a>
            </div>
          </div>
          <label data-b-links hidden>商品链接<textarea class="ops-textarea" rows="6" placeholder="每行一个商品链接"></textarea>
            <small>优先匹配本地商品分析，未匹配的商品可在预检时补充。</small>
          </label>
        </div>
        <div role="alert" class="voc-error"></div>
      </div>
      <footer>${base?'':'<button type="button" class="voc-link" data-pc-batch></button>'}
        <button type="button" class="ops-btn" data-voc-close>取消</button>
        <button class="ops-btn ops-btn-primary" type="submit"></button></footer></form>`);
    const get = selector => dlg.querySelector(selector);
    const form = get('form'), controls = form.elements;
    const file = get('[data-ttl-batch] input'), error = get('.voc-error');
    const link = controls.productUrl, title = get('#pc-title');
    const submit = get('[type=submit]'), picker = get('.pc-images input'), batchToggle = get('[data-pc-batch]');
    const photos = [...(r.photos || [])];
    let batchMode = false, source = 'sheet';
    const warning=get('[data-pc-warning]'), links=get('[data-b-links] textarea');
    function chooseSource(next) {
      source=next;
      for (const btn of form.querySelectorAll('[data-b-source]')) {
        const active=btn.dataset.bSource===source;
        btn.classList.toggle('active',active);
        btn.setAttribute('aria-pressed',active);
      }
      get('[data-b-sheet]').hidden=source!=='sheet';
      get('[data-b-links]').hidden=source!=='links';
      error.textContent='';
      if (source==='links') links.focus();
    }
    function resetWarning() {
      warning.hidden=true;
      submit.innerHTML=batchMode ? '开始预检'+vocIcon.next : vocIcon.star+'生成标题';
    }
    form.addEventListener('input',()=>{ error.textContent=''; resetWarning(); });
    get('[data-pc-supplement]').onclick=()=>{ resetWarning(); controls.sellingPoints.focus(); };
    function setBatchMode(enabled) {
      batchMode = enabled;
      error.textContent = '';
      get('[data-ttl-single]').hidden = title.disabled = batchMode;
      get('[data-ttl-batch]').hidden = file.disabled = !batchMode;
      if (batchToggle) batchToggle.innerHTML = batchMode ? vocIcon.back+'返回单品' : ICONS.table+'批量导入';
      get('header h3').textContent=batchMode?'批量导入商品':'商品卡标题';
      resetWarning();
      if (batchMode) chooseSource(source);
      if (!batchMode) title.focus();
    }
    setBatchMode(false);
    batchToggle?.addEventListener('click',()=>setBatchMode(!batchMode));

    let matchedName = StoreLib.isSafeUrl(link.value) ? Titles.lookup({productUrl:link.value},state)?.productName || '' : '';
    function matchProduct() {
      const url = link.value.trim();
      const product = StoreLib.isSafeUrl(url) && Titles.lookup({productUrl:url},state);
      if (product || title.value === matchedName) title.value = product?.productName || '';
      matchedName = product?.productName || '';
      get('[data-ttl-match]').textContent = product ? '已匹配商品分析 · ' + product.sourceLabel :
        url ? '未匹配到本地商品，请在上方手动填写。' : '';
    }
    link.addEventListener('input', matchProduct);
    link.addEventListener('blur',()=>{ if (!link.value.trim()) get('#pc-link-panel').hidden = true; });
    title.addEventListener('input',()=>{
      const url = title.value.trim();
      if (!/^https?:\/\/\S+$/i.test(url)) return;
      link.value = url;
      title.value = '';
      get('#pc-link-panel').hidden = false;
      matchProduct();
    });
    function drawPhotos() {
      get('[data-pc-count]').textContent = photos.length+' / 3';
      get('[data-pc-images]').innerHTML = photos.map((src,i)=>`<div><img src="${esc(src)}" alt="商品图 ${i+1}">
        <button type="button" aria-label="删除商品图 ${i+1}" data-pc-remove="${i}">${vocIcon.close}</button></div>`).join('');
      picker.parentElement.hidden = photos.length >= 3;
      const note = get('[data-pc-note]'), confirm = get('[data-pc-color]');
      note.textContent = photos.length ? '首张图片作为封面，规格和材质请填写在简介里。' : '支持拖入 JPG、PNG、WebP 图片，首张作为封面。';
      confirm.hidden = true;
      const first = get('[data-pc-images] img');
      if (!first) return;
      first.onload = ()=>{
        if (!first.isConnected) return;
        const color = titlePhotoColor(first);
        if (!color || controls.sellingPoints.value.includes(color)) return;
        note.textContent = '首图取色 · 请核对商品实际颜色';
        confirm.textContent = '+ 将「'+color+'」加入简介';
        confirm.hidden = false;
        confirm.onclick = ()=>{
          const field = controls.sellingPoints;
          if (!field.value.includes(color)) {
            const next = [field.value.trim(), color].filter(Boolean).join('，');
            if (next.length>field.maxLength) return error.textContent = '请先精简商品简介';
            field.value = next;
            resetWarning();
          }
          note.textContent = '已将「'+color+'」加入商品简介';
          confirm.hidden = true;
        };
      };
    }
    drawPhotos();
    async function addPhotos(files) {
      if (!files.length || submit.disabled) return;
      if (photos.length + files.length > 3) return error.textContent = '最多可添加 3 张商品图片';
      submit.disabled = picker.disabled = true;
      error.textContent = '';
      try {
        const added = [];
        for (const file of files) added.push(await titlePhoto(file));
        photos.push(...added);
        drawPhotos();
      } catch (err) { error.textContent = err.message; }
      finally { submit.disabled = picker.disabled = false; }
    }
    picker.onchange = ()=>{ addPhotos([...picker.files]); picker.value=''; };
    get('.pc-images').ondragover = e=>e.preventDefault();
    get('.pc-images').ondrop = e=>{ e.preventDefault(); addPhotos([...e.dataTransfer.files]); };
    file.addEventListener('change',()=>{
      get('[data-ttl-batch] strong').textContent = file.files[0]?.name || '选择或拖入商品表格';
    });
    form.addEventListener('click',e=>{
      const remove = e.target.closest('[data-pc-remove]');
      if (remove) {
        photos.splice(Number(remove.dataset.pcRemove),1);
        error.textContent = '';
        drawPhotos();
      }
      const tab=e.target.closest('[data-b-source]');
      if (tab) chooseSource(tab.dataset.bSource);
    });
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      if (submit.disabled) return;
      const originalLabel = submit.innerHTML;
      submit.disabled = true;
      error.textContent = '';
      try {
        if (batchMode) {
          const fromFile=source==='sheet';
          if (fromFile && !file.files.length) throw new Error('请选择要导入的表格');
          const chosen=file.files[0];
          const batch={id:crypto.randomUUID(),name:fromFile?chosen.name:'商品链接 · '+StoreLib.localDate()};
          submit.textContent='读取中…';
          get('.voc-fields').inert=true;
          try {
            if (fromFile) {
              const sheet=await new Promise((resolve,reject)=>parseUploadedSheet(chosen,(err,data)=>err?reject(err):resolve(data),true,Batch.readSheet));
              if (!sheet.length) throw new Error('表格没有数据，请使用导入模板');
              batch.rows=Batch.sheetRows(sheet);
            } else batch.rows=Batch.linkRows(links.value);
            if (!batch.rows.length) throw new Error(fromFile?'未找到可导入的商品行':'请粘贴商品链接，每行一个');
          } finally { get('.voc-fields').inert=false; }
          if (!dlg.open) return;
          saveTitleDraft(batch,batch.rows);
          dlg.close();
          openTitlePreview(batch);
          return;
        }
        let rows;
        const input = {...Object.fromEntries(new FormData(form)),titleMode:r.oldTitle?'optimize':'create',photos};
        if (input.productUrl && !StoreLib.isSafeUrl(input.productUrl.trim())) {
          get('#pc-link-panel').hidden = false;
          link.focus();
          throw new Error('请填写完整的商品链接，或清空链接后手动输入');
        }
        if (base && input.productUrl === (r.productUrl || '') && title.value === original) {
          Object.assign(input,{productId:r.productId,category:r.category,source:r.source});
          if (r.oldTitle) input.productName = r.productName;
        }
        const record = Titles.create(input,state);
        const check=Batch.quality(record);
        if (check.status==='error') throw new Error(check.reason);
        if (check.status==='pending' && warning.hidden) {
          warning.querySelector('p').textContent=check.reason+'，也可以只用当前信息继续生成。';
          warning.hidden=false;
          submit.disabled=false;
          submit.textContent='继续生成';
          warning.scrollIntoView({block:'nearest'});
          return;
        }
        if (r.imageLinks?.length && input.productUrl===(r.productUrl || '')) {
          record.imageLinks=r.imageLinks;
          record.image=r.imageLinks[0];
        }
        submit.textContent = '生成中…';
        const request = new AbortController();
        dlg.addEventListener('close',()=>request.abort(),{once:true});
        const timeout = setTimeout(()=>request.abort(),15000);
        try {
          form.querySelector('.voc-fields').inert = true;
          rows = [await Titles.refine(window.LanguageModel,record,request.signal)];
        } finally {
          clearTimeout(timeout);
          form.querySelector('.voc-fields').inert = false;
        }
        if (!dlg.open) return;
        saveNewTitles(rows);
      } catch (err) {
        error.textContent = err.message;
        submit.innerHTML = originalLabel;
        submit.disabled = false;
      }
    });
  }

  function titleFormField(r,key,label,hint,max=250) {
    return `<label>${label}<input class="ops-input" name="${key}" maxlength="${max}" placeholder="${hint}" value="${esc(r[key])}"></label>`;
  }

  // 只在当前标签页暂存未完成的链接，刷新后可继续处理。
  function readAdPending() {
    try {
      const data=JSON.parse(sessionStorage.getItem(StoreLib.STORAGE_KEY+':qc-pending') || '[]');
      return data.filter(item=>item?.batch && (item.plans?.length || (item.links && Array.isArray(item.lines))));
    } catch { return []; }
  }

  function saveAdPending() {
    try { sessionStorage.setItem(StoreLib.STORAGE_KEY+':qc-pending',JSON.stringify(ui.adPending)); }
    catch { /* 存储不可用时，当前页面仍可继续处理。 */ }
  }

  function adFormFields(r) {
    const amount=Number(r.amount);
    return `<div>
        <div class="voc-field-row qc-guide">
          <span>每行一个千川计划，同一计划的多个链接用空格分隔。</span>
          <button type="button" class="voc-link" data-qc-example>${ICONS.link}填入示例</button>
        </div>
        <div class="qc-plans">
          <div class="qc-grid qc-labels" aria-hidden="true"><span>计划</span><span>商品链接 <i>*</i></span><span>自定义要求 <small>选填</small></span><span></span></div>
          <div data-qc-list></div>
          <button type="button" class="voc-link qc-add" data-qc-add>${vocIcon.plus}添加计划</button>
        </div>
        <div class="qc-status" role="status">${svgIcon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>')}<span id="qc-match"></span></div>
      </div>
      <div class="qc-amount">
        <div><label for="qc-amount">每个计划生成数量</label><small id="qc-limit">最多 ${Creatives.adAmountMax} 条</small></div>
        <div class="qc-stepper">
          <button type="button" aria-label="减少一条" data-qc-less>${svgIcon('<path d="M5 12h14"/>')}</button>
          <input type="number" inputmode="numeric" name="amount" id="qc-amount"
            min="1" max="${Creatives.adAmountMax}" step="1" value="${Creatives.validAdAmount(amount)?amount:1}" required aria-describedby="qc-limit">
          <button type="button" aria-label="增加一条" data-qc-more>${vocIcon.plus}</button>
        </div>
      </div>`;
  }

  function bindAdLinks(form,base,state) {
    const get=selector=>form.querySelector(selector);
    const list=get('[data-qc-list]'), match=get('#qc-match');
    const retry=ui.adPending.includes(base) ? base : null;
    const example=get('[data-qc-example]'), submit=get('[type=submit]'), error=get('.voc-error');
    const amount=form.elements.amount, less=get('[data-qc-less]'), more=get('[data-qc-more]');
    const estimate=get('.qc-estimate');
    const examples=Titles.unique(state.reviewAnalyses.filter(p=>p.sourceLabel==='示例数据').map(p=>p.productUrl));
    let rows=[], ready=0, lastLine=retry?.lastLine || 0;
    const initial=retry ? retry.plans || retry.links.split('\n').map((links,i)=>({links,importLine:retry.lines[i]})) :
      [{links:base.products?.map(p=>p.productUrl).join(' ') || base.productUrl,requirement:base.requirement}];

    function planElement(plan={}) {
      const el=document.createElement('div');
      el.className='qc-grid qc-plan';
      if(retry) el.dataset.line=plan.importLine || ++lastLine;
      el.innerHTML=`<strong class="qc-index"></strong>
        <div class="qc-links-cell"><label><span>商品链接 *</span>
          <input type="text" class="ops-input" name="links" autocomplete="off" spellcheck="false" placeholder="粘贴一个或多个商品链接" value="${esc(plan.links || '')}"></label>
          <div class="qc-matches"></div></div>
        <label class="qc-request"><span>自定义要求（选填）</span>
          <textarea class="ops-textarea" name="requirement" rows="2" placeholder="例如，突出送礼场景，用问句">${esc(plan.requirement || '')}</textarea></label>
        <button type="button" class="voc-delete" data-qc-remove>${ICONS.trash}</button>`;
      return el;
    }
    function readPlans() {
      return Array.from(list.children,(el,i)=>({
        links:el.querySelector('input').value,requirement:el.querySelector('textarea').value,
        importLine:Number(el.dataset.line) || i+1
      }));
    }
    function updateAmount() {
      const n=amount.valueAsNumber, valid=Creatives.validAdAmount(n);
      amount.setCustomValidity(valid?'':'请输入 1～'+Creatives.adAmountMax+' 的整数');
      get('#qc-limit').textContent=valid?'最多 '+Creatives.adAmountMax+' 条':amount.validationMessage;
      less.disabled=n<=1;
      more.disabled=n>=Creatives.adAmountMax;
      submit.disabled=!ready || !valid;
      estimate.hidden=submit.disabled;
      estimate.querySelector('b').textContent=valid ? ready*n : '';
    }
    less.onclick=()=>{ amount.stepDown(); amount.dispatchEvent(new Event('input',{bubbles:true})); };
    more.onclick=()=>{ amount.stepUp(); amount.dispatchEvent(new Event('input',{bubbles:true})); };
    amount.oninput=updateAmount;
    function inspect() {
      error.textContent='';
      const plans=readPlans();
      const all=Creatives.inspectAdPlans(plans,state);
      rows=all.filter(r=>r.input || r.requirement);
      ready=rows.filter(r=>r.status==='ready').length;
      const failed=rows.length-ready;
      example.hidden=!!retry || !!rows.length || !examples.length;
      Array.from(list.children).forEach((el,i)=>{
        const r=all[i], name='计划 '+r.importLine;
        el.querySelector('.qc-index').textContent=name;
        const input=el.querySelector('input');
        input.setAttribute('aria-label',name+' 商品链接');
        input.setAttribute('aria-invalid',String(!!(r.input || r.requirement) && r.status==='error'));
        el.querySelector('textarea').setAttribute('aria-label',name+' 自定义要求');
        const remove=el.querySelector('[data-qc-remove]');
        remove.setAttribute('aria-label','删除'+name);
        remove.disabled=plans.length===1;
        const tokens=r.items.filter(item=>item.status!=='duplicate').map(item=>`<button type="button" class="qc-tag ${item.status}" data-qc-drop="${item.line-1}"
          title="${esc(item.url)}" aria-label="移除${esc(item.product?.productName || '链接 '+item.line)}"><span>${esc(item.product?.productName || '链接 '+item.line+' 未匹配')}</span>${vocIcon.close}</button>`);
        const duplicates=r.items.length-tokens.length;
        el.querySelector('.qc-matches').innerHTML=tokens.join('')+
          (duplicates?`<small>已去重 ${duplicates} 条</small>`:'')+
          (!r.items.length && (r.input || r.requirement)?`<small class="qc-invalid">${esc(r.reason)}</small>`:'');
      });
      match.textContent=rows.length ? '已匹配 '+ready+' 个计划，共 '+rows.reduce((n,r)=>n+(r.status==='ready'?r.products.length:0),0)+' 款商品'+
        (failed?' · '+failed+' 个计划待处理':'') : '仅匹配本地商品分析和标题记录，自动去除同一计划内的重复商品。';
      updateAmount();
      submit.innerHTML=vocIcon.star+(failed && ready?'仅生成 '+ready+' 个计划':ready>1?'批量生成标题':'生成标题');
    }
    function addPlan(after) {
      const el=planElement();
      after.after(el);
      inspect();
      el.querySelector('input').focus();
    }
    get('[data-qc-add]').onclick=()=>addPlan(list.lastElementChild);
    example.onclick=()=>{
      const first=planElement({links:examples.slice(0,2).join(' '),requirement:'突出生日送礼场景'});
      const second=planElement({links:examples[2] || examples[0],requirement:'口语化，用问句吸引关注'});
      list.replaceChildren(first,second);
      inspect();
    };
    list.onclick=e=>{
      const button=e.target.closest('button');
      if(!button) return;
      const plan=button.closest('.qc-plan');
      if(button.hasAttribute('data-qc-remove')) plan.remove();
      if(button.hasAttribute('data-qc-drop')) {
        const row=rows.find(r=>r.line===Array.from(list.children).indexOf(plan)+1);
        const drop=row.items[Number(button.dataset.qcDrop)];
        plan.querySelector('input').value=row.items.filter(item=>item!==drop && item.duplicateOf!==drop.line).map(item=>item.url).join(' ');
      }
      inspect();
    };
    list.onkeydown=e=>{
      if(e.key==='Enter' && !e.isComposing && e.target.name==='links') {
        e.preventDefault();
        addPlan(e.target.closest('.qc-plan'));
      }
    };
    // 多行按计划拆分。支持从表格粘贴「商品链接 + 自定义要求」两列。
    list.onpaste=e=>{
      if(e.target.name!=='links') return;
      const text=e.clipboardData?.getData('text/plain')?.trim();
      if(!text || (!/[\r\n\t]/.test(text) && !/^https?:\/\//i.test(text))) return;
      const input=e.target, plan=input.closest('.qc-plan');
      const lines=text.split(/\r\n?|\n/).filter(line=>line.trim());
      const [links,...notes]=lines.shift().split('\t');
      const before=input.value.slice(0,input.selectionStart), after=input.value.slice(input.selectionEnd);
      e.preventDefault();
      input.setRangeText((before && !/\s$/.test(before)?' ':'')+links+(after && !/^\s/.test(after)?' ':''),input.selectionStart,input.selectionEnd,'end');
      if(notes.length) plan.querySelector('textarea').value=notes.join(' ');
      let cursor=plan;
      for(const line of lines) {
        const [links,...parts]=line.split('\t');
        const el=planElement({links,requirement:parts.join(' ')});
        cursor.after(el);
        cursor=el;
      }
      inspect();
    };
    list.oninput=inspect;
    list.replaceChildren(...initial.map(planElement));
    inspect();
    list.querySelector('input').focus();
    form.onsubmit=async e=>{
      e.preventDefault();
      if(submit.disabled) return;
      inspect();
      if(submit.disabled) return;
      const options={amount:amount.valueAsNumber};
      const {records,failed}=Creatives.generateAdLinks(rows,options,state,retry);
      if (!records.length) {
        error.textContent='计划 '+failed[0].importLine+' · '+failed[0].reason;
        error.scrollIntoView({block:'nearest'});
        return;
      }
      if(window.LanguageModel?.availability && records.some(r=>r.requirement)){
        const controller=new AbortController(), dialog=form.closest('dialog');
        dialog.addEventListener('close',()=>controller.abort(),{once:true});
        submit.disabled=true;
        submit.textContent='生成中…';
        get('.voc-fields').inert=true;
        try {
          for (const [i,r] of records.entries()) {
            if(!dialog.open) return;
            if(r.requirement) {
              const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
              records[i]=await Creatives.refineAdPlan(window.LanguageModel,r,signal);
            }
          }
          if(!dialog.open) return;
        } finally {
          get('.voc-fields').inert=false;
          inspect();
        }
      }
      const prior=ui.adPending;
      ui.adPending=prior.filter(item=>item!==base);
      if(failed.length) ui.adPending.push({...options,plans:failed.map(row=>({links:row.input,requirement:row.requirement,importLine:row.importLine})),
        batch:records[0].batch,lastLine:retry ? lastLine : list.children.length,
        count:failed.length,reason:failed.length===1?failed[0].reason:'请检查各计划的商品链接或生成要求'});
      try {
        saveNewTitles(records,records[0].batch);
      } catch(err) {
        ui.adPending=prior;
        error.textContent=err.message;
        error.scrollIntoView({block:'nearest'});
        return;
      }
      saveAdPending();
      const total=records.reduce((sum,r)=>sum+r.variants.length,0);
      showToast(`已为 ${records.length} 个计划生成 ${total} 条标题`+(failed.length?'，'+failed.length+' 个计划待处理':''));
    };
  }

  function openCreativeForm(base) {
    const video = ui.titleKind==='video', state=store.getState(), r=base || {};
    const field = (key,label,hint,max)=>titleFormField(r,key,label,hint,max);
    const sample = Creatives.samples[ui.titleKind];
    const library = video ? (state.promoIntel.uploadLibrary || []).map(m=>({
      name:m.productName,productName:m.productName,script:m.sellingPoint,source:'示例素材'
    })) : [];
    if (video && window.getAssetItem) {
      for(let i=0; ;i++) {
        const item=window.getAssetItem('video',i);
        if(!item) break;
        if(!item.deleted) library.push({name:item.name,script:item.script || item.subtitle || '',source:'创作平台'});
      }
    }
    const dlg = openReviewDialog(video ? (base?'重新优化':'新建优化')+' · '+titleKinds[ui.titleKind].label : '千川创意标题',`<form data-ttl-create${video?'':' class="pc-form qc-form"'}>
      <div class="voc-fields ttl-fields">
      ${video ? `
        <div class="ops-segmented">${['视频文案','选择素材','作品链接'].map((label,i)=>
          `<button type="button" data-ttl-video-mode="${i}">${label}</button>`).join('')}</div>
        <div data-ttl-media hidden>
          <label>创作平台素材<select class="ops-select" name="material"><option value="">选择视频素材</option>
            ${library.map((m,i)=>`<option value="${i}">${esc(m.name)} · ${m.source}</option>`).join('')}</select></label>
          <div class="voc-field-row"><small data-ttl-file-name>也可以选择本地视频预览</small>
            <button type="button" class="voc-link" data-ttl-choose>选择本地视频</button></div>
          <input type="file" accept="video/*" data-ttl-file hidden>
          <video class="ttl-preview" controls preload="metadata" hidden></video>
        </div>
        <div data-ttl-link-wrap hidden>${field('videoUrl','作品链接','粘贴视频链接，匹配本地视频分析',1500)}
          <small data-ttl-link-status></small></div>
        <div><div class="voc-field-row"><label for="ttl-script">视频内容或口播</label>
          <button type="button" class="voc-link" data-ttl-example>填入示例</button></div>
          <textarea class="ops-textarea" id="ttl-script" name="script" rows="4" maxlength="5000" placeholder="描述视频拍了什么，或直接粘贴口播、字幕">${esc(r.script)}</textarea>
          <small data-ttl-tip hidden>本地仅使用填写的内容生成标题，请确认实际画面。</small></div>
        <div class="ttl-pair">${field('productName','关联商品（选填）','输入商品名称',80)}
          <label>发布目的<select name="goal" class="ops-select">${videoOptions(Object.fromEntries(Creatives.directions.map(v=>[v,v])),r.goal)}</select></label></div>
        <details><summary>更多设置</summary>
          ${field('oldTitle','视频原标题','填写需要优化的标题')}
          ${field('topicWords','参考话题','仅选用与视频内容相符的话题')}
          ${field('banWords','禁用词','多个词用逗号分隔')}
        </details>` : adFormFields(r)}
        <div role="alert" class="voc-error"></div>
      </div>
      <footer>${video?'':'<output class="qc-estimate" for="qc-amount" hidden>预计生成 <b></b> 条标题</output>'}
        <button type="button" class="ops-btn" data-voc-close>取消</button>
        <button class="ops-btn ops-btn-primary" type="submit">${vocIcon.star}${video?'开始优化':'生成标题'}</button></footer>
    </form>`);
    const form=dlg.querySelector('form'), c=form.elements, error=form.querySelector('.voc-error');
    const get=selector=>form.querySelector(selector);
    function fill(values) {
      for (const [key,value] of Object.entries(values)) if (c.namedItem(key)) c.namedItem(key).value=value;
      error.textContent='';
    }
    let source=r.source || '', assetName=r.assetName || '';
    function modes(attr,initial,action) {
      const nodes=form.querySelectorAll('['+attr+']');
      const show=value=>{
        error.textContent='';
        for (const b of nodes) {
          const on=b.getAttribute(attr)===value;
          b.classList.toggle('active',on);
          b.setAttribute('aria-pressed',on);
        }
        action(value);
      };
      nodes.forEach(b=>b.onclick=()=>show(b.getAttribute(attr)));
      show(initial);
    }
    if(video) {
      const preview=get('video'), file=get('[data-ttl-file]');
      const clearPreview=()=>{
        if(preview.src) URL.revokeObjectURL(preview.src);
        preview.removeAttribute('src');
        preview.hidden=true;
        file.value='';
        get('[data-ttl-file-name]').textContent='也可以选择本地视频预览';
      };
      dlg.addEventListener('close',clearPreview,{once:true});
      let previous;
      modes('data-ttl-video-mode',r.videoUrl?'2':r.assetName?'1':'0',mode=>{
        if(previous!==undefined && mode!==previous) {
          clearPreview();
          assetName=source='';
          fill({material:'',videoUrl:'',script:'',oldTitle:'',topicWords:'',productName:''});
        }
        previous=mode;
        get('[data-ttl-media]').hidden=mode!=='1';
        get('[data-ttl-link-wrap]').hidden=mode!=='2';
        get('[data-ttl-tip]').hidden=mode==='0';
        c.videoUrl.disabled=mode!=='2';
        const index=library.findIndex(m=>m.name===assetName);
        c.material.value=index>=0?String(index):'';
        if(assetName) get('[data-ttl-file-name]').textContent=assetName;
      });
      get('[data-ttl-choose]').onclick=()=>file.click();
      file.onchange=()=>{
        const f=file.files[0];
        if (!f) return;
        clearPreview();
        preview.src=URL.createObjectURL(f);
        preview.hidden=false;
        get('[data-ttl-file-name]').textContent=assetName=f.name;
        source='本地视频';
        fill({material:'',productName:'',script:'',oldTitle:'',topicWords:''});
      };
      c.material.onchange=()=>{
        clearPreview();
        const item=library[c.material.value];
        assetName=item?.name || '';
        source=item?.source || '';
        fill({script:item?.script || '',productName:item?.productName || '',oldTitle:'',topicWords:''});
      };
      c.videoUrl.oninput=()=>{
        const work=state.videoComments.flatMap(v=>v.works || []).find(w=>w.url && w.url===c.videoUrl.value.trim());
        source=work?'视频分析':'手动补充';
        get('[data-ttl-link-status]').textContent=work?'已匹配本地作品标题，请核对内容。':'未匹配本地作品，请填写视频内容。';
        fill({script:work?.title || '',oldTitle:work?.title || '',productName:'',topicWords:''});
      };
      get('[data-ttl-example]').onclick=()=>{
        get('[data-ttl-video-mode="0"]').click();
        fill(sample);
        source='示例数据';
      };
    } else {
      return bindAdLinks(form,r,state);
    }
    form.onsubmit=e=>{
      e.preventDefault();
      const input={...Object.fromEntries(new FormData(form)),assetName,source};
      try {
        saveNewTitles([Creatives.video(input)]);
      } catch(err) {
        error.textContent=err.message;
      }
    };
  }

  function saveNewTitles(rows,batch='') {
    const prev = ui.titleId, filters=currentTitleFilters();
    ui.titleId = batch ? '' : rows[0].id;
    ui.titleFilters[ui.titleKind] = {query:'',period:'',batch};
    try { store.saveTitleOptimizations(rows); }
    catch (err) { ui.titleId = prev; ui.titleFilters[ui.titleKind] = filters; throw err; }
    scrollReviewTop();
  }

  function editVideoFields(r) {
    const data={topics:r.topics.join(' '),searchWords:r.searchWords.join('、'),anchor:r.anchor};
    const dlg=openReviewDialog('编辑发布信息',`<form><div class="voc-fields">
      ${titleFormField(data,'topics','推荐话题','多个话题用空格分隔')}
      ${titleFormField(data,'searchWords','看后搜词','多个词用逗号分隔')}
      ${titleFormField(data,'anchor','商品锚点标题','不挂商品可留空',80)}
      <div class="voc-error" role="alert"></div></div>
      <footer><button type="button" class="ops-btn" data-voc-close>取消</button><button class="ops-btn ops-btn-primary" type="submit">保存</button></footer></form>`);
    dlg.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const values=Object.fromEntries(new FormData(e.target));
      try {
        if(Titles.banned(r).some(w=>Object.values(values).some(t=>Titles.has(t,w)))) throw new Error('请移除风险词或禁用词');
        store.saveTitleOptimizations([{...r,topics:Creatives.topics(values.topics,r),searchWords:Titles.split(values.searchWords),anchor:values.anchor.trim()}]);
      } catch(err) { dlg.querySelector('.voc-error').textContent=err.message; }
    };
  }


  function editTitle(r,i,word) {
    const product=titleKind(r)==='product';
    const variants = product ? Titles.analyse(r).variants : r.variants.map((text,j)=>({text,name:r.directions[j]}));
    const old = variants[i].text;
    const add = word && !Titles.has(old,word) ? ' '+word : '';
    const dlg = openReviewDialog('编辑' + variants[i].name,`<form>
      <div class="voc-fields"><label>${titleKinds[titleKind(r)].label}标题<textarea name="title" class="ops-textarea" rows="3" autofocus>${esc(old + add)}</textarea></label>
        <div class="voc-field-row"><small class="ttl-length"></small>${word?`<small>${add?'已加入，请核实':'已包含'}「${esc(word)}」</small>`:''}</div>
        <div role="alert" class="voc-error"></div></div>
      <footer><button class="ops-btn" type="button" data-voc-close>取消</button>
        <button class="ops-btn ops-btn-primary" type="submit">保存</button></footer></form>`);
    const field = dlg.querySelector('textarea'), error = dlg.querySelector('.voc-error');
    function check() {
      const {length,ok,issues} = product ? Titles.validate(field.value,r) : Creatives.check(field.value,r,i);
      dlg.querySelector('.ttl-length').textContent = length + (product?' / 60 字符':' / '+Creatives.limits[r.kind]+' 字');
      error.textContent = issues.join('，');
      dlg.querySelector('[type=submit]').disabled = !ok;
      return ok;
    }
    field.addEventListener('input',check);
    check();
    field.setSelectionRange(old.length,field.value.length);
    dlg.querySelector('form').addEventListener('submit',e=>{
      e.preventDefault();
      if (!check()) return;
      const titles = variants.map(v=>v.text);
      titles[i] = field.value.trim().replace(/\s+/g,' ');
      try {
        const newTitle=r.kind==='video' ? (r.newTitle===old ? titles[i] : r.newTitle) : titles[0];
        const draft=r.draft?.map(t=>t===old?titles[i]:t);
        store.saveTitleOptimizations([{...r,variants:titles,newTitle,draft,edited:[...new Set([...(r.edited || []),i])]}]);
        showToast('标题已保存');
      } catch (err) { error.textContent = err.message; }
    });
  }

  async function askTitle(question) {
    const form = rootEl.querySelector('[data-ttl-ask]');
    const q = question.trim();
    if (!form || form.getAttribute('aria-busy') === 'true') return;
    if (!q) return showToast('请输入问题');
    const r = titleRecords(store.getState()).find(r => r.id === ui.titleId);
    const send = form.querySelector('button'), original = send.innerHTML;
    form.setAttribute('aria-busy','true');
    send.disabled = form.elements.question.readOnly = true;
    send.textContent = '分析中…';
    try {
      const reply = await Creatives.ask(window.LanguageModel,r,q,AbortSignal.timeout?.(30000));
      if (!form.isConnected) return;
      store.saveTitleOptimizations([{...r,qa:[reply,...(r.qa || [])].slice(0,20)}]);
      const next = rootEl.querySelector('[data-ttl-ask]');
      next.scrollIntoView({block:'nearest'});
      next.elements.question.focus({preventScroll:true});
    } catch (err) { showToast(err.message); }
    finally {
      form.removeAttribute('aria-busy');
      send.disabled = form.elements.question.readOnly = false;
      send.innerHTML = original;
    }
  }

  function saveTitleChange(r,message) {
    try {
      store.saveTitleOptimizations([r]);
      if(message) showToast(message);
    } catch(err) { showToast(err.message); }
  }

  function applySuggestion(r,position) {
    const [q,i]=position.split(',').map(Number);
    const option=r.qa[q].options[i];
    const check=Creatives.check(option.text,r);
    if (!check.ok) return showToast(check.issues.join('，'));
    const updated={...r,directions:[...r.directions,option.label],variants:[...r.variants,option.text]};
    if(r.kind==='video') updated.newTitle=option.text;
    saveTitleChange(updated,r.kind==='video'?'已选用新标题':'已加入候选');
  }

  function handleTitleClick(target) {
    const rows = titleRecords(store.getState());
    const tr = target.closest('[data-ttl-row]');
    const record = rows.find(r=>r.id === (tr?.dataset.ttlRow || ui.titleId));
    const btn = target.closest('button');
    if (tr && record) {
      if (btn?.hasAttribute('data-ttl-delete')) {
        const dlg = openReviewDialog('删除优化记录',`<p>确认删除「${esc(titleName(record))}」的这次优化记录${record.draft?.length?'及关联草稿':''}？</p>
          <footer><button class="ops-btn" data-voc-close>取消</button><button class="ops-btn ops-btn-primary" data-confirm>删除</button></footer>`);
        dlg.querySelector('[data-confirm]').onclick = ()=>{
          try { store.deleteTitleOptimization(record.id); }
          catch (err) { dlg.close(); showToast(err.message); }
        };
      } else {
        ui.titleId = record.id;
        render();
        scrollReviewTop();
      }
      return;
    }
    if (!btn) return;
    const data = btn.dataset;
    if ('qcBatch' in data && record?.kind==='ad' && record.batch) {
      ui.titleId='';
      ui.titleFilters.ad={query:'',period:'',batch:record.batch};
      render();
      return scrollReviewTop();
    }
    if ('qcRetry' in data) return openCreativeForm(ui.adPending[Number(data.qcRetry)]);
    if ('qcDismiss' in data) {
      ui.adPending.splice(Number(data.qcDismiss),1);
      saveAdPending();
      return render();
    }
    if ('pcResume' in data) {
      const index=rootEl.querySelector('[data-pc-drafts] select')?.selectedIndex || 0;
      const draft=titleDrafts()[index];
      if (draft) return openTitlePreview(draft);
      return render();
    }
    if ('ttlReset' in data) {
      delete ui.titleFilters[ui.titleKind];
      rootEl.querySelector('#ttl-records').innerHTML = titleHistory(rows);
      return rootEl.querySelector('[data-ttl-filter="query"]').focus({preventScroll:true});
    }
    if (data.ttlNew) selectTitleMode(data.ttlNew);
    const r=record;
    if ('ttlNew' in data || 'ttlAgain' in data) return ui.titleKind==='product'?openTitleForm(r):openCreativeForm(r);
    if ('ttlExport' in data) return exportTitles(r?[r]:filteredTitles(rows));
    if ('ttlBack' in data) {
      ui.titleId = '';
      render();
      return scrollReviewTop();
    }
    if (!r) return;
    if ('ttlEdit' in data) return editTitle(r,Number(data.ttlEdit));
    if ('ttlWord' in data) return editTitle(r,0,data.ttlWord);
    if ('ttlQuick' in data) return askTitle(data.ttlQuick);
    if ('ttlApply' in data) return applySuggestion(r,data.ttlApply);
    if ('ttlMeta' in data) return editVideoFields(r);
    if ('ttlCaption' in data) return copyToClipboard(Creatives.caption(r),'已复制发布标题和话题');
    if ('ttlExtra' in data) return copyToClipboard([r.topics.join(' '),r.searchWords.join('、'),r.anchor][data.ttlExtra]);
    if ('ttlCopy' in data) {
      const i=Number(data.ttlCopy);
      const product=titleKind(r)==='product';
      const text = product? Titles.analyse(r).variants[i].text : r.variants[i];
      const check = product?Titles.validate(text,r):Creatives.check(text,r,i);
      if (!check.ok) return showToast(check.issues.join('，'));
      copyToClipboard(text,'标题已复制');
    }
  }

  /* ==================== 模块 4：口碑洞察（商品分析 / 视频分析） ==================== */
  function renderReviewsWorkbench(state) {
    return ui.reviewTab === 'bad_reviews' ? renderBadReviewsPanel(state) : renderVideoCommentsPanel(state);
  }

  const ICONS = {
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    table: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8L5.5 9.5l4.7-1.7L12 3z"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>'
  };

  function renderPlatformPill(platformKey) {
    const plat = (StoreLib.ECOM_PLATFORMS && StoreLib.ECOM_PLATFORMS[platformKey]) || {
      short: '抖音',
      name: '抖音电商',
      badgeColor: '#111827',
      bg: '#f1f5f9'
    };
    return `<span class="voc-plat-tag" style="color:${plat.badgeColor};background:${plat.bg}">${esc(plat.short)}</span>`;
  }

  function renderDetectedLinksPreview(rawText, fallbackPlatform) {
    const lines = String(rawText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 4);
    if (!lines.length) return '';
    const counts = new Map();
    lines.forEach((l) => {
      const p = fallbackPlatform === 'auto' ? StoreLib.detectPlatformFromUrl(l) : fallbackPlatform;
      counts.set(p, (counts.get(p) || 0) + 1);
    });
    const tags = [...counts.entries()]
      .map(([p, c]) => `<span class="voc-detect-item">${renderPlatformPill(p)}<span>×${c}</span></span>`)
      .join('');
    return `<div class="voc-detect-strip"><span class="voc-detect-label">已识别 ${lines.length} 条链接</span>${tags}</div>`;
  }

  const platforms = Object.values(StoreLib.ECOM_PLATFORMS);
  const vocIcon = {
    plus: svgIcon('<path d="M5 12h14M12 5v14"/>'),
    search: svgIcon('<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>'),
    close: svgIcon('<path d="m6 6 12 12M6 18 18 6"/>'),
    back: svgIcon('<path d="m10 5-7 7 7 7M3 12h18"/>'),
    next: svgIcon('<path d="m9 5 7 7-7 7"/>'),
    star: svgIcon('<path d="m10 4 2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5zM19 2v6m-3-3h6"/>'),
    box: svgIcon('<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7 5l9 5"/>')
  };

  function reviewThumb(rec) {
    if (rec.image) return `<img class="voc-thumb" src="${esc(rec.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
    const artwork = {
      '毛绒': ['#fff1e5', '<circle cx="5" cy="6" r="3.5" fill="#f0ad76"/><circle cx="19" cy="6" r="3.5" fill="#f0ad76"/><rect x="3" y="4" width="18" height="17" rx="8" fill="#d99760"/><ellipse cx="12" cy="15" rx="5" ry="4" fill="#ffedcf"/><g fill="#66381e"><circle cx="8" cy="11" r="1.15"/><circle cx="16" cy="11" r="1.15"/><ellipse cx="12" cy="14" rx="1.7" ry="1.2"/></g>'],
      '出行个护': ['#ffedf3', '<g transform="rotate(35 12 12)"><rect x="10" y="10" width="4" height="13" rx="2" fill="#ce7296"/><rect x="5.5" y="1" width="13" height="15" rx="6" fill="#f297b7"/><path stroke="#fff" stroke-linecap="round" stroke-width="1.6" d="M9 6h.2M12 6h.2M15 6h.2M9 9h.2M12 9h.2M15 9h.2M12 12h.2"/></g>'],
      '盲盒': ['#efecff', '<path fill="#8877df" d="m2 7 10-5 10 5v10l-10 5-10-5z"/><path fill="#b6a7ff" d="m2 7 10-5 10 5-10 5z"/><path fill="#685ac1" d="m12 12 10-5v10l-10 5z"/><path stroke="#fff" stroke-width="2" d="m7 4.5 10 5V19"/>'],
      '香水香薰': ['#e1f6f0', '<path stroke="#326f62" stroke-width="1.3" d="m6 2 6 10 6-10M12 1v11"/><rect fill="#65b8a6" x="5" y="10" width="14" height="12" rx="3"/><rect fill="#347b68" x="8" y="8" width="8" height="3" rx="1"/><rect fill="#f9fff6" x="8" y="14" width="8" height="5" rx="1"/>']
    }[rec.category];
    if (!artwork) return `<span class="voc-thumb">${vocIcon.box}</span>`;
    const tint = /草莓/.test(rec.productName) ? 'filter:hue-rotate(-38deg);' : '';
    return `<span class="voc-thumb" style="background:${artwork[0]};${tint}" aria-hidden="true"><svg viewBox="0 0 24 24">${artwork[1]}</svg></span>`;
  }

  function filteredReviews(records) {
    const { query, platform, period } = ui.reviewFilters;
    const since = new Date(StoreLib.localDate() + 'T00:00:00Z');
    since.setUTCDate(since.getUTCDate() - Number(period || 1) + 1);
    const dateMin = since.toISOString().slice(0, 10);
    return records.filter(r =>
      (!platform || r.platform === platform) &&
      (!period || r.importedAt.slice(0, 10) >= dateMin) &&
      (r.productName + ' ' + r.productId).toLowerCase().includes(query.trim().toLowerCase()));
  }

  function reviewListRows(rows) {
    const body = rows.map(r => `
      <tr data-voc-row="${esc(r.id)}">
        <td><div class="voc-product">${reviewThumb(r)}
          <div><strong>${esc(r.productName)}</strong>
          <small>${esc(r.category)}${r.productId ? ' · ID ' + esc(r.productId) : ''}</small></div>
        </div></td>
        <td>${renderPlatformPill(r.platform)}</td>
        <td>${r.totalReviews}</td><td class="voc-rate">${r.positiveRate}</td>
        <td>${r.totalBad}</td>
        <td>${r.majorIssue === '—' || r.majorIssue === '暂无集中问题' ? `<span class="voc-muted">${r.majorIssue}</span>` : `<span class="voc-problem">${esc(r.majorIssue)}</span>`}</td>
        <td class="voc-muted">${esc(r.importedAt)}</td>
        <td><div class="voc-row-tools">
          <button class="voc-link" data-ops-select-voc="${esc(r.id)}">查看报告${vocIcon.next}</button>
          <button class="voc-delete" title="删除分析记录" aria-label="删除${esc(r.productName)}的分析记录" data-ops-del-review="${esc(r.id)}">${ICONS.trash}</button>
        </div></td>
      </tr>`).join('');
    return `<div class="voc-scroll">
      <table class="voc-table voc-products">
        <thead><tr><th>商品信息</th><th>平台</th><th>评价数</th><th title="4 至 5 分评价占有效评分的比例">样本好评率</th><th>中差评</th><th>主要问题</th><th>分析时间</th><th>操作</th></tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>${!rows.length ? `<div class="voc-empty">${Object.values(ui.reviewFilters).some(Boolean) ? '没有符合条件的商品 <button class="voc-link" data-voc-reset>清空筛选</button>' : '还没有分析记录，点击「新建分析」开始。'}</div>` : ''}`;
  }

  function renderBadReviewsPanel(state) {
    const records = state.reviewAnalyses;
    const rec = records.find(r => r.id === ui.reviewSelectedId);
    if (rec) return renderReviewReport(rec);
    const filters = ui.reviewFilters;
    const rows = filteredReviews(records);
    const select = (key, label, options) => `<select class="ops-select" data-voc-filter="${key}" aria-label="${label}">
      <option value="">${label}</option>${options.map(([val, name]) => `<option value="${esc(val)}" ${filters[key] === val ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>`;
    return `<section class="voc-page">
      <header class="voc-toolbar">
        <h2>商品分析 <span class="voc-count" data-voc-count>${rows.length}</span></h2>
        <button class="ops-btn ops-btn-primary" data-voc-new>${vocIcon.plus}新建分析</button>
      </header>
      <div class="voc-panel voc-list">
        <div class="voc-filters">
          <label class="voc-search">${vocIcon.search}<input type="search" placeholder="搜索商品名称或 ID" aria-label="搜索商品名称或 ID" class="ops-input" data-voc-filter="query" value="${esc(filters.query)}"></label>
          ${select('platform', '全部平台', platforms.map(p => [p.id, p.short]))}
          ${select('period', '全部分析时间', [['1','今天'],['7','近 7 天'],['30','近 30 天']])}
          <button class="voc-link" data-voc-reset ${Object.values(filters).some(Boolean) ? '' : 'hidden'}>重置</button>
        </div>
        <div data-voc-results>${reviewListRows(rows)}</div>
      </div>
    </section>`;
  }


  const Feedback = window.OpsFeedback;
  const reviewTabs = { issues: '待改进', strengths: '用户认可', scenes: '使用场景' };
  function resetReviewScope(sku = '') {
    ui.reviewSku = sku;
    ui.reviewDimension = 'issues';
    ui.reviewFocus = 0;
  }

  function sampleNote(n, excluded, unit) {
    return `<div class="voc-sample">
      <span>有效${unit} <b>${n}</b> 条${excluded.length ? ' · 已过滤 ' + excluded.length + ' 条' : ''}</span>
      ${n && n < Feedback.limits.small ? '<span class="voc-caution">样本较少，仅供参考</span>' : ''}
      <button class="voc-link" data-voc-rules>统计规则${vocIcon.next}</button>
    </div>`;
  }

  function showFeedbackRules(r) {
    const { repeat, frequent, share, small } = Feedback.limits;
    const n = r.totalReviews ?? r.comments.length;
    const detail = r.comments ? '询价、求链接或问库存计入购买意向。单纯夸赞只计情绪。点赞用于原文排序，不能代替人数或成交数。'
      : '4 至 5 星计为好评，1 至 3 星计为中差评。未评分评价可参与主题分析。低星也可能提到卖点，好评也可能包含问题。';
    openReviewDialog('统计规则', `<div class="voc-rules">
      <h4>共 ${n + r.excluded.length} 条 · 有效 ${n} 条 · 已过滤 ${r.excluded.length} 条</h4>
      <p>排除纯表情、无关互动、默认好评、明显引流和重复内容。在同一作品或规格内，对可识别的同一用户的相同内容去重。匿名短评不直接合并。</p>
      <h4>一条原文可以支持多个判断</h4>
      <p>同一条在每个主题或维度内只计一次，不同维度的数量不能直接相加。${detail}</p>
      <h4>如何判断优先级</h4>
      <p>1 至 ${repeat - 1} 条为个别反馈。达到 ${repeat} 条为重复反馈。至少 ${frequent} 条且占有效样本 ${share * 100}% 及以上为高频反馈。安全或严重质量问题即使仅有 1 条，也会提示人工核查。</p>
      <p>少于 ${small} 条时提示样本较少。总结由本地规则生成，反映本次样本，不代表全部用户。</p>
      ${r.excluded.length ? `<details><summary>已过滤的原文（${r.excluded.length}）</summary>
        ${r.excluded.slice(0,100).map(row=>`<p><span class="voc-count">${esc(row.excludedReason)}</span> ${esc(row.text || '空白')}</p>`).join('')}
        ${r.excluded.length > 100 ? '<p>仅展示前 100 条。</p>' : ''}</details>` : ''}
    </div>`);
  }

  function reviewBreakdown(r) {
    const key = ui.reviewDimension;
    const groups = r[key];
    const selected = groups[ui.reviewFocus];
    const rows = selected ? r.items.filter(x => x.labels[key].includes(selected.reason)) : [];
    const tabs = Object.entries(reviewTabs).map(([k, title]) =>
      `<button data-voc-dimension="${k}" aria-pressed="${k === key}">${title}
        <span class="voc-count">${r.items.filter(x=>x.labels[k].length).length}</span></button>`).join('');
    const body = groups.map((g,i) => {
      const skuCounts = new Map();
      for (const x of r.items) if (x.labels[key].includes(g.reason)) skuCounts.set(x.sku, (skuCounts.get(x.sku) || 0) + 1);
      const skus = [...skuCounts].sort((a,b) => b[1] - a[1]).map(([sku,n]) => esc(sku) + ' ' + n + ' 条');
      return `<button class="voc-find-row" aria-pressed="${selected === g}" data-voc-focus="${i}">
        <span><b>${esc(g.reason)}</b><small>${g.count} 条 · <span data-level="${g.level}">${g.level}</span></small></span>
        <span title="${skus.join('、')}">${skus.slice(0,2).join('、')}${skus.length > 2 ? ' 等 ' + skus.length + ' 款' : ''}</span>
        <span><span class="voc-count">${g.action.team}</span>${esc(g.advice)}</span>${vocIcon.next}
      </button>`;
    }).join('');
    return `<section class="voc-panel voc-findings">
      <div class="voc-dimension-tabs" role="group" aria-label="分析维度">${tabs}</div>
      ${body ? `<div class="voc-find-head"><span>${({issues:'问题', strengths:'卖点', scenes:'场景'})[key]} / 提及数</span><span>涉及款式</span><span>建议怎么做</span></div>
        <div class="voc-find-list">${body}</div>` : '<div class="voc-empty">本次样本暂无相关反馈</div>'}
      <p class="voc-muted">同一条评价可以提到多个方面。各维度按评价去重，与星级分开统计。</p>
    </section>
    <section class="voc-panel voc-voices" data-tone="${key}" aria-live="polite">
      <header><h3>${selected ? esc(selected.reason) + ' · 原文' : '买家原文'}<span class="voc-count">${rows.length} 条</span></h3>
        <button class="voc-link" data-voc-evidence="all">全部评价${vocIcon.next}</button>
      </header>
      <div class="voc-reviews">${rows.map(x => `<article>
        <div><b><span class="voc-stars is-${x.sentiment}">${x.rating ? x.rating + ' 星' : '未评分'}</span>${esc(x.sku)}</b>
          <time>${esc(x.date)}</time></div><p>${StoreLib.evidenceSnippet(x.text,key,selected.reason)}</p>
        ${x.image ? `<a class="voc-link" href="${esc(x.image)}" target="_blank" rel="noopener noreferrer">买家晒图${ICONS.ext}</a>` : ''}
      </article>`).join('') || '<p class="voc-empty">暂无对应原文</p>'}</div>
    </section>`;
  }

  function renderReviewReport(record) {
    const r = StoreLib.scopeReview(record, ui.reviewSku);
    const skus = [...new Set(record.items.map(row => row.sku))];
    const id = esc(r.id);
    const meta = [r.shopName, r.priceText, r.soldText].filter(Boolean).map(esc).join(' · ');
    const time = r.from && r.to ? ' · 评价日期 ' + esc(r.from) + ' 至 ' + esc(r.to)
      : r.from ? ' · 评价日期自 ' + esc(r.from) + ' 起' : r.to ? ' · 评价日期截至 ' + esc(r.to) : '';
    const tool = (attr, icon, label) => `<button class="ops-btn" ${attr}="${id}">${ICONS[icon]}${label}</button>`;
    const answers = r.qaHistory.filter(h => (h.sku || '') === ui.reviewSku).map(h => `<article><b>${esc(h.q)}</b> <small class="voc-muted">${h.onDevice ? '设备端 AI' : '本地规则分析'}</small><p>${esc(h.a)}</p>
      ${h.citations?.length ? `<details><summary>参考评价（${h.citations.length}）</summary>${h.citations.map(c => `<p>${esc(c)}</p>`).join('')}</details>` : ''}</article>`).join('');
    return `<section class="voc-page voc-report">
      <header class="voc-toolbar">
        <button class="voc-back" data-voc-back>${vocIcon.back}返回商品列表</button>
        <div class="voc-tools">${tool('data-ops-refresh-voc','refresh','更新分析')}${tool('data-ops-copy-review-report','copy','复制报告')}${tool('data-voc-export','download','导出 Excel')}</div>
      </header>
      <section class="voc-panel voc-overview">
        <div class="voc-overview-head">
          <div class="voc-product">${reviewThumb(r)}<div>
            <h2>${esc(r.productName)}</h2>
            <div class="voc-byline">${renderPlatformPill(r.platform)}${meta}
              ${StoreLib.isSafeUrl(r.productUrl) ? `<a class="voc-link" href="${esc(r.productUrl)}" target="_blank" rel="noopener noreferrer">查看商品${ICONS.ext}</a>` : ''}
              <span>${esc(r.sourceLabel)} · ${esc(r.importedAt)}${time}</span>
            </div>
          </div></div>
          ${skus.length > 1 ? `<select class="ops-select" aria-label="筛选商品款式" data-voc-sku><option value="">全部款式</option>
            ${skus.map(s=>`<option ${s === ui.reviewSku ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>` : ''}
        </div>
        <div class="voc-summary">
          <header><h3>${vocIcon.star}分析总结</h3>${sampleNote(r.totalReviews,r.excluded,'评价')}</header>
          <p>${esc(r.summary)}</p>
        </div>
      </section>
      <div class="voc-reading">${reviewBreakdown(r)}</div>
      <section class="voc-panel voc-ask">
        <header><h3>${vocIcon.star}AI 追问 <small class="voc-muted">${ui.reviewSku ? esc(ui.reviewSku) : '基于本次评价'}</small></h3>
          <div class="voc-tools">${['哪些问题最值得优先处理？','帮我提炼商品卖点','用户有哪些使用场景？'].map(q => `<button class="ops-chip" data-ops-voc-quick-q="${q}" data-ops-rec-id="${id}">${q}</button>`).join('')}</div>
        </header>
        <div class="voc-thread" aria-live="polite">${answers}${r.prompt ? `<article><b>${esc(r.prompt)}</b><p>${esc(r.promptAnswer)}</p></article>` : ''}</div>
        <form data-ops-voc-qa-form="${id}"><input required name="question" placeholder="针对这款商品的评价自由提问，例如「帮我整理一份供应商抽检清单」" aria-label="追问内容"><button class="ops-btn ops-btn-primary">${ICONS.send}发送</button></form>
      </section>
    </section>`;
  }

  function openReviewDialog(title, content, kind = 'modal') {
    const dialog = document.createElement('dialog');
    dialog.className = 'voc-dialog voc-' + kind;
    const titleId=rootEl.querySelector('dialog[open]') ? 'voc-dialog-'+crypto.randomUUID() : 'voc-dialog-title';
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.innerHTML = `<header><h3 id="${titleId}">${esc(title)}</h3>
      <button type="button" data-voc-close aria-label="关闭">${vocIcon.close}</button></header>${content}`;
    rootEl.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.addEventListener('click', e => {
      if (e.target.closest('[data-voc-close]')) dialog.close();
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
    });
    dialog.showModal();
    return dialog;
  }

  function openNewReview() {
    const dialog = openReviewDialog('新建商品分析', `
      <form data-ops-analyze-links-form>
        <div class="voc-fields">
          <div class="ops-segmented">
            <button type="button" class="active" aria-pressed="true" data-ops-rev-mode="link">${ICONS.link}商品链接</button>
            <button type="button" aria-pressed="false" data-ops-rev-mode="excel">${ICONS.table}导入表格</button>
          </div>
          <div data-voc-links>
            <div class="voc-field-row"><label for="voc-links">商品链接或 ID</label>
              <button type="button" class="voc-link" data-ops-fill-demo-links>填入示例</button></div>
            <textarea class="ops-textarea" id="voc-links" name="linksText" required autofocus rows="4" data-ops-rev-links-input placeholder="每行一条，支持多个平台，最多 10 条"></textarea>
            <div data-ops-detect-preview></div>
            <small>本地演示使用示例评价，分析真实评价可导入表格。</small>
          </div>
          <div data-voc-file hidden>
            <label class="voc-upload">${ICONS.upload}<strong>选择 Excel 或 CSV 文件</strong>
              <small>支持商品链接表或评价明细表</small>
              <input type="file" accept=".xlsx,.xls,.csv" data-ops-upload-review-excel aria-label="选择表格" disabled>
            </label>
            <div class="voc-tools"><button class="voc-link" type="button" data-ops-dl-review-tpl>下载评价模板</button>
              <button class="voc-link" type="button" data-ops-dl-link-tpl>下载链接模板</button></div>
          </div>
          <label>商品平台<select name="platform" class="ops-select"><option value="auto">自动识别</option>
            ${platforms.map(p => `<option value="${p.id}">${p.short}</option>`).join('')}</select>
          </label>
          <div><div class="voc-field-row">评价日期 <small>选填，默认全部</small></div>
            <div class="voc-range"><input type="date" class="ops-input" name="from" aria-label="开始日期">至<input type="date" name="to" class="ops-input" aria-label="结束日期"></div>
          </div>
          <details><summary>高级设置</summary><label>分析要求<input class="ops-input" name="prompt" placeholder="例如，重点分析包装破损" maxlength="300"></label></details>
          <div role="alert" class="voc-error"></div>
        </div>
        <footer><button type="button" class="ops-btn" data-voc-close>取消</button><button class="ops-btn ops-btn-primary" type="submit">${vocIcon.star}开始分析</button></footer>
      </form>`);
    const form = dialog.querySelector('form');
    const link = form.elements.linksText;
    const file = form.querySelector('input[type=file]');
    const preview = () => {
      form.querySelector('[data-ops-detect-preview]').innerHTML = renderDetectedLinksPreview(link.value, form.elements.platform.value);
    };
    form.addEventListener('input', preview);
    file.addEventListener('change', () => {
      file.closest('label').querySelector('strong').textContent = file.files[0]?.name || '选择 Excel 或 CSV 文件';
    });
    form.addEventListener('click', e => {
      const mode = e.target.closest('[data-ops-rev-mode]');
      if (mode) {
        const excel = mode.dataset.opsRevMode === 'excel';
        form.querySelectorAll('[data-ops-rev-mode]').forEach(b => {
          b.classList.toggle('active', b === mode);
          b.setAttribute('aria-pressed', b === mode);
        });
        link.disabled = form.querySelector('[data-voc-links]').hidden = excel;
        file.disabled = form.querySelector('[data-voc-file]').hidden = !excel;
        file.required = excel;
        form.querySelector('.voc-error').textContent = '';
      }
      if (e.target.closest('[data-ops-fill-demo-links]')) {
        link.value = 'https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id=3750620912119054828';
        form.elements.platform.value = 'auto';
        preview();
        link.focus();
      }
    });
  }

  function openReviewEvidence(rec, sentiment, reason) {
    const dialog = openReviewDialog(reason || '买家评价', `
      <div class="voc-evidence-filters">
        <div class="ops-segmented">${[['all','全部'], ['negative','中差评'], ['positive','好评']].map(([key, name]) =>
          `<button data-voc-sent="${key}">${name}</button>`).join('')}
        </div>
      </div>
      <div class="voc-reviews"></div>`, 'drawer');
    const list = dialog.querySelector('.voc-reviews');
    function updateEvidence() {
      dialog.querySelectorAll('[data-voc-sent]').forEach(b => {
        const active = b.dataset.vocSent === sentiment;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active);
      });
      const rows = rec.items.filter(x => (!reason || x.reason === reason) && (sentiment === 'all' || x.sentiment === sentiment));
      dialog.querySelector('h3').textContent = (reason || '买家评价') + '（' + rows.length + '）';
      list.innerHTML = rows.map(x => `<article>
        <div><b class="is-${x.sentiment}">${x.rating ? x.rating + ' 分' : '未评分'} · ${esc(Object.values(x.labels).flat().join('、') || '未归类')}</b>
        <time>${esc(x.date)}</time></div><p>${esc(x.text)}</p>
        ${x.image ? `<a href="${esc(x.image)}" rel="noopener noreferrer" target="_blank"><img src="${esc(x.image)}" alt="买家晒图" loading="lazy" referrerpolicy="no-referrer"></a>` : ''}
        <small>${esc(x.sku)}</small></article>`).join('') || '<div class="voc-empty">没有符合条件的评价</div>';
      list.scrollTop = 0;
    }
    dialog.addEventListener('click', e => {
      const btn = e.target.closest('[data-voc-sent]');
      if (!btn) return;
      reason = '';
      sentiment = btn.dataset.vocSent;
      updateEvidence();
    });
    updateEvidence();
  }

  function parseReviewSheet(rows, file, options) {
    if (!rows?.length) throw new Error('未找到数据，请检查表格的第一张工作表');
    const textColumn = [/评价内容|评论内容|买家评价|评价原文|^评价$|^评论$|^内容$|差评内容|正文|反馈|content|comment|text/i];
    const groups = new Map();
    const links = [];
    const details = rows.some(row => pickColVal(row, textColumn));
    for (const row of rows) {
      const url = pickColVal(row, [/^商品链接$|^链接$|^url$|^link$|product_url/i]);
      const productId = pickColVal(row, [/^商品id$|^product_id$/i]) || (url ? StoreLib.extractProductIdFromUrl(url) : '');
      const name = pickColVal(row, [/商品名|产品名|商品标题|^商品$|^名称$|^product$|title|name/i]);
      if (!details) {
        if (url || productId) links.push((url || productId) + (name ? ' | ' + name : ''));
        continue;
      }
      const text = pickColVal(row, textColumn);
      if (!text) continue;
      const platformText = pickColVal(row, [/平台|platform/i]);
      const detected = platforms.find(p => platformText === p.id || platformText.includes(p.short));
      const platform = options.selectedPlatform === 'auto' ? detected?.id || StoreLib.detectPlatformFromUrl(url) : options.selectedPlatform;
      const key = platform + ':' + (productId || url || name || file.name);
      if (!groups.has(key)) {
        groups.set(key, {
          ...options, platform, productId, productName: name || file.name.replace(/\.(xlsx|xls|csv)$/i, ''),
          productUrl: url, sourceLabel: '表格导入', items: [],
          category: pickColVal(row, [/品类|类目|category/i]), image: pickColVal(row, [/商品图|product_image/i])
        });
      }
      const dateValue = pickColVal(row, [/时间|日期|date|time/i]);
      const serial = Number(dateValue);
      const date = serial > 20000 && serial < 100000 ? new Date((serial - 25569) * 86400000).toISOString().slice(0, 10) : dateValue;
      const score = pickColVal(row, [/星|评分|等级|分数|rating|star/i]);
      const rating = Number(score.replace(/[^\d.]/g, '')) || ({ '好评': 5, '中评': 3, '差评': 1 })[score];
      groups.get(key).items.push({ text, date, rating,
        userId: pickColVal(row, [/^(买家ID|用户ID|user_id|uid)$/i]), user: pickColVal(row, [/^(买家昵称|用户昵称|评论用户|用户名|用户|user)$/i]),
        sku: pickColVal(row, [/sku|规格|款式|颜色|属性/i]),
        image: pickColVal(row, [/评价图|晒图|review_image/i]) });
    }
    if (details) {
      if (groups.size > 25) throw new Error('每次最多可导入 25 款商品，请分批导入');
      return store.importReviewGroups([...groups.values()]);
    }
    if (links.length) return store.analyzeProductLinks({ ...options, linksText: links.join('\n') });
    throw new Error('请检查表格是否包含「评价内容」或「商品链接」列');
  }

  function submitReviewForm(form) {
    const fd = new FormData(form);
    const options = { selectedPlatform: fd.get('platform'), from: fd.get('from'), to: fd.get('to'), prompt: fd.get('prompt') };
    const file = form.querySelector('input[type=file]');
    const submit = form.querySelector('[type=submit]');
    const selectedFile = file.disabled ? null : file.files[0];
    submit.disabled = true;
    function complete(error, rows) {
      if (!form.isConnected) return;
      try {
        if (error) throw new Error('解析表格失败，请检查文件格式');
        const added = !selectedFile ? store.analyzeProductLinks({ ...options, linksText: fd.get('linksText') })
          : parseReviewSheet(rows, selectedFile, options);
        ui.reviewFilters = newReviewFilters();
        resetReviewScope();
        ui.reviewSelectedId = added.length === 1 ? added[0].id : '';
        render();
        scrollReviewTop();
        showToast(added.length === 1 ? '已生成商品分析报告' : '已生成 ' + added.length + ' 份报告，可在列表中查看');
      } catch (err) {
        form.querySelector('.voc-error').textContent = err.message;
        submit.disabled = false;
      }
    }
    if (selectedFile) parseUploadedSheet(selectedFile, complete);
    else complete();
  }


  function newReviewFilters() {
    return { query: '', platform: '', period: '' };
  }

  function scrollReviewTop() {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function filterReviewList(input) {
    ui.reviewFilters[input.dataset.vocFilter] = input.value;
    const rows = filteredReviews(store.getState().reviewAnalyses);
    rootEl.querySelector('[data-voc-count]').textContent = rows.length;
    rootEl.querySelector('[data-voc-results]').innerHTML = reviewListRows(rows);
    rootEl.querySelector('[data-voc-reset]').hidden = !Object.values(ui.reviewFilters).some(Boolean);
  }


  async function askReview(id, question) {
    const form = rootEl.querySelector('[data-ops-voc-qa-form]');
    if (!form || form.getAttribute('aria-busy') === 'true') return;
    const q = question.trim(), sku = ui.reviewSku;
    if (!q) return showToast('请输入要追问的问题');
    const send = form.querySelector('button'), original = send.innerHTML;
    form.setAttribute('aria-busy','true');
    form.elements.question.readOnly = true;
    send.disabled = true;
    send.textContent = '分析中…';
    try {
      let result;
      if (!Video.needsOrders.test(q) && window.LanguageModel && AbortSignal.timeout) {
        const r = StoreLib.scopeReview(store.getState().reviewAnalyses.find(x => x.id === id), sku);
        const comments = r.items.map(x => ({ ref: x.id, text: x.text,
          work: { platform: r.platform, title: [r.productName,x.sku,x.rating ? x.rating + ' 星' : '未评分'].join(' · ') } }));
        const history = r.qaHistory.filter(h => (h.sku || '') === sku).slice(0,2).reverse().flatMap(h =>
          [{role:'user',text:h.q},{role:'ai',text:h.a}]);
        result = await Video.answerOnDevice(window.LanguageModel, {comments}, q, history, AbortSignal.timeout(30000)).catch(() => null);
        if (result) result.citations = r.items.filter(x => result.refs.includes(x.id)).map(x => x.sku + ' · ' + x.text);
      }
      if (!form.isConnected || ui.reviewSelectedId !== id || ui.reviewSku !== sku) return;
      store.askProductReviewAi(id, q, sku, result);
      rootEl.querySelector('.voc-thread').scrollTop = 0;
      rootEl.querySelector('.voc-ask').scrollIntoView({ block: 'nearest' });
      rootEl.querySelector('[data-ops-voc-qa-form] input').focus({ preventScroll: true });
    } catch (err) {
      showToast(err.message);
    } finally {
      form.removeAttribute('aria-busy');
      form.elements.question.readOnly = false;
      send.disabled = false;
      send.innerHTML = original;
    }
  }

  function handleReviewClick(target) {
    if (target.closest('[data-voc-new]')) return openNewReview();
    if (target.closest('[data-voc-reset]')) {
      ui.reviewFilters = newReviewFilters();
      return render();
    }
    const remove = target.closest('[data-ops-del-review]');
    if (remove) {
      const id = remove.dataset.opsDelReview;
      const rec = store.getState().reviewAnalyses.find(r => r.id === id);
      const dialog = openReviewDialog('删除分析记录', `<p>确认删除「${esc(rec.productName)}」的分析报告和追问记录？</p>
        <footer><button class="ops-btn" data-voc-close>取消</button><button class="ops-btn ops-btn-danger" data-voc-confirm-delete>确认删除</button></footer>`);
      dialog.querySelector('[data-voc-confirm-delete]').onclick = () => {
        store.deleteReviewAnalysis(id);
        showToast('已删除分析记录');
      };
      return;
    }
    const row = target.closest('[data-voc-row]');
    if (row || target.closest('[data-voc-back]')) {
      const old = ui.reviewSelectedId;
      resetReviewScope();
      ui.reviewSelectedId = row?.dataset.vocRow || '';
      render();
      if (row) scrollReviewTop();
      else {
        const selected = [...rootEl.querySelectorAll('[data-ops-select-voc]')].find(b => b.dataset.opsSelectVoc === old);
        selected?.focus({ preventScroll: true });
        scrollReviewTop();
        selected?.scrollIntoView({ block: 'nearest' });
      }
      return;
    }

    const record = store.getState().reviewAnalyses.find(r => r.id === ui.reviewSelectedId);
    if (!record) return;
    const rec = StoreLib.scopeReview(record, ui.reviewSku);
    if (target.closest('[data-voc-rules]')) return showFeedbackRules(rec);
    const dimension = target.closest('[data-voc-dimension]');
    const focus = target.closest('[data-voc-focus]');
    if (dimension || focus) {
      if (dimension) ui.reviewDimension = dimension.dataset.vocDimension;
      ui.reviewFocus = focus ? Number(focus.dataset.vocFocus) : 0;
      const panel = rootEl.querySelector('.voc-reading');
      const previous = panel.querySelector('.voc-find-list')?.scrollTop;
      panel.innerHTML = reviewBreakdown(rec);
      if (previous && focus) panel.querySelector('.voc-find-list').scrollTop = previous;
      panel.querySelector(dimension ? '[data-voc-dimension][aria-pressed=true]' : '[data-voc-focus][aria-pressed=true]').focus({preventScroll:true});
      if (focus && panel.clientWidth <= 910) panel.querySelector('.voc-voices').scrollIntoView({block:'nearest'});
      return;
    }
    const evidence = target.closest('[data-voc-evidence]');
    const quick = target.closest('[data-ops-voc-quick-q]');
    if (evidence) return openReviewEvidence(rec, evidence.dataset.vocEvidence, evidence.dataset.reason);
    if (quick) return askReview(rec.id, quick.dataset.opsVocQuickQ);
    if (target.closest('[data-ops-refresh-voc]')) {
      store.refreshProductAnalysis(rec.id);
      showToast('已根据现有 ' + record.totalReviews + ' 条评价重新分析');
    } else if (target.closest('[data-ops-copy-review-report]')) {
      const lines = [
        rec.productName + ' · ' + StoreLib.ECOM_PLATFORMS[rec.platform].short,
        rec.sourceLabel + ' · ' + rec.importedAt,
        `有效评价 ${rec.totalReviews} 条，已过滤 ${rec.excluded.length} 条` + (ui.reviewSku ? ' · ' + ui.reviewSku : ''),
        rec.summary, ...Object.entries(reviewTabs).flatMap(([k,title]) => [title, ...rec[k].map(g =>
          `${g.reason}（${g.count} 条，${g.level}） · ${g.skus.join('、')} · ${g.action.team}　${g.advice}`)]),
        '各维度按评价去重，与星级分开统计。' + (rec.totalReviews < Feedback.limits.small ? '样本较少，仅供参考。' : ''),
        rec.prompt, rec.promptAnswer, rec.productUrl
      ];
      copyToClipboard(lines.filter(Boolean).join('\n'), '已复制分析报告');
    } else if (target.closest('[data-voc-export]')) {
      const rows = rec.items.map(x => ({
        商品名称: rec.productName, 商品ID: rec.productId, 平台: StoreLib.ECOM_PLATFORMS[rec.platform].short,
        评价时间: x.date, SKU规格: x.sku, 评分星级: x.rating ?? '', 评价内容: x.text,
        评价类型: { positive: '好评', negative: '中差评', unrated: '未评分' }[x.sentiment],
        ...Object.fromEntries(Object.entries(reviewTabs).map(([k,title]) => [title,x.labels[k].join('、')])),
        评价图: x.image,
        建议: Object.keys(reviewTabs).flatMap(k => rec[k].filter(g => x.labels[k].includes(g.reason)).map(g=>g.advice)).join(' ')
      }));
      const filename = '商品分析-' + rec.productName.replace(/[\\/:*?"<>|]/g, '_').slice(0, 50) + '.xlsx';
      if (!window.XLSX) return downloadRowsAsExcel(filename, '评价明细', rows);
      const { utils, writeFile } = window.XLSX;
      const book = utils.book_new();
      const report = utils.aoa_to_sheet([
        ['商品名称', rec.productName], ['数据来源', rec.sourceLabel], ['分析时间', rec.importedAt],
        ['款式',ui.reviewSku || '全部款式'], ['有效评价数',rec.totalReviews], ['已过滤',rec.excluded.length],
        ['好评数', rec.totalGood], ['中差评数', rec.totalBad],
        ['分析总结', rec.summary], ['统计说明','各维度按评价去重，与星级分开统计。' + (rec.totalReviews < Feedback.limits.small ? '样本较少，仅供参考。' : '')],
        [], ['分析维度', '主题', '提及数', '涉及规格', '级别', '岗位与建议'],
        ...Object.entries(reviewTabs).flatMap(([k,title]) => rec[k].map(g =>
          [title, g.reason, g.count, g.skus.join('、'), g.level, g.action.team + ' · ' + g.advice]))
      ]);
      report['!cols'] = [20, 38, 40, 40, 12, 56].map(wch => ({ wch }));
      utils.book_append_sheet(book, report, '分析报告');
      utils.book_append_sheet(book, utils.json_to_sheet(rows), '评价明细');
      writeFile(book, filename);
    }
  }


  /* 视频分析和商品分析共用列表、报告、弹窗与原文抽屉样式。 */
  const Video = window.OpsVideo;
  const videoSources = { demo: '示例数据', text: '粘贴评论', links: '作品链接', search: '搜索作品', crm: 'CRM 返链' };
  const platformNames = { ...Video.platforms, text: '文本' };
  const videoIcon = svgIcon('<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M10 9v6l5-3z"/>');

  function videoPill(key) {
    if (StoreLib.ECOM_PLATFORMS[key]) return renderPlatformPill(key);
    return `<span class="voc-plat-tag vid-${key === 'bilibili' ? 'bili' : 'text'}">${esc(platformNames[key])}</span>`;
  }

  function videoThumb(r) {
    return `<span class="voc-thumb vid-icon vid-${r.platforms.length > 1 ? 'multi' : esc(r.platforms[0])}" aria-hidden="true">${videoIcon}</span>`;
  }

  function videoOptions(options, current) {
    return Object.entries(options).map(([key, value]) =>
      `<option value="${esc(key)}" ${key === current ? 'selected' : ''}>${esc(value)}</option>`).join('');
  }

  function videoList(records) {
    const { query, platform } = ui.videoFilters;
    const rows = records.filter(r => (!platform || r.works.some(w => w.platform === platform)) &&
      [r.title, ...r.works.flatMap(w => [w.title, w.author, w.url])].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
    const body = rows.map(Video.analyse).map(r => `
      <tr data-vid-row="${esc(r.id)}">
        <td><div class="voc-product">${videoThumb(r)}<div><strong>${esc(r.title)}</strong>
          <small>${videoSources[r.source]}${r.works.length === 1 && r.works[0].author ? ' · ' + esc(r.works[0].author) : ''}</small></div></div></td>
        <td>${r.platforms.length > 1 ? `<span class="voc-plat-tag vid-multi" title="${r.platforms.map(k => platformNames[k]).join('、')}">多平台 · ${r.platforms.length}</span>` : videoPill(r.platforms[0])}</td>
        <td>${r.works.length}</td><td class="voc-rate">${r.comments.length}</td>
        <td>${r.groups.slice(0, 2).map(g => g.name).join('、') || '—'}</td>
        <td class="voc-muted">${esc(r.importedAt)}</td>
        <td><div class="voc-row-tools">
          <button class="voc-link" data-vid-open="${esc(r.id)}">查看报告${vocIcon.next}</button>
          <button class="voc-delete" title="删除分析记录" aria-label="删除${esc(r.title)}的分析记录" data-vid-delete="${esc(r.id)}">${ICONS.trash}</button>
        </div></td>
      </tr>`).join('');
    return { count: rows.length, html: `<div class="voc-scroll"><table class="voc-table vid-list">
      <thead><tr><th>分析名称</th><th>平台</th><th>作品数</th><th>分析评论数</th><th>核心关注点</th><th>分析时间</th><th>操作</th></tr></thead>
      <tbody>${body}</tbody></table></div>${body ? '' : `<div class="voc-empty">${query || platform ? '没有符合条件的分析记录' : '还没有分析记录，点击「新建分析」开始。'}</div>`}` };
  }

  function renderVideoCommentsPanel(state) {
    const record = state.videoComments.find(r => r.id === ui.selectedVideoId);
    if (record) return renderVideoReport(Video.analyse(record), state.commentChats[record.id] || []);
    const list = videoList(state.videoComments);
    const { query, platform } = ui.videoFilters;
    return `<section class="voc-page vid-page">
      <header class="voc-toolbar">
        <h2>视频分析 <span class="voc-count" data-vid-count>${list.count}</span></h2>
        <button class="ops-btn ops-btn-primary" data-vid-new>${vocIcon.plus}新建分析</button>
      </header>
      <div class="voc-panel voc-list">
        <div class="voc-filters">
          <label class="voc-search">${vocIcon.search}<input type="search" placeholder="搜索分析名称、作品或达人" aria-label="搜索分析名称、作品或达人" class="ops-input" data-vid-filter="query" value="${esc(query)}"></label>
          <select class="ops-select" data-vid-filter="platform" aria-label="筛选平台">${videoOptions({ '': '全部平台', ...platformNames }, platform)}</select>
          <button class="voc-link" data-vid-reset ${query || platform ? '' : 'hidden'}>重置</button>
        </div>
        <div data-vid-results>${list.html}</div>
      </div></section>`;
  }

  function filterVideoList(input) {
    ui.videoFilters[input.dataset.vidFilter] = input.value;
    const list = videoList(store.getState().videoComments);
    rootEl.querySelector('[data-vid-count]').textContent = list.count;
    rootEl.querySelector('[data-vid-results]').innerHTML = list.html;
    rootEl.querySelector('[data-vid-reset]').hidden = !Object.values(ui.videoFilters).some(Boolean);
  }

  function workLink(work) {
    return StoreLib.isSafeUrl(work.url) ? `<a class="voc-link" target="_blank" rel="noopener noreferrer" href="${esc(work.url)}">查看作品${ICONS.ext}</a>` : '';
  }

  function videoSource(r) {
    return videoSources[r.source] + (['links','search','crm'].includes(r.source) ? ' · OKData 首页评论' : '');
  }

  const dimensionIcons = {
    mood: svgIcon('<circle cx="12" cy="12" r="9"/><path d="M8 14q4 5 8 0M9 9v1m6-1v1"/>'),
    praise: svgIcon('<path d="M12 21 4 13C-3 6 6 0 12 7c6-7 15-1 8 6z"/>'),
    intent: svgIcon('<path d="M4 8h16l1 13H3zm4 2V7a4 4 0 0 1 8 0v3"/>'),
    concern: svgIcon('<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.1"/>'),
    demand: svgIcon('<path d="M9 17c0-3-4-3-4-8a7 7 0 1 1 14 0c0 5-4 5-4 8zM10 21h4"/>'),
    feedback: videoIcon
  };

  function renderVideoReport(r, chats) {
    const first = r.works[0];
    const answers = chats.map((m,i) => m.role === 'ai' ? `<article>
      <b>${esc(chats[i-1]?.text)}</b> <small class="voc-muted">${m.onDevice ? '设备端 AI' : '本地规则分析'}</small><p>${esc(m.text)}</p>
    </article>` : '').reverse().join('');
    const meter = `<span class="vid-meter" aria-hidden="true">${Object.values(r.moods)
      .map(n => `<i style="flex:${n}"></i>`).join('')}</span>`;
    const dimensions = Object.values(r.dims).map(d => `
      <button class="vid-dim" data-vid-evidence="${d.key}" ${d.rows.length ? '' : 'disabled'}>
        <b><span>${dimensionIcons[d.key]}</span>${d.name}</b>
        <span class="vid-result">${d.key === 'mood' && d.rows.length ? meter : ''}${esc(d.summary)}</span>
        <span class="voc-link">${d.rows.length ? d.rows.length + ' 条' + vocIcon.next : '—'}</span>
      </button>`).join('');
    const prompts = ['哪些问题值得优先回复？', '下一条视频怎么拍？',
      r.platforms.length > 1 ? '各平台关注点有什么区别？' : '用户有哪些购买顾虑？'];
    return `<section class="voc-page vid-page voc-report">
      <header class="voc-toolbar">
        <button class="voc-back" data-vid-back>${vocIcon.back}返回分析列表</button>
        <div class="voc-tools">
          ${['links','search','crm'].includes(r.source) ? `<button class="ops-btn" data-vid-refresh>${ICONS.refresh}更新分析</button>` : ''}
          <button class="ops-btn" data-vid-copy>${ICONS.copy}复制报告</button>
          <button class="ops-btn" data-vid-export>${ICONS.download}导出 Excel</button>
        </div>
      </header>
      <section class="voc-panel voc-overview">
        <div class="voc-overview-head">
          <div class="voc-product">${videoThumb(r)}<div><h2>${esc(r.title)}</h2>
            <div class="voc-byline">${r.platforms.map(videoPill).join('')}
              ${r.works.length === 1 ? esc(first.author) + workLink(first) : `<button class="voc-link" data-vid-evidence="works">${r.works.length} 部作品${vocIcon.next}</button>`}
              <span>${videoSource(r)} · ${esc(r.importedAt)}</span>
            </div></div></div>
        </div>
        ${r.failures?.length ? `<button class="voc-link vid-warn" data-vid-evidence="works">${r.failures.length} 部作品未纳入分析，查看原因${vocIcon.next}</button>` : ''}
        <div class="voc-summary">
          <header><h3>${vocIcon.star}分析总结</h3>${sampleNote(r.comments.length,r.excluded,'评论')}</header>
          <p>${esc(r.summary)}</p>
        </div>
      </section>
      <div class="vid-insights">
        <section class="voc-panel vid-dimensions">
          <header><h3>评论分析</h3><span class="voc-muted">同一条评论可涉及多个维度</span></header>
          ${dimensions}
        </section>
        <section class="voc-panel vid-advice">
          <header><h3>接下来做什么</h3></header>
          ${r.actions.map((a,i) => `<article><b><span class="voc-count">${esc(a.team)}</span>${esc(a.title)}</b>
            <p>${esc(a.advice)}</p><button class="voc-link" data-vid-evidence="action-${i}">查看 ${a.rows.length} 条依据${vocIcon.next}</button> <small data-level="${a.level}">${a.level}</small></article>`).join('')
            || '<p class="voc-empty">当前样本不足以给出具体建议</p>'}
        </section>
      </div>
      <section class="voc-panel voc-ask">
        <header><h3>${vocIcon.star}AI 追问 <small class="voc-muted">基于本次评论</small></h3>
          <div class="voc-tools">${prompts.map(q => `<button class="ops-chip" data-vid-quick="${q}">${q}</button>`).join('')}</div>
        </header>
        <div class="voc-thread" aria-live="polite">${answers}${r.prompt ? `<article><b>历史分析要求 · ${esc(r.prompt)}</b><p>${esc(Video.answer(r, r.prompt).answer)}</p></article>` : ''}</div>
        <form data-vid-ask><input required name="question" placeholder="针对这些作品的评论自由提问，例如「有人关心正版吗？」" aria-label="追问内容"><button class="ops-btn ops-btn-primary">${ICONS.send}发送</button></form>
      </section>
      <p class="voc-muted vid-disclaimer">仅基于本次 ${r.comments.length} 条评论，购买意向不代表实际成交。</p>
    </section>`;
  }

  function videoEvidence(r, filter) {
    const works = filter === 'works';
    const filters = { all: '全部评论', ...Video.dimensions };
    const subsets = { all: r.comments };
    for (const d of Object.values(r.dims)) subsets[d.key] = d.rows;
    for (const mood of Object.keys(r.moods)) {
      filters[mood] = mood + '情绪';
      subsets[mood] = r.comments.filter(c => c.mood === mood);
    }
    if (filter.startsWith('action-')) {
      const action = r.actions[Number(filter.slice(7))];
      filters[filter] = '建议依据';
      subsets[filter] = action.rows;
    }
    for (const g of r.groups) {
      filters[g.name] = g.name;
      subsets[g.name] = g.rows;
    }
    const dialog = openReviewDialog(works ? '作品明细' : '评论原文', `
      <div class="voc-evidence-filters vid-evidence">
        ${works ? '' : `<select class="ops-select" data-vid-dimension aria-label="筛选评论">${videoOptions(filters, filter)}</select>`}
        ${r.platforms.length > 1 && !works ? `<select class="ops-select" data-vid-platform aria-label="筛选评论平台">${videoOptions({
          '': '全部平台', ...Object.fromEntries(r.platforms.map(k => [k,platformNames[k]]))
        }, '')}</select>` : ''}
        <span class="voc-count"></span>
        <input type="search" class="ops-input" placeholder="${works ? '搜索作品或达人' : '搜索评论、作品或达人'}" aria-label="搜索原文">
      </div>
      <div class="voc-reviews"></div>`, 'drawer');
    const list = dialog.querySelector('.voc-reviews');
    function draw() {
      const query = dialog.querySelector('input').value.trim().toLowerCase();
      const key = dialog.querySelector('[data-vid-dimension]')?.value;
      const platform = dialog.querySelector('[data-vid-platform]')?.value;
      const matches = (w, text = '') => (!platform || platform === w.platform) &&
        [w.author, w.title, platformNames[w.platform], text].join(' ').toLowerCase().includes(query);
      const rows = works ? [...r.works, ...(r.failures || [])].filter(w => matches(w)).map(w => `<article>
        <div>${videoPill(w.platform)} ${esc(w.author)} ${workLink(w)}</div>
        <p>${esc(w.title || w.url)}</p><small>${w.error ? esc(w.error) : r.comments.filter(c => c.work === w).length + ' 条有效评论'}</small></article>`)
        : subsets[key].filter(c => matches(c.work, [c.user, c.text].join(' ')))
          .map(c => `<article>
            <div>${videoPill(c.work.platform)}<span>${esc(c.user)} ${c.likes != null ? esc(c.likes) + ' 赞' : ''}</span>${esc(c.published?.slice(0,10))}<span class="voc-count">${c.mood}</span></div>
            <p>${esc(c.text)}</p><small>${esc([c.work.author, c.work.title].filter(Boolean).join(' · '))}</small> ${workLink(c.work)}
          </article>`);
      dialog.querySelector('.voc-count').textContent = rows.length + (works ? ' 部' : ' 条');
      list.innerHTML = rows.join('') || '<div class="voc-empty">暂无匹配结果</div>';
      list.scrollTop = 0;
    }
    dialog.oninput = draw;
    draw();
  }


  async function videoRequest(action, data, signal) {
    let body;
    try {
      const response = await fetch('http://127.0.0.1:8767/' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal
      });
      body = await response.json();
    } catch {
      throw new Error('本地视频服务未连接。可先粘贴评论分析，或启动 scripts/ops-video-server.cjs。');
    }
    if (body.error) throw new Error(body.error);
    return body.result;
  }

  async function loadVideoWorks(inputs, signal, progress) {
    const unique = new Map(), failures = [];
    for (const [i,w] of inputs.entries()) {
      if (signal.aborted) return;
      progress.textContent = '正在读取评论 ' + (i + 1) + ' / ' + inputs.length;
      const { id, platform, url, title, author } = w;
      try {
        const item = await videoRequest('comments', { id, platform, url, title, author }, signal);
        unique.set(platform + ':' + item.id, item);
      } catch (e) {
        failures.push({ platform, url, title, author, id, error: e.message });
      }
    }
    const works = [...unique.values()];
    if (!works.length) throw new Error(failures[0]?.error || '未读取到作品');
    return { works, failures };
  }

  function showVideoRecord(record, created = false) {
    if (created) ui.videoFilters = { query: '', platform: '' };
    ui.selectedVideoId = record.id;
    render();
    scrollReviewTop();
  }

  function openNewVideo() {
    const modes = { links: '粘贴链接', search: '搜索作品', crm: 'CRM 返链', text: '粘贴评论' };
    const dialog = openReviewDialog('新建视频分析', `<form data-vid-new-form>
      <div class="voc-fields">
        <label>分析名称<input name="title" maxlength="100" class="ops-input" placeholder="选填，默认使用作品名称"></label>
        <div class="ops-segmented" role="group" aria-label="数据来源">${Object.entries(modes).map(([key,label]) =>
          `<button type="button" data-vid-mode="${key}">${label}</button>`).join('')}</div>
        <div data-vid-tab="links">
          <div class="voc-field-row"><label for="vid-links">作品链接</label></div>
          <textarea class="ops-textarea" rows="5" id="vid-links" name="links" placeholder="粘贴视频或笔记分享链接，每行一条，同一商品的作品将合并分析" autofocus></textarea>
          <small data-vid-detect></small>
        </div>
        <div data-vid-tab="search" hidden>
          <div class="vid-find"><select class="ops-select" name="platform" aria-label="搜索平台">${videoOptions(Video.platforms)}</select>
            <input class="ops-input" name="keyword" type="search" maxlength="100" placeholder="输入商品名称或关键词" aria-label="作品关键词">
            <button class="ops-btn" type="button" data-vid-search>搜索</button></div>
        </div>
        <div data-vid-tab="crm" hidden>
          <label>关联商品<select class="ops-select" name="product"></select></label>
        </div>
        <div data-vid-pick hidden>
          <div class="voc-field-row"><span data-vid-selection></span><button class="voc-link" type="button" data-vid-all>全选</button></div>
          <div class="vid-options"></div>
        </div>
        <div data-vid-tab="text" hidden>
          <div class="voc-field-row"><label for="vid-comments">评论原文</label><button type="button" class="voc-link" data-vid-example>填入示例</button></div>
          <textarea class="ops-textarea" id="vid-comments" rows="6" name="rawText" placeholder="粘贴同一作品的评论，每行一条"></textarea>
        </div>
        <small class="vid-notice">自动分析${Object.values(Video.dimensions).join('、')}，生成报告后可自由追问。</small>
        <small class="vid-notice" data-vid-fee>每次最多 10 部作品，每部读取一页评论。搜索和读取会产生 OKData 调用费用。</small>
        <div role="alert" class="voc-error"></div>
      </div>
      <footer><button class="ops-btn" type="button" data-voc-close>取消</button>
        <button class="ops-btn ops-btn-primary" type="submit">${vocIcon.star}开始分析</button></footer></form>`);
    const form = dialog.querySelector('form'), fields = form.elements;
    const error = form.querySelector('.voc-error'), submit = form.querySelector('[type="submit"]');
    const pick = form.querySelector('[data-vid-pick]'), optionList = pick.querySelector('.vid-options');
    const crm = Video.crmWorks(window.CRMStore?.getAllCollabs?.() || []);
    const products = [...new Set(crm.map(w => w.title))];
    fields.product.innerHTML = '<option value="">全部商品</option>' + products.map(name =>
      `<option value="${esc(name)}">${esc(name)}（${crm.filter(w => w.title === name).length}）</option>`).join('');
    let mode, choices = [], searchResults = [], busy = false;
    const controller = new AbortController();
    dialog.addEventListener('close', () => controller.abort());
    const checked = () => [...optionList.querySelectorAll('input:checked')].map(el => choices[el.value]);
    function selection() {
      const count = checked().length;
      pick.querySelector('[data-vid-selection]').textContent = '已选 ' + count + ' / ' + choices.length + ' 部作品';
      const all = pick.querySelector('[data-vid-all]');
      all.hidden = !choices.length;
      all.textContent = count === choices.length ? '取消全选' : '全选';
    }
    function drawChoices() {
      pick.hidden = !['search','crm'].includes(mode);
      choices = mode === 'crm' ? crm.filter(w => !fields.product.value || w.title === fields.product.value) : searchResults;
      optionList.innerHTML = choices.map((w,i) => `<label>
        <input type="checkbox" value="${i}" ${mode === 'crm' && fields.product.value && choices.length <= 10 ? 'checked' : ''}>
        <span>${esc(w.title)}<small>${esc([w.author, w.published].filter(Boolean).join(' · '))}</small></span>${videoPill(w.platform)}
      </label>`).join('') || `<small>${mode === 'crm' ? '暂无可用返链，请先在 CRM 登记作品链接。' : '搜索后勾选要一起分析的作品。'}</small>`;
      selection();
    }
    function detect() {
      const { works, invalid, duplicates } = Video.parseLinks(fields.links.value);
      const info = [...new Set(works.map(w => w.platform))].map(p => platformNames[p] + ' ' + works.filter(w => w.platform === p).length + ' 条');
      if (duplicates) info.push('已去重 ' + duplicates + ' 条');
      if (invalid.length) info.push('请检查第 ' + invalid.join('、') + ' 行');
      form.querySelector('[data-vid-detect]').textContent = info.join(' · ') || '支持抖音、小红书、TikTok、B站，可混合粘贴';
    }
    function setMode(key) {
      mode = key;
      error.textContent = '';
      form.querySelectorAll('[data-vid-mode]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.vidMode === mode);
        btn.setAttribute('aria-pressed', String(btn.dataset.vidMode === mode));
      });
      form.querySelectorAll('[data-vid-tab]').forEach(tab => tab.hidden = tab.dataset.vidTab !== mode);
      form.querySelector('[data-vid-fee]').hidden = mode === 'text';
      drawChoices();
    }
    function setBusy(value) {
      busy = value;
      for (const el of fields) if (!el.hasAttribute('data-voc-close')) el.disabled = value;
    }
    async function search() {
      const query = fields.keyword.value.trim();
      if (!query || busy) { fields.keyword.focus(); return; }
      const btn = form.querySelector('[data-vid-search]');
      error.textContent = '';
      setBusy(true);
      btn.textContent = '搜索中';
      searchResults = [];
      try {
        searchResults = await videoRequest('search', { platform: fields.platform.value, query }, controller.signal);
        if (!searchResults.length) error.textContent = '没找到相关作品，试试其他关键词。';
      } catch (e) { error.textContent = e.message; }
      finally {
        btn.textContent = '搜索';
        setBusy(false);
        drawChoices();
      }
    }
    form.querySelector('[data-vid-search]').onclick = search;
    fields.keyword.onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); search(); }
    };
    fields.platform.onchange = fields.keyword.oninput = () => { searchResults = []; drawChoices(); };
    fields.product.onchange = drawChoices;
    fields.links.oninput = detect;
    pick.onchange = selection;
    form.querySelector('[data-vid-all]').onclick = () => {
      const choose = checked().length !== choices.length;
      optionList.querySelectorAll('input').forEach(el => el.checked = choose);
      selection();
    };
    form.querySelector('[data-vid-example]').onclick = () => {
      fields.rawText.value = Seed.createInitialState().videoComments[0].comments.map(c => c.text).join('\n');
      if (!fields.title.value) fields.title.value = '示例 · 乌萨奇睡衣毛绒挂件';
    };
    form.querySelectorAll('[data-vid-mode]').forEach(btn => btn.onclick = () => setMode(btn.dataset.vidMode));
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      const title = fields.title.value.trim();
      error.textContent = '';
      try {
        if (mode === 'text') {
          return showVideoRecord(store.addCustomVideoText({ title, rawText: fields.rawText.value }), true);
        }
        const { works, invalid } = Video.parseLinks(fields.links.value);
        if (mode === 'links' && invalid.length) throw new Error('第 ' + invalid.join('、') + ' 行无法识别，请粘贴作品分享链接。');
        const inputs = mode === 'links' ? works : checked();
        if (!inputs.length) throw new Error(mode === 'links' ? '请先粘贴作品链接。' : '请先勾选要分析的作品。');
        if (inputs.length > 10) throw new Error('一次最多分析 10 部作品，请减少选择。');
        setBusy(true);
        const result = await loadVideoWorks(inputs, controller.signal, submit);
        if (!dialog.open || !result) return;
        const name = title || (mode === 'crm' ? fields.product.value : mode === 'search' ? fields.keyword.value.trim() : '');
        showVideoRecord(store.saveVideoAnalysis({ ...result, source: mode, title: name }), true);
      } catch (err) {
        error.textContent = err.message;
        setBusy(false);
        submit.innerHTML = vocIcon.star + '开始分析';
      }
    };
    setMode('links');
    detect();
  }


  function exportVideoReport(r) {
    const rows = r.comments.map(c => ({
      平台: platformNames[c.work.platform], 作品: c.work.title, 达人: c.work.author || '', 链接: c.work.url || '',
      评论时间: c.published || '', 评论用户: c.user || '', 评论原文: c.text, 点赞数: c.likes ?? '',
      ...Object.fromEntries(Object.entries(Video.dimensions).map(([key, name]) => [name, key === 'mood' ? c.mood : c[key] ? '是' : ''])),
      关注点: c.topics.join('、')
    }));
    const filename = '视频分析-' + r.title.replace(/[\\/:*?"<>|]/g, '_').slice(0,50) + '.xlsx';
    if (!window.XLSX) return downloadRowsAsExcel(filename, '评论明细', rows);
    const { utils, writeFile } = window.XLSX;
    const book = utils.book_new();
    const sheet = utils.aoa_to_sheet([
      ['分析名称', r.title], ['数据来源', videoSource(r)], ['分析时间', r.importedAt],
      ['作品数', r.works.length], ['有效评论数', r.comments.length], ['已过滤',r.excluded.length],
      ['优先建议',r.actions[0]?.title || '暂无'], ['分析总结', r.summary],
      [], ['分析维度','结论','评论数'],
      ...Object.values(r.dims).map(d => [d.name, d.summary, d.rows.length]),
      ['统计说明', '同一条评论可涉及多个维度，购买意向不代表实际成交。'],
      [], ['负责岗位','建议','评论数','处理方式','级别'],
      ...r.actions.map(a => [a.team, a.title, a.rows.length, a.advice,a.level])
    ]);
    sheet['!cols'] = [18,64,12,58].map(wch => ({ wch }));
    utils.book_append_sheet(book, sheet, '分析报告');
    const detail = utils.json_to_sheet(rows);
    detail['!cols'] = [12,32,18,30,16,16,58,10,12,12,12,12,12,16,30].map(wch => ({ wch }));
    utils.book_append_sheet(book, detail, '评论明细');
    writeFile(book, filename);
  }

  function refreshVideo(r) {
    const dialog = openReviewDialog('更新分析', `<p>重新读取每部作品的一页评论并重新分析，按 OKData 接口计费。更新成功后会清除旧样本的追问记录。</p>
      <footer><button class="ops-btn" data-voc-close>取消</button><button class="ops-btn ops-btn-primary" data-vid-update>确认更新</button></footer>`);
    const submit = dialog.querySelector('[data-vid-update]');
    const controller = new AbortController();
    dialog.addEventListener('close', () => controller.abort());
    submit.onclick = async () => {
      submit.disabled = true;
      try {
        const result = await loadVideoWorks([...r.works, ...(r.failures || [])], controller.signal, submit);
        if (!dialog.open || !result) return;
        if (result.failures.length) throw new Error('部分作品读取失败，已保留旧报告。');
        store.saveVideoAnalysis({ ...r, ...result });
        showToast('已更新视频分析');
      } catch (e) {
        dialog.querySelector('p').textContent = e.message;
        submit.disabled = false;
        submit.textContent = '重试';
      }
    };
  }

  async function askVideo(question) {
    const form = rootEl.querySelector('[data-vid-ask]');
    if (!form || form.getAttribute('aria-busy') === 'true') return;
    const clean = question.trim();
    if (!clean) return showToast('请输入要追问的问题');
    const id = ui.selectedVideoId, state = store.getState();
    const record = state.videoComments.find(v => v.id === id);
    if (!record) return;
    const send = form.querySelector('button'), original = send.innerHTML;
    form.setAttribute('aria-busy','true');
    form.elements.question.readOnly = true;
    send.disabled = true;
    send.textContent = '分析中…';
    try {
      const report = Video.analyse(record);
      let reply;
      if (!Video.needsOrders.test(clean) && window.LanguageModel && AbortSignal.timeout) {
        reply = await Video.answerOnDevice(window.LanguageModel, report, clean,
          state.commentChats[id] || [], AbortSignal.timeout(30000)).catch(() => null);
      }
      // 切换页面或更新样本后，丢弃旧请求，避免把原文引用写入另一个报告。
      if (!form.isConnected || id !== ui.selectedVideoId) return;
      store.askVideoCommentAi(id, clean, reply || Video.answer(report, clean));
      rootEl.querySelector('.voc-ask').scrollIntoView({ block: 'nearest' });
      rootEl.querySelector('[data-vid-ask] input').focus({ preventScroll: true });
    } catch (e) {
      showToast(e.message);
    } finally {
      form.removeAttribute('aria-busy');
      form.elements.question.readOnly = false;
      send.disabled = false;
      send.innerHTML = original;
    }
  }


  function handleVideoClick(target) {
    if (target.closest('[data-vid-new]')) return openNewVideo();
    if (target.closest('[data-vid-reset]')) {
      ui.videoFilters = { query: '', platform: '' };
      return render();
    }
    const records = store.getState().videoComments;
    const del = target.closest('[data-vid-delete]');
    if (del) {
      const rec = records.find(v => v.id === del.dataset.vidDelete);
      const dialog = openReviewDialog('删除视频分析', `<p>确定删除「${esc(rec.title)}」及其追问记录吗？原作品和 CRM 返链会保留。</p>
        <footer><button class="ops-btn" data-voc-close>取消</button><button class="ops-btn ops-btn-danger" data-vid-confirm>确认删除</button></footer>`);
      dialog.querySelector('[data-vid-confirm]').onclick = () => store.deleteVideoComment(rec.id);
      return;
    }
    const row = target.closest('[data-vid-row]');
    if (row) return showVideoRecord(records.find(r => r.id === row.dataset.vidRow));
    if (target.closest('[data-vid-back]')) {
      const old = ui.selectedVideoId;
      ui.selectedVideoId = '';
      render();
      scrollReviewTop();
      [...rootEl.querySelectorAll('[data-vid-open]')].find(b => b.dataset.vidOpen === old)?.focus();
      return;
    }
    const record = records.find(r => r.id === ui.selectedVideoId);
    if (!record) return;
    const quick = target.closest('[data-vid-quick]');
    if (quick) return askVideo(quick.dataset.vidQuick);
    if (target.closest('[data-voc-rules]')) return showFeedbackRules(Video.analyse(record));
    if (!target.closest('[data-vid-evidence],[data-vid-copy],[data-vid-refresh],[data-vid-export]')) return;
    const r = Video.analyse(record);
    const evidence = target.closest('[data-vid-evidence]');
    if (evidence) return videoEvidence(r, evidence.dataset.vidEvidence);
    if (target.closest('[data-vid-copy]')) {
      copyToClipboard([r.title, videoSource(r) + ' · ' + r.importedAt,
        `共 ${r.works.length} 部作品，${r.comments.length} 条有效评论，已过滤 ${r.excluded.length} 条`, r.actions[0]?.title, r.summary,
        ...Object.values(r.dims).map(d => `${d.name}（${d.rows.length} 条）　${d.summary}`),
        '同一条评论可涉及多个维度，购买意向不代表实际成交。',
        ...r.actions.map(a => `${a.team} · ${a.title}（${a.level}）　${a.advice}`)
      ].filter(Boolean).join('\n'), '已复制分析报告');

    } else if (target.closest('[data-vid-export]')) exportVideoReport(r);
    else if (target.closest('[data-vid-refresh]')) refreshVideo(r);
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

    const insights = state.activeModule === 'reviews' || state.activeModule === 'titles';
    footerEl.hidden = insights;
    let bodyHtml = '';
    if (state.activeModule === 'datacenter') bodyHtml = renderDataCenter(state);
    else if (state.activeModule === 'inspection') bodyHtml = renderInspection(state);
    else if (state.activeModule === 'search') bodyHtml = renderSearchAutomation(state);
    else if (state.activeModule === 'reviews') bodyHtml = renderReviewsWorkbench(state);
    else if (state.activeModule === 'titles') bodyHtml = renderTitleOptimization(state);

    rootEl.innerHTML = insights ? bodyHtml : renderFilterBar(state) + bodyHtml;
  }

  /* ==================== 单点事件委托 ==================== */
  function bindEvents() {
    navEl.addEventListener('click', (e) => {
      const subBtn = e.target.closest('[data-ops-sub]');
      if (subBtn) {
        const mod = subBtn.dataset.opsMod || 'reviews';
        const sub = subBtn.dataset.opsSub;
        ui.reviewTab = sub;
        if (sub === 'video_comments') ui.selectedVideoId = '';
        else ui.reviewSelectedId = '';
        scrollReviewTop();
        ui.reviewsNavOpen = true;
        if (store.getState().activeModule !== mod) {
          store.setActiveModule(mod);
        } else {
          render();
        }
        return;
      }

      const btn = e.target.closest('[data-ops-mod]');
      if (!btn) return;
      const mod = btn.dataset.opsMod;
      if (mod === 'reviews') {
        const curMod = store.getState().activeModule;
        if (curMod === 'reviews') {
          ui.reviewsNavOpen = !ui.reviewsNavOpen;
          renderNav();
        } else {
          ui.reviewsNavOpen = true;
          store.setActiveModule('reviews');
        }
        return;
      }
      if (mod === 'titles') {
        ui.titleId = '';
        scrollReviewTop();
      }
      store.setActiveModule(mod);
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
        ui.titleId = '';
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

      if (target.closest('.ttl-page')) return handleTitleClick(target);
      if (target.closest('.vid-page')) return handleVideoClick(target);
      if (target.closest('.voc-page')) return handleReviewClick(target);

      if (target.closest('[data-ops-dl-link-tpl]')) {
        downloadRowsAsExcel('多平台商品批量链接模板.xlsx', '商品链接列表', [
          { 商品链接: 'https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id=3750620912119054828', 商品名称: '吉伊卡哇睡衣毛绒挂件', 平台: '抖音' },
          { 商品链接: 'https://detail.tmall.com/item.htm?id=782940182315', 商品名称: '草莓熊围巾毛绒挂件', 平台: '淘宝' },
          { 商品链接: 'https://www.xiaohongshu.com/goods-detail/674a29f0000000001e021c88', 商品名称: '山茶花气囊按摩梳', 平台: '小红书' }
        ]);
        showToast('已下载多平台批量商品链接模板 (.xlsx)');
        return;
      }

      if (target.closest('[data-ops-dl-review-tpl]')) {
        downloadRowsAsExcel('平台评价明细表模板.xlsx', '评价明细', [
          { 商品名称: '草莓熊冬日围巾毛绒挂件', SKU规格: '礼盒装-红围巾', 评分星级: 1, 评价内容: '买来送人的礼盒快递压瘪了一个角，完全没法送人！', 评价时间: '2026-12-22' },
          { 商品名称: '草莓熊冬日围巾毛绒挂件', SKU规格: '常规装-红围巾', 评分星级: 2, 评价内容: '挂包上两天挂绳扣就松了，耳朵旁边还有一点开线', 评价时间: '2026-12-23' },
          { 商品名称: '草莓熊冬日围巾毛绒挂件', SKU规格: '常规装-红围巾', 评分星级: 5, 评价内容: '超级软糯还有淡淡草莓香，挂书包超好看！', 评价时间: '2026-12-24' }
        ]);
        showToast('已下载评价明细表模板 (.xlsx)');
        return;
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
      } else if (e.target.matches('select[data-vid-filter]')) {
        filterVideoList(e.target);
      } else if (t.matches('select[data-voc-sku]')) {
        resetReviewScope(t.value);
        render();
        rootEl.querySelector('[data-voc-sku]')?.focus({preventScroll:true});
      } else if (t.matches('select[data-voc-filter]')) {
        filterReviewList(t);
      } else if (t.matches('[data-ttl-tab]')) {
        selectTitleMode(t.value);
      } else if (t.matches('[data-ttl-pick]')) {
        const r=titleRecords(store.getState()).find(r=>r.id===ui.titleId);
        saveTitleChange({...r,newTitle:r.variants[t.dataset.ttlPick]});
      } else if (t.matches('select[data-ttl-filter]')) {
        filterTitleList(t);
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
      } else if (e.target.matches('input[data-vid-filter]')) {
        filterVideoList(e.target);
      } else if (e.target.matches('input[data-voc-filter]')) {
        filterReviewList(e.target);
      } else if (e.target.matches('input[data-ttl-filter]')) {
        filterTitleList(e.target);
      }
    });

    rootEl.addEventListener('submit', (e) => {
      if (e.target.matches('[data-ttl-ask]')) {
        e.preventDefault();
        return askTitle(e.target.elements.question.value);
      }
      if (e.target.matches('[data-vid-ask]')) {
        e.preventDefault();
        askVideo(e.target.elements.question.value);
      } else if (e.target.matches('[data-ops-analyze-links-form]')) {
        e.preventDefault();
        submitReviewForm(e.target);
      } else if (e.target.matches('[data-ops-voc-qa-form]')) {
        e.preventDefault();
        askReview(e.target.dataset.opsVocQaForm, e.target.elements.question.value);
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
