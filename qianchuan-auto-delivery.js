/* ==========================================================================
   千川自动投放模块（底座授权 / 巨益 ERP 69 码映射 / Agent 自动投放规则 / 审核自动推 / 我的素材一键推）
   ========================================================================== */
(function () {
  "use strict";

  const STORAGE_KEY = "chaoren_qc_auto_delivery_v6";
  const LEGACY_STORAGE_KEYS = ["chaoren_qc_auto_delivery_v5", "chaoren_qc_auto_delivery_v4", "chaoren_qc_auto_delivery_v3", "chaoren_qc_auto_delivery_v2", "chaoren_qc_auto_delivery_v1"];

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
            status: "投放中",
            planTitle: "名创优品正版软萌小猪公仔，治愈手感送礼首选",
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
            status: "投放中",
            planTitle: "",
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
            status: "投放中",
            planTitle: "卧室氛围感神器，持久留香无火藤条香薰礼盒",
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
            status: "投放中",
            planTitle: "",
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
            status: "投放中",
            planTitle: "YOYO萌动心愿系列盲盒，桌面治愈潮玩手办",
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
            status: "投放中",
            planTitle: "",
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
        scheduleType: "daily",
        scheduleTime: "20:00",
        scheduleDatetime: "2026-12-05T09:00",
        accountIds: ["179448974625"],
        boundPlanIds: ["1883063967263893"]
      },
      "folder:qc-folder-pig": {
        enabled: true,
        trigger: "scheduled",
        scheduleType: "daily",
        scheduleTime: "20:00",
        scheduleDatetime: "2026-12-05T09:00",
        accountIds: ["179448974625"],
        boundPlanIds: ["1883063967263893"]
      },
      "folder:qc-folder-yoyo": {
        enabled: true,
        trigger: "on_approve",
        scheduleType: "daily",
        scheduleTime: "20:00",
        scheduleDatetime: "2026-12-05T09:00",
        accountIds: ["179448974625"],
        boundPlanIds: ["1882992734482963"]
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
        imageId: "7398410293847102",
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
        imageId: "7398410582910466",
        pushedAt: "2026-12-02 17:45",
        reason: ""
      },
      "夏日萌兔盲盒主图": {
        status: "failed",
        accountId: "179448974625",
        accountName: "【011】名创优品科技主户",
        planId: "1882992734482999",
        planName: "【盲盒】YOYO新品商品卡图文",
        modeLabel: "标准商品卡·图文",
        imageId: "",
        pushedAt: "2026-12-03 10:15",
        reason: "图片比例不符：需要 1:1 正方形图片（当前 16:9）"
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
        reason: "图片清晰度不足：当前 540×720，需不低于 720×1280"
      }
    },
    logs: [
      {
        id: "qc_log_108",
        assetName: "小猪卧室治愈场景图_外拍",
        mediaType: "image",
        materialId: "MAT_261204_058",
        barcode: "6941856910281",
        thumbUrl: "./login-assets-v2/teddy-after-photo.png",
        spec: "1080×1080 · 1:1",
        specIssue: false,
        accountName: "【011】名创优品科技主户",
        planName: "【毛绒】小猪玩偶乘方主计划",
        modeLabel: "商品乘方",
        imageId: "",
        triggerLabel: "定时推送",
        status: "scheduled",
        scheduledAt: "2026-12-04 20:00",
        reason: "",
        time: "2026-12-04 11:05"
      },
      {
        id: "qc_log_107",
        assetName: "小猪公仔白底精修图",
        mediaType: "image",
        materialId: "MAT_261204_055",
        barcode: "6941856910281",
        thumbUrl: "./login-assets-v2/teddy-before.png",
        spec: "1080×1080 · 1:1",
        specIssue: false,
        accountName: "【011】名创优品科技主户",
        planName: "【毛绒】小猪玩偶乘方主计划",
        modeLabel: "商品乘方",
        imageId: "",
        triggerLabel: "定时推送",
        status: "scheduled",
        scheduledAt: "2026-12-05 09:00",
        reason: "",
        time: "2026-12-04 10:30"
      },
      {
        id: "qc_log_106",
        assetName: "YOYO奇境森林海报_精修",
        mediaType: "image",
        materialId: "MAT_261204_049",
        barcode: "6941856940119",
        thumbUrl: "./login-assets-v4/carousel-fairy-tale.png",
        spec: "1080×1080 · 1:1",
        specIssue: false,
        accountName: "【011】名创优品科技主户",
        planName: "【盲盒】YOYO萌动心愿乘方主力",
        modeLabel: "商品乘方",
        imageId: "7398410992817364",
        triggerLabel: "自动推送",
        status: "pushed",
        reason: "",
        time: "2026-12-04 09:40"
      },
      {
        id: "qc_log_104",
        assetName: "夏日萌兔盲盒主图",
        mediaType: "image",
        materialId: "MAT_261203_041",
        barcode: "6941856940119",
        thumbUrl: "./login-assets-v4/rabbit-hero.png",
        spec: "1280×720 · 16:9",
        specIssue: true,
        accountName: "【011】名创优品科技主户",
        planName: "【盲盒】YOYO新品商品卡图文",
        modeLabel: "商品卡图文",
        imageId: "",
        triggerLabel: "自动推送",
        status: "failed",
        reason: "图片比例不符合要求，当前为 16:9，该计划需要 1:1 正方形图片",
        time: "2026-12-03 10:15"
      },
      {
        id: "qc_log_103",
        assetName: "耳机场景主图",
        mediaType: "image",
        materialId: "MAT_261203_038",
        barcode: "6941856930882",
        thumbUrl: "./login-assets-v2/digital.png",
        spec: "540×720 · 3:4",
        specIssue: true,
        accountName: "【011】名创优品科技主户",
        planName: "【日百】气囊按摩梳乘方计划",
        modeLabel: "商品乘方",
        imageId: "",
        triggerLabel: "手动推送",
        status: "failed",
        reason: "图片像素偏低，当前 540×720，建议替换更清晰的图片或竖版视频",
        time: "2026-12-03 08:50"
      },
      {
        id: "qc_log_102",
        assetName: "护肤套装场景图",
        mediaType: "image",
        materialId: "MAT_261202_025",
        barcode: "6941856920514",
        thumbUrl: "./login-assets-v4/carousel-diffuser.png",
        spec: "1080×1920 · 9:16",
        specIssue: false,
        accountName: "【015】名创香氛生活专卖户",
        planName: "【香薰】卧室治愈香薰乘方计划",
        modeLabel: "商品乘方",
        imageId: "7398410582910466",
        triggerLabel: "自动推送",
        status: "pushed",
        reason: "",
        time: "2026-12-02 17:45"
      },
      {
        id: "qc_log_101",
        assetName: "抱枕场景图",
        mediaType: "image",
        materialId: "MAT_261202_019",
        barcode: "6941856910281",
        thumbUrl: "./login-assets-v2/teddy-after-photo.png",
        spec: "1024×1024 · 1:1",
        specIssue: false,
        accountName: "【011】名创优品科技主户",
        planName: "【毛绒】小猪玩偶乘方主计划",
        modeLabel: "商品乘方",
        imageId: "7398410293847102",
        triggerLabel: "自动推送",
        status: "pushed",
        reason: "",
        time: "2026-12-02 15:20"
      },
      {
        id: "qc_log_100",
        assetName: "复古智能手表主图_精修",
        mediaType: "image",
        materialId: "MAT_261128_012",
        barcode: "6941856930882",
        thumbUrl: "./watch-product.png",
        spec: "1024×1024 · 1:1",
        specIssue: false,
        accountName: "【008】名创优品直客主户",
        planName: "【日百】气囊按摩梳乘方计划",
        modeLabel: "商品乘方",
        imageId: "7398409112834510",
        triggerLabel: "手动推送",
        status: "pushed",
        reason: "",
        time: "2026-11-28 14:10"
      },
      {
        id: "qc_log_099",
        assetName: "家居生活场景氛围图",
        mediaType: "image",
        materialId: "MAT_261125_008",
        barcode: "6941856920514",
        thumbUrl: "./login-assets-v2/home.png",
        spec: "1080×1440 · 3:4",
        specIssue: false,
        accountName: "【015】名创香氛生活专卖户",
        planName: "【香薰】卧室治愈香薰乘方计划",
        modeLabel: "商品乘方",
        imageId: "7398408771920411",
        triggerLabel: "自动推送",
        status: "pushed",
        reason: "",
        time: "2026-11-25 16:35"
      }
    ]
  };

  let state = loadState();
  let activeAuthTab = "accounts";
  let erpKeyword = "";
  let pushModalItems = [];
  let pendingReplaceLogId = "";

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.erpMappings)) {
          return parsed;
        }
      }
      // 兼容旧版本缓存：保留已配置的账户与 Agent 规则，升级推送日志与计划标题字段
      for (const key of LEGACY_STORAGE_KEYS) {
        const legacyRaw = localStorage.getItem(key);
        if (legacyRaw) {
          const legacy = JSON.parse(legacyRaw);
          const fresh = JSON.parse(JSON.stringify(DEFAULT_DATA));
          if (Array.isArray(legacy?.accounts) && legacy.accounts.length) fresh.accounts = legacy.accounts;
          if (legacy?.agentConfigs && typeof legacy.agentConfigs === "object") {
            fresh.agentConfigs = { ...legacy.agentConfigs, ...fresh.agentConfigs };
          }
          return fresh;
        }
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function resolveFallbackThumb(name) {
    const text = String(name || "");
    if (/兔|盲盒|YOYO/i.test(text)) return "./login-assets-v4/rabbit-hero.png";
    if (/香薰|护肤|精华/.test(text)) return "./login-assets-v4/carousel-diffuser.png";
    if (/耳机|数码|梳/.test(text)) return "./login-assets-v2/digital.png";
    if (/表/.test(text)) return "./watch-product.png";
    if (/抱枕|猪|熊|玩偶|毛绒/.test(text)) return "./login-assets-v2/teddy-after-photo.png";
    return "./login-assets-v2/home.png";
  }

  function gcd(a, b) {
    let x = Math.abs(Math.round(a)) || 1;
    let y = Math.abs(Math.round(b)) || 1;
    while (y) {
      const t = y;
      y = x % y;
      x = t;
    }
    return x;
  }

  function detectRatioLabel(w, h) {
    if (!w || !h) return "1:1";
    const r = w / h;
    const presets = [
      { label: "1:1", val: 1 },
      { label: "9:16", val: 9 / 16 },
      { label: "16:9", val: 16 / 9 },
      { label: "3:4", val: 3 / 4 },
      { label: "4:3", val: 4 / 3 },
      { label: "3:2", val: 3 / 2 },
      { label: "2:3", val: 2 / 3 }
    ];
    for (const p of presets) {
      if (Math.abs(r - p.val) / p.val <= 0.025) return p.label;
    }
    const d = gcd(w, h);
    return `${Math.round(w / d)}:${Math.round(h / d)}`;
  }

  function evaluateQianchuanSpec(w, h, sizeBytes, targetRatio) {
    const ratio = detectRatioLabel(w, h);
    const maxBytes = 5 * 1024 * 1024;
    if (sizeBytes && sizeBytes > maxBytes) {
      return {
        pass: false,
        ratio,
        msg: `文件体积 ${(sizeBytes / 1024 / 1024).toFixed(2)} MB 超过千川图片上限（5 MB），上传 file/image/ad 将被拦截`
      };
    }
    const isSquareOk = ratio === "1:1" && w >= 800 && h >= 800;
    const isVertOk = ratio === "9:16" && w >= 720 && h >= 1280;
    const isHorizOk = ratio === "16:9" && w >= 1280 && h >= 720;
    if (targetRatio === "1:1" && !isSquareOk) {
      return {
        pass: false,
        ratio,
        msg: `当前为 ${w}×${h}（${ratio}），该商品卡计划要求 1:1 正方形且像素 ≥ 800×800`
      };
    }
    if (!isSquareOk && !isVertOk && !isHorizOk) {
      return {
        pass: false,
        ratio,
        msg: `当前为 ${w}×${h}（${ratio}），千川主流版位要求 1:1（≥800×800）、9:16（≥720×1280）或 16:9（≥1280×720）`
      };
    }
    return {
      pass: true,
      ratio,
      msg: `规格校验通过：${w}×${h}（${ratio}），符合千川图片上传与计划追加标准`
    };
  }

  function generateQcMaterialId() {
    return `7398${Math.floor(100000000000 + Math.random() * 899999999999)}`;
  }

  function generateLocalMaterialId() {
    const d = new Date();
    const pad = n => String(n).padStart(2, "0");
    const ymd = `${String(d.getFullYear()).slice(-2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    return `MAT_${ymd}_${Math.floor(100 + Math.random() * 900)}`;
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
        scheduleType: "daily",
        scheduleTime: "20:00",
        scheduleDatetime: "2026-12-05T09:00",
        accountIds: defaultAccId ? [defaultAccId] : [],
        boundPlanIds: defaultPlans[0] ? [defaultPlans[0].adId] : []
      };
    }
    const cfg = state.agentConfigs[key];
    if (!cfg.scheduleType) cfg.scheduleType = "daily";
    if (!cfg.scheduleTime) cfg.scheduleTime = "20:00";
    if (!cfg.scheduleDatetime) cfg.scheduleDatetime = "2026-12-05T09:00";
    if (!Array.isArray(cfg.boundPlanIds)) {
      cfg.boundPlanIds = cfg.boundPlanId ? [cfg.boundPlanId] : [];
    }
    if (!Array.isArray(cfg.accountIds)) {
      cfg.accountIds = cfg.accountId ? [cfg.accountId] : (state.accounts[0] ? [state.accounts[0].id] : []);
    }
    return cfg;
  }

  function formatScheduleLabel(cfg) {
    if (!cfg || cfg.trigger !== "scheduled") return "";
    if (cfg.scheduleType === "once" && cfg.scheduleDatetime) {
      return cfg.scheduleDatetime.replace("T", " ");
    }
    return `每天 ${cfg.scheduleTime || "20:00"}`;
  }

  function computeScheduledAtText(cfg) {
    if (!cfg) return nowText();
    if (cfg.scheduleType === "once" && cfg.scheduleDatetime) {
      return cfg.scheduleDatetime.replace("T", " ");
    }
    const d = new Date();
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${cfg.scheduleTime || "20:00"}`;
  }

  function folderConfigKey(folderId) {
    return `folder:${folderId}`;
  }

  function folderBadgeHtml(folderId, folderName) {
    if (!folderId) return "";
    const key = folderConfigKey(folderId);
    const cfg = getAgentConfig(key);
    const enabled = Boolean(cfg && cfg.enabled);
    const plansMap = getAllPlansMap();
    const selectedPlans = (cfg.boundPlanIds || []).map(id => plansMap.get(id)).filter(Boolean);
    const isScheduled = cfg.trigger === "scheduled";
    const isMaterialOnly = cfg.trigger === "material_only";
    const modeTagClass = isScheduled ? "is-scheduled" : "is-auto";
    const modeTagText = isScheduled
      ? `定时 · ${formatScheduleLabel(cfg)}`
      : isMaterialOnly
        ? "同步千川素材库"
        : "过审自动推千川";
    const planText = isMaterialOnly
      ? `目标账户：${(cfg.accountIds || []).length || 1} 个千川户`
      : selectedPlans.length === 0
        ? "暂未绑定计划"
        : selectedPlans.length === 1
          ? selectedPlans[0].name
          : `${selectedPlans[0].name} 等 ${selectedPlans.length} 条计划`;
    const fullPlansTitle = selectedPlans.map(p => p.name).join("、") || planText;

    return `
      <label class="qc-folder-top-switch" data-qc-folder-switch title="${enabled ? "关闭千川自动投放（仅保留内部审核）" : "开启千川自动投放"}">
        <span class="qc-folder-switch-label">千川</span>
        <span class="qc-switch is-sm">
          <input type="checkbox" data-qc-agent-field="enabled" data-qc-agent-key="${esc(key)}" ${enabled ? "checked" : ""} />
          <span class="qc-switch-slider"></span>
        </span>
      </label>
      <div class="qc-folder-rule-summary">
        <div class="qc-folder-rule-row">
          ${enabled
            ? `<span class="qc-folder-mode-tag ${modeTagClass}">${esc(modeTagText)}</span>`
            : `<span class="qc-folder-mode-tag is-off">未开启自动推</span>`
          }
          <button type="button" class="qc-folder-push-link" data-qc-folder-push-review="${esc(folderId)}" data-qc-folder-name="${esc(folderName || "")}">推送审核</button>
          ${enabled ? `<button type="button" class="qc-folder-edit-link" data-qc-folder-config="${esc(folderId)}" data-qc-folder-name="${esc(folderName || "")}">修改规则</button>` : ""}
        </div>
        ${enabled ? `<div class="qc-folder-plan-line" title="${esc(fullPlansTitle)}">计划：${esc(planText)}</div>` : ""}
      </div>
    `;
  }

  function folderToolbarHtml(folderId, folderName) {
    if (!folderId || folderId === "root") return "";
    const key = folderConfigKey(folderId);
    const cfg = getAgentConfig(key);
    if (!cfg || !cfg.enabled) return "";
    const plansMap = getAllPlansMap();
    const selectedPlans = (cfg.boundPlanIds || []).map(id => plansMap.get(id)).filter(Boolean);
    const scheduleText = cfg.trigger === "scheduled" ? ` · ${formatScheduleLabel(cfg)}` : "";
    const summaryText = cfg.trigger === "material_only"
      ? `同步 ${(cfg.accountIds || []).length || 1} 个千川户`
      : `已绑 ${selectedPlans.length} 条计划${scheduleText}`;

    return `
      <button type="button" class="qc-folder-bar-cfg" data-qc-open-agent-modal data-qc-agent-key="${esc(key)}" data-qc-modal-title="文件夹「${esc(folderName || "当前文件夹")}」千川投放规则">
        ${esc(summaryText)} <span aria-hidden="true">›</span>
      </button>
    `;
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
  let agentModalTargetKey = "";
  let agentModalActiveAccountId = "";
  let agentPlanSearchKeyword = "";
  let agentPlanBarcodeFilter = "";

  function renderAgentCardInto(mount, agentKey, isVideoCapsule) {
    if (!mount) return;
    const cfg = getAgentConfig(agentKey);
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

    if (isVideoCapsule) {
      const compactSummary = cfg.trigger === "material_only"
        ? (selectedAccIds.length ? `同步 ${selectedAccIds.length} 个账户` : "去配置")
        : (selectedPlans.length ? `已选 ${selectedPlans.length} 条计划` : "去配置");
      mount.innerHTML = `
        <div class="qc-video-capsule-block" data-qc-agent-card data-qc-agent-key="${esc(agentKey)}">
          <div class="video-capsule-row">
            <span class="video-capsule-label">千川自动投放</span>
            <label class="qc-switch" title="开启或关闭千川自动投放">
              <input type="checkbox" data-qc-agent-field="enabled" data-qc-agent-key="${esc(agentKey)}" ${cfg.enabled ? "checked" : ""} />
              <span class="qc-switch-slider"></span>
            </label>
          </div>
          ${cfg.enabled ? `
            <button class="qc-video-config-row" type="button" data-qc-open-agent-modal data-qc-agent-key="${esc(agentKey)}">
              <span>投放规则配置</span>
              <span class="qc-video-config-val">${esc(compactSummary)} <span aria-hidden="true">›</span></span>
            </button>
          ` : ""}
        </div>
      `;
      return;
    }

    mount.innerHTML = `
      <div class="qc-agent-card" data-qc-agent-card data-qc-agent-key="${esc(agentKey)}">
        <div class="qc-agent-head">
          <div class="qc-agent-head-title">
            <strong>千川自动投放 <span class="qc-tag is-purple">Agent 专属</span></strong>
            <span>不同品配不同计划，过审自动入池</span>
          </div>
          <label class="qc-switch" title="开启或关闭此 Agent 的千川自动投放">
            <input type="checkbox" data-qc-agent-field="enabled" data-qc-agent-key="${esc(agentKey)}" ${cfg.enabled ? "checked" : ""} />
            <span class="qc-switch-slider"></span>
          </label>
        </div>

        <div class="qc-agent-body" ${cfg.enabled ? "" : "hidden"}>
          <div class="qc-agent-summary">
            <div><strong>账户：</strong>${esc(accShort)}</div>
            <div><strong>时机：</strong>${esc(triggerShort)}</div>
            <div><strong>计划：</strong>${esc(planShort)}</div>
          </div>
          <button class="btn qc-agent-config-btn" type="button" data-qc-open-agent-modal data-qc-agent-key="${esc(agentKey)}">⚙ 配置投放规则</button>
        </div>
      </div>
    `;
  }

  function syncAgentPanel() {
    renderAgentCardInto(document.querySelector("#agentQianchuanConfigMount"), getCurrentAgentName(), false);
    renderAgentCardInto(document.querySelector("#videoAgentQianchuanConfigMount"), "视频创作 Agent", true);
  }

  function openAgentConfigModal(agentKey, customTitle) {
    ensureModals();
    agentModalTargetKey = agentKey || getCurrentAgentName();
    const cfg = getAgentConfig(agentModalTargetKey);
    agentModalDraft = JSON.parse(JSON.stringify(cfg));
    if (!Array.isArray(agentModalDraft.boundPlanIds)) agentModalDraft.boundPlanIds = [];
    if (!Array.isArray(agentModalDraft.accountIds)) agentModalDraft.accountIds = [];
    if (!agentModalDraft.scheduleType) agentModalDraft.scheduleType = "daily";
    if (!agentModalDraft.scheduleTime) agentModalDraft.scheduleTime = "20:00";
    if (!agentModalDraft.scheduleDatetime) agentModalDraft.scheduleDatetime = "2026-12-05T09:00";
    const firstActiveAcc = agentModalDraft.accountIds[0] || state.accounts[0]?.id || "";
    agentModalActiveAccountId = state.accounts.some(a => a.id === firstActiveAcc)
      ? firstActiveAcc
      : (state.accounts[0]?.id || "");
    agentPlanSearchKeyword = "";
    agentPlanBarcodeFilter = "";
    const titleEl = document.querySelector("#qcAgentConfigModalTitle");
    if (titleEl) {
      titleEl.textContent = customTitle || (agentModalTargetKey.startsWith("folder:") ? "配置文件夹千川投放规则" : "配置千川自动投放规则");
    }
    renderAgentConfigModalBody();
    document.querySelector("#qcAgentConfigModal").classList.add("show");
  }

  function openFolderConfigModal(folderId, folderName) {
    if (!folderId) return;
    const key = folderConfigKey(folderId);
    const cfg = getAgentConfig(key);
    if (!cfg.enabled) {
      cfg.enabled = true;
      saveState();
    }
    openAgentConfigModal(key, `文件夹「${folderName || "外部素材"}」千川投放规则`);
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
    const availableBarcodes = [];
    const seenBarcodes = new Set();
    activePlans.forEach(p => {
      if (p.barcode && !seenBarcodes.has(p.barcode)) {
        seenBarcodes.add(p.barcode);
        availableBarcodes.push({ barcode: p.barcode, productName: p.productName || "" });
      }
    });
    if (agentPlanBarcodeFilter && !seenBarcodes.has(agentPlanBarcodeFilter)) {
      agentPlanBarcodeFilter = "";
    }
    const kw = agentPlanSearchKeyword.trim().toLowerCase();
    const filteredPlans = activePlans.filter(p => {
      if (agentPlanBarcodeFilter && p.barcode !== agentPlanBarcodeFilter) return false;
      if (kw && !`${p.name} ${p.barcode || ""} ${p.productName} ${p.adId} ${p.modeLabel}`.toLowerCase().includes(kw)) return false;
      return true;
    });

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
        <div class="qc-trigger-row">
          <select data-qc-modal-agent-field="trigger" style="flex:1;min-width:220px;">
            <option value="on_approve" ${d.trigger === "on_approve" ? "selected" : ""}>审核通过后立即自动推送（推荐）</option>
            <option value="scheduled" ${d.trigger === "scheduled" ? "selected" : ""}>审核通过后定时推送（设定时间）</option>
            <option value="material_only" ${d.trigger === "material_only" ? "selected" : ""}>过审后仅同步至千川素材库</option>
          </select>
          ${d.trigger === "scheduled" ? `
            <select data-qc-modal-agent-field="scheduleType" style="width:136px;flex-shrink:0;" aria-label="定时周期">
              <option value="daily" ${d.scheduleType !== "once" ? "selected" : ""}>每天固定时间</option>
              <option value="once" ${d.scheduleType === "once" ? "selected" : ""}>指定日期时间</option>
            </select>
            ${d.scheduleType === "once"
              ? `<input type="datetime-local" data-qc-modal-agent-field="scheduleDatetime" value="${esc(d.scheduleDatetime || "2026-12-05T09:00")}" style="width:186px;flex-shrink:0;" aria-label="指定推送日期时间" />`
              : `<input type="time" data-qc-modal-agent-field="scheduleTime" value="${esc(d.scheduleTime || "20:00")}" style="width:124px;flex-shrink:0;" aria-label="每日推送时间" />`
            }
          ` : ""}
        </div>
      </div>

      ${d.trigger !== "material_only" ? `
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
              <div class="qc-plan-picker-head" style="display:flex;gap:8px;">
                <select style="width:176px;flex-shrink:0;height:32px;border:1px solid #dce1ec;border-radius:7px;padding:0 8px;font-size:12px;color:#334155;background:#ffffff;" data-qc-agent-barcode-filter aria-label="按69码筛选计划">
                  <option value="">全部 69 码（${availableBarcodes.length}）</option>
                  ${availableBarcodes.map(b => `<option value="${esc(b.barcode)}" ${b.barcode === agentPlanBarcodeFilter ? "selected" : ""}>${esc(b.barcode)} · ${esc(b.productName.slice(0, 8))}</option>`).join("")}
                </select>
                <input type="search" style="flex:1;min-width:0;" placeholder="搜索计划名称、69码、商品名或 ID" value="${esc(agentPlanSearchKeyword)}" data-qc-agent-plan-search />
              </div>
              <div class="qc-plan-picker-list" style="max-height:220px;">
                ${filteredPlans.length ? filteredPlans.map(p => {
                  const hasTitle = Boolean(String(p.planTitle || "").trim());
                  const checked = hasTitle && d.boundPlanIds.includes(p.adId);
                  return `
                    <div class="qc-plan-option-wrap ${!hasTitle ? "is-missing-title" : ""}">
                      <label class="qc-plan-option ${checked ? "is-checked" : ""} ${!hasTitle ? "is-disabled" : ""}">
                        <input type="checkbox" data-qc-modal-plan-check="${esc(p.adId)}" ${checked ? "checked" : ""} ${!hasTitle ? "disabled" : ""} />
                        <div class="qc-plan-option-info">
                          <div class="qc-plan-option-title">
                            <span class="qc-tag is-green">${esc(p.status || "投放中")}</span>
                            <span class="qc-tag ${p.mode === "uni" ? "is-purple" : "is-blue"}">${esc(p.modeLabel)}</span>
                            <span>${esc(p.name)}</span>
                          </div>
                          <div class="qc-plan-option-sub">
                            ${p.barcode ? `<span class="qc-mono" style="color:#5b4bff;margin-right:6px;">69码：${esc(p.barcode)}</span>` : ""}
                            ${hasTitle
                              ? `计划标题：${esc(p.planTitle)}`
                              : `<span style="color:#c2410c;font-weight:500;">当前计划未配置标题，请先在下方填写标题后方可选择</span>`
                            }
                          </div>
                        </div>
                      </label>
                      ${!hasTitle ? `
                        <div class="qc-plan-title-fill">
                          <input type="text" maxlength="30" placeholder="请输入计划标题（必填，5-30字）" data-qc-plan-title-input="${esc(p.adId)}" />
                          <button type="button" class="qc-act-btn is-replace" data-qc-save-plan-title="${esc(p.adId)}">确认标题</button>
                        </div>
                      ` : ""}
                    </div>
                  `;
                }).join("") : `<div style="padding:28px;text-align:center;color:#64748b;font-size:12.5px;">该千川账户下暂无匹配的在投计划</div>`}
              </div>
            </div>
          </div>
        </div>

        <div class="qc-agent-checks" style="background:#f8f9fc;border:1px solid #e7eaf2;border-radius:10px;padding:9px 12px;">
          <label class="qc-agent-check">
            <input type="checkbox" data-qc-modal-agent-field="autoCleanZero" ${d.autoCleanZero ? "checked" : ""} />
            <span>计划素材满时自动从计划内移除 0 消耗 / 拒审素材（不删素材库原图，不碰主力老图）</span>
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
    // 优先级：1. 本次提审临时指定的计划与定时 > 2. 所属文件夹默认规则 > 3. 来源 Agent 规则
    let cfg = null;
    let sourceFolderName = record?.materialFolderName || "";
    let isTempOverride = false;
    if (record?.qcRuleOverride && typeof record.qcRuleOverride === "object") {
      if (!record.qcRuleOverride.enabled) return null;
      cfg = record.qcRuleOverride;
      isTempOverride = true;
    }
    if (!cfg && record?.materialFolderId && record.materialFolderId !== "root") {
      const folderCfg = state.agentConfigs[folderConfigKey(record.materialFolderId)];
      if (folderCfg && folderCfg.enabled) {
        cfg = folderCfg;
      }
    }
    if (!cfg) {
      cfg = getAgentConfig(record?.agentName || "电商内容创作 Agent");
    }
    if (!cfg.enabled) return null;
    const plansMap = getAllPlansMap();
    const plans = (cfg.boundPlanIds || []).map(id => plansMap.get(id)).filter(Boolean);
    const barcode = plans[0]?.barcode || inferBarcodeFromAsset(record, record?.kind || "image", 0) || "6941856910281";
    const accIds = cfg.trigger === "material_only"
      ? (cfg.accountIds || [])
      : [...new Set(plans.map(p => p.accountId))];
    const acc = getAccount(accIds[0]);
    return { cfg, acc, accIds, barcode, plans, plan: plans[0] || null, sourceFolderName, isTempOverride };
  }

  function reviewCardHintHtml(record) {
    if (!record || record.publicAssetId) return "";
    const existing = state.assetDeliveries[record.title];
    if (record.status === "approved" && existing?.status === "pushed") {
      return `<div class="qc-review-hint is-done"><span>✓</span><span>已自动推千川：${esc(existing.accountName)} · ${esc(existing.planName)}</span></div>`;
    }
    if (record.status === "approved" && existing?.status === "scheduled") {
      return `<div class="qc-review-hint is-done"><span>⏱</span><span>已加入千川定时推送（${esc(existing.scheduledAt || "")}）：${esc(existing.planName)}</span></div>`;
    }
    if (record.status !== "pending") return "";
    const route = resolveRouteForRecord(record);
    if (!route || !route.acc) return "";
    const prefix = route.isTempOverride
      ? "临时指定 · "
      : (route.sourceFolderName ? `文件夹「${route.sourceFolderName}」· ` : "");
    if (route.cfg.trigger === "material_only") {
      return `<div class="qc-review-hint"><span>⚡</span><span>${esc(prefix)}过审同步至千川素材库：${esc(route.acc.name)}</span></div>`;
    }
    if (!route.plans.length) return "";
    const label = route.plans.length > 1
      ? `${route.plans[0].name} 等 ${route.plans.length} 条计划`
      : route.plans[0].name;
    if (route.cfg.trigger === "scheduled") {
      return `<div class="qc-review-hint"><span>⏱</span><span>${esc(prefix)}过审后 ${esc(formatScheduleLabel(route.cfg))} 定时推千川：${esc(label)}</span></div>`;
    }
    return `<div class="qc-review-hint"><span>⚡</span><span>${esc(prefix)}过审自动推千川：${esc(route.acc.name)} · ${esc(label)}</span></div>`;
  }

  function onReviewApproved(records) {
    if (!Array.isArray(records) || !records.length) return 0;
    let pushedCount = 0;
    let scheduledCount = 0;
    const planNames = new Set();
    let firstScheduleStr = "";
    records.forEach(record => {
      if (!record || record.publicAssetId) return;
      const route = resolveRouteForRecord(record);
      if (!route || !route.acc) return;
      if (route.cfg.trigger !== "material_only" && !route.plan) return;
      const isScheduled = route.cfg.trigger === "scheduled";
      const imageId = isScheduled ? "" : generateQcMaterialId();
      const materialId = generateLocalMaterialId();
      const time = nowText();
      const scheduledAt = isScheduled ? computeScheduledAtText(route.cfg) : "";
      const planName = route.cfg.trigger === "material_only" ? "千川素材库" : route.plan.name;
      const modeLabel = route.cfg.trigger === "material_only"
        ? "仅同步千川素材库"
        : `${route.plan.modeLabel}`;
      state.assetDeliveries[record.title] = {
        status: isScheduled ? "scheduled" : "pushed",
        accountId: route.acc.id,
        accountName: route.acc.name,
        planId: route.plan?.adId || "",
        planName,
        modeLabel: route.plan?.modeLabel || "素材库",
        imageId,
        scheduledAt,
        pushedAt: time,
        reason: ""
      };
      state.logs.unshift({
        id: `qc_log_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        assetName: record.title || "素材",
        mediaType: record.kind === "video" ? "video" : "image",
        materialId,
        barcode: route.barcode,
        thumbUrl: record.image || resolveFallbackThumb(record.title),
        spec: "1080×1080 · 1:1",
        specIssue: false,
        accountName: route.acc.name,
        planName,
        modeLabel,
        imageId,
        triggerLabel: isScheduled ? "定时推送" : "自动推送",
        status: isScheduled ? "scheduled" : "pushed",
        scheduledAt,
        reason: "",
        time
      });
      if (route.plan) route.plan.materialCount = (route.plan.materialCount || 0) + 1;
      planNames.add(planName);
      if (isScheduled) {
        scheduledCount += 1;
        if (!firstScheduleStr) firstScheduleStr = scheduledAt;
      } else {
        pushedCount += 1;
      }
    });
    if (pushedCount || scheduledCount) {
      saveState();
      if (typeof window.renderAssets === "function") window.renderAssets();
      renderReviewLogsPane();
      updateLogsToolbarBtn();
      const firstPlan = [...planNames][0] || "千川计划";
      setTimeout(() => {
        if (scheduledCount && !pushedCount) {
          toast(`已审核通过，${scheduledCount} 个素材已加入千川定时推送（预计 ${firstScheduleStr}）。`);
        } else {
          toast(`已自动推送 ${pushedCount + scheduledCount} 个过审素材至千川「${firstPlan}」`);
        }
      }, 260);
    }
    return pushedCount + scheduledCount;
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
          <div class="qc-modal" style="width:min(1080px,100%);">
            <div class="qc-modal-head">
              <div>
                <h2 id="qcLogsModalTitle">千川投放记录</h2>
                <p>查看素材推送至千川的状态；支持下载原图修改尺寸比例，或直接替换合规素材后一键重推。</p>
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
    if (!document.querySelector("#qcReplaceFileInput")) {
      document.body.insertAdjacentHTML("beforeend", `<input id="qcReplaceFileInput" type="file" accept="image/*,video/*" hidden />`);
    }
    if (!document.querySelector("#qcBatchReviewModal")) {
      document.body.insertAdjacentHTML("beforeend", `
        <div class="qc-modal-mask" id="qcBatchReviewModal" role="dialog" aria-modal="true" aria-labelledby="qcBatchReviewTitle">
          <div class="qc-modal" style="width:min(760px,100%);">
            <div class="qc-modal-head">
              <div>
                <h2 id="qcBatchReviewTitle">推送审核</h2>
                <p id="qcBatchReviewSubtitle"></p>
              </div>
              <button class="qc-modal-close" type="button" data-qc-close-batch-review aria-label="关闭">✕</button>
            </div>
            <div class="qc-modal-body" id="qcBatchReviewBody"></div>
            <div class="qc-modal-foot">
              <span class="qc-foot-hint" id="qcBatchReviewFootHint"></span>
              <div class="qc-foot-actions">
                <button class="btn" type="button" data-qc-close-batch-review>取消</button>
                <button class="btn btn-primary" type="button" id="qcConfirmBatchReviewBtn">确认推送审核</button>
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
  let logsFilterDatePreset = "all";
  let logsFilterStartDate = "";
  let logsFilterEndDate = "";
  let logsSearchKeyword = "";
  let logsPage = 1;
  let logsPageSize = 20;

  function failedLogCount() {
    return state.logs.filter(l => l.status === "failed").length;
  }

  function formatDateYmd(d) {
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function matchLogDateFilter(timeStr) {
    if (logsFilterDatePreset === "all") return true;
    const datePart = String(timeStr || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return true;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = formatDateYmd(today);

    if (logsFilterDatePreset === "today") {
      return datePart === todayStr;
    }
    if (logsFilterDatePreset === "yesterday") {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      return datePart === formatDateYmd(y);
    }
    if (logsFilterDatePreset === "7d" || logsFilterDatePreset === "30d") {
      const days = logsFilterDatePreset === "7d" ? 6 : 29;
      const start = new Date(today);
      start.setDate(start.getDate() - days);
      const startStr = formatDateYmd(start);
      return datePart >= startStr && datePart <= todayStr;
    }
    if (logsFilterDatePreset === "custom") {
      if (logsFilterStartDate && datePart < logsFilterStartDate) return false;
      if (logsFilterEndDate && datePart > logsFilterEndDate) return false;
      return true;
    }
    return true;
  }

  function buildLogsTableHtml() {
    const allCount = state.logs.length;
    const pushedCount = state.logs.filter(l => l.status === "pushed").length;
    const scheduledCount = state.logs.filter(l => l.status === "scheduled").length;
    const failedCount = failedLogCount();
    const kw = logsSearchKeyword.trim().toLowerCase();
    const filtered = state.logs.filter(l => {
      if (logsFilterStatus !== "all" && l.status !== logsFilterStatus) return false;
      if (logsFilterTrigger !== "all" && l.triggerLabel !== logsFilterTrigger) return false;
      if (!matchLogDateFilter(l.time)) return false;
      if (kw && !`${l.assetName} ${l.barcode || ""} ${l.materialId || ""} ${l.imageId || ""} ${l.planName} ${l.accountName}`.toLowerCase().includes(kw)) return false;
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
      <div class="qc-logs-toolbar">
        <div class="qc-logs-pills" role="tablist" aria-label="推送状态快捷筛选">
          <button type="button" class="qc-logs-pill ${logsFilterStatus === "all" ? "is-active" : ""}" data-qc-status-pill="all">
            全部记录 <span class="qc-pill-num">${allCount}</span>
          </button>
          <button type="button" class="qc-logs-pill ${logsFilterStatus === "pushed" ? "is-active" : ""}" data-qc-status-pill="pushed">
            已推千川 <span class="qc-pill-num">${pushedCount}</span>
          </button>
          <button type="button" class="qc-logs-pill ${logsFilterStatus === "scheduled" ? "is-active" : ""}" data-qc-status-pill="scheduled">
            待定时推送 <span class="qc-pill-num">${scheduledCount}</span>
          </button>
          <button type="button" class="qc-logs-pill is-danger ${logsFilterStatus === "failed" ? "is-active" : ""}" data-qc-status-pill="failed">
            异常待处理 <span class="qc-pill-num">${failedCount}</span>
          </button>
        </div>

        <div class="qc-logs-controls">
          <div class="qc-logs-search-box">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            <input type="search" placeholder="搜索素材名称、69码、素材ID 或计划" value="${esc(logsSearchKeyword)}" data-qc-logs-search autocomplete="off" />
          </div>
          <select class="qc-logs-select" data-qc-logs-date-preset aria-label="推送时间筛选">
            <option value="all" ${logsFilterDatePreset === "all" ? "selected" : ""}>全部时间</option>
            <option value="today" ${logsFilterDatePreset === "today" ? "selected" : ""}>今天</option>
            <option value="yesterday" ${logsFilterDatePreset === "yesterday" ? "selected" : ""}>昨天</option>
            <option value="7d" ${logsFilterDatePreset === "7d" ? "selected" : ""}>近 7 天</option>
            <option value="30d" ${logsFilterDatePreset === "30d" ? "selected" : ""}>近 30 天</option>
            <option value="custom" ${logsFilterDatePreset === "custom" ? "selected" : ""}>自定义日期</option>
          </select>
          ${logsFilterDatePreset === "custom" ? `
            <div class="qc-date-range-group">
              <input type="date" value="${esc(logsFilterStartDate)}" data-qc-logs-date-start aria-label="开始日期" />
              <span>至</span>
              <input type="date" value="${esc(logsFilterEndDate)}" data-qc-logs-date-end aria-label="结束日期" />
            </div>
          ` : ""}
          <select class="qc-logs-select" data-qc-logs-trigger-select aria-label="推送方式筛选">
            <option value="all" ${logsFilterTrigger === "all" ? "selected" : ""}>全部推送方式</option>
            <option value="自动推送" ${logsFilterTrigger === "自动推送" ? "selected" : ""}>自动推送</option>
            <option value="定时推送" ${logsFilterTrigger === "定时推送" ? "selected" : ""}>定时推送</option>
            <option value="手动推送" ${logsFilterTrigger === "手动推送" ? "selected" : ""}>手动推送</option>
          </select>
        </div>
      </div>

      <div class="qc-logs-panel">
        <div class="qc-table-wrap">
          <table class="qc-logs-table">
            <thead>
              <tr>
                <th>素材</th>
                <th>69码 / 素材ID</th>
                <th>投放计划</th>
                <th>推送状态</th>
                <th>推送时间</th>
                <th style="text-align:right;padding-right:20px;">操作</th>
              </tr>
            </thead>
            <tbody>
              ${pageRows.length ? pageRows.map(log => {
                const thumb = log.thumbUrl || resolveFallbackThumb(log.assetName);
                const isVideo = log.mediaType === "video";
                const barcode = log.barcode || "6941856910281";
                const matId = log.imageId || log.materialId || "MAT_261203_001";
                const specText = log.spec || "1024×1024 · 1:1";
                const specClass = log.specIssue ? "is-bad" : (log.replaced ? "is-fixed" : "");
                const isFailed = log.status === "failed";
                const isScheduled = log.status === "scheduled";

                return `
                  <tr class="${isFailed ? "is-failed-row" : ""}">
                    <td>
                      <div class="qc-asset-cell">
                        <div class="qc-asset-thumb-wrap" title="${isVideo ? "视频素材" : "点击查看大图"}">
                          ${isVideo
                            ? `<video src="${esc(thumb)}" muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover;display:block;"></video><span class="qc-video-badge">▶ 视频</span>`
                            : `<img data-image-preview src="${esc(thumb)}" alt="${esc(log.assetName)}" /><span class="qc-thumb-zoom">查看</span>`
                          }
                          ${log.replaced ? `<span class="qc-replaced-flag">已替换</span>` : ""}
                        </div>
                        <div class="qc-asset-meta">
                          <span class="qc-asset-title" title="${esc(log.assetName)}">${esc(log.assetName)}</span>
                          <span class="qc-spec-chip ${specClass}">${esc(specText)}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div class="qc-codes-cell">
                        <div class="qc-code-row" data-qc-copy="${esc(barcode)}" data-qc-copy-label="69码" title="点击复制 69 码">
                          <span class="qc-code-label">69码</span>
                          <span class="qc-code-val">${esc(barcode)}</span>
                        </div>
                        <div class="qc-code-row is-mat" data-qc-copy="${esc(matId)}" data-qc-copy-label="素材ID" title="点击复制素材 ID">
                          <span class="qc-code-label">素材ID</span>
                          <span class="qc-code-val">${esc(matId)}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div class="qc-plan-cell">
                        <strong>${esc(log.planName)}</strong>
                        <div class="qc-plan-account-line">
                          <span>${esc(log.accountName)}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div class="qc-status-cell">
                        ${isFailed
                          ? `<div class="qc-status-head">
                               <span class="qc-status-dot-badge is-failed">推送失败</span>
                             </div>
                             <div class="qc-error-box ${log.replaced ? "is-ready" : ""}">
                               ${log.replaced
                                 ? `已替换新素材，点击右侧「重推」即可重新提交`
                                 : esc(log.reason)}
                             </div>`
                          : isScheduled
                            ? `<div class="qc-status-head">
                                 <span class="qc-status-dot-badge is-scheduled">待定时推送</span>
                               </div>
                               <div class="qc-scheduled-sub">预计 ${esc(log.scheduledAt || "20:00")} 自动推送</div>`
                            : `<div class="qc-status-head">
                                 <span class="qc-status-dot-badge is-pushed">已推送</span>
                               </div>`
                        }
                      </div>
                    </td>
                    <td>
                      <div class="qc-time-cell">
                        <span class="qc-time-str">${esc(log.time)}</span>
                        <span class="qc-tag ${isScheduled ? "is-blue" : "is-purple"}">${esc(log.triggerLabel)}</span>
                      </div>
                    </td>
                    <td style="text-align:right;padding-right:20px;">
                      <div class="qc-row-actions">
                        <button class="qc-act-btn" type="button" data-qc-download-log="${esc(log.id)}" title="下载素材到本地">⇩ 下载</button>
                        <button class="qc-act-btn is-replace" type="button" data-qc-replace-log="${esc(log.id)}" title="直接选择本地图片或视频替换">⇄ 替换</button>
                        ${isFailed ? `<button class="qc-act-btn is-retry" type="button" data-qc-retry-log="${esc(log.id)}" title="重新推送到千川">↻ 重推</button>` : ""}
                        ${isScheduled ? `<button class="qc-act-btn is-retry" type="button" data-qc-push-now-log="${esc(log.id)}" title="不等定时，立即推送到千川">立即推送</button>` : ""}
                      </div>
                    </td>
                  </tr>
                `;
              }).join("") : `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:42px 16px;">暂无符合条件的推送记录</td></tr>`}
            </tbody>
          </table>
        </div>

        <div class="agent-pagination" style="padding:12px 18px;border-top:1px solid #eef0f6;margin-top:0;">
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

  function downloadLogAsset(logId) {
    const log = state.logs.find(l => l.id === logId);
    if (!log) return;
    const url = log.thumbUrl || resolveFallbackThumb(log.assetName);
    const ext = log.mediaType === "video" ? "mp4" : "png";
    const safeName = `${(log.assetName || "千川素材").replace(/[\\/:*?"<>|]/g, "_")}_${log.barcode || "asset"}.${ext}`;
    const link = document.createElement("a");
    link.href = url;
    link.download = safeName;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast(`已开始下载「${log.assetName}」`);
  }

  function triggerDirectReplace(logId) {
    const log = state.logs.find(l => l.id === logId);
    if (!log) return;
    ensureModals();
    pendingReplaceLogId = logId;
    const fileInput = document.querySelector("#qcReplaceFileInput");
    if (fileInput) {
      fileInput.value = "";
      fileInput.click();
    }
  }

  function finishDirectReplace(log, url, mediaType, specText) {
    log.thumbUrl = url;
    log.mediaType = mediaType;
    log.spec = specText;
    log.specIssue = false;
    log.replaced = true;

    if (typeof window.getAssetItem === "function") {
      for (let i = 0; i < 40; i++) {
        const it = window.getAssetItem(mediaType === "video" ? "video" : "image", i);
        if (!it) break;
        if (it.name === log.assetName) {
          it.previewUrl = url;
          it.size = specText;
        }
      }
    }

    saveState();
    renderReviewLogsPane();
    renderLogsModalBody();
    if (typeof window.renderAssets === "function") window.renderAssets();
    toast(`已替换为新${mediaType === "video" ? "视频" : "图片"}（${specText}），可点击「重推」重新提交`);
  }

  function handleDirectReplaceFile(file) {
    if (!file || !pendingReplaceLogId) return;
    const log = state.logs.find(l => l.id === pendingReplaceLogId);
    pendingReplaceLogId = "";
    if (!log) return;

    const isVideo = file.type.startsWith("video/");
    if (isVideo) {
      const objUrl = URL.createObjectURL(file);
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        const w = video.videoWidth || 1080;
        const h = video.videoHeight || 1920;
        const dur = Math.max(1, Math.round(video.duration || 0));
        const ratio = detectRatioLabel(w, h);
        const specText = dur ? `${w}×${h} · ${ratio} · ${dur}s` : `${w}×${h} · ${ratio}`;
        finishDirectReplace(log, objUrl, "video", specText);
      };
      video.onerror = () => {
        finishDirectReplace(log, objUrl, "video", "视频素材");
      };
      video.src = objUrl;
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width || 1080;
        const h = img.naturalHeight || img.height || 1080;
        const ratio = detectRatioLabel(w, h);
        finishDirectReplace(log, dataUrl, "image", `${w}×${h} · ${ratio}`);
      };
      img.onerror = () => {
        finishDirectReplace(log, dataUrl, "image", "新替换图片");
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  function savePlanTitle(adId, rawTitle) {
    const title = String(rawTitle || "").trim();
    if (title.length < 5) {
      toast("计划标题至少需要输入 5 个字。");
      return;
    }
    let updated = false;
    state.erpMappings.forEach(m => {
      (m.plans || []).forEach(p => {
        if (p.adId === adId) {
          p.planTitle = title;
          updated = true;
        }
      });
    });
    if (updated) {
      if (agentModalDraft) {
        const set = new Set(agentModalDraft.boundPlanIds || []);
        set.add(adId);
        agentModalDraft.boundPlanIds = [...set];
      }
      if (batchReviewState?.draft) {
        const set = new Set(batchReviewState.draft.boundPlanIds || []);
        set.add(adId);
        batchReviewState.draft.boundPlanIds = [...set];
      }
      saveState();
      renderAgentConfigModalBody();
      renderBatchReviewModalBody();
      toast("已补充计划标题，并已自动选中该计划。");
    }
  }

  let batchReviewState = null;

  function buildQuickDatetime(daysOffset, hourStr) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${hourStr}`;
  }

  function openBatchReviewModal({ entries, reviewerName, folderId, folderName, onConfirm }) {
    ensureModals();
    const imgCount = (entries || []).filter(e => e.kind === "image").length;
    const vidCount = (entries || []).filter(e => e.kind === "video").length;
    const parts = [];
    if (imgCount) parts.push(`${imgCount} 张图片`);
    if (vidCount) parts.push(`${vidCount} 个视频`);

    const folderCfg = folderId && folderId !== "root" ? state.agentConfigs[folderConfigKey(folderId)] : null;
    const inherited = Boolean(folderCfg && folderCfg.enabled);
    const folderExplicitlyOff = Boolean(folderCfg && !folderCfg.enabled);
    const defaultAccId = state.accounts[0]?.id || "";
    const defaultPlans = getAllPlansForAccount(defaultAccId).filter(p => String(p.planTitle || "").trim());

    const draft = inherited
      ? {
          enabled: true,
          trigger: folderCfg.trigger === "material_only" ? "on_approve" : (folderCfg.trigger || "on_approve"),
          scheduleType: "once",
          scheduleDatetime: folderCfg.trigger === "scheduled" && folderCfg.scheduleType === "once"
            ? (folderCfg.scheduleDatetime || buildQuickDatetime(0, "20:00"))
            : buildQuickDatetime(0, folderCfg.scheduleTime || "20:00"),
          accountIds: [...(folderCfg.accountIds || [])],
          boundPlanIds: [...(folderCfg.boundPlanIds || [])]
        }
      : {
          enabled: !folderExplicitlyOff,
          trigger: "scheduled",
          scheduleType: "once",
          scheduleDatetime: buildQuickDatetime(0, "20:00"),
          accountIds: defaultAccId ? [defaultAccId] : [],
          boundPlanIds: defaultPlans[0] ? [defaultPlans[0].adId] : []
        };

    const firstAcc = draft.accountIds[0] || defaultAccId;
    batchReviewState = {
      entries: entries || [],
      reviewerName: reviewerName || "审核主管",
      folderId: folderId || "root",
      folderName: folderName || "",
      inherited,
      activeAccountId: state.accounts.some(a => a.id === firstAcc) ? firstAcc : defaultAccId,
      searchKeyword: "",
      barcodeFilter: "",
      draft,
      onConfirm
    };

    const sub = document.querySelector("#qcBatchReviewSubtitle");
    if (sub) {
      sub.textContent = `已选 ${entries.length} 个素材（${parts.join(" · ") || `${entries.length} 个`}） · 审核人：${batchReviewState.reviewerName}`;
    }
    renderBatchReviewModalBody();
    document.querySelector("#qcBatchReviewModal")?.classList.add("show");
  }

  function renderBatchReviewModalBody() {
    const body = document.querySelector("#qcBatchReviewBody");
    const footHint = document.querySelector("#qcBatchReviewFootHint");
    if (!body || !batchReviewState) return;
    const st = batchReviewState;
    const d = st.draft;
    const plansMap = getAllPlansMap();
    d.boundPlanIds = (d.boundPlanIds || []).filter(id => plansMap.has(id));

    if (!state.accounts.some(a => a.id === st.activeAccountId)) {
      st.activeAccountId = state.accounts[0]?.id || "";
    }
    const activeAcc = getAccount(st.activeAccountId);
    const activePlans = getAllPlansForAccount(st.activeAccountId);

    const availableBarcodes = [];
    const seenBarcodes = new Set();
    activePlans.forEach(p => {
      if (p.barcode && !seenBarcodes.has(p.barcode)) {
        seenBarcodes.add(p.barcode);
        availableBarcodes.push({ barcode: p.barcode, productName: p.productName || "" });
      }
    });
    if (st.barcodeFilter && !seenBarcodes.has(st.barcodeFilter)) st.barcodeFilter = "";

    const kw = st.searchKeyword.trim().toLowerCase();
    const filteredPlans = activePlans.filter(p => {
      if (st.barcodeFilter && p.barcode !== st.barcodeFilter) return false;
      if (kw && !`${p.name} ${p.barcode || ""} ${p.productName} ${p.adId}`.toLowerCase().includes(kw)) return false;
      return true;
    });

    const planCountByAcc = {};
    d.boundPlanIds.forEach(pid => {
      const p = plansMap.get(pid);
      if (p) planCountByAcc[p.accountId] = (planCountByAcc[p.accountId] || 0) + 1;
    });

    const today20 = buildQuickDatetime(0, "20:00");
    const tomorrow09 = buildQuickDatetime(1, "09:00");

    if (footHint) {
      footHint.textContent = d.enabled
        ? `仅对本次提交的 ${st.entries.length} 个素材生效，不影响文件夹原规则（已选 ${d.boundPlanIds.length} 条计划）`
        : `本次仅提交内部审核，过审后不自动推送千川`;
    }

    body.innerHTML = `
      <div class="qc-batch-toggle-bar">
        <div class="qc-batch-toggle-copy">
          <strong>过审后推送千川</strong>
          <span>${st.inherited ? `已继承文件夹「${esc(st.folderName)}」规则，本次可临时修改` : "可为本次勾选的素材临时指定投放计划与定时时间"}</span>
        </div>
        <label class="qc-switch">
          <input type="checkbox" data-qc-br-field="enabled" ${d.enabled ? "checked" : ""} />
          <span class="qc-switch-slider"></span>
        </label>
      </div>

      ${d.enabled ? `
        <div class="qc-batch-timing-box">
          <div class="qc-batch-timing-row">
            <span class="qc-batch-timing-label">推送时机</span>
            <div class="qc-batch-seg-group">
              <button type="button" class="qc-batch-seg ${d.trigger === "on_approve" ? "is-active" : ""}" data-qc-br-trigger="on_approve">过审立即推送</button>
              <button type="button" class="qc-batch-seg ${d.trigger === "scheduled" ? "is-active" : ""}" data-qc-br-trigger="scheduled">定时推送</button>
            </div>
          </div>

          ${d.trigger === "scheduled" ? `
            <div class="qc-batch-timing-row" style="margin-top:10px;">
              <span class="qc-batch-timing-label">推送时间</span>
              <div class="qc-batch-time-picks">
                <button type="button" class="qc-time-chip ${d.scheduleDatetime === today20 ? "is-active" : ""}" data-qc-br-quick-time="${today20}">今天 20:00</button>
                <button type="button" class="qc-time-chip ${d.scheduleDatetime === tomorrow09 ? "is-active" : ""}" data-qc-br-quick-time="${tomorrow09}">明天 09:00</button>
                <input type="datetime-local" class="qc-batch-datetime-input" data-qc-br-field="scheduleDatetime" value="${esc(d.scheduleDatetime || today20)}" aria-label="自定义定时推送时间" />
              </div>
            </div>
          ` : ""}
        </div>

        <div class="qc-form-item">
          <label>选择千川账户与目标投放计划（支持跨账户多选）</label>
          <div class="qc-cascade-box">
            <div class="qc-cascade-left">
              <div class="qc-cascade-col-head"><span>千川账户（${state.accounts.length}）</span></div>
              <div class="qc-acc-list">
                ${state.accounts.map(acc => {
                  const cnt = planCountByAcc[acc.id] || 0;
                  const active = acc.id === st.activeAccountId;
                  return `
                    <button type="button" class="qc-acc-item ${active ? "is-active" : ""}" data-qc-br-select-acc="${esc(acc.id)}">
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
                  <button type="button" class="link-btn" style="font-size:12px;color:#5b4bff;" data-qc-br-select-all>全选</button>
                  <button type="button" class="link-btn" style="font-size:12px;color:#64748b;" data-qc-br-clear-all>清空</button>
                </div>
              </div>
              <div class="qc-plan-picker-head" style="display:flex;gap:8px;">
                <select style="width:170px;flex-shrink:0;height:32px;border:1px solid #dce1ec;border-radius:7px;padding:0 8px;font-size:12px;color:#334155;background:#ffffff;" data-qc-br-barcode-filter aria-label="按69码筛选计划">
                  <option value="">全部 69 码（${availableBarcodes.length}）</option>
                  ${availableBarcodes.map(b => `<option value="${esc(b.barcode)}" ${b.barcode === st.barcodeFilter ? "selected" : ""}>${esc(b.barcode)} · ${esc(b.productName.slice(0, 8))}</option>`).join("")}
                </select>
                <input type="search" style="flex:1;min-width:0;" placeholder="搜索计划名称、69码、商品名或 ID" value="${esc(st.searchKeyword)}" data-qc-br-plan-search />
              </div>
              <div class="qc-plan-picker-list" style="max-height:205px;">
                ${filteredPlans.length ? filteredPlans.map(p => {
                  const hasTitle = Boolean(String(p.planTitle || "").trim());
                  const checked = hasTitle && d.boundPlanIds.includes(p.adId);
                  return `
                    <div class="qc-plan-option-wrap ${!hasTitle ? "is-missing-title" : ""}">
                      <label class="qc-plan-option ${checked ? "is-checked" : ""} ${!hasTitle ? "is-disabled" : ""}">
                        <input type="checkbox" data-qc-br-plan-check="${esc(p.adId)}" ${checked ? "checked" : ""} ${!hasTitle ? "disabled" : ""} />
                        <div class="qc-plan-option-info">
                          <div class="qc-plan-option-title">
                            <span class="qc-tag is-green">${esc(p.status || "投放中")}</span>
                            <span class="qc-tag ${p.mode === "uni" ? "is-purple" : "is-blue"}">${esc(p.modeLabel)}</span>
                            <span>${esc(p.name)}</span>
                          </div>
                          <div class="qc-plan-option-sub">
                            ${p.barcode ? `<span class="qc-mono" style="color:#5b4bff;margin-right:6px;">69码：${esc(p.barcode)}</span>` : ""}
                            ${hasTitle
                              ? `计划标题：${esc(p.planTitle)}`
                              : `<span style="color:#c2410c;font-weight:500;">当前计划未配置标题，请先填写标题后方可选择</span>`
                            }
                          </div>
                        </div>
                      </label>
                      ${!hasTitle ? `
                        <div class="qc-plan-title-fill">
                          <input type="text" maxlength="30" placeholder="请输入计划标题（必填，5-30字）" data-qc-plan-title-input="${esc(p.adId)}" />
                          <button type="button" class="qc-act-btn is-replace" data-qc-save-plan-title="${esc(p.adId)}">确认标题</button>
                        </div>
                      ` : ""}
                    </div>
                  `;
                }).join("") : `<div style="padding:26px;text-align:center;color:#64748b;font-size:12.5px;">该千川账户下暂无匹配的在投计划</div>`}
              </div>
            </div>
          </div>
        </div>
      ` : ""}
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
            const thumb = entry.item?.previewUrl || entry.item?.coverUrl || resolveFallbackThumb(entry.item?.name);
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
      const imageId = generateQcMaterialId();
      const materialId = generateLocalMaterialId();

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
        materialId,
        barcode: entry.selectedBarcode,
        thumbUrl: entry.item?.previewUrl || entry.item?.coverUrl || resolveFallbackThumb(entry.item?.name),
        spec: entry.item?.size?.includes("×") ? `${entry.item.size} · 1:1` : "1024 × 1024 · 1:1",
        requiredSpec: "1:1 · ≥800×800",
        targetWidth: 1024,
        targetHeight: 1024,
        targetRatio: "1:1",
        specIssue: false,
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

    const copyEl = event.target.closest("[data-qc-copy]");
    if (copyEl) {
      const val = copyEl.dataset.qcCopy || "";
      const label = copyEl.dataset.qcCopyLabel || "内容";
      if (val && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(val).catch(() => {});
      }
      toast(`已复制${label}：${val}`);
      return;
    }

    const downloadLogBtn = event.target.closest("[data-qc-download-log]");
    if (downloadLogBtn) {
      downloadLogAsset(downloadLogBtn.dataset.qcDownloadLog);
      return;
    }

    const replaceLogBtn = event.target.closest("[data-qc-replace-log]");
    if (replaceLogBtn) {
      triggerDirectReplace(replaceLogBtn.dataset.qcReplaceLog);
      return;
    }

    const saveTitleBtn = event.target.closest("[data-qc-save-plan-title]");
    if (saveTitleBtn) {
      const adId = saveTitleBtn.dataset.qcSavePlanTitle;
      const input = document.querySelector(`[data-qc-plan-title-input="${CSS.escape(adId)}"]`);
      savePlanTitle(adId, input?.value || "");
      return;
    }

    const statusPill = event.target.closest("[data-qc-status-pill]");
    if (statusPill) {
      logsFilterStatus = statusPill.dataset.qcStatusPill || "all";
      logsPage = 1;
      renderReviewLogsPane();
      renderLogsModalBody();
      return;
    }

    const retryBtn = event.target.closest("[data-qc-retry-log]");
    if (retryBtn) {
      const log = state.logs.find(l => l.id === retryBtn.dataset.qcRetryLog);
      if (log) {
        if (log.specIssue) {
          toast("当前素材比例或清晰度不符合要求，请先点击「替换」上传新图片或视频后再重推。");
          return;
        }
        log.status = "pushed";
        log.reason = "";
        log.imageId = generateQcMaterialId();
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
        toast(`「${log.assetName}」已重新推送成功！`);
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

    const pushNowBtn = event.target.closest("[data-qc-push-now-log]");
    if (pushNowBtn) {
      const log = state.logs.find(l => l.id === pushNowBtn.dataset.qcPushNowLog);
      if (log) {
        log.status = "pushed";
        log.scheduledAt = "";
        log.imageId = generateQcMaterialId();
        log.time = nowText();
        if (state.assetDeliveries[log.assetName]) {
          state.assetDeliveries[log.assetName].status = "pushed";
          state.assetDeliveries[log.assetName].scheduledAt = "";
          state.assetDeliveries[log.assetName].imageId = log.imageId;
          state.assetDeliveries[log.assetName].pushedAt = log.time;
        }
        saveState();
        renderReviewLogsPane();
        renderLogsModalBody();
        if (typeof window.renderAssets === "function") window.renderAssets();
        toast(`「${log.assetName}」已立即推送至千川！`);
      }
      return;
    }

    const folderCfgBtn = event.target.closest("[data-qc-folder-config]");
    if (folderCfgBtn) {
      event.stopPropagation();
      openFolderConfigModal(folderCfgBtn.dataset.qcFolderConfig, folderCfgBtn.dataset.qcFolderName || "");
      return;
    }

    const openAgentModalBtn = event.target.closest("[data-qc-open-agent-modal]");
    if (openAgentModalBtn) {
      openAgentConfigModal(openAgentModalBtn.dataset.qcAgentKey || "", openAgentModalBtn.dataset.qcModalTitle || "");
      return;
    }

    if (event.target.closest("[data-qc-close-agent-modal]") || event.target === document.querySelector("#qcAgentConfigModal")) {
      document.querySelector("#qcAgentConfigModal")?.classList.remove("show");
      return;
    }

    if (event.target.closest("#qcSaveAgentConfigBtn")) {
      if (agentModalDraft) {
        if (agentModalDraft.trigger !== "material_only" && (!agentModalDraft.boundPlanIds || !agentModalDraft.boundPlanIds.length)) {
          toast("请至少勾选 1 条目标投放计划。");
          return;
        }
        if (agentModalDraft.trigger === "material_only" && (!agentModalDraft.accountIds || !agentModalDraft.accountIds.length)) {
          toast("请至少勾选 1 个千川账户。");
          return;
        }
        const key = agentModalTargetKey || getCurrentAgentName();
        const plansMap = getAllPlansMap();
        const derivedAccIds = agentModalDraft.trigger === "material_only"
          ? agentModalDraft.accountIds
          : [...new Set((agentModalDraft.boundPlanIds || []).map(id => plansMap.get(id)?.accountId).filter(Boolean))];
        state.agentConfigs[key] = {
          ...getAgentConfig(key),
          trigger: agentModalDraft.trigger,
          scheduleType: agentModalDraft.scheduleType || "daily",
          scheduleTime: agentModalDraft.scheduleTime || "20:00",
          scheduleDatetime: agentModalDraft.scheduleDatetime || "2026-12-05T09:00",
          accountIds: derivedAccIds,
          boundPlanIds: agentModalDraft.boundPlanIds || [],
          autoCleanZero: Boolean(agentModalDraft.autoCleanZero)
        };
        saveState();
        syncAgentPanel();
        if (typeof window.renderAssets === "function") window.renderAssets();
        if (typeof window.renderReviewCenter === "function") window.renderReviewCenter();
        toast(key.startsWith("folder:") ? "已保存该文件夹的千川投放规则。" : "已保存该 Agent 的千川自动投放规则。");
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
      let skipped = 0;
      accountPlans.forEach(p => {
        if (String(p.planTitle || "").trim()) set.add(p.adId);
        else skipped += 1;
      });
      agentModalDraft.boundPlanIds = [...set];
      renderAgentConfigModalBody();
      if (skipped) toast(`已全选可用计划；有 ${skipped} 条计划缺少标题，请先填写标题后再选。`);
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

    if (event.target.closest("[data-qc-close-batch-review]") || event.target === document.querySelector("#qcBatchReviewModal")) {
      document.querySelector("#qcBatchReviewModal")?.classList.remove("show");
      batchReviewState = null;
      return;
    }

    const brTriggerBtn = event.target.closest("[data-qc-br-trigger]");
    if (brTriggerBtn && batchReviewState) {
      batchReviewState.draft.trigger = brTriggerBtn.dataset.qcBrTrigger;
      renderBatchReviewModalBody();
      return;
    }

    const brQuickTimeBtn = event.target.closest("[data-qc-br-quick-time]");
    if (brQuickTimeBtn && batchReviewState) {
      batchReviewState.draft.scheduleDatetime = brQuickTimeBtn.dataset.qcBrQuickTime;
      renderBatchReviewModalBody();
      return;
    }

    const brAccBtn = event.target.closest("[data-qc-br-select-acc]");
    if (brAccBtn && batchReviewState) {
      batchReviewState.activeAccountId = brAccBtn.dataset.qcBrSelectAcc;
      batchReviewState.searchKeyword = "";
      batchReviewState.barcodeFilter = "";
      renderBatchReviewModalBody();
      return;
    }

    if (event.target.closest("[data-qc-br-select-all]") && batchReviewState) {
      const accountPlans = getAllPlansForAccount(batchReviewState.activeAccountId);
      const set = new Set(batchReviewState.draft.boundPlanIds || []);
      let skipped = 0;
      accountPlans.forEach(p => {
        if (String(p.planTitle || "").trim()) set.add(p.adId);
        else skipped += 1;
      });
      batchReviewState.draft.boundPlanIds = [...set];
      renderBatchReviewModalBody();
      if (skipped) toast(`已全选可用计划；有 ${skipped} 条计划缺少标题，请先填写标题后再选。`);
      return;
    }

    if (event.target.closest("[data-qc-br-clear-all]") && batchReviewState) {
      const accPlanIds = new Set(getAllPlansForAccount(batchReviewState.activeAccountId).map(p => p.adId));
      batchReviewState.draft.boundPlanIds = (batchReviewState.draft.boundPlanIds || []).filter(id => !accPlanIds.has(id));
      renderBatchReviewModalBody();
      return;
    }

    if (event.target.closest("#qcConfirmBatchReviewBtn") && batchReviewState) {
      const d = batchReviewState.draft;
      if (d.enabled && (!d.boundPlanIds || !d.boundPlanIds.length)) {
        toast("请至少勾选 1 条目标投放计划，或关闭「过审后推送千川」。");
        return;
      }
      const plansMap = getAllPlansMap();
      const derivedAccIds = [...new Set((d.boundPlanIds || []).map(id => plansMap.get(id)?.accountId).filter(Boolean))];
      const overridePayload = {
        enabled: Boolean(d.enabled),
        trigger: d.trigger || "on_approve",
        scheduleType: "once",
        scheduleDatetime: d.scheduleDatetime || buildQuickDatetime(0, "20:00"),
        scheduledAt: (d.scheduleDatetime || buildQuickDatetime(0, "20:00")).replace("T", " "),
        accountIds: derivedAccIds,
        boundPlanIds: [...(d.boundPlanIds || [])]
      };
      const cb = batchReviewState.onConfirm;
      document.querySelector("#qcBatchReviewModal")?.classList.remove("show");
      batchReviewState = null;
      if (typeof cb === "function") cb(overridePayload);
      return;
    }
  });

  document.addEventListener("change", event => {
    const agentField = event.target.closest("[data-qc-agent-field]");
    if (agentField) {
      const key = agentField.dataset.qcAgentField;
      const targetAgentKey = agentField.dataset.qcAgentKey || agentField.closest("[data-qc-agent-key]")?.dataset.qcAgentKey || getCurrentAgentName();
      const cfg = getAgentConfig(targetAgentKey);
      cfg[key] = agentField.type === "checkbox" ? agentField.checked : agentField.value;
      saveState();
      syncAgentPanel();
      if (typeof window.renderAssets === "function") window.renderAssets();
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

    const brField = event.target.closest("[data-qc-br-field]");
    if (brField && batchReviewState) {
      const key = brField.dataset.qcBrField;
      batchReviewState.draft[key] = brField.type === "checkbox" ? brField.checked : brField.value;
      renderBatchReviewModalBody();
      return;
    }

    const brPlanCheck = event.target.closest("[data-qc-br-plan-check]");
    if (brPlanCheck && batchReviewState) {
      const adId = brPlanCheck.dataset.qcBrPlanCheck;
      const set = new Set(batchReviewState.draft.boundPlanIds || []);
      if (brPlanCheck.checked) set.add(adId);
      else set.delete(adId);
      batchReviewState.draft.boundPlanIds = [...set];
      renderBatchReviewModalBody();
      return;
    }

    if (event.target.matches("[data-qc-br-barcode-filter]") && batchReviewState) {
      batchReviewState.barcodeFilter = event.target.value;
      renderBatchReviewModalBody();
      return;
    }

    if (event.target.matches("[data-qc-agent-barcode-filter]")) {
      agentPlanBarcodeFilter = event.target.value;
      renderAgentConfigModalBody();
      return;
    }

    if (event.target.matches("#qcReplaceFileInput")) {
      const file = event.target.files?.[0];
      if (file) handleDirectReplaceFile(file);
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
      renderLogsModalBody();
      return;
    }

    if (event.target.matches("[data-qc-logs-date-preset]")) {
      logsFilterDatePreset = event.target.value;
      logsPage = 1;
      renderReviewLogsPane();
      renderLogsModalBody();
      return;
    }

    if (event.target.matches("[data-qc-logs-date-start]")) {
      logsFilterStartDate = event.target.value;
      logsPage = 1;
      renderReviewLogsPane();
      renderLogsModalBody();
      return;
    }

    if (event.target.matches("[data-qc-logs-date-end]")) {
      logsFilterEndDate = event.target.value;
      logsPage = 1;
      renderReviewLogsPane();
      renderLogsModalBody();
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
    if (event.target.matches("[data-qc-br-plan-search]") && batchReviewState) {
      batchReviewState.searchKeyword = event.target.value;
      renderBatchReviewModalBody();
      const input = document.querySelector("[data-qc-br-plan-search]");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
      return;
    }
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

  document.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.target.matches("[data-qc-plan-title-input]")) {
      event.preventDefault();
      const adId = event.target.dataset.qcPlanTitleInput;
      savePlanTitle(adId, event.target.value);
    }
  });

  window.QianchuanAutoDelivery = {
    renderAuthView,
    syncAgentPanel,
    folderBadgeHtml,
    folderToolbarHtml,
    openFolderConfigModal,
    openBatchReviewModal,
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
