(() => {
  "use strict";

  const IMG_PRICE = 0.12;

  const state = {
    tab: "overview", // "overview" | "monitor"
    windowDays: "30", // "7" | "15" | "30" | "custom"
    customStart: "2026-11-07",
    customEnd: "2026-12-06",
    scope: "all", // "all" | "new30d"
    dept: "ALL",
    deptExpanded: false,
    infoOpen: false,
    rankFilter: "all", // "all" | "leader" | "horse" | "lowEff" | "unattr"
    search: "",
    sortKey: "sales",
    sortDir: "desc",
    rankPage: 1,
    rankPageSize: 10,
    monitorFilter: "active", // "active" | "silent" | "spike" | "unattr" | "lowEff"
    monitorSearch: "",
    monitorPage: 1,
    monitorPageSize: 10,
    drawerUser: null,
    exportOpen: false,
    exportMode: "full", // "full" | "leader"
    exportTitle: ""
  };

  let tooltipEl = null;
  let initialized = false;

  const ICONS = {
    info: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`,
    download: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`
  };

  function getData() {
    return window.EFFICIENCY_MONITOR_DATA || null;
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtMoney(v, digits = 0) {
    const n = Number(v) || 0;
    if (n === 0) return "¥0";
    return "¥" + n.toLocaleString("zh-CN", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function fmtWan(v) {
    const n = Number(v) || 0;
    if (n === 0) return "¥0";
    if (Math.abs(n) >= 10000) return "¥" + (n / 10000).toFixed(1) + "万";
    return "¥" + Math.round(n).toLocaleString("zh-CN");
  }

  function fmtNum(v) {
    return (Number(v) || 0).toLocaleString("zh-CN");
  }

  function fmtMult(v) {
    if (v == null || !isFinite(v)) return "-";
    return v.toFixed(1) + "x";
  }

  function toast(msg) {
    if (typeof window.showToast === "function") window.showToast(msg);
  }

  function ensureTooltip() {
    if (!tooltipEl) {
      tooltipEl = document.createElement("div");
      tooltipEl.className = "eff-tooltip";
      tooltipEl.id = "effFloatingTooltip";
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }

  function showTooltip(html, ev) {
    const tip = ensureTooltip();
    tip.innerHTML = html;
    tip.style.display = "block";
    moveTooltip(ev);
  }

  function moveTooltip(ev) {
    if (!tooltipEl || tooltipEl.style.display === "none") return;
    const pad = 12;
    const w = tooltipEl.offsetWidth || 220;
    const h = tooltipEl.offsetHeight || 100;
    let x = ev.clientX + pad;
    let y = ev.clientY + pad;
    if (x + w > window.innerWidth - 10) x = ev.clientX - w - pad;
    if (y + h > window.innerHeight - 10) y = ev.clientY - h - pad;
    tooltipEl.style.left = Math.max(8, x) + "px";
    tooltipEl.style.top = Math.max(8, y) + "px";
  }

  function hideTooltip() {
    if (tooltipEl) tooltipEl.style.display = "none";
  }

  function enrichUser(u, scope) {
    const isNew = scope === "new30d";
    const imgCost = (u.aiImgCount || 0) * IMG_PRICE;
    const vidCost = u.aiVidCost || 0;
    const aiTotCost = vidCost + imgCost;

    const vidSpend = isNew ? (u.adVidNew || 0) : (u.adVidAll || 0);
    const imgSpend = isNew ? (u.adImgNew || 0) : (u.adImgAll || 0);
    const totSpend = vidSpend + imgSpend;

    const vidSales = isNew ? (u.adVidNewSales || 0) : (u.adVidAllSales || 0);
    const imgSales = isNew ? (u.adImgNewSales || 0) : (u.adImgAllSales || 0);
    const totSales = vidSales + imgSales;

    const vidEff = vidCost > 0 ? vidSales / vidCost : null;
    const imgEff = imgCost > 0 ? imgSales / imgCost : null;
    const totEff = aiTotCost > 0 ? totSales / aiTotCost : null;

    const adRoi = totSpend > 0 ? totSales / totSpend : null;
    const allInRoi = (totSpend + aiTotCost) > 0 && totSales > 0 ? totSales / (totSpend + aiTotCost) : null;

    return {
      raw: u,
      name: u.name,
      alias: u.alias || "",
      deptShort: u.deptShort || u.dept || "其他",
      pos: u.pos || "",
      tag: u.tag || "常规使用",
      tagType: u.tagType || "neutral",
      vidCost,
      vidSucc: u.aiVidSucc || 0,
      vidFail: u.aiVidFail || 0,
      imgCount: u.aiImgCount || 0,
      imgCost,
      aiTotCost,
      vidSpend,
      imgSpend,
      totSpend,
      vidSales,
      imgSales,
      totSales,
      vidEff,
      imgEff,
      totEff,
      adRoi,
      allInRoi,
      activeDays: u.activeDays || 0,
      lastActive: u.lastActive || "-",
      maxDayVidCost: u.maxDayVidCost || 0,
      maxDay: u.maxDay || "",
      primaryFeature: u.primaryFeature || "-",
      activityLevel: u.activityLevel || "未活跃",
      alerts: u.alerts || [],
      assets30d: u.assets30d || 0,
      reviewApproved: u.reviewApproved || 0,
      topVid: u.topVid || null,
      topImg: u.topImg || null
    };
  }

  function dotTone(tag) {
    if (tag === "核心标杆") return "tone-brand";
    if (tag === "高杠杆黑马") return "tone-good";
    if (tag === "老爆款长尾") return "tone-warn";
    if (tag === "高耗低产排查" || tag === "疑似归因漏标") return "tone-risk";
    return "tone-muted";
  }

  function effClass(v, goodThreshold, riskThreshold) {
    if (v == null || !isFinite(v)) return "eff-muted";
    if (v >= goodThreshold) return "eff-num-good";
    if (v < riskThreshold) return "eff-num-risk";
    return "";
  }

  function getScopedBiz() {
    const data = getData();
    if (!data) return [];
    const list = data.biz.map(u => enrichUser(u, state.scope));
    return state.dept === "ALL" ? list : list.filter(u => u.deptShort === state.dept);
  }

  function getScopedSilent() {
    const data = getData();
    if (!data) return [];
    const list = data.silentUsers || [];
    return state.dept === "ALL" ? list : list.filter(u => u.deptShort === state.dept);
  }

  function computeTotals(rows) {
    let vidCost = 0, vidSucc = 0, imgCount = 0;
    let vidSpend = 0, imgSpend = 0, vidSales = 0, imgSales = 0;
    let activeUsers = 0, highActive = 0;

    rows.forEach(r => {
      vidCost += r.vidCost;
      vidSucc += r.vidSucc;
      imgCount += r.imgCount;
      vidSpend += r.vidSpend;
      imgSpend += r.imgSpend;
      vidSales += r.vidSales;
      imgSales += r.imgSales;
      if (r.activeDays > 0 || r.vidCost > 0 || r.imgCount > 0) activeUsers += 1;
      if (r.activeDays >= 10) highActive += 1;
    });

    const imgCost = imgCount * IMG_PRICE;
    const aiTotCost = vidCost + imgCost;
    const totSpend = vidSpend + imgSpend;
    const totSales = vidSales + imgSales;

    return {
      vidCost, vidSucc, imgCount, imgCost, aiTotCost,
      vidSpend, imgSpend, totSpend, vidSales, imgSales, totSales,
      vidEff: vidCost > 0 ? vidSales / vidCost : null,
      imgEff: imgCost > 0 ? imgSales / imgCost : null,
      totEff: aiTotCost > 0 ? totSales / aiTotCost : null,
      vidRoi: vidSpend > 0 ? vidSales / vidSpend : null,
      imgRoi: imgSpend > 0 ? imgSales / imgSpend : null,
      adRoi: totSpend > 0 ? totSales / totSpend : null,
      allInRoi: (totSpend + aiTotCost) > 0 ? totSales / (totSpend + aiTotCost) : null,
      activeUsers,
      highActive
    };
  }

  function getAlertCounts(rows) {
    let spikes = 0, unattr = 0, lowEff = 0;
    const uniqueUsers = new Set();
    rows.forEach(r => {
      if (r.maxDayVidCost >= 150) { spikes += 1; uniqueUsers.add(r.name); }
      if (r.tag === "疑似归因漏标") { unattr += 1; uniqueUsers.add(r.name); }
      if (r.tag === "高耗低产排查") { lowEff += 1; uniqueUsers.add(r.name); }
    });
    return { spikes, unattr, lowEff, total: uniqueUsers.size, eventTotal: spikes + unattr + lowEff };
  }

  function getPeriodLabel() {
    if (state.windowDays === "7") return "近 7 天";
    if (state.windowDays === "15") return "近 15 天";
    if (state.windowDays === "custom") return "所选周期";
    return "近 30 天";
  }

  function computeDeptRows(allBiz, allSilent) {
    const map = new Map();
    allBiz.forEach(r => {
      const k = r.deptShort;
      if (!map.has(k)) {
        map.set(k, {
          dept: k, active: 0, silent: 0,
          vidCost: 0, imgCost: 0, aiTotCost: 0,
          totSpend: 0, vidSales: 0, imgSales: 0, totSales: 0
        });
      }
      const d = map.get(k);
      if (r.activeDays > 0 || r.vidCost > 0 || r.imgCount > 0) d.active += 1;
      d.vidCost += r.vidCost;
      d.imgCost += r.imgCost;
      d.aiTotCost += r.aiTotCost;
      d.totSpend += r.totSpend;
      d.vidSales += r.vidSales;
      d.imgSales += r.imgSales;
      d.totSales += r.totSales;
    });

    (allSilent || []).forEach(s => {
      const k = s.deptShort || "其他";
      if (map.has(k)) map.get(k).silent += 1;
    });

    const out = [];
    map.forEach(d => {
      d.headcount = d.active + d.silent;
      d.activeRate = d.headcount > 0 ? (d.active / d.headcount * 100) : 0;
      d.vidEff = d.vidCost > 0 ? d.vidSales / d.vidCost : null;
      d.imgEff = d.imgCost > 0 ? d.imgSales / d.imgCost : null;
      d.totEff = d.aiTotCost > 0 ? d.totSales / d.aiTotCost : null;
      d.allInRoi = (d.totSpend + d.aiTotCost) > 0 && d.totSales > 0 ? d.totSales / (d.totSpend + d.aiTotCost) : null;
      out.push(d);
    });

    out.sort((a, b) => b.totSales - a.totSales || b.aiTotCost - a.aiTotCost);
    return out;
  }

  function getWindowRangeLabel(data) {
    if (state.windowDays === "custom") {
      return `${state.customStart || "2026-11-07"} 至 ${state.customEnd || "2026-12-06"}`;
    }
    const sliced = getSlicedDaily(data);
    if (sliced.length >= 2) {
      return `${sliced[0].day} 至 ${sliced[sliced.length - 1].day}`;
    }
    return data.summary.window;
  }

  function renderHeader(data, alerts) {
    const deptOptions = [
      `<option value="ALL" ${state.dept === "ALL" ? "selected" : ""}>全部部门 (${data.depts.length})</option>`,
      ...data.depts.map(d => `<option value="${esc(d)}" ${state.dept === d ? "selected" : ""}>${esc(d)}</option>`)
    ].join("");

    const rangeLabel = getWindowRangeLabel(data);
    const infoPop = state.infoOpen ? `
      <div class="eff-info-popover" id="effInfoPopover">
        <p><strong>统计周期</strong>：${esc(rangeLabel)}（已剔除 AI 应用中心 ${data.summary.aiCenterUsers} 个研发测试号）</p>
        <p><strong>成本核算</strong>：视频按生产库实时供应商账单；图片按固定单价 <strong>¥0.12 / 张</strong> 计入总消耗。</p>
        <p><strong>效率公式</strong>：AI 成本 ROI = 纯 AI 成交额 ÷ AI 总花费；图片效率 = 图片成交额 ÷ 图片消耗；视频效率 = 视频成交额 ÷ 视频消耗；全成本 ROI = 总成交 ÷ (广告费 + AI 总费)。</p>
        <p><strong>归因规划</strong>：当前按素材文件名「超韧AI」归因，二期接入素材 ID 绑定后将消除漏标误差。</p>
      </div>
    ` : "";

    const customPicker = state.windowDays === "custom" ? `
      <div class="eff-custom-date">
        <input type="date" id="effCustomStart" value="${esc(state.customStart)}" min="2026-11-07" max="2026-12-06" aria-label="开始日期" />
        <span>至</span>
        <input type="date" id="effCustomEnd" value="${esc(state.customEnd)}" min="2026-11-07" max="2026-12-06" aria-label="结束日期" />
      </div>
    ` : "";

    return `
      <div class="eff-header">
        <div class="eff-title-group">
          <h1>效能监控</h1>
          <span class="eff-meta-tag">${esc(rangeLabel)}</span>
          <span style="position:relative;display:inline-flex;">
            <button type="button" class="eff-info-trigger" id="effInfoBtn" aria-expanded="${state.infoOpen}">
              ${ICONS.info} 口径说明
            </button>
            ${infoPop}
          </span>
        </div>

        <div class="eff-controls">
          <select class="eff-select" id="effWindowSelect" aria-label="统计周期">
            <option value="7" ${state.windowDays === "7" ? "selected" : ""}>近 7 天</option>
            <option value="15" ${state.windowDays === "15" ? "selected" : ""}>近 15 天</option>
            <option value="30" ${state.windowDays === "30" ? "selected" : ""}>近 30 天</option>
            <option value="custom" ${state.windowDays === "custom" ? "selected" : ""}>自定义</option>
          </select>
          ${customPicker}
          <select class="eff-select" id="effScopeSelect" aria-label="素材口径">
            <option value="all" ${state.scope === "all" ? "selected" : ""}>全部在投素材</option>
            <option value="new30d" ${state.scope === "new30d" ? "selected" : ""}>周期内新建素材</option>
          </select>
          <select class="eff-select" id="effDeptSelect" aria-label="部门筛选">${deptOptions}</select>
          <button class="eff-btn primary" type="button" id="effOpenExportBtn">
            ${ICONS.download} 导出汇报
          </button>
        </div>
      </div>

      <div class="eff-tabs" role="tablist">
        <div class="eff-tabs-left">
          <button class="eff-tab ${state.tab === "overview" ? "active" : ""}" type="button" data-eff-tab="overview">
            产投总览
          </button>
          <button class="eff-tab ${state.tab === "monitor" ? "active" : ""}" type="button" data-eff-tab="monitor">
            使用监控
            ${alerts.total > 0 ? `<span class="eff-tab-count">${alerts.total}</span>` : ""}
          </button>
        </div>
        ${state.dept !== "ALL" ? `
          <div class="eff-dept-chip">
            部门：${esc(state.dept)}
            <button type="button" id="effClearDeptChip" title="清除筛选">×</button>
          </div>
        ` : ""}
      </div>
    `;
  }

  function helpIcon(title, desc) {
    return `<i class="eff-help" data-eff-help-title="${esc(title)}" data-eff-help-body="${esc(desc)}" aria-label="${esc(title)}说明">?</i>`;
  }

  // ============ Tab 1：产投总览（仅保留 3 大核心区块） ============
  function renderOverviewKpis(totals, silentCount, alerts) {
    const headcount = totals.activeUsers + silentCount;
    const rate = headcount > 0 ? (totals.activeUsers / headcount * 100).toFixed(1) : "0.0";

    return `
      <div class="eff-kpi-row">
        <div class="eff-kpi-card is-primary">
          <div class="eff-kpi-head">
            <span class="eff-kpi-label">图片效率${helpIcon("图片效率（成交 / 消耗）", "纯 AI 图片成交额 ÷ 图片 AI 花费（按 ¥0.12/张核算），衡量每花 ¥1 生图费撬动多少卖货成交。")}</span>
            <span class="eff-kpi-formula">成交/消耗</span>
          </div>
          <div class="eff-kpi-number accent">
            ${totals.imgEff != null ? totals.imgEff.toFixed(1) : "-"}<span class="eff-kpi-unit">${totals.imgEff != null ? "倍" : ""}</span>
          </div>
          <div class="eff-kpi-foot">
            <span>费 <strong>${fmtMoney(totals.imgCost)}</strong> → <strong>${fmtWan(totals.imgSales)}</strong></span>
            <span>ROI ${totals.imgRoi ? totals.imgRoi.toFixed(2) : "-"}</span>
          </div>
        </div>

        <div class="eff-kpi-card is-primary">
          <div class="eff-kpi-head">
            <span class="eff-kpi-label">视频效率${helpIcon("视频效率（成交 / 消耗）", "纯 AI 视频成交额 ÷ 视频 AI 花费（按生产库实时供应商账单核算），衡量每花 ¥1 AI 视频费撬动多少卖货成交。")}</span>
            <span class="eff-kpi-formula">成交/消耗</span>
          </div>
          <div class="eff-kpi-number accent">
            ${totals.vidEff != null ? totals.vidEff.toFixed(1) : "-"}<span class="eff-kpi-unit">${totals.vidEff != null ? "倍" : ""}</span>
          </div>
          <div class="eff-kpi-foot">
            <span>费 <strong>${fmtWan(totals.vidCost)}</strong> → <strong>${fmtWan(totals.vidSales)}</strong></span>
            <span>ROI ${totals.vidRoi ? totals.vidRoi.toFixed(2) : "-"}</span>
          </div>
        </div>

        <div class="eff-kpi-card is-primary">
          <div class="eff-kpi-head">
            <span class="eff-kpi-label">AI 成本 ROI${helpIcon("AI 成本 ROI", "纯 AI 总成交额 ÷ AI 总花费（视频实时账单 + 生图张数×¥0.12），直观衡量整体 AI 制片投入的卖货回报倍数。")}</span>
            <span class="eff-kpi-formula">成交/AI费</span>
          </div>
          <div class="eff-kpi-number accent">
            ${totals.totEff != null ? totals.totEff.toFixed(1) : "-"}<span class="eff-kpi-unit">${totals.totEff != null ? "倍" : ""}</span>
          </div>
          <div class="eff-kpi-foot">
            <span>AI费 <strong>${fmtWan(totals.aiTotCost)}</strong> → <strong>${fmtWan(totals.totSales)}</strong></span>
          </div>
        </div>

        <div class="eff-kpi-card">
          <div class="eff-kpi-head">
            <span class="eff-kpi-label">纯 AI 总成交额${helpIcon("纯 AI 总成交额", "纯超韧 AI 素材在千川投放产生的卖货总成交额（GMV）；全成本 ROI = 总成交 ÷ (千川广告费 + AI 总花费)。")}</span>
            <span class="eff-kpi-formula">全ROI <strong style="color:#101828">${totals.allInRoi ? totals.allInRoi.toFixed(2) : "-"}</strong></span>
          </div>
          <div class="eff-kpi-number">${fmtWan(totals.totSales)}</div>
          <div class="eff-kpi-foot">
            <span>广告 <strong>${fmtWan(totals.totSpend)}</strong></span>
            <span>投放ROI ${totals.adRoi ? totals.adRoi.toFixed(2) : "-"}</span>
          </div>
        </div>

        <div class="eff-kpi-card">
          <div class="eff-kpi-head">
            <span class="eff-kpi-label">团队活跃覆盖${helpIcon("团队活跃覆盖", "所选统计周期内至少调用过 1 次超韧 AI（生图或生视频）的在职业务人数 ÷ 全部在职业务人数；异常数为去重后的预警人数。")}</span>
            <span class="eff-kpi-formula">${esc(getPeriodLabel())}</span>
          </div>
          <div class="eff-kpi-number">
            ${rate}<span class="eff-kpi-unit">%</span>
          </div>
          <div class="eff-kpi-foot">
            <span><strong>${totals.activeUsers}</strong> / ${headcount} 人</span>
            <button type="button" class="eff-inline-link" id="effJumpAlertsBtn">${alerts.total} 人异常 →</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderDeptSection(allBiz, allSilent) {
    const depts = computeDeptRows(allBiz, allSilent);
    const maxSales = Math.max(...depts.map(d => d.totSales), 1);
    const showList = state.deptExpanded ? depts : depts.slice(0, 6);

    const rowsHtml = showList.map(d => {
      const selected = state.dept === d.dept;
      const pct = Math.max(2, Math.round(d.totSales / maxSales * 100));
      return `
        <tr class="clickable ${selected ? "is-selected" : ""}" data-eff-dept-pick="${esc(d.dept)}">
          <td class="left"><span class="eff-cell-main">${esc(d.dept)}</span></td>
          <td>${d.activeRate.toFixed(0)}%<span class="eff-cell-sub">${d.active}/${d.headcount}人</span></td>
          <td>${fmtMoney(d.aiTotCost)}<span class="eff-cell-sub">视${fmtMoney(d.vidCost)} · 图${fmtMoney(d.imgCost)}</span></td>
          <td>
            <div class="eff-mini-bar-wrap">
              <span class="eff-mini-bar"><i style="width:${pct}%"></i></span>
              <span class="eff-cell-main">${fmtWan(d.totSales)}</span>
            </div>
          </td>
          <td class="${effClass(d.totEff, 40, 15)}">${d.totEff != null ? fmtMult(d.totEff) : (d.totSales > 0 ? `<span class="eff-muted">老素材在投</span>` : `<span class="eff-muted">-</span>`)}</td>
          <td class="${effClass(d.imgEff, 100, 20)}">${d.imgEff != null ? fmtMult(d.imgEff) : (d.imgSales > 0 ? `<span class="eff-muted">老图在投</span>` : `<span class="eff-muted">-</span>`)}</td>
          <td class="${effClass(d.vidEff, 40, 15)}">${d.vidEff != null ? fmtMult(d.vidEff) : (d.vidSales > 0 ? `<span class="eff-muted">老片在投</span>` : `<span class="eff-muted">-</span>`)}</td>
          <td><span class="eff-cell-main">${d.allInRoi != null ? d.allInRoi.toFixed(2) : "-"}</span></td>
        </tr>
      `;
    }).join("");

    return `
      <div class="eff-section">
        <div class="eff-section-head">
          <div>
            <h2 class="eff-section-title">部门效能对比</h2>
            <p class="eff-section-sub">按纯 AI 总成交额排序，点击任意部门可联动筛选下方人员明细</p>
          </div>
          <span style="font-size:12px;color:#667085;">共 ${depts.length} 个业务部门</span>
        </div>

        <div class="eff-table-box">
          <table class="eff-table">
            <thead>
              <tr>
                <th class="left">业务部门</th>
                <th><span class="eff-th-inner">活跃覆盖${helpIcon("活跃覆盖", "该部门统计周期内活跃使用人数 ÷ 该部门在职总人数。")}</span></th>
                <th><span class="eff-th-inner">AI 总花费${helpIcon("AI 总花费", "该部门视频 AI 实时账单 + 生图张数×¥0.12 的总生成花费。")}</span></th>
                <th><span class="eff-th-inner">纯 AI 成交${helpIcon("纯 AI 成交", "该部门纯超韧 AI 素材在千川产生的总卖货成交额（GMV）。")}</span></th>
                <th><span class="eff-th-inner">AI 成本 ROI${helpIcon("AI 成本 ROI", "该部门纯 AI 总成交额 ÷ AI 总花费，衡量整体 AI 投入的卖货回报倍数。")}</span></th>
                <th><span class="eff-th-inner">图片效率${helpIcon("图片效率", "该部门纯 AI 图片成交额 ÷ 图片 AI 花费（¥0.12/张）。")}</span></th>
                <th><span class="eff-th-inner">视频效率${helpIcon("视频效率", "该部门纯 AI 视频成交额 ÷ 视频 AI 花费（实时账单）。")}</span></th>
                <th><span class="eff-th-inner">全成本 ROI${helpIcon("全成本 ROI", "纯 AI 总成交额 ÷ (千川广告消耗 + AI 总花费)，真实盈利回报率。")}</span></th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>

        ${depts.length > 6 ? `
          <div class="eff-expand-row">
            <button type="button" class="eff-btn ghost" id="effToggleDeptsBtn">
              ${state.deptExpanded ? "收起部门列表" : `展开全部 ${depts.length} 个部门`}
            </button>
          </div>
        ` : ""}
      </div>
    `;
  }

  function getFilteredRankRows(rows) {
    let list = [...rows];
    if (state.rankFilter === "leader") list = list.filter(r => r.tag === "核心标杆");
    else if (state.rankFilter === "horse") list = list.filter(r => r.tag === "高杠杆黑马");
    else if (state.rankFilter === "lowEff") list = list.filter(r => r.tag === "高耗低产排查");
    else if (state.rankFilter === "unattr") list = list.filter(r => r.tag === "疑似归因漏标");

    const q = state.search.trim().toLowerCase();
    if (q) {
      list = list.filter(r =>
        r.name.toLowerCase().includes(q) ||
        r.alias.toLowerCase().includes(q) ||
        r.deptShort.toLowerCase().includes(q)
      );
    }

    const dir = state.sortDir === "asc" ? 1 : -1;
    const valOf = r => {
      switch (state.sortKey) {
        case "aiTotCost": return r.aiTotCost;
        case "sales": return r.totSales;
        case "totEff": return r.totEff ?? -1;
        case "imgEff": return r.imgEff ?? -1;
        case "vidEff": return r.vidEff ?? -1;
        case "adRoi": return r.adRoi ?? -1;
        case "allInRoi": return r.allInRoi ?? -1;
        default: return r.totSales;
      }
    };
    list.sort((a, b) => (valOf(a) - valOf(b)) * dir || b.totSales - a.totSales);
    return list;
  }

  function renderPagination(totalItems, currentPage, pageSize, kind) {
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
    const end = Math.min(totalItems, safePage * pageSize);

    const nums = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) nums.push(i);
    } else {
      nums.push(1);
      if (safePage > 3) nums.push("...");
      const from = Math.max(2, safePage - 1);
      const to = Math.min(totalPages - 1, safePage + 1);
      for (let i = from; i <= to; i += 1) nums.push(i);
      if (safePage < totalPages - 2) nums.push("...");
      nums.push(totalPages);
    }

    const btnsHtml = nums.map(n =>
      n === "..."
        ? `<span class="eff-page-ellipsis">…</span>`
        : `<button type="button" class="eff-page-btn ${n === safePage ? "active" : ""}" data-eff-page-kind="${kind}" data-eff-page="${n}">${n}</button>`
    ).join("");

    return `
      <div class="eff-pagination">
        <span>显示第 ${start} - ${end} 条，共 ${totalItems} 条</span>
        <div class="eff-page-controls">
          <select class="eff-page-size" data-eff-page-size="${kind}" aria-label="每页条数">
            <option value="10" ${pageSize === 10 ? "selected" : ""}>10 条/页</option>
            <option value="20" ${pageSize === 20 ? "selected" : ""}>20 条/页</option>
            <option value="50" ${pageSize === 50 ? "selected" : ""}>50 条/页</option>
          </select>
          <div class="eff-page-btns">
            <button type="button" class="eff-page-btn" data-eff-page-kind="${kind}" data-eff-page="${safePage - 1}" ${safePage <= 1 ? "disabled" : ""} aria-label="上一页">‹</button>
            ${btnsHtml}
            <button type="button" class="eff-page-btn" data-eff-page-kind="${kind}" data-eff-page="${safePage + 1}" ${safePage >= totalPages ? "disabled" : ""} aria-label="下一页">›</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderPersonSection(rows) {
    const counts = {
      all: rows.length,
      leader: rows.filter(r => r.tag === "核心标杆").length,
      horse: rows.filter(r => r.tag === "高杠杆黑马").length,
      lowEff: rows.filter(r => r.tag === "高耗低产排查").length,
      unattr: rows.filter(r => r.tag === "疑似归因漏标").length
    };

    const segs = [
      { id: "all", label: `全部 (${counts.all})` },
      { id: "leader", label: `核心标杆 (${counts.leader})` },
      { id: "horse", label: `高杠杆黑马 (${counts.horse})` },
      { id: "lowEff", label: `高耗低产 (${counts.lowEff})` },
      { id: "unattr", label: `疑似漏标 (${counts.unattr})` }
    ];

    const filtered = getFilteredRankRows(rows);
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.rankPageSize));
    if (state.rankPage > totalPages) state.rankPage = totalPages;
    const pageRows = filtered.slice((state.rankPage - 1) * state.rankPageSize, state.rankPage * state.rankPageSize);

    const th = (key, label, tipDesc = "") => {
      const sorted = state.sortKey === key;
      const arrow = sorted ? (state.sortDir === "asc" ? " ↑" : " ↓") : "";
      const tip = tipDesc ? helpIcon(label, tipDesc) : "";
      return `<th class="sortable ${sorted ? "sorted" : ""}" data-eff-sort="${key}"><span class="eff-th-inner">${label}${arrow}${tip}</span></th>`;
    };

    const bodyHtml = pageRows.length ? pageRows.map(r => `
      <tr class="clickable" data-eff-open-user="${esc(r.name)}">
        <td class="left">
          <button type="button" class="eff-user-btn" data-eff-open-user="${esc(r.name)}">${esc(r.name)}${r.alias ? ` (${esc(r.alias)})` : ""}</button>
          <span class="eff-cell-sub">${esc(r.deptShort)}</span>
        </td>
        <td class="left">
          <span class="eff-status"><i class="eff-dot ${dotTone(r.tag)}"></i>${esc(r.tag)}</span>
        </td>
        <td>
          <span class="eff-cell-main">${fmtMoney(r.aiTotCost, 1)}</span>
          <span class="eff-cell-sub">视${fmtMoney(r.vidCost)} · 图${r.imgCount}张</span>
        </td>
        <td>
          <span class="eff-cell-main">${fmtMoney(r.totSales)}</span>
          <span class="eff-cell-sub">广告 ${fmtWan(r.totSpend)}</span>
        </td>
        <td class="${effClass(r.totEff, 40, 15)}">${r.totEff != null ? fmtMult(r.totEff) : (r.totSales > 0 ? `<span class="eff-muted">老素材在投</span>` : `<span class="eff-muted">-</span>`)}</td>
        <td class="${effClass(r.imgEff, 100, 20)}">${r.imgEff != null ? fmtMult(r.imgEff) : (r.imgSales > 0 ? `<span class="eff-muted">老图在投</span>` : `<span class="eff-muted">-</span>`)}</td>
        <td class="${effClass(r.vidEff, 40, 15)}">${r.vidEff != null ? fmtMult(r.vidEff) : (r.vidSales > 0 ? `<span class="eff-muted">老片在投</span>` : `<span class="eff-muted">-</span>`)}</td>
        <td>${r.adRoi != null ? r.adRoi.toFixed(2) : `<span class="eff-muted">-</span>`}</td>
        <td><span class="eff-cell-main">${r.allInRoi != null ? r.allInRoi.toFixed(2) : `<span class="eff-muted">-</span>`}</span></td>
        <td class="center"><button type="button" class="eff-inline-link" data-eff-open-user="${esc(r.name)}">详情</button></td>
      </tr>
    `).join("") : `<tr><td colspan="10" style="text-align:center;padding:32px;color:#98a2b3;">暂无符合条件的人员记录</td></tr>`;

    return `
      <div class="eff-section">
        <div class="eff-section-head">
          <div>
            <h2 class="eff-section-title">人员产投明细</h2>
          </div>
          <div class="eff-toolbar-right">
            <input class="eff-input" id="effSearchInput" type="search" value="${esc(state.search)}" placeholder="搜索姓名或部门..." style="width:200px;" />
            <button class="eff-btn" type="button" id="effExportCsvBtn">导出 CSV</button>
          </div>
        </div>

        <div class="eff-toolbar">
          <div class="eff-seg">
            ${segs.map(s => `<button type="button" class="eff-seg-btn ${state.rankFilter === s.id ? "active" : ""}" data-eff-rank-filter="${s.id}">${s.label}</button>`).join("")}
          </div>
          <span style="font-size:12px;color:#667085;">当前 ${filtered.length} 人</span>
        </div>

        <div class="eff-table-box">
          <table class="eff-table" id="effMainTable">
            <thead>
              <tr>
                <th class="left">姓名 / 部门</th>
                <th class="left">分层</th>
                ${th("aiTotCost", "AI 总花费", "AI 视频实时供应商账单 + AI 生图张数×¥0.12 的合计生成费用。")}
                ${th("sales", "纯 AI 成交", "该员工纯超韧 AI 素材在千川投放产生的总卖货成交额（GMV）。")}
                ${th("totEff", "AI 成本 ROI", "纯 AI 总成交额 ÷ AI 总花费，衡量每投入 ¥1 AI 生成费撬动的卖货成交倍数。")}
                ${th("imgEff", "图片效率", "纯 AI 图片成交额 ÷ 图片 AI 花费（按 ¥0.12/张 核算）。")}
                ${th("vidEff", "视频效率", "纯 AI 视频成交额 ÷ 视频 AI 花费（按生产库实时账单核算）。")}
                ${th("adRoi", "投放 ROI", "纯 AI 成交额 ÷ 千川广告消耗，即纯广告投放回报率（不含 AI 制片费）。")}
                ${th("allInRoi", "全成本 ROI", "纯 AI 成交额 ÷ (千川广告消耗 + AI 总花费)，同时摊入广告费与 AI 成本后的真实盈利 ROI。")}
                <th class="center">操作</th>
              </tr>
            </thead>
            <tbody>${bodyHtml}</tbody>
          </table>
        </div>
        ${renderPagination(filtered.length, state.rankPage, state.rankPageSize, "rank")}
      </div>
    `;
  }

  // ============ Tab 2：使用监控（仅保留 3 大核心区块） ============
  function getSlicedDaily(data) {
    const list = data.dailyList || [];
    if (state.windowDays === "custom") {
      const s = state.customStart || "2026-11-07";
      const e = state.customEnd || "2026-12-06";
      const filtered = list.filter(d => d.day >= s && d.day <= e);
      return filtered.length ? filtered : list;
    }
    const n = Number(state.windowDays) || 30;
    return n >= list.length ? list : list.slice(list.length - n);
  }

  function renderMonitorTab(data, rows, silentList, alerts) {
    const activeCount = rows.filter(r => r.activeDays > 0 || r.vidCost > 0 || r.imgCount > 0).length;
    const headcount = activeCount + silentList.length;
    const rate = headcount > 0 ? (activeCount / headcount * 100).toFixed(1) : "0.0";
    const daily = getSlicedDaily(data);
    const avgDaily = daily.length ? daily.reduce((s, d) => s + (d.vidCost || 0) + (d.imgCount || 0) * IMG_PRICE, 0) / daily.length : 0;

    const periodLabel = getPeriodLabel();
    const stripItems = [
      { id: "active", label: "活跃人员", dot: "tone-brand", val: `${activeCount}`, sub: `覆盖率 ${rate}% · 日均支出 ${fmtMoney(avgDaily)}` },
      { id: "silent", label: "沉默未用", dot: "tone-muted", val: `${silentList.length}`, sub: `${periodLabel}零调用，可跟进或回收` },
      { id: "spike", label: "单日突增 (≥¥150)", dot: "tone-risk", val: `${alerts.spikes}`, sub: "单日视频费异常偏高", risk: alerts.spikes > 0 },
      { id: "unattr", label: "疑似漏标 (BI ¥0)", dot: "tone-warn", val: `${alerts.unattr}`, sub: "二期素材 ID 绑定后自动解决" },
      { id: "lowEff", label: "高耗低产", dot: "tone-risk", val: `${alerts.lowEff}`, sub: "建议对齐标杆复刻方法论", risk: alerts.lowEff > 0 }
    ];

    const fb = data.featureBreakdown || [];
    const maxFb = Math.max(...fb.map(x => x.count), 1);
    const opacities = [1, 0.78, 0.62, 0.45, 0.25];
    const fbHtml = fb.map((x, i) => {
      const pct = x.count > 0 ? Math.max(3, Math.round(x.count / maxFb * 100)) : 0;
      return `
        <div>
          <div class="eff-feature-row-top">
            <span>${esc(x.name)}</span>
            <strong>${fmtNum(x.count)} ${esc(x.unit)}</strong>
          </div>
          <div class="eff-feature-track">
            <div class="eff-feature-fill" style="width:${pct}%;opacity:${opacities[i] || 0.4};"></div>
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="eff-monitor-strip">
        ${stripItems.map(it => `
          <button type="button" class="eff-strip-item ${state.monitorFilter === it.id ? "active" : ""}" data-eff-monitor-filter="${it.id}">
            <div class="eff-strip-label"><i class="eff-dot ${it.dot}"></i>${it.label}</div>
            <div class="eff-strip-val ${it.risk ? "risk" : ""}">${it.val}<span class="eff-kpi-unit">人</span></div>
            <div class="eff-strip-sub">${it.sub}</div>
          </button>
        `).join("")}
      </div>

      <div class="eff-two-col">
        <div class="eff-section" style="margin-bottom:0;">
          <div class="eff-section-head">
            <div>
              <h2 class="eff-section-title">每日 AI 花费与活跃趋势</h2>
              <p class="eff-section-sub">柱体为当日 AI 总花费（含图 ¥0.12/张），折线为当日活跃人数</p>
            </div>
            <span style="font-size:12px;color:#667085;">近 ${daily.length} 天</span>
          </div>
          <svg id="effDailyTrendSvg" class="eff-svg-trend" viewBox="0 0 640 220" preserveAspectRatio="xMidYMid meet"></svg>
        </div>

        <div class="eff-section" style="margin-bottom:0;">
          <div class="eff-section-head">
            <div>
              <h2 class="eff-section-title">核心功能调用分布</h2>
              <p class="eff-section-sub">${esc(periodLabel)}各生产工具使用量</p>
            </div>
          </div>
          <div class="eff-feature-list">${fbHtml}</div>
        </div>
      </div>

      ${renderMonitorTableSection(rows, silentList)}
    `;
  }

  function renderMonitorTableSection(rows, silentList) {
    const q = state.monitorSearch.trim().toLowerCase();
    const isSilent = state.monitorFilter === "silent";
    const periodLabel = getPeriodLabel();
    const titles = {
      active: `${periodLabel}活跃人员明细`,
      silent: `${periodLabel}沉默未用人员名单`,
      spike: "单日花费突增预警名单 (≥¥150)",
      unattr: "疑似归因漏标人员名单 (BI ¥0)",
      lowEff: "高耗低产待培训名单"
    };

    let count = 0;
    let tableHtml = "";

    if (isSilent) {
      let sList = silentList;
      if (q) {
        sList = sList.filter(u =>
          (u.name || "").toLowerCase().includes(q) ||
          (u.deptShort || "").toLowerCase().includes(q) ||
          (u.pos || "").toLowerCase().includes(q)
        );
      }
      count = sList.length;
      const totalPages = Math.max(1, Math.ceil(count / state.monitorPageSize));
      if (state.monitorPage > totalPages) state.monitorPage = totalPages;
      const pageRows = sList.slice((state.monitorPage - 1) * state.monitorPageSize, state.monitorPage * state.monitorPageSize);
      tableHtml = `
        <table class="eff-table">
          <thead>
            <tr>
              <th class="left">姓名</th>
              <th class="left">所属部门</th>
              <th class="left">岗位</th>
              <th>${esc(periodLabel)}调用</th>
            </tr>
          </thead>
          <tbody>
            ${pageRows.length ? pageRows.map(u => `
              <tr>
                <td class="left"><span class="eff-cell-main">${esc(u.name)}</span></td>
                <td class="left">${esc(u.deptShort)}</td>
                <td class="left eff-muted">${esc(u.pos || "-")}</td>
                <td class="eff-muted">0 次</td>
              </tr>
            `).join("") : `<tr><td colspan="4" style="text-align:center;padding:28px;color:#98a2b3;">暂无匹配的沉默人员</td></tr>`}
          </tbody>
        </table>
      `;
    } else {
      let list = [...rows];
      if (state.monitorFilter === "active") list = list.filter(r => r.activeDays > 0 || r.vidCost > 0 || r.imgCount > 0);
      else if (state.monitorFilter === "spike") list = list.filter(r => r.maxDayVidCost >= 150);
      else if (state.monitorFilter === "unattr") list = list.filter(r => r.tag === "疑似归因漏标");
      else if (state.monitorFilter === "lowEff") list = list.filter(r => r.tag === "高耗低产排查");

      if (q) {
        list = list.filter(r =>
          r.name.toLowerCase().includes(q) ||
          r.alias.toLowerCase().includes(q) ||
          r.deptShort.toLowerCase().includes(q)
        );
      }
      list.sort((a, b) => b.aiTotCost - a.aiTotCost || b.activeDays - a.activeDays);
      count = list.length;
      const totalPages = Math.max(1, Math.ceil(count / state.monitorPageSize));
      if (state.monitorPage > totalPages) state.monitorPage = totalPages;
      const pageRows = list.slice((state.monitorPage - 1) * state.monitorPageSize, state.monitorPage * state.monitorPageSize);

      tableHtml = `
        <table class="eff-table">
          <thead>
            <tr>
              <th class="left">姓名 / 部门</th>
              <th>活跃天数 / 最近</th>
              <th><span class="eff-th-inner">视频花费 (成/败)${helpIcon("视频花费", "统计周期内该员工 AI 视频调用的实时供应商账单，以及成功 / 失败任务条数。")}</span></th>
              <th><span class="eff-th-inner">生图张数 (图费)${helpIcon("生图张数与图费", "统计周期内该员工 AI 生图总张数，按 ¥0.12/张 折算图片费用。")}</span></th>
              <th><span class="eff-th-inner">单日峰值${helpIcon("单日峰值", "统计周期内该员工单日最高 AI 视频花费；≥¥150 触发花费突增预警。")}</span></th>
              <th class="center">监控状态</th>
              <th class="center">操作</th>
            </tr>
          </thead>
          <tbody>
            ${pageRows.length ? pageRows.map(r => {
              const hasAlert = r.alerts.length > 0;
              const statusText = hasAlert ? r.alerts[0] : "正常";
              const dot = hasAlert ? (statusText.includes("漏标") ? "tone-warn" : "tone-risk") : "tone-good";
              return `
                <tr class="clickable" data-eff-open-user="${esc(r.name)}">
                  <td class="left">
                    <button type="button" class="eff-user-btn" data-eff-open-user="${esc(r.name)}">${esc(r.name)}${r.alias ? ` (${esc(r.alias)})` : ""}</button>
                    <span class="eff-cell-sub">${esc(r.deptShort)}</span>
                  </td>
                  <td><span class="eff-cell-main">${r.activeDays} 天</span><span class="eff-cell-sub">${esc(r.lastActive)}</span></td>
                  <td><span class="eff-cell-main">${fmtMoney(r.vidCost, 1)}</span><span class="eff-cell-sub">${r.vidSucc}成 / ${r.vidFail}败</span></td>
                  <td>${fmtNum(r.imgCount)} 张<span class="eff-cell-sub">${fmtMoney(r.imgCost, 1)}</span></td>
                  <td class="${r.maxDayVidCost >= 150 ? "eff-num-risk" : ""}">${r.maxDayVidCost > 0 ? fmtMoney(r.maxDayVidCost, 1) : `<span class="eff-muted">-</span>`}<span class="eff-cell-sub">${esc((r.maxDay || "").slice(5))}</span></td>
                  <td class="center"><span class="eff-status"><i class="eff-dot ${dot}"></i>${esc(statusText)}</span></td>
                  <td class="center"><button type="button" class="eff-inline-link" data-eff-open-user="${esc(r.name)}">详情</button></td>
                </tr>
              `;
            }).join("") : `<tr><td colspan="7" style="text-align:center;padding:28px;color:#98a2b3;">暂无符合条件的监控记录</td></tr>`}
          </tbody>
        </table>
      `;
    }

    return `
      <div class="eff-section">
        <div class="eff-section-head">
          <div>
            <h2 class="eff-section-title">${titles[state.monitorFilter] || "人员使用明细"}</h2>
            <p class="eff-section-sub">共 ${count} 人 · 点击上方状态条可快速切换异常维度</p>
          </div>
          <div class="eff-toolbar-right">
            <input class="eff-input" id="effMonitorSearch" type="search" value="${esc(state.monitorSearch)}" placeholder="搜索姓名或部门..." style="width:200px;" />
            <button class="eff-btn" type="button" id="effExportMonitorCsvBtn">导出 CSV</button>
          </div>
        </div>
        <div class="eff-table-box">${tableHtml}</div>
        ${renderPagination(count, state.monitorPage, state.monitorPageSize, "monitor")}
      </div>
    `;
  }

  function drawDailyTrend(data) {
    const svg = document.getElementById("effDailyTrendSvg");
    if (!svg) return;
    const daily = getSlicedDaily(data);
    if (!daily.length) return;

    const W = 640, H = 220;
    const pad = { l: 48, r: 36, t: 18, b: 30 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const enriched = daily.map(d => ({
      ...d,
      totCost: (d.vidCost || 0) + (d.imgCount || 0) * IMG_PRICE
    }));
    const maxCost = Math.max(...enriched.map(d => d.totCost), 100) * 1.15;
    const maxUsers = Math.max(...enriched.map(d => d.activeUsers || 0), 10) * 1.25;
    const step = pw / enriched.length;
    const barW = Math.max(5, Math.min(16, step * 0.56));

    let out = "";
    [0, 0.5, 1].forEach(f => {
      const y = pad.t + ph - f * ph;
      out += `<line x1="${pad.l}" y1="${y}" x2="${pad.l + pw}" y2="${y}" stroke="#f2f4f7" stroke-width="1"/>`;
      out += `<text x="${pad.l - 8}" y="${y + 3.5}" text-anchor="end" fill="#98a2b3" font-size="10.5">¥${Math.round(maxCost * f)}</text>`;
      out += `<text x="${pad.l + pw + 8}" y="${y + 3.5}" text-anchor="start" fill="#98a2b3" font-size="10.5">${Math.round(maxUsers * f)}人</text>`;
    });

    const pts = [];
    enriched.forEach((d, i) => {
      const cx = pad.l + i * step + step / 2;
      const bh = (d.totCost / maxCost) * ph;
      const by = pad.t + ph - bh;
      out += `<rect x="${cx - barW / 2}" y="${by}" width="${barW}" height="${Math.max(1, bh)}" rx="2.5" fill="#e0e7ff" style="cursor:pointer" data-eff-day-idx="${i}"/>`;

      const ly = pad.t + ph - ((d.activeUsers || 0) / maxUsers) * ph;
      pts.push(`${cx.toFixed(1)},${ly.toFixed(1)}`);

      const every = enriched.length > 18 ? 4 : (enriched.length > 10 ? 2 : 1);
      if (i % every === 0 || i === enriched.length - 1) {
        out += `<text x="${cx}" y="${H - 9}" text-anchor="middle" fill="#98a2b3" font-size="10">${esc(d.day.slice(5))}</text>`;
      }
    });

    out += `<polyline fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts.join(" ")}"/>`;
    enriched.forEach((d, i) => {
      const cx = pad.l + i * step + step / 2;
      const ly = pad.t + ph - ((d.activeUsers || 0) / maxUsers) * ph;
      out += `<circle cx="${cx}" cy="${ly}" r="3" fill="#fff" stroke="#4f46e5" stroke-width="1.8" style="cursor:pointer" data-eff-day-idx="${i}"/>`;
    });

    svg.innerHTML = out;

    svg.querySelectorAll("[data-eff-day-idx]").forEach(node => {
      const d = enriched[Number(node.getAttribute("data-eff-day-idx"))];
      if (!d) return;
      node.addEventListener("mouseenter", ev => {
        showTooltip(
          `<div style="font-weight:600;margin-bottom:4px;">${esc(d.day)}</div>` +
          `<div>AI 总花费：<b>${fmtMoney(d.totCost, 1)}</b></div>` +
          `<div>视频 ${fmtMoney(d.vidCost, 1)}（${d.vidSucc}成/${d.vidFail}败）· 生图 ${fmtNum(d.imgCount)}张</div>` +
          `<div>当日活跃人数：<b>${d.activeUsers} 人</b></div>`,
          ev
        );
      });
      node.addEventListener("mousemove", moveTooltip);
      node.addEventListener("mouseleave", hideTooltip);
    });
  }

  // ============ 右侧个人详情抽屉 ============
  function renderDrawer(allBiz) {
    if (!state.drawerUser) return `<div class="eff-drawer-wrap" id="effDrawerWrap" hidden></div>`;
    const r = allBiz.find(x => x.name === state.drawerUser);
    if (!r) return `<div class="eff-drawer-wrap" id="effDrawerWrap" hidden></div>`;
    const u = r.raw;

    const entries = Object.entries(u.recent14d || {}).sort((a, b) => a[0].localeCompare(b[0]));
    const maxV = Math.max(...entries.map(e => e[1]), 10);
    let miniSvg = "";
    if (entries.length) {
      const W = 420, H = 124, pl = 32, pr = 10, pt = 14, pb = 22;
      const pw = W - pl - pr, ph = H - pt - pb;
      const step = pw / entries.length;
      const bw = Math.max(8, Math.min(20, step * 0.56));
      let inner = `<line x1="${pl}" y1="${pt + ph}" x2="${pl + pw}" y2="${pt + ph}" stroke="#eaecf0"/>`;
      entries.forEach(([day, val], i) => {
        const cx = pl + i * step + step / 2;
        const bh = (val / maxV) * ph;
        const by = pt + ph - bh;
        const col = val >= 150 ? "#f04438" : "#4f46e5";
        inner += `<rect x="${cx - bw / 2}" y="${by}" width="${bw}" height="${Math.max(2, bh)}" rx="2.5" fill="${col}" opacity="0.82"><title>${day}: ¥${val.toFixed(1)}</title></rect>`;
        inner += `<text x="${cx}" y="${by - 4}" text-anchor="middle" fill="#667085" font-size="9">¥${Math.round(val)}</text>`;
        inner += `<text x="${cx}" y="${H - 5}" text-anchor="middle" fill="#98a2b3" font-size="9">${day.slice(5)}</text>`;
      });
      miniSvg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:124px;display:block;border:1px solid #eaecf0;border-radius:10px;background:#fff;">${inner}</svg>`;
    } else {
      miniSvg = `<div style="padding:18px;text-align:center;font-size:12px;color:#98a2b3;border:1px solid #eaecf0;border-radius:10px;">近 14 天无 AI 视频支出记录</div>`;
    }

    const workItem = (label, item) => {
      if (!item) return "";
      return `
        <div class="eff-work-item">
          <div style="font-size:11.5px;color:#667085;">${label}</div>
          <div class="eff-work-title">${esc(item.title)}</div>
          <div class="eff-work-meta">
            广告消耗 ${fmtMoney(item.spend)} · 卖货成交 <strong>${fmtMoney(item.sales)}</strong> · 投放 ROI <strong>${Number(item.roi || 0).toFixed(2)}</strong>
          </div>
        </div>
      `;
    };

    return `
      <div class="eff-drawer-wrap" id="effDrawerWrap">
        <div class="eff-drawer" role="dialog" aria-label="人员产投详情">
          <div class="eff-modal-head">
            <div>
              <h3>${esc(r.name)}${r.alias ? ` (${esc(r.alias)})` : ""}</h3>
              <div style="font-size:12px;color:#667085;margin-top:4px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <span>${esc(u.dept)} · ${esc(r.pos || "业务成员")}</span>
                <span class="eff-status"><i class="eff-dot ${dotTone(r.tag)}"></i>${esc(r.tag)}</span>
              </div>
            </div>
            <button type="button" class="eff-close-btn" id="effCloseDrawerBtn" aria-label="关闭">×</button>
          </div>
          <div class="eff-drawer-body">
            <div class="eff-drawer-grid">
              <div class="eff-drawer-metric">
                <span>AI 总消耗（视+图¥0.12）</span>
                <strong>${fmtMoney(r.aiTotCost, 1)}</strong>
                <span class="eff-cell-sub">视频 ${fmtMoney(r.vidCost, 1)} · 图 ${r.imgCount}张</span>
              </div>
              <div class="eff-drawer-metric">
                <span>纯 AI 总成交</span>
                <strong>${fmtMoney(r.totSales)}</strong>
                <span class="eff-cell-sub">AI成本ROI ${fmtMult(r.totEff)} · 全ROI ${r.allInRoi ? r.allInRoi.toFixed(2) : "-"}</span>
              </div>
              <div class="eff-drawer-metric">
                <span>图片效率（成交 / 消耗）</span>
                <strong class="${effClass(r.imgEff, 100, 20)}">${fmtMult(r.imgEff)}</strong>
                <span class="eff-cell-sub">图片成交 ${fmtWan(r.imgSales)}</span>
              </div>
              <div class="eff-drawer-metric">
                <span>视频效率（成交 / 消耗）</span>
                <strong class="${effClass(r.vidEff, 40, 15)}">${fmtMult(r.vidEff)}</strong>
                <span class="eff-cell-sub">视频成交 ${fmtWan(r.vidSales)}</span>
              </div>
            </div>

            <div>
              <h4 class="eff-drawer-section-title">近 14 天每日 AI 视频花费</h4>
              ${miniSvg}
            </div>

            <div>
              <h4 class="eff-drawer-section-title">工具使用与资产流转（${esc(getPeriodLabel())}）</h4>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
                <div class="eff-drawer-metric"><span>活跃天数</span><strong style="font-size:16px">${r.activeDays} 天</strong></div>
                <div class="eff-drawer-metric"><span>常规 / 智能视频</span><strong style="font-size:16px">${u.vidNormal || 0} / ${u.vidSmart || 0}</strong></div>
                <div class="eff-drawer-metric"><span>批量复刻</span><strong style="font-size:16px">${u.vidBatch || 0} 条</strong></div>
                <div class="eff-drawer-metric"><span>智能生图</span><strong style="font-size:16px">${u.imgCreation || 0} 张</strong></div>
                <div class="eff-drawer-metric"><span>工作台生图</span><strong style="font-size:16px">${u.imgWorkbench || 0} 张</strong></div>
                <div class="eff-drawer-metric"><span>入库 / 过审</span><strong style="font-size:16px">${r.assets30d} / ${r.reviewApproved}</strong></div>
              </div>
            </div>

            <div>
              <h4 class="eff-drawer-section-title">个人纯 AI 最高代表作</h4>
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${workItem("最高消耗视频", r.topVid)}
                ${workItem("最高消耗图片", r.topImg)}
                ${!r.topVid && !r.topImg ? `<div style="font-size:12px;color:#98a2b3;">千川 BI 中暂未匹配到带「超韧AI」标识的代表作</div>` : ""}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ============ 导出 HTML 弹窗与独立文件生成 ============
  function renderExportModal(data, rows) {
    if (!state.exportOpen) return `<div class="eff-overlay" id="effExportOverlay" hidden></div>`;
    const deptLabel = state.dept === "ALL" ? "全公司" : state.dept;
    const scopeLabel = state.scope === "new30d" ? "周期内新建素材" : "全部在投素材";
    const rangeLabel = getWindowRangeLabel(data);
    const defaultTitle = state.exportTitle || `超韧 AI 效能汇报（${deptLabel}）`;

    return `
      <div class="eff-overlay" id="effExportOverlay">
        <div class="eff-modal" role="dialog" aria-label="导出 HTML 汇报">
          <div class="eff-modal-head">
            <div>
              <h3>导出离线 HTML 汇报</h3>
              <div style="font-size:12px;color:#667085;margin-top:3px;">导出独立离线 HTML 文件，发飞书 / 微信后浏览器双击即可直接查看</div>
            </div>
            <button type="button" class="eff-close-btn" id="effCloseExportBtn" aria-label="关闭">×</button>
          </div>
          <div class="eff-modal-body">
            <div>
              <div style="font-size:12.5px;font-weight:500;color:#344054;margin-bottom:6px;">汇报标题</div>
              <input class="eff-input" id="effExportTitleInput" type="text" value="${esc(defaultTitle)}" style="width:100%;" />
            </div>

            <div>
              <div style="font-size:12.5px;font-weight:500;color:#344054;margin-bottom:8px;">导出内容范围</div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                <label class="eff-radio-card ${state.exportMode === "full" ? "selected" : ""}">
                  <input type="radio" name="effExportMode" value="full" ${state.exportMode === "full" ? "checked" : ""} />
                  <div>
                    <strong style="color:#101828;">完整页面版（产投总览 + 使用监控全部内容）</strong>
                    <div style="font-size:12px;color:#667085;margin-top:2px;">完整导出当前两大板块：4 项核心指标 + 全部部门对比 + ${rows.length} 人可搜索明细（含 AI 成本 ROI）+ 每日趋势图 + 功能分布 + 异常预警清单。</div>
                  </div>
                </label>
                <label class="eff-radio-card ${state.exportMode === "leader" ? "selected" : ""}">
                  <input type="radio" name="effExportMode" value="leader" ${state.exportMode === "leader" ? "checked" : ""} />
                  <div>
                    <strong style="color:#101828;">管理层精简版（仅产投结论 + TOP 20）</strong>
                    <div style="font-size:12px;color:#667085;margin-top:2px;">仅保留 4 项核心效率指标、部门横向对比与 TOP 20 核心人员榜，适合管理层快速阅览。</div>
                  </div>
                </label>
              </div>
            </div>

            <div style="font-size:12px;color:#667085;padding-top:8px;border-top:1px solid #f2f4f7;">
              当前范围：${esc(deptLabel)} · ${esc(scopeLabel)} · 图片 ¥0.12/张 · ${esc(rangeLabel)}
            </div>
          </div>
          <div class="eff-modal-foot">
            <button type="button" class="eff-btn" id="effCancelExportBtn">取消</button>
            <button type="button" class="eff-btn primary" id="effConfirmExportBtn">生成并下载 HTML</button>
          </div>
        </div>
      </div>
    `;
  }

  function buildExportContext(data, rows, allBiz, allSilent, silentList) {
    const deptLabel = state.dept === "ALL" ? "全公司" : state.dept;
    return {
      isFull: state.exportMode === "full",
      title: (state.exportTitle || `超韧 AI 效能汇报（${deptLabel}）`).trim(),
      rangeLabel: getWindowRangeLabel(data),
      deptLabel,
      scopeLabel: state.scope === "new30d" ? "周期内新建素材" : "全部在投素材",
      totals: computeTotals(rows),
      alerts: getAlertCounts(rows),
      depts: computeDeptRows(allBiz, allSilent),
      rows,
      silentList,
      daily: getSlicedDaily(data),
      featureBreakdown: data.featureBreakdown || []
    };
  }

  function exportRankCsv(rows) {
    const deptLabel = state.dept === "ALL" ? "全公司" : state.dept;
    const count = window.EfficiencyMonitorExport?.exportRankCsv(getFilteredRankRows(rows), deptLabel) || 0;
    toast(`已导出 ${count} 条产投明细`);
  }

  function exportMonitorCsv(rows, silentList) {
    const deptLabel = state.dept === "ALL" ? "全公司" : state.dept;
    const isSilent = state.monitorFilter === "silent";
    let list = rows;
    if (state.monitorFilter === "active") list = rows.filter(r => r.activeDays > 0 || r.vidCost > 0 || r.imgCount > 0);
    else if (state.monitorFilter === "spike") list = rows.filter(r => r.maxDayVidCost >= 150);
    else if (state.monitorFilter === "unattr") list = rows.filter(r => r.tag === "疑似归因漏标");
    else if (state.monitorFilter === "lowEff") list = rows.filter(r => r.tag === "高耗低产排查");
    const count = window.EfficiencyMonitorExport?.exportMonitorCsv(list, silentList, isSilent, deptLabel) || 0;
    toast(`已导出 ${count} 条${isSilent ? "沉默人员" : "监控"}记录`);
  }

  function render() {
    const root = document.getElementById("efficiencyMonitorView");
    const data = getData();
    if (!root || !data) return;

    const allBiz = data.biz.map(u => enrichUser(u, state.scope));
    const allSilent = data.silentUsers || [];
    const rows = getScopedBiz();
    const silentList = getScopedSilent();
    const totals = computeTotals(rows);
    const alerts = getAlertCounts(rows);

    const content = state.tab === "overview"
      ? `
        ${renderOverviewKpis(totals, silentList.length, alerts)}
        ${renderDeptSection(allBiz, allSilent)}
        ${renderPersonSection(rows)}
      `
      : renderMonitorTab(data, rows, silentList, alerts);

    root.innerHTML = `
      ${renderHeader(data, alerts)}
      ${content}
      ${renderDrawer(allBiz)}
      ${renderExportModal(data, rows)}
    `;

    bindEvents(root, data, rows, allBiz, allSilent, silentList);
    if (state.tab === "monitor") drawDailyTrend(data);
  }

  function bindEvents(root, data, rows, allBiz, allSilent, silentList) {
    // 绑定所有字段小问号悬浮提示
    root.querySelectorAll("[data-eff-help-body]").forEach(node => {
      const title = node.getAttribute("data-eff-help-title") || "";
      const body = node.getAttribute("data-eff-help-body") || "";
      node.addEventListener("click", e => e.stopPropagation());
      node.addEventListener("mouseenter", ev => {
        showTooltip(`<div style="font-weight:600;margin-bottom:4px;color:#fff;">${esc(title)}</div><div style="color:#d0d5dd;">${esc(body)}</div>`, ev);
      });
      node.addEventListener("mousemove", moveTooltip);
      node.addEventListener("mouseleave", hideTooltip);
    });

    root.querySelector("#effInfoBtn")?.addEventListener("click", e => {
      e.stopPropagation();
      state.infoOpen = !state.infoOpen;
      render();
    });

    root.querySelector("#effWindowSelect")?.addEventListener("change", e => {
      state.windowDays = e.target.value;
      render();
    });

    root.querySelector("#effCustomStart")?.addEventListener("change", e => {
      state.customStart = e.target.value;
      if (state.customEnd && state.customStart > state.customEnd) state.customEnd = state.customStart;
      render();
    });

    root.querySelector("#effCustomEnd")?.addEventListener("change", e => {
      state.customEnd = e.target.value;
      if (state.customStart && state.customEnd < state.customStart) state.customStart = state.customEnd;
      render();
    });

    root.querySelector("#effScopeSelect")?.addEventListener("change", e => {
      state.scope = e.target.value;
      state.rankPage = 1;
      render();
    });

    root.querySelector("#effDeptSelect")?.addEventListener("change", e => {
      state.dept = e.target.value;
      state.rankPage = 1;
      state.monitorPage = 1;
      render();
    });

    root.querySelector("#effClearDeptChip")?.addEventListener("click", () => {
      state.dept = "ALL";
      state.rankPage = 1;
      state.monitorPage = 1;
      render();
    });

    root.querySelectorAll("[data-eff-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.tab = btn.dataset.effTab;
        state.infoOpen = false;
        hideTooltip();
        render();
      });
    });

    root.querySelector("#effJumpAlertsBtn")?.addEventListener("click", () => {
      state.tab = "monitor";
      state.monitorFilter = "lowEff";
      state.monitorPage = 1;
      state.infoOpen = false;
      render();
    });

    root.querySelectorAll("[data-eff-dept-pick]").forEach(tr => {
      tr.addEventListener("click", () => {
        const picked = tr.dataset.effDeptPick;
        state.dept = state.dept === picked ? "ALL" : picked;
        state.rankPage = 1;
        state.monitorPage = 1;
        render();
      });
    });

    root.querySelector("#effToggleDeptsBtn")?.addEventListener("click", () => {
      state.deptExpanded = !state.deptExpanded;
      render();
    });

    root.querySelectorAll("[data-eff-rank-filter]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.rankFilter = btn.dataset.effRankFilter;
        state.sortKey = state.rankFilter === "lowEff" || state.rankFilter === "unattr" ? "aiTotCost" : "sales";
        state.sortDir = "desc";
        state.rankPage = 1;
        render();
      });
    });

    root.querySelectorAll("[data-eff-sort]").forEach(th => {
      th.addEventListener("click", () => {
        const k = th.dataset.effSort;
        if (state.sortKey === k) state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
        else { state.sortKey = k; state.sortDir = "desc"; }
        state.rankPage = 1;
        render();
      });
    });

    root.querySelectorAll("[data-eff-page]").forEach(btn => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.effPageKind;
        const p = Number(btn.dataset.effPage) || 1;
        if (kind === "rank") state.rankPage = p;
        else if (kind === "monitor") state.monitorPage = p;
        render();
      });
    });

    root.querySelectorAll("[data-eff-page-size]").forEach(sel => {
      sel.addEventListener("change", e => {
        const kind = sel.dataset.effPageSize;
        const sz = Number(e.target.value) || 10;
        if (kind === "rank") { state.rankPageSize = sz; state.rankPage = 1; }
        else if (kind === "monitor") { state.monitorPageSize = sz; state.monitorPage = 1; }
        render();
      });
    });

    const searchInput = root.querySelector("#effSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", e => {
        state.search = e.target.value;
        state.rankPage = 1;
        const pos = e.target.selectionStart;
        render();
        const next = root.querySelector("#effSearchInput");
        if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (_) {} }
      });
    }

    const mSearchInput = root.querySelector("#effMonitorSearch");
    if (mSearchInput) {
      mSearchInput.addEventListener("input", e => {
        state.monitorSearch = e.target.value;
        state.monitorPage = 1;
        const pos = e.target.selectionStart;
        render();
        const next = root.querySelector("#effMonitorSearch");
        if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (_) {} }
      });
    }

    root.querySelectorAll("[data-eff-monitor-filter]").forEach(el => {
      el.addEventListener("click", () => {
        state.monitorFilter = el.dataset.effMonitorFilter;
        state.monitorPage = 1;
        render();
      });
    });

    root.querySelectorAll("[data-eff-open-user]").forEach(el => {
      el.addEventListener("click", e => {
        e.stopPropagation();
        hideTooltip();
        state.infoOpen = false;
        state.drawerUser = el.dataset.effOpenUser;
        render();
      });
    });

    root.querySelector("#effCloseDrawerBtn")?.addEventListener("click", () => {
      state.drawerUser = null;
      render();
    });

    root.querySelector("#effDrawerWrap")?.addEventListener("click", e => {
      if (e.target.id === "effDrawerWrap") {
        state.drawerUser = null;
        render();
      }
    });

    root.querySelector("#effExportCsvBtn")?.addEventListener("click", () => exportRankCsv(rows));
    root.querySelector("#effExportMonitorCsvBtn")?.addEventListener("click", () => exportMonitorCsv(rows, silentList));

    root.querySelector("#effOpenExportBtn")?.addEventListener("click", () => {
      const deptLabel = state.dept === "ALL" ? "全公司" : state.dept;
      state.exportTitle = `超韧 AI 效能汇报（${deptLabel}）`;
      state.infoOpen = false;
      state.exportOpen = true;
      render();
    });

    const closeExport = () => { state.exportOpen = false; render(); };
    root.querySelector("#effCloseExportBtn")?.addEventListener("click", closeExport);
    root.querySelector("#effCancelExportBtn")?.addEventListener("click", closeExport);
    root.querySelector("#effExportOverlay")?.addEventListener("click", e => {
      if (e.target.id === "effExportOverlay") closeExport();
    });

    root.querySelectorAll('input[name="effExportMode"]').forEach(radio => {
      radio.addEventListener("change", e => {
        state.exportMode = e.target.value;
        render();
      });
    });

    root.querySelector("#effExportTitleInput")?.addEventListener("input", e => {
      state.exportTitle = e.target.value;
    });

    root.querySelector("#effConfirmExportBtn")?.addEventListener("click", () => {
      const ctx = buildExportContext(data, rows, allBiz, allSilent, silentList);
      const fileName = window.EfficiencyMonitorExport?.downloadHtml(ctx) || "";
      state.exportOpen = false;
      render();
      if (fileName) toast(`已导出：${fileName}`);
    });
  }

  function init() {
    if (initialized) return;
    initialized = true;
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && (state.drawerUser || state.exportOpen || state.infoOpen)) {
        state.drawerUser = null;
        state.exportOpen = false;
        state.infoOpen = false;
        render();
      }
    });
    document.addEventListener("click", e => {
      if (state.infoOpen && !e.target.closest("#effInfoBtn") && !e.target.closest("#effInfoPopover")) {
        state.infoOpen = false;
        render();
      }
    });
  }

  window.EfficiencyMonitor = {
    init,
    render,
    buildStandaloneHtml: () => {
      const data = getData();
      if (!data) return "";
      const allBiz = data.biz.map(u => enrichUser(u, state.scope));
      const ctx = buildExportContext(data, getScopedBiz(), allBiz, data.silentUsers || [], getScopedSilent());
      return window.EfficiencyMonitorExport?.buildStandaloneHtml(ctx) || "";
    }
  };

  const rootEl = document.getElementById("efficiencyMonitorView");
  if (rootEl && !rootEl.hidden) {
    init();
    render();
  }
})();
