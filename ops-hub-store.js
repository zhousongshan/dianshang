/* 抖音电商「运营中台」状态管理与纯函数业务规则引擎（支持浏览器 & Node 单元测试） */
(function (root, factory) {
  const seed =
    typeof module !== 'undefined' && module.exports
      ? require('./ops-hub-seed.js')
      : root.OpsHubSeed;
  const api = factory(seed);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.OpsHubStore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Seed) {
  'use strict';

  const STORAGE_KEY = 'chaoren-ops-hub-v1';

  /* ---------- 基础安全与格式工具 ---------- */
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeUrl(url) {
    if (typeof url !== 'string') return false;
    try {
      const parsed = new URL(url.trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function round(num, digits = 2) {
    const n = Number(num);
    if (!Number.isFinite(n)) return 0;
    const factor = Math.pow(10, digits);
    return Math.round(n * factor) / factor;
  }

  function formatMoney(num) {
    const n = Number(num) || 0;
    if (Math.abs(n) >= 10000) {
      return '¥' + round(n / 10000, 2).toFixed(2) + 'w';
    }
    return '¥' + Math.round(n).toLocaleString('zh-CN');
  }

  function nowStamp() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `今日 ${hh}:${mm}`;
  }

  function todayCompact() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  }

  /* ---------- 数据中心：费比与亏损计算纯函数 ---------- */
  function getProductRangeMetrics(product, range) {
    if (!product) return { gmv: 0, spend: 0 };
    if (range === 'yesterday') {
      return { gmv: Number(product.gmvYesterday) || 0, spend: Number(product.adSpendYesterday) || 0 };
    }
    if (range === '7d') {
      return { gmv: Number(product.gmv7d) || 0, spend: Number(product.adSpend7d) || 0 };
    }
    return { gmv: Number(product.gmvToday) || 0, spend: Number(product.adSpendToday) || 0 };
  }

  function calcFeeRatio(spend, gmv) {
    const s = Number(spend) || 0;
    const g = Number(gmv) || 0;
    if (g <= 0) return s > 0 ? 100 : 0;
    return round((s / g) * 100, 1);
  }

  function evaluateFeeStatus(actualRatio, targetRatio) {
    const actual = Number(actualRatio) || 0;
    const target = Number(targetRatio) || 25;
    if (actual > target) return 'over';
    if (actual >= target * 0.9) return 'warn';
    return 'ok';
  }

  function calcRoi(gmv, spend) {
    const s = Number(spend) || 0;
    const g = Number(gmv) || 0;
    if (s <= 0) return 0;
    return round(g / s, 2);
  }

  function evaluateLosingPlans(plans, rule) {
    const minSpend = Math.max(0, Number(rule?.minSpend ?? 500));
    const roiBuffer = Math.max(0.5, Number(rule?.roiBuffer ?? 1.0));
    return (Array.isArray(plans) ? plans : [])
      .map((plan) => {
        const spend = Number(plan.spend) || 0;
        const gmv = Number(plan.gmv) || 0;
        const roi = calcRoi(gmv, spend);
        const thresholdRoi = round((Number(plan.breakevenRoi) || 2.0) * roiBuffer, 2);
        const isLosing = spend >= minSpend && roi < thresholdRoi;
        const estLoss = isLosing ? Math.max(0, Math.round(spend - gmv / Math.max(0.5, thresholdRoi))) : 0;
        return {
          ...plan,
          roi,
          thresholdRoi,
          isLosing,
          estLoss
        };
      })
      .filter((p) => p.isLosing)
      .sort((a, b) => b.estLoss - a.estLoss);
  }

  function computeCategorySummary(products, range) {
    const map = new Map();
    for (const p of Array.isArray(products) ? products : []) {
      const { gmv, spend } = getProductRangeMetrics(p, range);
      const entry = map.get(p.category) || {
        category: p.category,
        skuCount: 0,
        gmv: 0,
        spend: 0,
        overCount: 0,
        targetSum: 0
      };
      const ratio = calcFeeRatio(spend, gmv);
      entry.skuCount += 1;
      entry.gmv += gmv;
      entry.spend += spend;
      entry.targetSum += Number(p.targetFeeRatio) || 25;
      if (evaluateFeeStatus(ratio, p.targetFeeRatio) === 'over') {
        entry.overCount += 1;
      }
      map.set(p.category, entry);
    }
    return [...map.values()]
      .map((row) => {
        const feeRatio = calcFeeRatio(row.spend, row.gmv);
        const avgTarget = round(row.targetSum / Math.max(1, row.skuCount), 1);
        return {
          ...row,
          feeRatio,
          avgTarget,
          status: evaluateFeeStatus(feeRatio, avgTarget),
          roi: calcRoi(row.gmv, row.spend)
        };
      })
      .sort((a, b) => b.gmv - a.gmv);
  }

  /* ---------- 每日巡店：低 6 折判定与节点闭环统计 ---------- */
  function calcDiscountRate(paidPrice, tagPrice) {
    const paid = Number(paidPrice);
    const tag = Number(tagPrice);
    if (!Number.isFinite(paid) || !Number.isFinite(tag) || tag <= 0 || paid < 0) return 0;
    return round(paid / tag, 4);
  }

  function isLowDiscount(paidPrice, tagPrice, threshold = 0.6) {
    const rate = calcDiscountRate(paidPrice, tagPrice);
    return rate > 0 && rate < threshold;
  }

  function computeInspectionStats(items) {
    const list = Array.isArray(items) ? items : [];
    const total = list.length;
    const confirmed = list.filter((x) => x.status === 'confirmed').length;
    const pending = total - confirmed;
    const highRiskPending = list.filter((x) => x.status !== 'confirmed' && x.severity === 'high').length;
    const closeRate = total > 0 ? Math.round((confirmed / total) * 100) : 100;
    const byType = {};
    for (const item of list) {
      const bucket = byType[item.type] || { total: 0, pending: 0 };
      bucket.total += 1;
      if (item.status !== 'confirmed') bucket.pending += 1;
      byType[item.type] = bucket;
    }
    return { total, confirmed, pending, highRiskPending, closeRate, byType };
  }

  /* ---------- 搜索自动化：抖店标题字数（中文=2字符）与违禁词校验 ---------- */
  function calcDouyinCharLength(text) {
    let count = 0;
    for (const ch of String(text || '')) {
      count += ch.charCodeAt(0) > 255 ? 2 : 1;
    }
    return count;
  }

  function checkTitleCompliance(title, forbiddenWords) {
    const clean = String(title || '').trim();
    const charLen = calcDouyinCharLength(clean);
    const words = Array.isArray(forbiddenWords) && forbiddenWords.length ? forbiddenWords : Seed.FORBIDDEN_WORDS;
    const hits = words.filter((w) => w && clean.includes(w));
    const issues = [];
    if (!clean) issues.push('标题不能为空');
    else if (charLen < 16) issues.push('标题过短（建议至少 16 字符，充分利用搜索曝光位）');
    if (charLen > 60) issues.push(`超出抖店 60 字符上限（当前 ${charLen} 字符）`);
    if (hits.length) issues.push(`命中违禁/极限词：${hits.join('、')}`);
    return {
      ok: issues.length === 0,
      charLen,
      maxLen: 60,
      forbiddenHits: hits,
      issues
    };
  }

  function trimToDouyinLimit(text, maxLen = 60) {
    let out = '';
    let len = 0;
    for (const ch of String(text || '')) {
      const w = ch.charCodeAt(0) > 255 ? 2 : 1;
      if (len + w > maxLen) break;
      out += ch;
      len += w;
    }
    return out;
  }

  function stripForbiddenWords(text, forbiddenWords) {
    let out = String(text || '');
    const words = Array.isArray(forbiddenWords) && forbiddenWords.length ? forbiddenWords : Seed.FORBIDDEN_WORDS;
    for (const w of words) {
      if (w) out = out.split(w).join('');
    }
    return out.replace(/\s+/g, '').trim();
  }

  function generateOptimizedTitles(product, keywords, forbiddenWords) {
    const base = stripForbiddenWords(product?.currentTitle || product?.name || '', forbiddenWords);
    const list = Array.isArray(keywords) ? keywords : [];
    const hot = list.filter((k) => k.type === 'hot' || k.type === 'brand').map((k) => k.word);
    const scene = list.filter((k) => k.type === 'scene').map((k) => k.word);
    const blue = list.filter((k) => k.type === 'blue_ocean').map((k) => k.word);
    const selling = Array.isArray(product?.sellingPoints) ? product.sellingPoints : [];

    const build = (parts) => {
      const dedup = [];
      let merged = '';
      for (const p of parts) {
        const clean = stripForbiddenWords(p, forbiddenWords);
        if (!clean || merged.includes(clean)) continue;
        dedup.push(clean);
        merged += clean;
      }
      return trimToDouyinLimit(dedup.join(''), 60);
    };

    const candidates = [
      {
        strategy: '高转化主搜版',
        desc: '优先承接品牌词与高搜索热度大词，拉升核心词自然排名',
        title: build([hot[0] || base, hot[1] || '', selling[0] || '', base])
      },
      {
        strategy: '场景礼赠拉新版',
        desc: '强化双旦/送礼/使用场景词，抢占高客单精准人群',
        title: build([scene[0] || '', base, selling[1] || '', blue[0] || ''])
      },
      {
        strategy: '蓝海长尾抢流版',
        desc: '组合低竞争高转化蓝海词，绕开大词内卷吃免费商品卡流量',
        title: build([blue[0] || '', blue[1] || '', hot[0] || base, selling[2] || ''])
      }
    ];

    return candidates.map((c) => ({
      ...c,
      compliance: checkTitleCompliance(c.title, forbiddenWords)
    }));
  }

  /* ---------- 评价分析工作台：差评聚类与 @豆包 视频评论问答 ---------- */
  function summarizeReviews(reviews) {
    const list = Array.isArray(reviews) ? reviews : [];
    const total = list.length;
    const counts = new Map();
    for (const r of list) {
      const key = r.reason || '其他问题';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const breakdown = [...counts.entries()]
      .map(([reason, count]) => ({
        reason,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0
      }))
      .sort((a, b) => b.count - a.count);
    return { total, breakdown };
  }

  function answerCommentQuestion(video, question) {
    const q = String(question || '').trim();
    if (!video || !q) {
      return {
        answer: '请输入想了解的评论区问题，例如“大家吐槽最多的是什么？”或“下一条视频怎么拍？”。',
        citations: []
      };
    }

    const comments = Array.isArray(video.comments) ? video.comments : [];
    const summary = video.summary || { topQuestions: [], praises: [], complaints: [], scriptIdeas: [] };

    // 1. 优先匹配评论原文关键词
    const tokens = q
      .replace(/[？?！!，,。.\s]+/g, ' ')
      .split(' ')
      .filter((t) => t.length >= 2);

    const matchedComments = comments.filter((c) => {
      const txt = c.text || '';
      return tokens.some((t) => txt.includes(t)) ||
        (q.includes('机洗') && txt.includes('洗')) ||
        (q.includes('猫') && txt.includes('猫')) ||
        (q.includes('味') && (txt.includes('味') || txt.includes('香') || txt.includes('熏'))) ||
        (q.includes('尺寸') && (txt.includes('45') || txt.includes('大') || txt.includes('小'))) ||
        (q.includes('齿') && (txt.includes('齿') || txt.includes('孔'))) ||
        (q.includes('静电') && txt.includes('静电')) ||
        (q.includes('漏') && txt.includes('漏')) ||
        (q.includes('礼盒') && (txt.includes('礼盒') || txt.includes('包装') || txt.includes('送')));
    });

    if (matchedComments.length > 0) {
      const top = matchedComments.slice(0, 3);
      return {
        answer: `在当前视频的 ${video.commentCount} 条评论样本中，共检索到 ${matchedComments.length} 条高赞相关讨论。核心结论：用户对该点关注度很高，建议在详情页首屏与下条视频前 5 秒直接给出明确实拍回应。`,
        citations: top.map((c) => `@${c.user}（${c.likes}赞）：「${c.text}」`)
      };
    }

    // 2. 意图路由到结构化摘要
    if (/问|关心|好奇|高频/.test(q)) {
      return {
        answer: `评论区用户最常问的前 3 个问题是：\n• ${summary.topQuestions.join('\n• ')}`,
        citations: comments.slice(0, 2).map((c) => `@${c.user}（${c.likes}赞）：「${c.text}」`)
      };
    }
    if (/骂|吐槽|差评|顾虑|担心|缺点/.test(q)) {
      return {
        answer: `用户主要的顾虑与吐槽集中在：\n• ${summary.complaints.join('\n• ')}\n建议客服提前准备快捷回复，并在详情页补充前置说明。`,
        citations: comments.slice(-2).map((c) => `@${c.user}（${c.likes}赞）：「${c.text}」`)
      };
    }
    if (/夸|卖点|喜欢|好评/.test(q)) {
      return {
        answer: `评论区认可度最高的卖点是：\n• ${summary.praises.join('\n• ')}`,
        citations: comments.slice(0, 2).map((c) => `@${c.user}（${c.likes}赞）：「${c.text}」`)
      };
    }
    if (/拍|脚本|视频|选题|钩子/.test(q)) {
      return {
        answer: `结合评论区真实反馈，下一条视频建议重点围绕以下角度拍：\n• ${summary.scriptIdeas.join('\n• ')}`,
        citations: comments.slice(0, 2).map((c) => `@${c.user}（${c.likes}赞）：「${c.text}」`)
      };
    }

    return {
      answer: `已汇总《${video.title}》的 ${video.commentCount} 条评论讨论：\n1）高频提问：${summary.topQuestions[0] || '暂无'}\n2）核心卖点：${summary.praises[0] || '暂无'}\n3）转化顾虑：${summary.complaints[0] || '暂无'}\n你可以继续追问具体痛点（如“包装”“机洗”“尺寸”“下一条怎么拍”）。`,
      citations: comments.slice(0, 2).map((c) => `@${c.user}（${c.likes}赞）：「${c.text}」`)
    };
  }

  /* ---------- 素材上传命名规则 ---------- */
  function buildUploadFileName(template, material, dateStr) {
    const tpl = String(template || '{品类}_{单品}_{卖点}_{日期}').trim() || '{品类}_{单品}_{卖点}_{日期}';
    const safeDate = dateStr || todayCompact();
    const raw = tpl
      .replace(/\{品类\}/g, material?.category || '未分类')
      .replace(/\{单品\}/g, material?.productName || '单品')
      .replace(/\{卖点\}/g, material?.sellingPoint || '卖点')
      .replace(/\{日期\}/g, safeDate);
    return raw.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') + '.mp4';
  }

  /* ---------- 状态持久化与异常自愈 Store ---------- */
  function createStore(storageAdapter) {
    const storage =
      storageAdapter ||
      (typeof localStorage !== 'undefined' ? localStorage : null);

    let state = load();
    const listeners = new Set();

    function hydrate(raw) {
      const fresh = Seed.createInitialState();
      if (!raw || typeof raw !== 'object' || raw.schemaVersion !== Seed.SCHEMA_VERSION) {
        return fresh;
      }
      return {
        ...fresh,
        ...raw,
        filters: { ...fresh.filters, ...(raw.filters || {}) },
        losingRule: { ...fresh.losingRule, ...(raw.losingRule || {}) },
        focusProducts: Array.isArray(raw.focusProducts) && raw.focusProducts.length ? raw.focusProducts : fresh.focusProducts,
        adPlans: Array.isArray(raw.adPlans) && raw.adPlans.length ? raw.adPlans : fresh.adPlans,
        inspections: Array.isArray(raw.inspections) && raw.inspections.length ? raw.inspections : fresh.inspections,
        watchSearchConfig: raw.watchSearchConfig && typeof raw.watchSearchConfig === 'object' ? raw.watchSearchConfig : fresh.watchSearchConfig,
        titleHistory: Array.isArray(raw.titleHistory) ? raw.titleHistory : fresh.titleHistory,
        videoComments: Array.isArray(raw.videoComments) && raw.videoComments.length ? raw.videoComments : fresh.videoComments,
        commentChats: raw.commentChats && typeof raw.commentChats === 'object' ? raw.commentChats : fresh.commentChats,
        promoIntel: {
          ...fresh.promoIntel,
          ...(raw.promoIntel || {}),
          pushConfig: {
            ...fresh.promoIntel.pushConfig,
            ...(raw.promoIntel?.pushConfig || {})
          }
        },
        uploadQueue: Array.isArray(raw.uploadQueue) ? raw.uploadQueue : fresh.uploadQueue,
        pushLogs: Array.isArray(raw.pushLogs) ? raw.pushLogs : fresh.pushLogs
      };
    }

    function load() {
      if (!storage) return Seed.createInitialState();
      try {
        const text = storage.getItem(STORAGE_KEY);
        if (!text) return Seed.createInitialState();
        return hydrate(JSON.parse(text));
      } catch {
        return Seed.createInitialState();
      }
    }

    function save() {
      if (!storage) return;
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // 忽略隐私模式或配额溢出异常，保证内存状态可用
      }
    }

    function notify() {
      for (const fn of listeners) {
        try {
          fn(state);
        } catch {
          // 单个订阅者异常不影响其他视图刷新
        }
      }
    }

    function update(mutator) {
      mutator(state);
      save();
      notify();
      return state;
    }

    function getState() {
      return state;
    }

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    function reset() {
      state = Seed.createInitialState();
      save();
      notify();
      return state;
    }

    /* ----- 业务 Action ----- */
    function setFilters(patch) {
      return update((s) => {
        s.filters = { ...s.filters, ...patch };
      });
    }

    function setActiveModule(mod) {
      const allowed = ['datacenter', 'inspection', 'search', 'reviews'];
      if (!allowed.includes(mod)) return state;
      return update((s) => {
        s.activeModule = mod;
      });
    }

    function setInspectionTab(tab) {
      const allowed = ['all', 'low_discount', 'listing', 'promo', 'qianchuan', 'competitor'];
      if (!allowed.includes(tab)) return state;
      return update((s) => {
        s.activeInspectionTab = tab;
      });
    }

    function updateProductFeeTarget(productId, nextTarget) {
      const num = Number(nextTarget);
      if (!Number.isFinite(num) || num < 5 || num > 80) {
        throw new Error('目标费比红线需在 5% ~ 80% 之间');
      }
      return update((s) => {
        const target = s.focusProducts.find((p) => p.id === productId);
        if (!target) throw new Error('未找到对应重点单品');
        target.targetFeeRatio = round(num, 1);
      });
    }

    function updateLosingRule(patch) {
      const minSpend = Number(patch.minSpend ?? state.losingRule.minSpend);
      const roiBuffer = Number(patch.roiBuffer ?? state.losingRule.roiBuffer);
      if (!Number.isFinite(minSpend) || minSpend < 0 || minSpend > 100000) {
        throw new Error('最小消耗门槛需在 0 ~ 100000 元之间');
      }
      if (!Number.isFinite(roiBuffer) || roiBuffer < 0.5 || roiBuffer > 2.0) {
        throw new Error('ROI 预警系数需在 0.5 ~ 2.0 之间');
      }
      return update((s) => {
        s.losingRule = { minSpend: Math.round(minSpend), roiBuffer: round(roiBuffer, 2) };
      });
    }

    function togglePlanHandled(planId) {
      return update((s) => {
        const plan = s.adPlans.find((p) => p.id === planId);
        if (plan) {
          plan.handled = !plan.handled;
          if (plan.handled && plan.status === 'running') plan.status = 'paused';
          else if (!plan.handled && plan.status === 'paused') plan.status = 'running';
        }
      });
    }

    function confirmInspectionNode(itemId, { resolution, note, confirmedBy }) {
      const allowed = ['resolved', 'false_positive', 'watching'];
      if (!allowed.includes(resolution)) {
        throw new Error('请选择有效的处理结论');
      }
      const cleanNote = String(note || '').trim();
      if (cleanNote.length < 2) {
        throw new Error('请填写处理备注（至少 2 个字），以便巡店留痕');
      }
      const handler = String(confirmedBy || '').trim() || '当前运营';
      return update((s) => {
        const item = s.inspections.find((i) => i.id === itemId);
        if (!item) throw new Error('未找到对应巡检记录');
        item.status = 'confirmed';
        item.resolution = resolution;
        item.note = cleanNote;
        item.confirmedBy = handler;
        item.confirmedAt = nowStamp();
      });
    }

    function reopenInspectionNode(itemId) {
      return update((s) => {
        const item = s.inspections.find((i) => i.id === itemId);
        if (!item) return;
        item.status = 'pending';
        item.resolution = '';
        item.note = '';
        item.confirmedBy = '';
        item.confirmedAt = '';
      });
    }

    function addInspectionFromAlert({ type, shopId, category, productId, title, detail, metric, owner }) {
      return update((s) => {
        if (s.inspections.some((x) => x.title === title && x.status === 'pending')) return;
        s.inspections.unshift({
          id: 'ins-auto-' + Date.now(),
          type: type || 'qianchuan',
          severity: 'high',
          shopId,
          category,
          productId,
          title,
          detail,
          metric,
          detectedAt: nowStamp(),
          owner: owner || '运营负责人',
          status: 'pending',
          resolution: '',
          note: '',
          confirmedBy: '',
          confirmedAt: ''
        });
      });
    }

    function toggleWatchSearchWord(productId, word) {
      return update((s) => {
        const list = s.watchSearchConfig[productId];
        if (!Array.isArray(list)) return;
        const item = list.find((k) => k.word === word);
        if (item) item.selected = !item.selected;
      });
    }

    function applyProductTitle(productId, newTitle, operator) {
      const compliance = checkTitleCompliance(newTitle, Seed.FORBIDDEN_WORDS);
      if (!compliance.ok) {
        throw new Error(compliance.issues.join('；'));
      }
      return update((s) => {
        const prod = s.focusProducts.find((p) => p.id === productId);
        if (!prod) throw new Error('未找到对应商品');
        const oldTitle = prod.currentTitle;
        prod.currentTitle = String(newTitle).trim();
        s.titleHistory.unshift({
          id: 'th-' + Date.now(),
          productId,
          oldTitle,
          newTitle: prod.currentTitle,
          operator: operator || '运营负责人',
          at: nowStamp()
        });
      });
    }

    function addCustomVideoUrl(url) {
      const trimmed = String(url || '').trim();
      if (!isSafeUrl(trimmed)) {
        throw new Error('请输入有效的抖音视频链接（需以 http:// 或 https:// 开头）');
      }
      const existing = state.videoComments.find((v) => v.url === trimmed);
      if (existing) return existing;
      const newVideo = {
        id: 'vid-custom-' + Date.now(),
        shopId: state.filters.shopId === 'all' ? 'shop-self' : state.filters.shopId,
        category: state.filters.category === 'all' ? '毛绒玩偶' : state.filters.category,
        productId: 'prod-pig',
        title: '外部导入视频评论解析（实时抓取演示）',
        author: '@抖音外部链接解析',
        url: trimmed,
        playCount: '52.8万',
        likeCount: '1.9万',
        commentCount: 416,
        summary: {
          topQuestions: [
            '同款链接在哪里买？现在有没有优惠券？（占比 42%）',
            '实物质感和视频里一样吗？发货快不快？（占比 31%）'
          ],
          praises: ['场景代入感强，种草意图明显', '性价比感知较好'],
          complaints: ['部分评论反映想看更多细节实拍与尺寸对比'],
          scriptIdeas: ['评论区置顶看后搜引导词承接问价流量', '下条视频补充近景实拍与尺码参照']
        },
        comments: [
          { user: '用户_8831', likes: 320, text: '求链接！这个质感看着好好，发货快吗？' },
          { user: '草莓奶昔', likes: 214, text: '有没有实拍尺寸对比呀？怕买回来和想象不一样' },
          { user: '阿哲同学', likes: 168, text: '蹲一个优惠价，送女朋友刚好合适' }
        ]
      };
      update((s) => {
        s.videoComments.unshift(newVideo);
      });
      return newVideo;
    }

    function askVideoCommentAi(videoId, question) {
      const video = state.videoComments.find((v) => v.id === videoId);
      if (!video) throw new Error('未找到对应视频');
      const cleanQ = String(question || '').trim();
      if (!cleanQ) throw new Error('请输入要追问的问题');
      const reply = answerCommentQuestion(video, cleanQ);
      update((s) => {
        if (!Array.isArray(s.commentChats[videoId])) s.commentChats[videoId] = [];
        s.commentChats[videoId].push(
          { role: 'user', text: cleanQ, at: nowStamp() },
          { role: 'ai', text: reply.answer, citations: reply.citations, at: nowStamp() }
        );
      });
      return reply;
    }

    function recordPushLog(channel, title, summary) {
      return update((s) => {
        s.pushLogs.unshift({
          id: 'pl-' + Date.now(),
          channel,
          title,
          summary,
          at: nowStamp()
        });
        if (s.pushLogs.length > 30) s.pushLogs.length = 30;
      });
    }

    function updatePromoPushConfig(patch) {
      return update((s) => {
        s.promoIntel.pushConfig = {
          ...s.promoIntel.pushConfig,
          ...patch
        };
      });
    }

    function enqueueBatchUpload({ materialIds, accountIds, template }) {
      if (!Array.isArray(materialIds) || !materialIds.length) {
        throw new Error('请至少选择 1 条成片素材');
      }
      if (!Array.isArray(accountIds) || !accountIds.length) {
        throw new Error('请至少选择 1 个目标千川账户');
      }
      const dateStr = todayCompact();
      const created = [];
      update((s) => {
        for (const mid of materialIds) {
          const mat = s.promoIntel.uploadLibrary.find((m) => m.id === mid);
          if (!mat) continue;
          for (const aid of accountIds) {
            const acc = s.promoIntel.qianchuanAccounts.find((a) => a.id === aid);
            if (!acc) continue;
            const job = {
              id: 'up-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
              materialId: mat.id,
              fileName: buildUploadFileName(template, mat, dateStr),
              accountId: acc.id,
              accountName: acc.name,
              status: 'done',
              at: nowStamp()
            };
            s.uploadQueue.unshift(job);
            created.push(job);
            if (!mat.uploadedAccounts.includes(acc.name)) {
              mat.uploadedAccounts.push(acc.name);
            }
          }
        }
        if (s.uploadQueue.length > 40) s.uploadQueue.length = 40;
      });
      return created;
    }

    function getFilteredProducts() {
      const { shopId, category } = state.filters;
      return state.focusProducts.filter(
        (p) => (shopId === 'all' || p.shopId === shopId) && (category === 'all' || p.category === category)
      );
    }

    function getFilteredPlans() {
      const { shopId, category } = state.filters;
      return state.adPlans.filter(
        (p) => (shopId === 'all' || p.shopId === shopId) && (category === 'all' || p.category === category)
      );
    }

    function getFilteredInspections() {
      const { shopId, category } = state.filters;
      return state.inspections.filter(
        (i) => (shopId === 'all' || i.shopId === shopId) && (category === 'all' || i.category === category)
      );
    }

    return {
      getState,
      subscribe,
      reset,
      setFilters,
      setActiveModule,
      setInspectionTab,
      updateProductFeeTarget,
      updateLosingRule,
      togglePlanHandled,
      confirmInspectionNode,
      reopenInspectionNode,
      addInspectionFromAlert,
      toggleWatchSearchWord,
      applyProductTitle,
      addCustomVideoUrl,
      askVideoCommentAi,
      recordPushLog,
      updatePromoPushConfig,
      enqueueBatchUpload,
      getFilteredProducts,
      getFilteredPlans,
      getFilteredInspections
    };
  }

  return {
    STORAGE_KEY,
    escapeHtml,
    isSafeUrl,
    round,
    formatMoney,
    calcFeeRatio,
    evaluateFeeStatus,
    calcRoi,
    getProductRangeMetrics,
    evaluateLosingPlans,
    computeCategorySummary,
    calcDiscountRate,
    isLowDiscount,
    computeInspectionStats,
    calcDouyinCharLength,
    checkTitleCompliance,
    generateOptimizedTitles,
    summarizeReviews,
    answerCommentQuestion,
    buildUploadFileName,
    createStore
  };
});
