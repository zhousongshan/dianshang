/* ==========================================================================
   千川自动投放模块（底座授权 / 巨益 ERP 69 码映射 / Agent 自动投放规则 / 审核自动推 / 我的素材一键推）
   ========================================================================== */
(function () {
  "use strict";

  const STORAGE_KEY = "chaoren_qc_auto_delivery_v1";

  const DEFAULT_DATA = {
    bpOrg: {
      name: "名创优品电商营销集团（巨量纵横）",
      bpId: "1794480012",
      authorizedAt: "2026-12-01 10:15",
      status: "已授权"
    },
    erpSyncAt: "2026-12-03 09:30",
    accounts: [
      {
        id: "179448974625",
        name: "【011】名创优品科技主户",
        type: "代理商虚客",
        shopId: "shop_miniso_flagship",
        shopName: "名创优品官方旗舰店",
        awemeAccounts: [
          { id: "aweme_miniso_01", name: "@名创优品官方旗舰店（可投商城）" },
          { id: "aweme_miniso_02", name: "@名创好物研究所" }
        ],
        status: "正常",
        activePlans: 128
      },
      {
        id: "178223410982",
        name: "【008】名创优品直客主户",
        type: "官方直客",
        shopId: "shop_miniso_flagship",
        shopName: "名创优品官方旗舰店",
        awemeAccounts: [
          { id: "aweme_miniso_01", name: "@名创优品官方旗舰店（可投商城）" }
        ],
        status: "正常",
        activePlans: 54
      },
      {
        id: "180112945601",
        name: "【015】名创香氛生活专卖户",
        type: "代理商虚客",
        shopId: "shop_miniso_aroma",
        shopName: "名创优品香氛生活馆",
        awemeAccounts: [
          { id: "aweme_aroma_01", name: "@名创香氛好物官（可投商城）" }
        ],
        status: "正常",
        activePlans: 20
      }
    ],
    erpMappings: [
      {
        barcode: "6941856910281",
        skuCode: "MS-PLUSH-PIG-01",
        productName: "名创优品正版毛绒小猪玩偶公仔",
        shopId: "shop_miniso_flagship",
        shopName: "名创优品官方旗舰店",
        doudianProductId: "3745584819201482910",
        status: "在架可投",
        plans: [
          {
            adId: "1883063967263893",
            accountId: "179448974625",
            name: "【毛绒】小猪玩偶乘方主计划",
            mode: "uni",
            modeLabel: "商品乘方",
            budget: 300,
            roiGoal: 6.06,
            materialCount: 18
          },
          {
            adId: "1883063967263911",
            accountId: "178223410982",
            name: "【毛绒】小猪玩偶直客图文测图",
            mode: "standard",
            modeLabel: "标准商品卡·图文",
            budget: 300,
            roiGoal: 4.80,
            materialCount: 9
          }
        ]
      },
      {
        barcode: "6941856920514",
        skuCode: "MS-AROMA-REED-02",
        productName: "名创优品无火藤条香薰礼盒",
        shopId: "shop_miniso_aroma",
        shopName: "名创优品香氛生活馆",
        doudianProductId: "3765891023482910482",
        status: "在架可投",
        plans: [
          {
            adId: "1882882881629972",
            accountId: "180112945601",
            name: "【香薰】卧室治愈香薰乘方计划",
            mode: "uni",
            modeLabel: "商品乘方",
            budget: 500,
            roiGoal: 5.20,
            materialCount: 14
          }
        ]
      },
      {
        barcode: "6941856930882",
        skuCode: "MS-COMB-AIR-03",
        productName: "名创优品梳子气囊按摩梳",
        shopId: "shop_miniso_flagship",
        shopName: "名创优品官方旗舰店",
        doudianProductId: "3776428510293847120",
        status: "在架可投",
        plans: [
          {
            adId: "1882799628270951",
            accountId: "179448974625",
            name: "【日百】气囊按摩梳乘方计划",
            mode: "uni",
            modeLabel: "商品乘方",
            budget: 300,
            roiGoal: 4.50,
            materialCount: 11
          }
        ]
      },
      {
        barcode: "6941856940119",
        skuCode: "MS-BLINDBOX-YOYO-04",
        productName: "名创优品 YOYO 萌动心愿盲盒",
        shopId: "shop_miniso_flagship",
        shopName: "名创优品官方旗舰店",
        doudianProductId: "3789102938475619203",
        status: "在架可投",
        plans: [
          {
            adId: "1882992734482963",
            accountId: "179448974625",
            name: "【盲盒】YOYO萌动心愿乘方主力",
            mode: "uni",
            modeLabel: "商品乘方",
            budget: 400,
            roiGoal: 6.80,
            materialCount: 22
          },
          {
            adId: "1882992734482999",
            accountId: "179448974625",
            name: "【盲盒】YOYO新品商品卡图文",
            mode: "standard",
            modeLabel: "标准商品卡·图文",
            budget: 200,
            roiGoal: 5.00,
            materialCount: 6
          }
        ]
      }
    ],
    agentConfigs: {
      "电商内容创作 Agent": {
        enabled: true,
        trigger: "on_approve",
        accountIds: ["179448974625"],
        boundPlanIds: ["1883063967263893"]
      }
    },
    // 按素材名/标识记录最近推送状态
    assetDeliveries: {
      "抱枕场景图": {
        status: "pushed",
        accountId: "179448974625",
        accountName: "【011】名创优品科技主户",
        planId: "1883063967263893",
        planName: "【毛绒】小猪玩偶乘方主计划",
        modeLabel: "商品乘方",
        imageId: "qc_img_910281_a01",
        pushedAt: "2026-12-02 15:20",
        reason: ""
      },
      "护肤套装场景图": {
        status: "pushed",
        accountId: "180112945601",
        accountName: "【015】名创香氛生活专卖户",
        planId: "1882882881629972",
        planName: "【香薰】卧室治愈香薰乘方计划",
        modeLabel: "商品乘方",
        imageId: "qc_img_920514_b02",
        pushedAt: "2026-12-02 17:45",
        reason: ""
      },
      "耳机场景主图": {
        status: "failed",
        accountId: "179448974625",
        accountName: "【011】名创优品科技主户",
        planId: "1882799628270951",
        planName: "【日百】气囊按摩梳乘方计划",
        modeLabel: "商品乘方",
        imageId: "",
        pushedAt: "2026-12-03 08:50",
        reason: "原商品库存不足（请补货或切换在投计划后重试）"
      }
    },
    logs: [
      {
        id: "qc_log_101",
        assetName: "抱枕场景图",
        barcode: "6941856910281",
        accountName: "【011】名创优品科技主户",
        planName: "【毛绒】小猪玩偶乘方主计划",
        modeLabel: "商品乘方 · 追加素材",
        imageId: "qc_img_910281_a01",
        triggerLabel: "审核通过自动推",
        status: "pushed",
        reason: "",
        time: "2026-12-02 15:20"
      },
      {
        id: "qc_log_102",
        assetName: "护肤套装场景图",
        barcode: "6941856920514",
        accountName: "【015】名创香氛生活专卖户",
        planName: "【香薰】卧室治愈香薰乘方计划",
        modeLabel: "商品乘方 · 追加素材",
        imageId: "qc_img_920514_b02",
        triggerLabel: "审核通过自动推",
        status: "pushed",
        reason: "",
        time: "2026-12-02 17:45"
      },
      {
        id: "qc_log_103",
        assetName: "耳机场景主图",
        barcode: "6941856930882",
        accountName: "【011】名创优品科技主户",
        planName: "【日百】气囊按摩梳乘方计划",
        modeLabel: "商品乘方 · 追加素材",
        imageId: "",
        triggerLabel: "手动一键推送",
        status: "failed",
        reason: "原商品库存不足，千川 product/available/get 校验未通过",
        time: "2026-12-03 08:50"
      }
    ]
  };

  let state = loadState();
  let activeAuthTab = "accounts";
  let erpKeyword = "";
  let pushModalItems = [];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.erpMappings)) {
          return parsed;
        }
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function nowText() {
    const d = new Date();
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function toast(msg) {
    if (typeof window.showToast === "function") {
      window.showToast(msg);
      return;
    }
    const existing = document.querySelector("#toast");
    if (existing) {
      existing.textContent = msg;
      existing.classList.add("show");
      clearTimeout(existing._qcTimer);
      existing._qcTimer = setTimeout(() => existing.classList.remove("show"), 2600);
    }
  }

  function getAccount(accountId) {
    return state.accounts.find(a => a.id === accountId) || state.accounts[0];
  }

  function getMappingByBarcode(barcode) {
    if (!barcode) return null;
    return state.erpMappings.find(m => m.barcode === barcode) || null;
  }

  function getAllPlansForAccount(accountId) {
    const acc = getAccount(accountId);
    const list = [];
    state.erpMappings.forEach(m => {
      (m.plans || []).forEach(p => {
        if (!accountId || p.accountId === accountId) {
          list.push({ ...p, barcode: m.barcode, productName: m.productName, doudianProductId: m.doudianProductId, shopName: m.shopName });
        }
      });
    });
    // 如果某个新授权账户暂未有预置计划，按同抖店展示可关联计划
    if (!list.length && acc) {
      state.erpMappings.forEach(m => {
        if (m.shopId !== acc.shopId) return;
        (m.plans || []).forEach(p => {
          list.push({ ...p, adId: `${p.adId}_${acc.id.slice(-4)}`, accountId: acc.id, barcode: m.barcode, productName: m.productName, doudianProductId: m.doudianProductId, shopName: m.shopName });
        });
      });
    }
    return list;
  }

  function getAllPlansMap() {
    const map = new Map();
    state.accounts.forEach(acc => {
      getAllPlansForAccount(acc.id).forEach(p => {
        map.set(p.adId, { ...p, accountId: acc.id, accountName: acc.name });
      });
    });
    return map;
  }

  function inferBarcodeFromAsset(item, kind, index) {
    if (!item) return "";
    // 优先读 TemplateLineage 的 productRefs（69 码）
    try {
      if (window.TemplateLineage?.resolveLineage) {
        const lin = window.TemplateLineage.resolveLineage(item, kind || "image", index);
        const code = lin?.productRefs?.[0]?.barcode || lin?.barcode;
        if (code && /^\d{13}$/.test(String(code))) return String(code);
      }
    } catch (_) {}
    const text = `${item.name || ""} ${item.title || ""}`;
    const m = text.match(/69\d{11}/);
    if (m) return m[0];
    // 演示兜底：按素材名称关键字关联到预置 69 码
    if (/猪|熊|抱枕|玩偶|公仔/.test(text)) return "6941856910281";
    if (/香薰|护肤|卧室/.test(text)) return "6941856920514";
    if (/梳|耳机|保温杯/.test(text)) return "6941856930882";
    if (/盲盒|手办|YOYO/i.test(text)) return "6941856940119";
    return "";
  }

  function getCurrentAgentName() {
    return document.querySelector("#activeAgentName")?.textContent?.trim() || "电商内容创作 Agent";
  }

  function getAgentConfig(agentName) {
    const key = agentName || getCurrentAgentName();
    if (!state.agentConfigs[key]) {
      const defaultAccId = state.accounts[0]?.id || "";
      const defaultPlans = getAllPlansForAccount(defaultAccId);
      state.agentConfigs[key] = {
        enabled: false,
        trigger: "on_approve",
        accountIds: defaultAccId ? [defaultAccId] : [],
        boundPlanIds: defaultPlans[0] ? [defaultPlans[0].adId] : []
      };
    }
    const cfg = state.agentConfigs[key];
    if (!Array.isArray(cfg.boundPlanIds)) {
      cfg.boundPlanIds = cfg.boundPlanId ? [cfg.boundPlanId] : [];
    }
    if (!Array.isArray(cfg.accountIds)) {
      cfg.accountIds = cfg.accountId ? [cfg.accountId] : (state.accounts[0] ? [state.accounts[0].id] : []);
    }
    return cfg;
  }

  /* ========================================================================
     一、系统设置 -> 投放账户（仅管理员配置：千川户 / 关联抖店 / 官方抖音号）
     ======================================================================== */
  function renderAuthView() {
    const host = document.querySelector("#qianchuanAuthView");
    if (!host) return;

    host.innerHTML = `
      <div class="qc-auth-page">
        <div class="qc-page-head">
          <div>
            <h1>投放账户</h1>
            <p>由系统管理员通过巨量引擎 OAuth 授权接入千川广告账户、关联抖店及官方抖音号。</p>
          </div>
          <div class="qc-head-actions">
            <button class="btn btn-primary" type="button" data-qc-open-auth-modal>＋ 新增账户授权</button>
          </div>
        </div>

        <div class="qc-panel">
          <div class="qc-table-wrap">
            <table class="qc-table">
              <thead>
                <tr>
                  <th>千川广告账户（advertiser_id）</th>
                  <th style="width:96px;">状态</th>
                  <th>关联抖店</th>
                  <th>已授权官方抖音号</th>
                  <th style="width:96px;">操作</th>
                </tr>
              </thead>
              <tbody>
                ${state.accounts.length ? state.accounts.map(acc => `
                  <tr>
                    <td>
                      <strong>${esc(acc.name)}</strong>
                      <span class="qc-subtext qc-mono">ID: ${esc(acc.id)}</span>
                    </td>
                    <td><span class="qc-tag is-green">${esc(acc.status)}</span></td>
                    <td>
                      <strong>${esc(acc.shopName)}</strong>
                      <span class="qc-subtext qc-mono">${esc(acc.shopId)}</span>
                    </td>
                    <td>
                      ${(acc.awemeAccounts || []).map(a => `<div style="margin-bottom:2px;">${esc(a.name)}</div>`).join("")}
                    </td>
                    <td>
                      <button type="button" class="link-btn" style="color:#dc2626;font-size:13px;" data-qc-delete-account="${esc(acc.id)}">删除</button>
                    </td>
                  </tr>
                `).join("") : `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:32px;">暂无已授权的千川广告账户，请点击右上角「＋ 新增账户授权」</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  /* ========================================================================
     二、Agent 右侧设置面板（极简摘要卡 + 多账户×多计划级联弹窗）
     ======================================================================== */
  let agentModalDraft = null;
  let agentModalActiveAccountId = "";
  let agentPlanSearchKeyword = "";

  function syncAgentPanel() {
    const mount = document.querySelector("#agentQianchuanConfigMount");
    if (!mount) return;
    const agentName = getCurrentAgentName();
    const cfg = getAgentConfig(agentName);
    const plansMap = getAllPlansMap();
    const selectedPlans = (cfg.boundPlanIds || []).map(id => plansMap.get(id)).filter(Boolean);
    const selectedAccIds = cfg.trigger === "material_only"
      ? (cfg.accountIds || []).filter(id => state.accounts.some(a => a.id === id))
      : [...new Set(selectedPlans.map(p => p.accountId))];
    const firstAcc = state.accounts.find(a => a.id === selectedAccIds[0]) || state.accounts[0];

    const triggerShort = cfg.trigger === "on_approve" ? "过审自动推送" : "仅同步千川素材库";
    const accShort = selectedAccIds.length === 0
      ? "未选择账户"
      : selectedAccIds.length === 1
        ? (firstAcc?.name || "1 个账户")
        : `已选 ${selectedAccIds.length} 个账户（${firstAcc?.name || ""} 等）`;
    const planShort = cfg.trigger === "material_only"
      ? "不绑定具体计划"
      : selectedPlans.length === 0
        ? "未选择计划"
        : selectedPlans.length === 1
          ? selectedPlans[0].name
          : `共 ${selectedPlans.length} 条计划（${selectedPlans[0].name} 等）`;

    mount.innerHTML = `
      <div class="qc-agent-card" data-qc-agent-card>
        <div class="qc-agent-head">
          <div class="qc-agent-head-title">
            <strong>千川自动投放 <span class="qc-tag is-purple">Agent 专属</span></strong>
            <span>不同品配不同计划，过审自动入池</span>
          </div>
          <label class="qc-switch" title="开启或关闭此 Agent 的千川自动投放">
            <input type="checkbox" data-qc-agent-field="enabled" ${cfg.enabled ? "checked" : ""} />
            <span class="qc-switch-slider"></span>
          </label>
        </div>

        <div class="qc-agent-body" ${cfg.enabled ? "" : "hidden"}>
          <div class="qc-agent-summary">
            <div><strong>账户：</strong>${esc(accShort)}</div>
            <div><strong>时机：</strong>${esc(triggerShort)}</div>
            <div><strong>计划：</strong>${esc(planShort)}</div>
          </div>
          <button class="btn qc-agent-config-btn" type="button" data-qc-open-agent-modal>⚙ 配置投放规则</button>
        </div>
      </div>
    `;
  }

  function openAgentConfigModal() {
    ensureModals();
    const cfg = getAgentConfig();
    agentModalDraft = JSON.parse(JSON.stringify(cfg));
    if (!Array.isArray(agentModalDraft.boundPlanIds)) agentModalDraft.boundPlanIds = [];
    if (!Array.isArray(agentModalDraft.accountIds)) agentModalDraft.accountIds = [];
    const firstActiveAcc = agentModalDraft.accountIds[0] || state.accounts[0]?.id || "";
    agentModalActiveAccountId = state.accounts.some(a => a.id === firstActiveAcc)
      ? firstActiveAcc
      : (state.accounts[0]?.id || "");
    agentPlanSearchKeyword = "";
    renderAgentConfigModalBody();
    document.querySelector("#qcAgentConfigModal").classList.add("show");
  }

  function renderAgentConfigModalBody() {
    const body = document.querySelector("#qcAgentConfigModalBody");
    const footHint = document.querySelector("#qcAgentConfigFootHint");
    if (!body || !agentModalDraft) return;
    const d = agentModalDraft;
    const plansMap = getAllPlansMap();
    d.boundPlanIds = (d.boundPlanIds || []).filter(id => plansMap.has(id));
    d.accountIds = (d.accountIds || []).filter(id => state.accounts.some(a => a.id === id));

    if (!state.accounts.some(a => a.id === agentModalActiveAccountId)) {
      agentModalActiveAccountId = state.accounts[0]?.id || "";
    }

    const activeAcc = getAccount(agentModalActiveAccountId);
    const activePlans = getAllPlansForAccount(agentModalActiveAccountId);
    const kw = agentPlanSearchKeyword.trim().toLowerCase();
    const filteredPlans = activePlans.filter(p => !kw || `${p.name} ${p.productName} ${p.adId} ${p.modeLabel}`.toLowerCase().includes(kw));

    // 计算每个账户已勾选的计划数
    const planCountByAcc = {};
    d.boundPlanIds.forEach(pid => {
      const p = plansMap.get(pid);
      if (p) planCountByAcc[p.accountId] = (planCountByAcc[p.accountId] || 0) + 1;
    });

    if (footHint) {
      if (d.trigger === "material_only") {
        footHint.textContent = `已选 ${d.accountIds.length} 个千川账户（过审后自动同步素材库）`;
      } else {
        const coveredAccCount = Object.keys(planCountByAcc).length;
        footHint.textContent = `已跨 ${coveredAccCount} 个千川账户 · 共勾选 ${d.boundPlanIds.length} 条目标计划`;
      }
    }

    body.innerHTML = `
      <div class="qc-form-item">
        <label>触发时机</label>
        <select data-qc-modal-agent-field="trigger">
          <option value="on_approve" ${d.trigger === "on_approve" ? "selected" : ""}>审核通过后自动推送计划（推荐）</option>
          <option value="material_only" ${d.trigger === "material_only" ? "selected" : ""}>过审后仅同步至千川素材库</option>
        </select>
      </div>

      ${d.trigger === "on_approve" ? `
        <div class="qc-form-item">
          <label>选择千川账户与目标投放计划（支持跨账户多选）</label>
          <div class="qc-cascade-box">
            <div class="qc-cascade-left">
              <div class="qc-cascade-col-head">
                <span>千川账户（${state.accounts.length}）</span>
              </div>
              <div class="qc-acc-list">
                ${state.accounts.map(acc => {
                  const cnt = planCountByAcc[acc.id] || 0;
                  const active = acc.id === agentModalActiveAccountId;
                  return `
                    <button type="button" class="qc-acc-item ${active ? "is-active" : ""}" data-qc-select-acc="${esc(acc.id)}">
                      <div class="qc-acc-item-main">
                        <strong title="${esc(acc.name)}">${esc(acc.name)}</strong>
                        <small title="${esc(acc.shopName)}">${esc(acc.shopName)}</small>
                      </div>
                      ${cnt ? `<span class="qc-tag is-purple">${cnt} 条</span>` : ""}
                    </button>
                  `;
                }).join("")}
              </div>
            </div>

            <div class="qc-cascade-right">
              <div class="qc-cascade-col-head">
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(activeAcc?.name || "在投计划")}</span>
                <div style="display:flex;gap:10px;flex-shrink:0;">
                  <button type="button" class="link-btn" style="font-size:12px;color:#5b4bff;" data-qc-plan-select-all>全选</button>
                  <button type="button" class="link-btn" style="font-size:12px;color:#64748b;" data-qc-plan-clear-all>清空</button>
                </div>
              </div>
              <div class="qc-plan-picker-head">
                <input type="search" placeholder="搜索本账户下的计划名称、商品名或 ID" value="${esc(agentPlanSearchKeyword)}" data-qc-agent-plan-search />
              </div>
              <div class="qc-plan-picker-list" style="max-height:176px;">
                ${filteredPlans.length ? filteredPlans.map(p => {
                  const checked = d.boundPlanIds.includes(p.adId);
                  return `
                    <label class="qc-plan-option ${checked ? "is-checked" : ""}">
                      <input type="checkbox" data-qc-modal-plan-check="${esc(p.adId)}" ${checked ? "checked" : ""} />
                      <div class="qc-plan-option-info">
                        <div class="qc-plan-option-title">
                          <span class="qc-tag ${p.mode === "uni" ? "is-purple" : "is-blue"}">${esc(p.modeLabel)}</span>
                          <span>${esc(p.name)}</span>
                        </div>
                        <div class="qc-plan-option-sub">
                          商品：${esc(p.productName)} · 日预算 ¥${p.budget} · 目标 ROI ${p.roiGoal.toFixed(2)}
                        </div>
                      </div>
                    </label>
                  `;
                }).join("") : `<div style="padding:28px;text-align:center;color:#64748b;font-size:12.5px;">该千川账户下暂无匹配的在投计划</div>`}
              </div>
            </div>
          </div>
        </div>

        <div class="qc-agent-checks" style="background:#f8f9fc;border:1px solid #e7eaf2;border-radius:10px;padding:10px 14px;">
          <label class="qc-agent-check">
            <input type="checkbox" data-qc-modal-agent-field="autoCleanZero" ${d.autoCleanZero ? "checked" : ""} />
            <span>素材池满时自动清理 0 消耗 / 拒审素材（绝不删除正在跑量的主力老图）</span>
          </label>
        </div>
      ` : `
        <div class="qc-form-item">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <label style="margin:0;">选择要同步素材库的千川账户（支持多选，已选 <strong style="color:#5b4bff;">${d.accountIds.length}</strong> 个）</label>
          </div>
          <div class="qc-plan-picker">
            <div class="qc-plan-picker-list">
              ${state.accounts.map(acc => {
                const checked = d.accountIds.includes(acc.id);
                return `
                  <label class="qc-plan-option ${checked ? "is-checked" : ""}">
                    <input type="checkbox" data-qc-modal-acc-check="${esc(acc.id)}" ${checked ? "checked" : ""} />
                    <div class="qc-plan-option-info">
                      <div class="qc-plan-option-title"><span>${esc(acc.name)}</span></div>
                      <div class="qc-plan-option-sub">关联抖店：${esc(acc.shopName)} · 账户 ID：${esc(acc.id)}</div>
                    </div>
                  </label>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      `}
    `;
  }

  /* ========================================================================
     三、流转中心：过审自动推送提示条 + 通过回调（支持多账户多计划）
     ======================================================================== */
  function resolveRouteForRecord(record) {
    const cfg = getAgentConfig(record?.agentName || "电商内容创作 Agent");
    if (!cfg.enabled) return null;
    const plansMap = getAllPlansMap();
    const barcode = inferBarcodeFromAsset(record, record?.kind || "image", 0) || "6941856910281";
    const plans = (cfg.boundPlanIds || []).map(id => plansMap.get(id)).filter(Boolean);
    const accIds = cfg.trigger === "material_only"
      ? (cfg.accountIds || [])
      : [...new Set(plans.map(p => p.accountId))];
    const acc = getAccount(accIds[0]);
    return { cfg, acc, accIds, barcode, plans, plan: plans[0] || null };
  }

  function reviewCardHintHtml(record) {
    if (!record || record.publicAssetId) return "";
    const existing = state.assetDeliveries[record.title];
    if (record.status === "approved" && existing?.status === "pushed") {
      return `<div class="qc-review-hint is-done"><span>✓</span><span>已自动推千川：${esc(existing.accountName)} · ${esc(existing.planName)}</span></div>`;
    }
    if (record.status !== "pending") return "";
    const route = resolveRouteForRecord(record);
    if (!route || !route.acc) return "";
    if (route.cfg.trigger === "material_only") {
      return `<div class="qc-review-hint"><span>⚡</span><span>过审自动同步至千川素材库：${esc(route.acc.name)}</span></div>`;
    }
    if (!route.plans.length) return "";
    const label = route.plans.length > 1
      ? `${route.plans[0].name} 等 ${route.plans.length} 条计划`
      : route.plans[0].name;
    return `<div class="qc-review-hint"><span>⚡</span><span>过审自动推千川：${esc(route.acc.name)} · ${esc(label)}</span></div>`;
  }

  function onReviewApproved(records) {
    if (!Array.isArray(records) || !records.length) return 0;
    let pushedCount = 0;
    const planNames = new Set();
    records.forEach(record => {
      if (!record || record.publicAssetId) return;
      const route = resolveRouteForRecord(record);
      if (!route || !route.acc || !route.plan) return;
      const imageId = `qc_img_${String(route.barcode).slice(-6)}_${Math.random().toString(36).slice(2, 6)}`;
      const time = nowText();
      const modeLabel = route.cfg.trigger === "material_only"
        ? "仅同步千川素材库"
        : `${route.plan.modeLabel} · 追加素材`;
      state.assetDeliveries[record.title] = {
        status: "pushed",
        accountId: route.acc.id,
        accountName: route.acc.name,
        planId: route.plan.adId,
        planName: route.plan.name,
        modeLabel: route.plan.modeLabel,
        imageId,
        pushedAt: time,
        reason: ""
      };
      state.logs.unshift({
        id: `qc_log_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        assetName: record.title || "AI 生成素材",
        barcode: route.barcode,
        accountName: route.acc.name,
        planName: route.plan.name,
        modeLabel,
        imageId,
        triggerLabel: "审核通过自动推",
        status: "pushed",
        reason: "",
        time
      });
      route.plan.materialCount = (route.plan.materialCount || 0) + 1;
      planNames.add(route.plan.name);
      pushedCount += 1;
    });
    if (pushedCount) {
      saveState();
      if (typeof window.renderAssets === "function") window.renderAssets();
      const firstPlan = [...planNames][0] || "千川计划";
      setTimeout(() => {
        toast(`已自动推送 ${pushedCount} 个过审素材至千川「${firstPlan}」`);
      }, 260);
    }
    return pushedCount;
  }

  /* ========================================================================
     四、我的素材：状态小标 + 一键推送千川弹窗
     ======================================================================== */
  function assetStatusPillHtml(item, kind, index) {
    if (!item) return "";
    const rec = state.assetDeliveries[item.name];
    if (!rec) return "";
    if (rec.status === "pushed") {
      return `<button type="button" class="qc-asset-pill is-pushed" data-qc-open-push-single data-asset-kind="${esc(kind)}" data-asset-index="${index}" title="已推送至 ${esc(rec.accountName)} · ${esc(rec.planName)}（${esc(rec.pushedAt)}）">已推千川</button>`;
    }
    return `<button type="button" class="qc-asset-pill is-failed" data-qc-open-push-single data-asset-kind="${esc(kind)}" data-asset-index="${index}" title="推送失败：${esc(rec.reason)}（点击重试）">推千川失败</button>`;
  }

  function ensureModals() {
    if (!document.querySelector("#qcPushModal")) {
      document.body.insertAdjacentHTML("beforeend", `
        <div class="qc-modal-mask" id="qcPushModal" role="dialog" aria-modal="true" aria-labelledby="qcPushModalTitle">
          <div class="qc-modal">
            <div class="qc-modal-head">
              <div>
                <h2 id="qcPushModalTitle">一键推送千川投放</h2>
                <p>系统已按 69 码自动查巨益 ERP 匹配抖店商品 ID 与在投计划，确认后自动上传并塞入目标计划。</p>
              </div>
              <button class="qc-modal-close" type="button" data-qc-close-push aria-label="关闭">✕</button>
            </div>
            <div class="qc-modal-body" id="qcPushModalBody"></div>
            <div class="qc-modal-foot">
              <span class="qc-foot-hint" id="qcPushFootHint">推送后自动记录 image_id / MD5，后续千川消耗与 ROI 自动回流至素材库与公共素材。</span>
              <div class="qc-foot-actions">
                <button class="btn" type="button" data-qc-close-push>取消</button>
                <button class="btn btn-primary" type="button" id="qcConfirmPushBtn">确认推送至千川</button>
              </div>
            </div>
          </div>
        </div>
      `);
    }

    if (!document.querySelector("#qcAuthAddModal")) {
      document.body.insertAdjacentHTML("beforeend", `
        <div class="qc-modal-mask" id="qcAuthAddModal" role="dialog" aria-modal="true" aria-labelledby="qcAuthAddTitle">
          <div class="qc-modal" style="width:min(520px,100%);">
            <div class="qc-modal-head">
              <div>
                <h2 id="qcAuthAddTitle">新增巨量纵横 / 千川账户授权</h2>
                <p>模拟 OAuth2.0 授权回调，自动拉取新的千川广告主账户及绑定抖店。</p>
              </div>
              <button class="qc-modal-close" type="button" data-qc-close-auth-modal aria-label="关闭">✕</button>
            </div>
            <div class="qc-modal-body">
              <div class="qc-form-item">
                <label>千川账户备注名</label>
                <input id="qcNewAccName" type="text" value="【019】名创百货新品测图户" />
              </div>
              <div class="qc-form-item">
                <label>关联抖店</label>
                <select id="qcNewAccShop">
                  <option value="shop_miniso_flagship|名创优品官方旗舰店|@名创优品官方旗舰店（可投商城）">名创优品官方旗舰店</option>
                  <option value="shop_miniso_aroma|名创优品香氛生活馆|@名创香氛好物官（可投商城）">名创优品香氛生活馆</option>
                </select>
              </div>
            </div>
            <div class="qc-modal-foot">
              <span class="qc-foot-hint">授权后立即在 Agent 设置和一键推送中可用</span>
              <div class="qc-foot-actions">
                <button class="btn" type="button" data-qc-close-auth-modal>取消</button>
                <button class="btn btn-primary" type="button" id="qcConfirmAuthAddBtn">完成 OAuth 授权并同步</button>
              </div>
            </div>
          </div>
        </div>
      `);
    }

    if (!document.querySelector("#qcLogsModal")) {
      document.body.insertAdjacentHTML("beforeend", `
        <div class="qc-modal-mask" id="qcLogsModal" role="dialog" aria-modal="true" aria-labelledby="qcLogsModalTitle">
          <div class="qc-modal" style="width:min(920px,100%);">
            <div class="qc-modal-head">
              <div>
                <h2 id="qcLogsModalTitle">千川投放记录</h2>
                <p>查看素材推送至千川的状态；如遇推送失败，可直接查看原因并一键重试。</p>
              </div>
              <button class="qc-modal-close" type="button" data-qc-close-logs aria-label="关闭">✕</button>
            </div>
            <div class="qc-modal-body" id="qcLogsModalBody"></div>
            <div class="qc-modal-foot">
              <span class="qc-foot-hint">所有已推送素材的消耗与 ROI 会自动回流到「我的素材」和「公共素材」。</span>
              <div class="qc-foot-actions">
                <button class="btn btn-primary" type="button" data-qc-close-logs>关闭</button>
              </div>
            </div>
          </div>
        </div>
      `);
    }
    if (!document.querySelector("#qcAgentConfigModal")) {
      document.body.insertAdjacentHTML("beforeend", `
        <div class="qc-modal-mask" id="qcAgentConfigModal" role="dialog" aria-modal="true" aria-labelledby="qcAgentConfigModalTitle">
          <div class="qc-modal" style="width:min(780px,100%);">
            <div class="qc-modal-head">
              <div>
                <h2 id="qcAgentConfigModalTitle">配置 Agent 千川自动投放规则</h2>
              </div>
              <button class="qc-modal-close" type="button" data-qc-close-agent-modal aria-label="关闭">✕</button>
            </div>
            <div class="qc-modal-body" id="qcAgentConfigModalBody"></div>
            <div class="qc-modal-foot">
              <span class="qc-foot-hint" id="qcAgentConfigFootHint"></span>
              <div class="qc-foot-actions">
                <button class="btn" type="button" data-qc-close-agent-modal>取消</button>
                <button class="btn btn-primary" type="button" id="qcSaveAgentConfigBtn">保存规则</button>
              </div>
            </div>
          </div>
        </div>
      `);
    }
  }

  let logsFilterStatus = "all";
  let logsFilterTrigger = "all";
  let logsSearchKeyword = "";
  let logsPage = 1;
  let logsPageSize = 20;

  function failedLogCount() {
    return state.logs.filter(l => l.status === "failed").length;
  }

  function buildLogsTableHtml() {
    const failedCount = failedLogCount();
    const kw = logsSearchKeyword.trim().toLowerCase();
    const filtered = state.logs.filter(l => {
      if (logsFilterStatus !== "all" && l.status !== logsFilterStatus) return false;
      if (logsFilterTrigger !== "all" && l.triggerLabel !== logsFilterTrigger) return false;
      if (kw && !`${l.assetName} ${l.planName} ${l.accountName} ${l.imageId}`.toLowerCase().includes(kw)) return false;
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / logsPageSize));
    logsPage = Math.min(Math.max(1, logsPage), totalPages);
    const startIdx = (logsPage - 1) * logsPageSize;
    const pageRows = filtered.slice(startIdx, startIdx + logsPageSize);

    const pageBtns = [];
    pageBtns.push(`<button class="agent-page-btn" type="button" data-qc-logs-page="${logsPage - 1}" aria-label="上一页" ${logsPage === 1 ? "disabled" : ""}>‹</button>`);
    for (let p = 1; p <= totalPages; p++) {
      pageBtns.push(`<button class="agent-page-btn ${p === logsPage ? "active" : ""}" type="button" data-qc-logs-page="${p}" ${p === logsPage ? 'aria-current="page"' : ""}>${p}</button>`);
    }
    pageBtns.push(`<button class="agent-page-btn" type="button" data-qc-logs-page="${logsPage + 1}" aria-label="下一页" ${logsPage === totalPages ? "disabled" : ""}>›</button>`);

    const jumpOptions = Array.from({ length: totalPages }, (_, i) => i + 1)
      .map(p => `<option value="${p}" ${p === logsPage ? "selected" : ""}>${p}</option>`)
      .join("");

    return `
      <div class="rc-filters" style="margin-bottom:14px;">
        <label class="rc-search">
          <span aria-hidden="true">⌕</span>
          <input type="search" placeholder="搜索素材名、计划名或千川账户" value="${esc(logsSearchKeyword)}" data-qc-logs-search autocomplete="off" />
        </label>
        <label class="rc-status-select">推送状态
          <select data-qc-logs-status-select aria-label="推送状态筛选">
            <option value="all" ${logsFilterStatus === "all" ? "selected" : ""}>全部状态</option>
            <option value="pushed" ${logsFilterStatus === "pushed" ? "selected" : ""}>已推千川</option>
            <option value="failed" ${logsFilterStatus === "failed" ? "selected" : ""}>推送失败（${failedCount}）</option>
          </select>
        </label>
        <label class="rc-status-select">触发方式
          <select data-qc-logs-trigger-select aria-label="触发方式筛选">
            <option value="all" ${logsFilterTrigger === "all" ? "selected" : ""}>全部方式</option>
            <option value="审核通过自动推" ${logsFilterTrigger === "审核通过自动推" ? "selected" : ""}>审核通过自动推</option>
            <option value="手动一键推送" ${logsFilterTrigger === "手动一键推送" ? "selected" : ""}>手动一键推送</option>
          </select>
        </label>
        ${failedCount ? `<button type="button" class="btn ${logsFilterStatus === "failed" ? "btn-primary" : ""}" style="min-height:34px;padding:0 12px;font-size:12.5px;" data-qc-logs-only-failed>${logsFilterStatus === "failed" ? "查看全部记录" : `仅看失败待处理（${failedCount}）`}</button>` : ""}
      </div>

      <div class="qc-panel">
        <div class="qc-table-wrap">
          <table class="qc-table">
            <thead>
              <tr>
                <th style="text-align:center;width:168px;">推送时间</th>
                <th>状态与处理</th>
                <th>素材名称</th>
                <th>目标千川账户与计划</th>
                <th>触发方式</th>
              </tr>
            </thead>
            <tbody>
              ${pageRows.length ? pageRows.map(log => `
                <tr>
                  <td class="qc-mono" style="text-align:center;">${esc(log.time)}</td>
                  <td>
                    ${log.status === "pushed"
                      ? `<span class="qc-tag is-green">已推千川</span>`
                      : `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                           <span class="qc-tag is-red">推送失败</span>
                           <button class="btn" style="padding:3px 10px;font-size:12px;min-height:26px;" type="button" data-qc-retry-log="${esc(log.id)}">重试推送</button>
                         </div>
                         <span class="qc-subtext" style="color:#dc2626;">${esc(log.reason)}</span>`}
                  </td>
                  <td>
                    <strong>${esc(log.assetName)}</strong>
                    <span class="qc-subtext qc-mono">${esc(log.imageId || "未入库")}</span>
                  </td>
                  <td>
                    <strong>${esc(log.planName)}</strong>
                    <span class="qc-subtext">${esc(log.accountName)} · ${esc(log.modeLabel)}</span>
                  </td>
                  <td><span class="qc-tag is-purple">${esc(log.triggerLabel)}</span></td>
                </tr>
              `).join("") : `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:32px;">暂无符合条件的推送记录</td></tr>`}
            </tbody>
          </table>
        </div>

        <div class="agent-pagination" style="padding:12px 16px;border-top:1px solid #eef0f6;margin-top:0;">
          <div class="agent-pagination-info">
            <span>共 ${total} 条记录</span>
          </div>
          <div class="agent-pagination-controls">
            <span class="agent-pagination-label">每页显示</span>
            <select class="agent-page-size" data-qc-logs-page-size aria-label="每页显示数量">
              <option value="10" ${logsPageSize === 10 ? "selected" : ""}>10 条</option>
              <option value="20" ${logsPageSize === 20 ? "selected" : ""}>20 条</option>
              <option value="50" ${logsPageSize === 50 ? "selected" : ""}>50 条</option>
            </select>
            <div class="agent-pagination-pages" aria-label="千川推送记录分页">${pageBtns.join("")}</div>
            <label class="agent-page-jump-wrap">
              <span>跳至</span>
              <select class="agent-page-jump" data-qc-logs-page-jump aria-label="选择目标页码">${jumpOptions}</select>
              <span>页</span>
            </label>
          </div>
        </div>
      </div>
    `;
  }

  function renderReviewLogsPane() {
    const pane = document.querySelector("#qcReviewLogsPane");
    if (!pane) return;
    pane.innerHTML = buildLogsTableHtml();
  }

  function updateLogsToolbarBtn() {
    if (typeof window.renderReviewCenter === "function") {
      const qcBadge = document.querySelector('[data-review-type="qianchuan"] span');
      if (qcBadge) {
        const f = failedLogCount();
        qcBadge.textContent = f ? `${f} 失败` : "";
        qcBadge.hidden = !f;
      }
    }
  }

  function openLogsModal() {
    ensureModals();
    renderLogsModalBody();
    document.querySelector("#qcLogsModal").classList.add("show");
  }

  function renderLogsModalBody() {
    const body = document.querySelector("#qcLogsModalBody");
    if (!body) return;
    body.innerHTML = buildLogsTableHtml();
  }

  let pushFormState = {
    accountId: "",
    awemeId: "",
    deliveryMode: "uni",
    adTitle: "名创优品正版软萌公仔，治愈手感送礼首选！"
  };

  function openPushModal(items) {
    ensureModals();
    pushModalItems = (items || []).map(it => {
      const barcode = inferBarcodeFromAsset(it.item, it.kind, it.index);
      const mapping = getMappingByBarcode(barcode);
      return {
        ...it,
        barcode,
        selectedBarcode: mapping ? mapping.barcode : "",
        selectedPlanId: mapping?.plans?.[0]?.adId || ""
      };
    });
    if (!pushModalItems.length) {
      toast("请先勾选要推送的素材，或在卡片更多菜单中点击「推送到千川投放」。");
      return;
    }
    const defaultAcc = state.accounts[0];
    pushFormState.accountId = pushFormState.accountId || defaultAcc.id;
    const acc = getAccount(pushFormState.accountId);
    pushFormState.awemeId = acc?.awemeAccounts?.[0]?.id || "";
    renderPushModalBody();
    document.querySelector("#qcPushModal").classList.add("show");
  }

  function renderPushModalBody() {
    const body = document.querySelector("#qcPushModalBody");
    if (!body) return;
    const acc = getAccount(pushFormState.accountId);
    const awemeList = acc?.awemeAccounts || [];
    if (!awemeList.some(a => a.id === pushFormState.awemeId)) {
      pushFormState.awemeId = awemeList[0]?.id || "";
    }

    const modeHint = pushFormState.deliveryMode === "material_only"
      ? "仅上传至千川素材库（file/image/ad），不自动修改计划"
      : pushFormState.deliveryMode === "uni"
        ? "自动上传图片并调 uni_promotion/ad/material/add 追加至乘方计划"
        : "自动上传图片并创建/追加至标准商品卡·图文计划";

    body.innerHTML = `
      <div class="qc-form-grid">
        <div class="qc-form-item">
          <label>目标千川账户（所属抖店）</label>
          <select id="qcPushAccountSelect">
            ${state.accounts.map(a => `<option value="${esc(a.id)}" ${a.id === pushFormState.accountId ? "selected" : ""}>${esc(a.name)}（${esc(a.shopName)}）</option>`).join("")}
          </select>
        </div>
        <div class="qc-form-item">
          <label>关联官方抖音号（可投商城）</label>
          <select id="qcPushAwemeSelect">
            ${awemeList.map(aw => `<option value="${esc(aw.id)}" ${aw.id === pushFormState.awemeId ? "selected" : ""}>${esc(aw.name)}</option>`).join("")}
          </select>
        </div>
        <div class="qc-form-item">
          <label>投放模式</label>
          <select id="qcPushModeSelect">
            <option value="uni" ${pushFormState.deliveryMode === "uni" ? "selected" : ""}>商品乘方（优先追加素材）</option>
            <option value="standard" ${pushFormState.deliveryMode === "standard" ? "selected" : ""}>标准商品卡 · 图文计划</option>
            <option value="material_only" ${pushFormState.deliveryMode === "material_only" ? "selected" : ""}>仅上传至千川素材库</option>
          </select>
        </div>
      </div>

      ${pushFormState.deliveryMode !== "material_only" ? `
        <div class="qc-title-row">
          <strong style="font-size:12px;color:#334155;white-space:nowrap;">图文合规短标题</strong>
          <input id="qcPushAdTitle" type="text" maxlength="30" value="${esc(pushFormState.adTitle)}" placeholder="30 字以内，不含绝对化违规词" />
          <button class="btn" type="button" data-qc-gen-title style="white-space:nowrap;min-height:34px;">✦ AI 换一条</button>
        </div>
      ` : ""}

      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong style="font-size:13px;color:#1e2433;">待推送素材与 69 码商品/计划匹配（共 ${pushModalItems.length} 条）</strong>
          <span style="font-size:12px;color:#64748b;">${esc(modeHint)}</span>
        </div>
        <div class="qc-match-list">
          ${pushModalItems.map((entry, idx) => {
            const mapping = getMappingByBarcode(entry.selectedBarcode);
            const allPlans = mapping?.plans || [];
            if (mapping && !allPlans.some(p => p.adId === entry.selectedPlanId)) {
              entry.selectedPlanId = allPlans[0]?.adId || "";
            }
            const matched = Boolean(mapping);
            const thumb = entry.item?.previewUrl || entry.item?.coverUrl || "";
            return `
              <div class="qc-match-item ${matched ? "" : "is-warn"}">
                <img class="qc-match-thumb" src="${esc(thumb)}" alt="${esc(entry.item?.name || "")}" />
                <div class="qc-match-meta">
                  <strong title="${esc(entry.item?.name || "")}">${esc(entry.item?.name || "未命名素材")}</strong>
                  <small>${entry.barcode ? `识别 69 码：${esc(entry.barcode)}` : "未识别到 69 码（请手动选择对应商品）"}</small>
                  ${mapping ? `<small style="color:#5b4bff;">巨益映射 → 抖店 ID：${esc(mapping.doudianProductId)}</small>` : ""}
                </div>
                <div class="qc-match-route">
                  <select data-qc-item-barcode="${idx}">
                    <option value="">— 请选择对应巨益 69 码商品 —</option>
                    ${state.erpMappings.map(m => `<option value="${esc(m.barcode)}" ${m.barcode === entry.selectedBarcode ? "selected" : ""}>${esc(m.barcode)} · ${esc(m.productName)}</option>`).join("")}
                  </select>
                  ${matched && pushFormState.deliveryMode !== "material_only" ? `
                    <select style="margin-top:6px;" data-qc-item-plan="${idx}">
                      ${allPlans.map(p => `<option value="${esc(p.adId)}" ${p.adId === entry.selectedPlanId ? "selected" : ""}>[${esc(p.modeLabel)}] ${esc(p.name)}（ROI ${p.roiGoal.toFixed(2)}）</option>`).join("")}
                      <option value="__new__" ${entry.selectedPlanId === "__new__" ? "selected" : ""}>＋ 按默认模板新建投放计划</option>
                    </select>
                    <div class="qc-route-note">✓ 已校验商品在架可投，确认后将自动追加素材</div>
                  ` : matched ? `
                    <div class="qc-route-note">✓ 仅上传至「${esc(acc?.name || "")}」素材库并打 69 码标</div>
                  ` : `
                    <div class="qc-route-note is-warn">⚠ 未自动命中 69 码，请先在上方下拉补选抖店商品</div>
                  `}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function executePushFromModal() {
    const missing = pushModalItems.find(e => !e.selectedBarcode);
    if (missing) {
      toast(`素材「${missing.item?.name || ""}」尚未选择对应的 69 码商品，请先补选。`);
      return;
    }
    const acc = getAccount(pushFormState.accountId);
    const time = nowText();
    pushModalItems.forEach(entry => {
      const mapping = getMappingByBarcode(entry.selectedBarcode);
      const plan = mapping?.plans?.find(p => p.adId === entry.selectedPlanId);
      const planName = pushFormState.deliveryMode === "material_only"
        ? "千川素材库（待投手选用）"
        : entry.selectedPlanId === "__new__"
          ? `【新建】${mapping.productName.slice(0, 10)}自动计划`
          : (plan?.name || "商品乘方默认计划");
      const modeLabel = pushFormState.deliveryMode === "material_only"
        ? "仅同步千川素材库"
        : pushFormState.deliveryMode === "uni"
          ? "商品乘方 · 追加素材"
          : "标准商品卡·图文";
      const imageId = `qc_img_${entry.selectedBarcode.slice(-6)}_${Math.random().toString(36).slice(2, 6)}`;

      state.assetDeliveries[entry.item.name] = {
        status: "pushed",
        accountId: acc.id,
        accountName: acc.name,
        planId: plan?.adId || "new_plan",
        planName,
        modeLabel: pushFormState.deliveryMode === "uni" ? "商品乘方" : "标准图文",
        imageId,
        pushedAt: time,
        reason: ""
      };
      state.logs.unshift({
        id: `qc_log_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        assetName: entry.item.name,
        barcode: entry.selectedBarcode,
        accountName: acc.name,
        planName,
        modeLabel,
        imageId,
        triggerLabel: "手动一键推送",
        status: "pushed",
        reason: "",
        time
      });
      if (plan) plan.materialCount = (plan.materialCount || 0) + 1;
    });

    saveState();
    document.querySelector("#qcPushModal")?.classList.remove("show");
    if (typeof window.renderAssets === "function") window.renderAssets();
    renderAuthView();
    toast(`已成功推送 ${pushModalItems.length} 条素材至「${acc.name}」，image_id 与 MD5 已写入归因表。`);
  }

  /* ========================================================================
     五、统一事件委托
     ======================================================================== */
  const AI_SAMPLE_TITLES = [
    "名创优品正版软萌公仔，治愈手感送礼首选！",
    "卧室氛围感天花板！名创优品持久留香无火香薰",
    "高颜值随身好物，女生都爱的实用贴心小礼物",
    "自留送闺蜜都超合适，质感在线闭眼入不踩雷"
  ];
  let aiTitleIdx = 0;

  document.addEventListener("click", event => {
    const authTab = event.target.closest("[data-qc-auth-tab]");
    if (authTab) {
      activeAuthTab = authTab.dataset.qcAuthTab;
      renderAuthView();
      return;
    }

    if (event.target.closest("[data-qc-sync-accounts]")) {
      toast("已从巨量纵横刷新 3 个千川账户、关联抖店及 202 条在投计划。");
      renderAuthView();
      return;
    }

    if (event.target.closest("[data-qc-sync-erp]")) {
      state.erpSyncAt = nowText();
      saveState();
      renderAuthView();
      toast("已完成巨益 ERP 增量同步：69 码 ↔ 抖店商品 ID 映射均为最新状态。");
      return;
    }

    if (event.target.closest("[data-qc-open-auth-modal]")) {
      ensureModals();
      document.querySelector("#qcAuthAddModal").classList.add("show");
      return;
    }

    if (event.target.closest("[data-qc-close-auth-modal]") || event.target === document.querySelector("#qcAuthAddModal")) {
      document.querySelector("#qcAuthAddModal")?.classList.remove("show");
      return;
    }

    if (event.target.closest("#qcConfirmAuthAddBtn")) {
      const name = document.querySelector("#qcNewAccName")?.value.trim() || "【019】名创新增千川户";
      const type = document.querySelector("#qcNewAccType")?.value || "代理商虚客";
      const shopRaw = (document.querySelector("#qcNewAccShop")?.value || "").split("|");
      const newId = String(180200000000 + Math.floor(Math.random() * 899999999));
      state.accounts.push({
        id: newId,
        name,
        type,
        shopId: shopRaw[0] || "shop_miniso_flagship",
        shopName: shopRaw[1] || "名创优品官方旗舰店",
        awemeAccounts: [{ id: `aweme_${Date.now()}`, name: shopRaw[2] || "@名创优品官方旗舰店（可投商城）" }],
        status: "正常",
        activePlans: 12
      });
      saveState();
      document.querySelector("#qcAuthAddModal")?.classList.remove("show");
      renderAuthView();
      syncAgentPanel();
      toast(`已完成 OAuth 授权，新增千川账户「${name}」。`);
      return;
    }

    const deleteAccBtn = event.target.closest("[data-qc-delete-account]");
    if (deleteAccBtn) {
      const accId = deleteAccBtn.dataset.qcDeleteAccount;
      const target = state.accounts.find(a => a.id === accId);
      if (target && window.confirm(`确认删除已授权账户「${target.name}」吗？删除后绑定该账户的 Agent 将停止自动推送。`)) {
        state.accounts = state.accounts.filter(a => a.id !== accId);
        saveState();
        renderAuthView();
        syncAgentPanel();
        toast(`已删除投放账户「${target.name}」。`);
      }
      return;
    }

    const retryBtn = event.target.closest("[data-qc-retry-log]");
    if (retryBtn) {
      const log = state.logs.find(l => l.id === retryBtn.dataset.qcRetryLog);
      if (log) {
        log.status = "pushed";
        log.reason = "";
        log.imageId = `qc_img_retry_${Math.random().toString(36).slice(2, 7)}`;
        log.time = nowText();
        if (state.assetDeliveries[log.assetName]) {
          state.assetDeliveries[log.assetName].status = "pushed";
          state.assetDeliveries[log.assetName].reason = "";
          state.assetDeliveries[log.assetName].imageId = log.imageId;
          state.assetDeliveries[log.assetName].pushedAt = log.time;
        }
        saveState();
        renderAuthView();
        renderLogsModalBody();
        renderReviewLogsPane();
        updateLogsToolbarBtn();
        if (typeof window.renderAssets === "function") window.renderAssets();
        toast(`素材「${log.assetName}」重新推送成功，已入池千川。`);
      }
      return;
    }

    if (event.target.closest("[data-qc-open-settings]")) {
      document.querySelector('[data-settings-view="qianchuan"]')?.click();
      return;
    }

    if (event.target.closest("[data-qc-go-agent-demo]")) {
      if (typeof window.showPage === "function") window.showPage("config");
      setTimeout(() => {
        syncAgentPanel();
        document.querySelector("[data-qc-agent-card]")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
      return;
    }

    // 单张卡片推送千川（从「···」菜单或状态小标点击）
    const singlePush = event.target.closest("[data-qc-open-push-single]");
    if (singlePush && typeof window.getAssetItem === "function") {
      const kind = singlePush.dataset.assetKind || "image";
      const idx = Number(singlePush.dataset.assetIndex);
      const item = window.getAssetItem(kind, idx);
      if (item) openPushModal([{ kind, index: idx, item }]);
      return;
    }

    if (event.target.closest("[data-qc-close-push]") || event.target === document.querySelector("#qcPushModal")) {
      document.querySelector("#qcPushModal")?.classList.remove("show");
      return;
    }

    if (event.target.closest("[data-qc-gen-title]")) {
      aiTitleIdx = (aiTitleIdx + 1) % AI_SAMPLE_TITLES.length;
      pushFormState.adTitle = AI_SAMPLE_TITLES[aiTitleIdx];
      const input = document.querySelector("#qcPushAdTitle");
      if (input) input.value = pushFormState.adTitle;
      return;
    }

    if (event.target.closest("#qcConfirmPushBtn")) {
      executePushFromModal();
      renderReviewLogsPane();
      updateLogsToolbarBtn();
      return;
    }

    if (event.target.closest("#qcLogsToolbarBtn")) {
      openLogsModal();
      return;
    }

    if (event.target.closest("[data-qc-open-agent-modal]")) {
      openAgentConfigModal();
      return;
    }

    if (event.target.closest("[data-qc-close-agent-modal]") || event.target === document.querySelector("#qcAgentConfigModal")) {
      document.querySelector("#qcAgentConfigModal")?.classList.remove("show");
      return;
    }

    if (event.target.closest("#qcSaveAgentConfigBtn")) {
      if (agentModalDraft) {
        if (agentModalDraft.trigger === "on_approve" && (!agentModalDraft.boundPlanIds || !agentModalDraft.boundPlanIds.length)) {
          toast("请至少勾选 1 条目标投放计划。");
          return;
        }
        if (agentModalDraft.trigger === "material_only" && (!agentModalDraft.accountIds || !agentModalDraft.accountIds.length)) {
          toast("请至少勾选 1 个千川账户。");
          return;
        }
        const key = getCurrentAgentName();
        const plansMap = getAllPlansMap();
        const derivedAccIds = agentModalDraft.trigger === "material_only"
          ? agentModalDraft.accountIds
          : [...new Set((agentModalDraft.boundPlanIds || []).map(id => plansMap.get(id)?.accountId).filter(Boolean))];
        state.agentConfigs[key] = {
          ...getAgentConfig(key),
          trigger: agentModalDraft.trigger,
          accountIds: derivedAccIds,
          boundPlanIds: agentModalDraft.boundPlanIds || [],
          autoCleanZero: Boolean(agentModalDraft.autoCleanZero)
        };
        saveState();
        syncAgentPanel();
        if (typeof window.renderReviewCenter === "function") window.renderReviewCenter();
        toast("已保存该 Agent 的千川自动投放规则。");
      }
      document.querySelector("#qcAgentConfigModal")?.classList.remove("show");
      return;
    }

    const selectAccBtn = event.target.closest("[data-qc-select-acc]");
    if (selectAccBtn && agentModalDraft) {
      agentModalActiveAccountId = selectAccBtn.dataset.qcSelectAcc;
      agentPlanSearchKeyword = "";
      renderAgentConfigModalBody();
      return;
    }

    if (event.target.closest("[data-qc-plan-select-all]") && agentModalDraft) {
      const accountPlans = getAllPlansForAccount(agentModalActiveAccountId);
      const set = new Set(agentModalDraft.boundPlanIds || []);
      accountPlans.forEach(p => set.add(p.adId));
      agentModalDraft.boundPlanIds = [...set];
      renderAgentConfigModalBody();
      return;
    }

    if (event.target.closest("[data-qc-plan-clear-all]") && agentModalDraft) {
      const accPlanIds = new Set(getAllPlansForAccount(agentModalActiveAccountId).map(p => p.adId));
      agentModalDraft.boundPlanIds = (agentModalDraft.boundPlanIds || []).filter(id => !accPlanIds.has(id));
      renderAgentConfigModalBody();
      return;
    }

    if (event.target.closest("[data-qc-logs-only-failed]")) {
      logsFilterStatus = logsFilterStatus === "failed" ? "all" : "failed";
      logsPage = 1;
      renderReviewLogsPane();
      return;
    }

    const pageBtn = event.target.closest("[data-qc-logs-page]");
    if (pageBtn && !pageBtn.disabled) {
      logsPage = Number(pageBtn.dataset.qcLogsPage) || 1;
      renderReviewLogsPane();
      return;
    }

    if (event.target.closest("[data-qc-close-logs]") || event.target === document.querySelector("#qcLogsModal")) {
      document.querySelector("#qcLogsModal")?.classList.remove("show");
      return;
    }
  });

  document.addEventListener("change", event => {
    const agentField = event.target.closest("[data-qc-agent-field]");
    if (agentField) {
      const key = agentField.dataset.qcAgentField;
      const cfg = getAgentConfig();
      cfg[key] = agentField.type === "checkbox" ? agentField.checked : agentField.value;
      saveState();
      syncAgentPanel();
      if (typeof window.renderReviewCenter === "function") window.renderReviewCenter();
      return;
    }

    const modalAgentField = event.target.closest("[data-qc-modal-agent-field]");
    if (modalAgentField && agentModalDraft) {
      const key = modalAgentField.dataset.qcModalAgentField;
      agentModalDraft[key] = modalAgentField.type === "checkbox" ? modalAgentField.checked : modalAgentField.value;
      if (key === "accountId") {
        agentModalDraft._userCleared = false;
      }
      renderAgentConfigModalBody();
      return;
    }

    const modalPlanCheck = event.target.closest("[data-qc-modal-plan-check]");
    if (modalPlanCheck && agentModalDraft) {
      const adId = modalPlanCheck.dataset.qcModalPlanCheck;
      const set = new Set(agentModalDraft.boundPlanIds || []);
      if (modalPlanCheck.checked) set.add(adId);
      else set.delete(adId);
      agentModalDraft.boundPlanIds = [...set];
      renderAgentConfigModalBody();
      return;
    }

    const modalAccCheck = event.target.closest("[data-qc-modal-acc-check]");
    if (modalAccCheck && agentModalDraft) {
      const accId = modalAccCheck.dataset.qcModalAccCheck;
      const set = new Set(agentModalDraft.accountIds || []);
      if (modalAccCheck.checked) set.add(accId);
      else set.delete(accId);
      agentModalDraft.accountIds = [...set];
      renderAgentConfigModalBody();
      return;
    }

    if (event.target.matches("[data-qc-logs-status-select]")) {
      logsFilterStatus = event.target.value;
      logsPage = 1;
      renderReviewLogsPane();
      return;
    }

    if (event.target.matches("[data-qc-logs-trigger-select]")) {
      logsFilterTrigger = event.target.value;
      logsPage = 1;
      renderReviewLogsPane();
      return;
    }

    if (event.target.matches("[data-qc-logs-page-size]")) {
      logsPageSize = Number(event.target.value) || 10;
      logsPage = 1;
      renderReviewLogsPane();
      return;
    }

    if (event.target.matches("[data-qc-logs-page-jump]")) {
      logsPage = Number(event.target.value) || 1;
      renderReviewLogsPane();
      return;
    }

    if (event.target.matches("#qcPushAccountSelect")) {
      pushFormState.accountId = event.target.value;
      renderPushModalBody();
      return;
    }
    if (event.target.matches("#qcPushAwemeSelect")) {
      pushFormState.awemeId = event.target.value;
      return;
    }
    if (event.target.matches("#qcPushModeSelect")) {
      pushFormState.deliveryMode = event.target.value;
      renderPushModalBody();
      return;
    }
    if (event.target.matches("[data-qc-item-barcode]")) {
      const idx = Number(event.target.dataset.qcItemBarcode);
      if (pushModalItems[idx]) {
        pushModalItems[idx].selectedBarcode = event.target.value;
        const m = getMappingByBarcode(event.target.value);
        pushModalItems[idx].selectedPlanId = m?.plans?.[0]?.adId || "";
        renderPushModalBody();
      }
      return;
    }
    if (event.target.matches("[data-qc-item-plan]")) {
      const idx = Number(event.target.dataset.qcItemPlan);
      if (pushModalItems[idx]) {
        pushModalItems[idx].selectedPlanId = event.target.value;
      }
      return;
    }
  });

  document.addEventListener("input", event => {
    if (event.target.matches("[data-qc-agent-plan-search]")) {
      agentPlanSearchKeyword = event.target.value;
      renderAgentConfigModalBody();
      const input = document.querySelector("[data-qc-agent-plan-search]");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
      return;
    }
    if (event.target.matches("[data-qc-logs-search]")) {
      logsSearchKeyword = event.target.value;
      renderReviewLogsPane();
      renderLogsModalBody();
      const input = document.querySelector("#qcReviewLogsPane [data-qc-logs-search]") || document.querySelector("[data-qc-logs-search]");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
      return;
    }
    if (event.target.matches("#qcPushAdTitle")) {
      pushFormState.adTitle = event.target.value;
    }
  });

  // 监听 #activeAgentName 文本变化，自动同步 Agent 右侧千川配置面板
  function observeAgentName() {
    const nameEl = document.querySelector("#activeAgentName");
    if (!nameEl) return;
    const obs = new MutationObserver(() => syncAgentPanel());
    obs.observe(nameEl, { childList: true, characterData: true, subtree: true });
  }

  window.QianchuanAutoDelivery = {
    renderAuthView,
    syncAgentPanel,
    reviewCardHintHtml,
    onReviewApproved,
    assetStatusPillHtml,
    openPushModal,
    openLogsModal,
    renderReviewLogsPane,
    failedLogCount,
    updateLogsToolbarBtn
  };

  function initModule() {
    syncAgentPanel();
    observeAgentName();
    updateLogsToolbarBtn();
    const authView = document.querySelector("#qianchuanAuthView");
    if (authView && !authView.hidden) {
      renderAuthView();
    }
    const reviewPane = document.querySelector("#qcReviewLogsPane");
    if (reviewPane && !reviewPane.hidden) {
      renderReviewLogsPane();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initModule);
  } else {
    initModule();
  }
})();
