/* 抖音电商「运营中台」状态管理与纯函数业务规则引擎（支持浏览器 & Node 单元测试） */
(function (root, factory) {
  const seed =
    typeof module !== 'undefined' && module.exports
      ? require('./ops-hub-seed.js')
      : root.OpsHubSeed;
  const video = typeof module !== 'undefined' && module.exports ? require('./ops-video.js') : root.OpsVideo;
  const feedback = typeof module !== 'undefined' && module.exports ? require('./ops-feedback.js') : root.OpsFeedback;
  const api = factory(seed, video, feedback);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.OpsHubStore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Seed, Video, Feedback) {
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

  function todayCompact(d = new Date()) {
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

  /* ---------- 多平台商品口碑分析（VOC）：支持抖音/小红书/淘宝/拼多多/京东/TikTok ---------- */
  const ECOM_PLATFORMS = {
    douyin: { id: 'douyin', name: '抖音电商', short: '抖音', badgeColor: '#111827', bg: '#f1f5f9', apiNote: '支持商品详情 + 逐条评价（含星级/SKU/晒图）' },
    xiaohongshu: { id: 'xiaohongshu', name: '小红书', short: '小红书', badgeColor: '#e11d48', bg: '#fff1f2', apiNote: '支持商城商品详情 + 逐条评价' },
    taobao: { id: 'taobao', name: '淘宝/天猫', short: '淘宝', badgeColor: '#ea580c', bg: '#fff7ed', apiNote: '支持商品详情 + 逐条评价 + 问大家' },
    pinduoduo: { id: 'pinduoduo', name: '拼多多', short: '拼多多', badgeColor: '#dc2626', bg: '#fef2f2', apiNote: '支持逐条评价 + 商品基础信息' },
    jd: { id: 'jd', name: '京东', short: '京东', badgeColor: '#b91c1c', bg: '#fef2f2', apiNote: '接口含商品详情/评价概览/商品问答，逐条差评可导表补充' },
    tiktok: { id: 'tiktok', name: 'TikTok Shop', short: 'TikTok', badgeColor: '#0f766e', bg: '#f0fdfa', apiNote: '支持 TikTok Shop 商品详情 + 逐条评价' }
  };

  function detectPlatformFromUrl(rawInput, fallbackPlatform) {
    const s = String(rawInput || '').toLowerCase();
    if (/jinritemai\.com|douyin\.com|haohuo|dy\.com/.test(s)) return 'douyin';
    if (/xiaohongshu\.com|xhslink\.com/.test(s)) return 'xiaohongshu';
    if (/taobao\.com|tmall\.com|tb\.cn|m\.tb/.test(s)) return 'taobao';
    if (/pinduoduo\.com|yangkeduo\.com|pdd/.test(s)) return 'pinduoduo';
    if (/jd\.com|3\.cn|jingdong/.test(s)) return 'jd';
    if (/tiktok\.com|shop\.tiktok/.test(s)) return 'tiktok';
    if (fallbackPlatform && fallbackPlatform !== 'auto' && ECOM_PLATFORMS[fallbackPlatform]) {
      return fallbackPlatform;
    }
    return 'douyin';
  }

  function extractProductIdFromUrl(rawInput) {
    const s = String(rawInput || '').trim();
    const mId = s.match(/(?:[?&]id=|goods_id=|product_id=|item\/|goods-detail\/)(\w{6,30})/i);
    if (mId) return mId[1];
    const mJd = s.match(/item\.jd\.com\/(\d+)\.html/i);
    if (mJd) return mJd[1];
    const mDigits = s.match(/\b(\d{8,24})\b/);
    if (mDigits) return mDigits[1];
    return '';
  }

  // 星级只参与评分统计。按文字分别提取问题、认可点与场景，允许多选或全部留空。
  const reviewTopics = {
    issues: [
      ['安全与严重质量风险', Feedback.risk],
      ['商品说明不清', /排气孔|说明不清|没写清|没有说明|误以为|介绍不清|缺少说明/],
      ['密封不严', /漏液|密封不严|渗漏|漏了|漏出来|漏油/],
      ['气味问题', /扩香范围偏小|闻不到|不香|刺鼻|异味|味道.{0,4}(?:难闻|太浓|太淡)|气味.{0,3}大/],
      ['包装破损', /压扁|压烂|压瘪|压损|压角|破口|破损|包装.{0,4}(?:差|太薄|坏|烂|变形)|盒.{0,3}(?:瘪|破了|变形)/],
      ['做工瑕疵', /开线|掉毛|刺绣.{0,4}歪|缝.{0,4}歪|瑕疵|扣.{0,6}松|断裂|掉齿|(?<!包装|盒|箱|压|包装袋)(?:坏了|坏掉)|(?:质量|做工).{0,4}(?:不好|差|粗糙|有问题)|线头|脱胶|开裂|划痕|毛边|毛刺|结块|填充.{0,5}不均/],
      ['尺寸与预期不符', /小了|偏小|太小|小一圈|太大|尺寸.{0,4}(?:偏|不)|比想象.{0,3}[大小]|图文不符|描述不符|和视频不一样/],
      ['色差问题', /色差|颜色不对|发黄|偏暗/],
      ['发货与服务', /(?:发货|物流|快递|客服|回复|态度).{0,8}(?:慢|差|晚|不理|糟|不好)|天才发|没发货|不回复|不回消息/],
      ['价格与预期不符', /太贵|好贵|不值|性价比.{0,2}低|价格.{0,3}(?:高|贵)/]
    ],
    strengths: [
      ['触感柔软舒适', /(?:挺|很|超|巨|好|特别|真)软|柔软|软糯|软乎乎|软呼呼|手感.{0,4}(?:好|绝|无敌|棒|舒服)|摸起来.{0,6}舒服|超级舒服/],
      ['外观好看', /可爱|颜值.{0,2}(?:高|担当)|好看|萌翻|很萌|漂亮|出片/],
      ['做工精致', /(?:做工|涂装|细节|质量|工艺).{0,5}(?:精致|精细|好|不错|超出预期|棒)|不掉毛/],
      ['正版标识', /正版吊牌齐全|防伪标.{0,2}齐全/],
      ['梳理顺畅', /不打结|顺发|顺滑|不起静电/],
      ['香味宜人', /香香的|淡雅|香味.{0,3}(?:好|喜欢)|好闻/],
      ['适合送礼', /适合送|送人.{0,2}合适|送.{1,8}(?:喜欢|满意)/],
      ['物流包装满意', /包装.{0,4}(?:好|高级|严实|精美)|发货.{0,2}快|物流.{0,2}快|塑封完好|礼袋.{0,3}高级/],
      ['性价比高', /性价比.{0,2}高|实惠|划算|超值/],
      ['便于携带', /方便携带|不占地|方便带|便携性好/]
    ],
    scenes: [
      ['送礼', /送人|送(?:给)?(?:闺蜜|女友|女朋友|男朋友|朋友|孩子|家人|妈妈|同事)|送礼|闺蜜生日|生日礼物|圣诞礼物|买来送/, '展示开箱效果，说明礼盒保护措施和发货时效。'],
      ['日常挂包', /挂(?:在)?.{0,6}包|挂书包|挂包包/, '用背包作参照，拍清挂件大小和扣件用法。'],
      ['通勤出行', /通勤|出差|旅行|挤地铁|带出门/, '实拍随身携带的大小和收纳方式。'],
      ['居家使用', /在家|家用|卧室|床头|客厅|卫生间|玄关|抱着睡|追剧/, '在买家提到的房间中演示实际用法。'],
      ['办公学习', /办公|上班|工位|上课|宿舍/, '展示桌面摆放和日常使用细节。'],
      ['收藏陈列', /收藏|摆柜|展示柜|集齐|桌面颜值/, '展示陈列效果、系列搭配及外盒状态。'],
      ['日常护发', /梳头|按头皮|长卷发|洗完头|吹头发/, '演示梳理步骤，标明适用发质。'],
      ['自用', /自用|自己用|买给自己/, '展示日常使用过程和维护方式。']
    ]
  };

  function reviewLabels(text) {
    const problem = text.replace(/(?:完全|一点)?(?:没有|没|不会|不|无)(?:任何|明显|什么)?(?:掉毛|开线|瑕疵|色差|异味|刺鼻|毛边|漏液|偏小|太贵|破损|断裂|线头)|扩香范围偏小|(?:还)?以为掉齿了/g, m => m.startsWith('扩香') ? '闻不到' : '');
    const praise = text.replace(/(?:并不|不太|不|没那么|一点也不|没有)(?:好看|可爱|柔软|舒服|精致|划算|好闻|漂亮|实惠|适合送|便携)|(?:手感|做工|质量|包装).{0,3}不好|(?:好看|可爱|舒服|漂亮|好闻)吗/g, '');
    return Object.fromEntries(Object.entries(reviewTopics).map(([key, rules]) => {
      const value = key === 'issues' ? problem : key === 'strengths' ? praise : text;
      return [key, rules.filter(([, rule]) => typeof rule === 'function' ? rule(text) : rule.test(value)).map(([label]) => label)];
    }));
  }

  function classifyBadReviewText(text) {
    return reviewLabels(String(text || '')).issues[0] || '其他反馈';
  }

  function reviewCategory(name) {
    if (/毛绒|抱枕|公仔|玩偶|云朵绒/.test(name)) return '毛绒';
    if (/盲盒|blind box/i.test(name)) return '盲盒';
    if (/香薰|香水/.test(name)) return '香水香薰';
    if (/梳|个护|洗护/.test(name)) return '出行个护';
    return '其他';
  }

  function localDate(date) {
    return todayCompact(date).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
  }

  function reviewDate(value) {
    const match = String(value || '').match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
    if (!match) return '';
    return [match[1], match[2].padStart(2, '0'), match[3].padStart(2, '0')].join('-');
  }

  const issueAdvice = {
    '安全与严重质量风险': ['品控', '立即复核原文和相关批次，交由负责人确认风险与处置措施。'],
    '商品说明不清': ['运营', '在详情页补充使用说明和细节图，明确容易误解的地方。'],
    '密封不严': ['品控', '抽检瓶盖和密封垫，复核运输中的防漏措施。'],
    '气味问题': ['品控', '核对相关批次的气味和使用场景，复核香味描述。'],
    '包装破损': ['仓储', '检查外箱抗压和内衬固定效果，优先测试加固边角。'],
    '做工瑕疵': ['品控', '按反馈的规格复查对应部位，记录抽检结果。'],
    '尺寸与预期不符': ['运营', '补充实测尺寸和带参照物的实拍图。'],
    '色差问题': ['运营', '核对实物与主图颜色，补自然光实拍。'],
    '发货与服务': ['客服', '核查发货和回复时效，提前说明预计送达时间。'],
    '价格与预期不符': ['运营', '核对页面展示的价格、数量和套餐内容。'],
    '其他反馈': ['客服', '复核评价原文，向买家确认具体情况。']
  };
  const sellingAdvice = {
    '做工精致': '拍摄细节特写，展示产品工艺。',
    '正版标识': '实拍吊牌，另行核实授权信息。',
    '便于携带': '把商品放入随身包，直观展示尺寸。',
    '梳理顺畅': '用实拍展示梳理前后的变化',
    '香味宜人': '说明香调与适用场景',
    '触感柔软舒适': '用近景展示材质和触感',
    '适合送礼': '展示开箱、包装和送礼场景',
    '外观好看': '补充细节特写与使用场景',
    '物流包装满意': '展示实际包装和防护细节',
    '性价比高': '说明套装包含的内容和价格',
    '其他好评': '结合原文核对适用场景'
  };

  function issueAction(reason, rows) {
    const [team, advice] = issueAdvice[reason] || issueAdvice['其他反馈'];
    const texts = rows.map(r => r.text).join(' ');
    if (reason === '商品说明不清' && /排气孔/.test(texts)) {
      return { team, reason, advice: '在详情页标出气囊排气孔的位置和用途，避免被误认为缺齿。' };
    }
    if (reason === '做工瑕疵') {
      const parts = ['开线', '刺绣', '金属扣', '毛边', '掉毛', '填充', '漆面']
        .filter(part => texts.replace(/(?:不会|不|没有)(?:掉毛|开线|毛边)/g, '').includes(part))
        .map(part => part === '开线' ? '缝线' : part).slice(0, 4);
      if (parts.length) return { team, reason, advice: '按款式抽检' + parts.join('、') + '。' };
    }
    return { team, reason, advice };
  }

  function reviewGroups(items, key) {
    return reviewTopics[key].map(([reason, , sceneAdvice]) => {
      const rows = items.filter(r => r.labels[key].includes(reason));
      if (!rows.length) return null;
      const action = key === 'issues' ? issueAction(reason, rows) :
        { team: key === 'scenes' ? '运营' : '内容', reason, advice: sceneAdvice || sellingAdvice[reason] };
      const skus = [...new Set(rows.map(r => r.sku))];
      return { reason, count: rows.length, skus, action, advice: action.advice,
        level: reason === '安全与严重质量风险' ? '优先核查' : Feedback.level(rows.length, items.length) };
    }).filter(Boolean).sort((a,b) => Number(b.level === '优先核查') - Number(a.level === '优先核查') || b.count - a.count);
  }


  function reviewSummary(rec) {
    const { totalReviews:n, totalGood, totalBad, issues, strengths, scenes } = rec;
    if (!n) return '暂无有效评价，请检查筛选范围或补充样本。';
    const rated = totalGood + totalBad;
    const parts = [rated ? `${rated} 条评分中有 ${totalGood} 条好评、${totalBad} 条中差评。` : '本次评价没有有效评分。'];
    const top = issues[0];
    if (top?.level === '优先核查') parts.push(`有 ${top.count} 条反馈涉及安全或严重质量风险，请优先人工核查。`);
    const praise = strengths.slice(0,2).map(g => g.reason).join('、');
    const use = scenes.slice(0,2).map(g=>g.reason).join('、');
    if (praise) parts.push('买家认可' + praise + '。');
    if (use) parts.push('评价中提到的场景有' + use + '。');
    if (top && top.level !== '优先核查') {
      parts.push(`${top.count} 条评价提到${top.reason}，建议${top.advice}`);
    } else if (!top && !praise && !use) parts.push('尚未识别到具体问题、卖点或使用场景。');
    return parts.join('');
  }

  function evidenceSnippet(text, key, reason) {
    const pattern = reviewTopics[key].find(([label]) => label === reason)?.[1];
    if (!(pattern instanceof RegExp)) return escapeHtml(text);
    return text.split(new RegExp('(' + pattern.source + ')', 'g')).map((chunk,index) =>
      index % 2 ? '<mark>' + escapeHtml(chunk) + '</mark>' : escapeHtml(chunk)).join('');
  }

  // 星级和标签分开统计，过滤记录单独保留，刷新时可以重新判定。
  function buildReviewAnalysisRecord(input) {
    const { productUrl = '', from = '', to = '', prompt = '' } = input;
    if (from && to && from > to) throw new Error('开始日期不能晚于结束日期');
    const productName = String(input.productName || '未命名商品').trim();
    const platform = ECOM_PLATFORMS[input.platform] ? input.platform : detectPlatformFromUrl(productUrl, 'douyin');
    const raw = [...(input.items || []), ...(input.excluded || [])].map((x, i) => {
      const rating = Number(x.rating) >= 1 && Number(x.rating) <= 5 ? Number(x.rating) : null;
      const sentiment = rating == null ? 'unrated' : rating >= 4 ? 'positive' : 'negative';
      return {
        id: x.id || 'rv-' + (i + 1), text: String(x.text || '').trim(), rating, sentiment,
        userId: x.userId || '', user: x.user || '',
        sku: String(x.sku || '').trim() || '默认规格', date: reviewDate(x.date),
        image: isSafeUrl(x.image) ? x.image : '', hasImage: !!(x.hasImage || isSafeUrl(x.image))
      };
    }).filter(x => (!from && !to) || (x.date && (!from || x.date >= from) && (!to || x.date <= to)));
    const { kept: items, excluded } = Feedback.screen(raw, platform);
    for (const item of items) {
      item.labels = reviewLabels(item.text);
      item.reason = Object.values(item.labels).flat()[0] || '未归类';
    }
    const bad = items.filter(x => x.sentiment === 'negative');
    const good = items.filter(x => x.sentiment === 'positive');
    const rated = bad.length + good.length;
    const [issues, strengths, scenes] = Object.keys(reviewTopics).map(key => reviewGroups(items, key));
    const top = issues[0];
    const majorIssue = !top ? '—' : top.level === '优先核查' || (top.count >= Feedback.limits.repeat && top.count !== issues[1]?.count)
      ? top.reason : '暂无集中问题';
    const rec = {
      vocVersion: 4, id: input.id || ('rev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8)),
      productName, productUrl, productId: input.productId || (productUrl ? extractProductIdFromUrl(productUrl) : ''),
      category: input.category || reviewCategory(productName), platform, shopName: input.shopName || '',
      priceText: input.priceText || '', soldText: input.soldText || '',
      image: isSafeUrl(input.image) ? input.image : '',
      importedAt: input.importedAt || localDate() + ' ' + nowStamp().slice(-5),
      sourceLabel: input.sourceLabel || '示例数据', from, to,
      totalReviews: items.length, totalBad: bad.length, totalGood: good.length, items,
      positiveRate: rated ? round(100 * good.length / rated, 1) + '%' : '—',
      issues, strengths, scenes, majorIssue, excluded,
      prompt: prompt.trim(), qaHistory: Array.isArray(input.qaHistory) ? input.qaHistory : []
    };
    rec.summary = reviewSummary(rec);
    rec.promptAnswer = rec.prompt ? answerProductReviewQuestion(rec, rec.prompt).answer : '';
    return rec;
  }

  function scopeReview(rec, sku) {
    if (!sku) return rec;
    return buildReviewAnalysisRecord({ ...rec, items: rec.items.filter(r => r.sku === sku),
      excluded: rec.excluded.filter(r => r.sku === sku), prompt: '' });
  }

  function answerProductReviewQuestion(rec, question) {
    const q = String(question || '').trim();
    const { issues, strengths, scenes, items } = rec;
    const tagged = (key, reason) => items.filter(r => reason ? r.labels[key].includes(reason) : r.labels[key].length);
    function reply(answer, examples = []) {
      return { answer, citations: examples.slice(0, 3).map(c => '【' + (Object.values(c.labels).flat().join('、') || '未归类') + ' · ' + c.sku + '】' + c.text) };
    }
    if (Video.needsOrders.test(q)) return reply('仅凭评价样本无法判断实际成交，请结合订单数据核实。');
    if (/场景|用途|怎么用|送礼/.test(q)) {
      const matches = /送礼/.test(q) ? scenes.filter(g => g.reason === '送礼') : scenes;
      return reply(matches.map(g => g.reason + ' ' + g.count + ' 条。' + g.advice).join('\n') || '未找到对应的使用场景。',
        tagged('scenes', /送礼/.test(q) ? '送礼' : ''));
    }
    if (/卖点|喜欢|优点|认可|夸/.test(q)) {
      return reply(strengths.map(g => g.reason + ' ' + g.count + ' 条。' + g.advice).join('\n') || '暂无具体的认可点。', tagged('strengths'));
    }
    if (/客服话术|怎么回复|回复买家/.test(q)) {
      if (!issues.length) return reply('本次未识别出具体问题，请补充买家的反馈。');
      return reply('您好，很抱歉给您带来不便。关于您反馈的' + issues[0].reason + '问题，方便提供具体款式和相关照片吗？我们会尽快核实并反馈处理方案。', tagged('issues', issues[0].reason).slice(0, 1));
    }
    if (/规格|款式|哪款|sku/i.test(q)) {
      const match = issues.find(g => q.includes(g.reason.slice(0,2)));
      const rows = tagged('issues',match?.reason);
      const counts = new Map();
      rows.forEach(r => counts.set(r.sku, (counts.get(r.sku) || 0) + 1));
      return reply(rows.length ? (match?.reason || '待改进反馈') + '涉及' + [...counts].sort((a,b) => b[1]-a[1]).map(([sku,n]) => sku + ' ' + n + ' 条').join('、') + '。仅凭样本不能比较各款的瑕疵率。' : '暂无相关问题。', rows);
    }
    if (/优先|改进|怎么改|整改|建议|优化|抽检|供应商|详情页/.test(q)) {
      const focus = issues.filter(g => /抽检|供应商/.test(q) ? g.action.team === '品控' : !/详情页/.test(q) || g.action.team === '运营').slice(0,3);
      return reply(focus.map(g => g.action.team + ' · ' + g.reason + '（' + g.count + ' 条）　' + g.advice).join('\n') || '当前没有匹配的改进建议。',
        focus.map(g => tagged('issues',g.reason)[0]));
    }
    const terms = q.match(/包装|礼盒|快递|质量|尺寸|毛边|客服|排气孔|气味|做工|掉毛|开线|发货|物流|破损|色差|手感|价格|刺绣|正版|金属扣|柔软/g)
      || [q.replace(/有没有人|有人|哪些|有没有|提到过?|吗|呢|[？?]/g, '').trim()];
    const rows = items.filter(r => /^(中差评|差评|好评)$/.test(q) ? r.sentiment === (q === '好评' ? 'positive' : 'negative') : terms.some(k => k &&
      ((r.text + r.sku + r.reason).includes(k) || (k === '质量' && r.labels.issues.includes('做工瑕疵')))));
    return reply(rows.length ? '找到 ' + rows.length + ' 条相关评价，其中 ' + rows.filter(r => r.sentiment === 'negative').length + ' 条为中差评。'
      : '本次评价中未找到相关内容，可尝试搜索具体问题或规格。', rows);
  }

  function suggestPinnedReply(questionText) {
    const q = String(questionText || '');
    if (/正版|授权|防伪|真假/.test(q)) {
      return '是官方正版授权哦！每只都带独立防伪吊牌，线上线下品质完全一致，放心直接拍～';
    }
    if (/补货|现货|发货|什么时候/.test(q)) {
      return '刚紧急补了一批现货！现在拍下 48 小时内按付款顺序发出，热门款库存不多建议先锁单哦～';
    }
    if (/洗|脏|掉毛|保养/.test(q)) {
      return '表面脏了用中性洗衣液局部轻揉手洗、阴干就好，绒面软糯不掉毛，日常超好打理！';
    }
    if (/礼盒|送人|手提袋|包装/.test(q)) {
      return '送人直接拍【礼盒装】哦！已升级加厚防压纸箱发货，配定制礼品袋，收到直接能送人～';
    }
    if (/链接|怎么买|哪买|价格|券|多少钱/.test(q)) {
      return '同款就在左下角小黄车 1 号链接！现在点进去领新人/直播间券直接拍最划算，库存实时更新～';
    }
    if (/尺寸|多大|大小/.test(q)) {
      return '实物尺寸在详情页第 2 张有和手机同框实拍对比哦，大小刚刚好，挂包包/放桌面都很出片！';
    }
    return '宝子这个直接在左下角小黄车详情页就能看到详细实拍和规格哦，有任何问题随时私信客服秒回～';
  }

  function buildInitialReviewRecords() {
    return [
      buildReviewAnalysisRecord({
        id: 'rev-voc-dy-1',
        platform: 'douyin',
        productName: '名创优品 Chiikawa 吉伊卡哇睡衣系列毛绒公仔挂件',
        productUrl: 'https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id=3750620912119054828',
        productId: '3750620912119054828',
        shopName: '名创优品官方旗舰店',
        priceText: '¥49.9',
        soldText: '已售 3.8万+',
        items: [
          { sku: '乌萨奇-睡衣款', rating: 2, date: '2026-12-21', text: '刚挂包上两天耳朵旁边就开线了，露出一团棉花，品控真的要加强一下。', hasImage: true },
          { sku: '小八-睡衣款', rating: 2, date: '2026-12-20', text: '面料挺软的，但是嘴巴刺绣有点歪，强迫症看着有点难受。', hasImage: true },
          { sku: '吉伊-睡衣款', rating: 2, date: '2026-12-21', text: '视频里看着蛮大一只，收到挂件比想象的小一点，建议详情页放个参照物对比。' },
          { sku: '三只礼盒装', rating: 1, date: '2026-12-21', text: '买来送人的礼盒快递纸箱压烂了一个角，礼盒也瘪了，根本没法直接送。', hasImage: true },
          { sku: '乌萨奇-睡衣款', rating: 2, date: '2026-12-18', text: '等了四天才发出，差点错过闺蜜生日，催客服回复也有点慢。' },
          { sku: '乌萨奇-睡衣款', rating: 2, date: '2026-12-22', text: '金属扣稍微有点松，担心挂书包挤地铁会掉，自己换了个扣。' },
          { sku: '小八-睡衣款', rating: 5, date: '2026-12-22', text: '超级软糯！摸起来手感绝了，挂在通勤托特包上同事都在问链接，正版吊牌齐全！', hasImage: true },
          { sku: '三只礼盒装', rating: 5, date: '2026-12-23', text: '圣诞节送女朋友的礼物，三只睡衣款萌翻了，拆开直接尖叫，情绪价值拉满！', hasImage: true },
          { sku: '吉伊-睡衣款', rating: 5, date: '2026-12-23', text: '线下门店抢不到，直播间居然有现货，颜值很高做工很精致，准备再囤一只乌萨奇。' }
        ]
      }),
      buildReviewAnalysisRecord({
        id: 'rev-voc-tb-2',
        platform: 'taobao',
        productName: '迪士尼草莓熊冬日围巾毛绒挂件（圣诞礼盒款）',
        productUrl: 'https://detail.tmall.com/item.htm?id=782940182315',
        productId: '782940182315',
        shopName: '潮玩礼赠旗舰店（竞品参考）',
        priceText: '¥68.0',
        soldText: '已售 2.1万+',
        items: [
          { sku: '礼盒装-红围巾', rating: 1, date: '2026-12-20', text: '买来送人的礼盒快递纸箱压烂了一个角，里面礼盒也瘪了，没法直接送人。', hasImage: true },
          { sku: '礼盒装-红围巾', rating: 1, date: '2026-12-21', text: '外包装太薄了没有气泡柱，收到盒子变形严重，体验很差。', hasImage: true },
          { sku: '常规装-红围巾', rating: 2, date: '2026-12-22', text: '味道刚开始有点刺鼻，放在阳台散了两天味才好点。' },
          { sku: '礼盒装-红围巾', rating: 1, date: '2026-12-23', text: '又压扁了！送礼款真的建议换加厚飞机盒发货！' },
          { sku: '常规装-红围巾', rating: 5, date: '2026-12-22', text: '香香的草莓味太治愈了！红围巾圣诞氛围直接拉满，挂包包超好看。', hasImage: true },
          { sku: '礼盒装-红围巾', rating: 5, date: '2026-12-23', text: '配的手提礼袋很高级，送闺蜜生日礼物她超级喜欢，绒毛不掉毛。' }
        ]
      }),
      buildReviewAnalysisRecord({
        id: 'rev-voc-xhs-3',
        platform: 'xiaohongshu',
        productName: '山茶花精油气囊按摩梳（便携防静电礼盒款）',
        productUrl: 'https://www.xiaohongshu.com/goods-detail/674a29f0000000001e021c88',
        productId: '674a29f0000000001e021c88',
        shopName: '山茶花个护小红书店',
        priceText: '¥39.9',
        soldText: '已售 1.5万+',
        items: [
          { sku: '经典粉-便携款', rating: 2, date: '2026-12-19', text: '气囊上面有个小洞还以为掉齿了，客服解释半天才知道是排气孔，早说呀。' },
          { sku: '礼盒装-升级款', rating: 2, date: '2026-12-21', text: '梳柄连接处稍微有一点点毛边，希望细节再打磨一下。' },
          { sku: '经典粉-便携款', rating: 5, date: '2026-12-22', text: '冬天终于不起静电了！长卷发一梳到底完全不打结，按头皮超级舒服！', hasImage: true },
          { sku: '礼盒装-升级款', rating: 5, date: '2026-12-23', text: '小红书被种草买的，颜值高放包里不占地，打算给妈妈也买一把。' }
        ]
      })
    ];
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

  function videoStamp() {
    return localDate() + ' ' + nowStamp().slice(-5);
  }

  function migrateVideo(v) {
    if (Array.isArray(v.works)) return v;
    const manual = v.id.startsWith('vid-txt-');
    const work = { title: v.title, author: manual ? '' : v.author, platform: manual ? 'text' : 'douyin',
      url: v.url, comments: manual ? v.comments.map(({ text }) => ({ text })) : v.comments };
    const record = { id: v.id, title: v.title, works: [work], source: manual ? 'text' : 'demo',
      importedAt: v.importedAt || (manual ? '历史记录' : videoStamp()) };
    if (v.id === 'vid-01') {
      record.title = '吉伊卡哇睡衣系列毛绒挂件';
      record.works.push({
        platform: 'xiaohongshu', title: '睡衣三小只实物上身，挂在通勤包上有多大？', author: '桃桃的收藏夹',
        comments: [
          { text: '乌萨奇这个配色太可爱了！哪里可以买到？', likes: 238 },
          { text: '求链接！线下门店也有现货吗？', likes: 171 },
          { text: '挂件有多大？可以和手机放一起看下吗？', likes: 96 },
          { text: '希望能出一套冬季限定款', likes: 34 },
          { text: '三只一起买多少钱？怕超预算。', likes: 18 }
        ]
      }, {
        platform: 'tiktok', title: 'Chiikawa pajama charms on my bag', author: 'Mia',
        comments: [
          { text: 'Where can I buy this? So cute!', likes: 86 },
          { text: 'Is this the official release? How big is it?', likes: 57 },
          { text: 'Restock please! I want one.', likes: 24 }
        ]
      });
    }
    return record;
  }

  function answerCommentQuestion(video, question) {
    if (!video || !question?.trim()) return { answer: '请输入想了解的问题。', citations: [] };
    return Video.answer(Video.analyse(migrateVideo(video)), question);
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
  function createStore(storageAdapter, titleExamples) {
    const storage =
      storageAdapter ||
      (typeof localStorage !== 'undefined' ? localStorage : null);

    const validModules = ['datacenter', 'inspection', 'search', 'reviews', 'titles'];
    let state = load();
    const listeners = new Set();

    function hydrate(raw) {
      const fresh = {
        ...Seed.createInitialState(),
        reviewAnalyses: buildInitialReviewRecords()
      };
      fresh.videoComments = fresh.videoComments.map(migrateVideo);
      // 旧版自带一条按摩梳示例。仅在首次升级示例时补全列表，用户保存的记录保持原样。
      const previous = raw?.schemaVersion === Seed.SCHEMA_VERSION && Array.isArray(raw.titleHistory)
        ? raw.titleHistory : fresh.titleHistory;
      fresh.titleHistory = previous.flatMap(row => {
        if (row.id !== 'th-init-1' || row.source) return [row];
        return fresh.reviewAnalyses.map((p, i) => ({
          id: ['th-init-2','th-init-3',row.id][i],
          productId: p.productId, productName: p.productName, productUrl: p.productUrl,
          category: p.category, source: '示例数据', at: p.importedAt,
          oldTitle: ['名创优品吉伊卡哇毛绒挂件','草莓熊冬日毛绒挂件',row.oldTitle][i],
          sellingPoints: ['乌萨奇 小八 日常挂包','送礼','顺发'][i],
          videoId: i === 0 ? 'vid-01' : '',
          ...(i === 2 ? { newTitle: row.newTitle, operator: row.operator, appliedTitle: row } : {})
        }));
      });
      // 仅在首次启用新页签时补充示例。主动删除的示例不在刷新后重建。
      if (titleExamples && !(raw?.schemaVersion === Seed.SCHEMA_VERSION && raw.creativeExamplesAdded)) {
        fresh.titleHistory.push(...titleExamples(fresh));
        fresh.creativeExamplesAdded = true;
      }
      if (!raw || typeof raw !== 'object' || raw.schemaVersion !== Seed.SCHEMA_VERSION) {
        return fresh;
      }
      return {
        ...fresh,
        ...raw,
        activeModule: validModules.includes(raw.activeModule) ? raw.activeModule : fresh.activeModule,
        filters: { ...fresh.filters, ...(raw.filters || {}) },
        losingRule: { ...fresh.losingRule, ...(raw.losingRule || {}) },
        focusProducts: Array.isArray(raw.focusProducts) && raw.focusProducts.length ? raw.focusProducts : fresh.focusProducts,
        adPlans: Array.isArray(raw.adPlans) && raw.adPlans.length ? raw.adPlans : fresh.adPlans,
        inspections: Array.isArray(raw.inspections) && raw.inspections.length ? raw.inspections : fresh.inspections,
        watchSearchConfig: raw.watchSearchConfig && typeof raw.watchSearchConfig === 'object' ? raw.watchSearchConfig : fresh.watchSearchConfig,
        titleHistory: fresh.titleHistory,
        reviewAnalyses:
          Array.isArray(raw.reviewAnalyses) && raw.reviewAnalyses.every((r) => r && r.vocVersion >= 2)
            ? raw.reviewAnalyses.map(r => r.vocVersion >= 4 ? r : buildReviewAnalysisRecord({
                ...r, sourceLabel: r.vocVersion === 3 || r.sourceLabel?.includes('导入') ? r.sourceLabel : '示例数据',
                importedAt: (r.importedAt || '').replace(/^今日/, localDate())
              }))
            : buildInitialReviewRecords(),
        videoComments: Array.isArray(raw.videoComments) ? raw.videoComments.map(migrateVideo) : fresh.videoComments,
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
      if (!storage) return hydrate(null);
      try {
        const text = storage.getItem(STORAGE_KEY);
        if (!text) return hydrate(null);
        return hydrate(JSON.parse(text));
      } catch {
        return hydrate(null);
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
      state = hydrate(null);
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
      if (!validModules.includes(mod)) return state;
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

    function saveAnalyses(records) {
      const created = records.filter(rec => rec.items.length);
      if (!created.length) throw new Error('所选范围内没有有效评价，请检查日期范围或评价内容');
      update(s => {
        s.reviewAnalyses.unshift(...created);
        if (s.reviewAnalyses.length > 25) s.reviewAnalyses.length = 25;
      });
      return created;
    }

    function importReviewGroups(groups) {
      return saveAnalyses(groups.map(buildReviewAnalysisRecord));
    }

    function addImportedReviewAnalysis(group) {
      return importReviewGroups([group])[0];
    }

    function analyzeProductLinks({ linksText, selectedPlatform, prompt, from, to }) {
      const rawLines = String(linksText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (!rawLines.length) throw new Error('请填写商品链接或商品 ID');
      if (rawLines.length > 10) throw new Error('每次最多可分析 10 条商品链接');
      if (rawLines.some(line => {
        const value = line.split(/[|｜]/)[0].trim();
        return !isSafeUrl(value) && !/^(?=.*\d)[a-zA-Z0-9_-]{4,}$/.test(value);
      })) throw new Error('请检查商品链接或商品 ID，每行填写一条');

      const templates = [
        {
          titlePrefix: '啵啵猪云朵绒睡觉抱枕 45cm',
          price: '¥69.0',
          sold: '已售 2.4万+',
          items: [
            { sku: '45cm-经典粉', rating: 2, date: '2026-12-21', text: '抱着挺软的，但拆开拉链看里面填充棉略微不均匀，洗一次有点结块。', hasImage: true },
            { sku: '60cm-礼袋款', rating: 1, date: '2026-12-22', text: '快递抽真空压得太扁了，拍了半天还没完全蓬起来，外袋也有破口。' },
            { sku: '45cm-经典粉', rating: 2, date: '2026-12-23', text: '实物比详情页看着稍微小一圈，建议买大号。' },
            { sku: '45cm-经典粉', rating: 5, date: '2026-12-23', text: '云朵绒手感无敌！放床头抱着睡觉太治愈了，不掉毛没异味。', hasImage: true },
            { sku: '60cm-礼袋款', rating: 5, date: '2026-12-24', text: '送闺蜜的生日礼物，她天天抱着追剧，性价比很高。' }
          ]
        },
        {
          titlePrefix: '大师白茶卧室无火藤条香薰 120ml',
          price: '¥45.9',
          sold: '已售 5.6万+',
          items: [
            { sku: '白茶-礼盒装', rating: 1, date: '2026-12-20', text: '瓶口密封垫没拧紧，收到漏了一小半香薰液，礼盒都浸湿了！', hasImage: true },
            { sku: '白茶-单瓶装', rating: 2, date: '2026-12-22', text: '扩香范围偏小，放客厅几乎闻不到，只适合放卫生间或床头。' },
            { sku: '白茶-礼盒装', rating: 5, date: '2026-12-23', text: '高级酒店大堂同款白茶味！淡雅不呛鼻，放卧室超有氛围感。', hasImage: true },
            { sku: '白茶-单瓶装', rating: 5, date: '2026-12-24', text: '已经回购第三次了，瓶子摆在玄关很好看，乔迁送人也合适。' }
          ]
        },
        {
          titlePrefix: 'YOYO萌动心愿潮玩盲盒（端盒8只装）',
          price: '¥392.0',
          sold: '已售 8,900+',
          items: [
            { sku: '端盒-未拆塑封', rating: 1, date: '2026-12-21', text: '外盒八角尖尖党崩溃！纸箱里没垫泡沫，大盒压瘪了一个角。', hasImage: true },
            { sku: '单盒-随机款', rating: 2, date: '2026-12-22', text: '手办帽子边缘有一小块漆面瑕疵，官方品控还可以再细一点。', hasImage: true },
            { sku: '端盒-未拆塑封', rating: 5, date: '2026-12-23', text: '居然一发入魂抽到隐藏款！！涂装质感超出预期，桌面颜值担当！', hasImage: true },
            { sku: '单盒-随机款', rating: 5, date: '2026-12-24', text: '发货很快，塑封完好，买给朋友的圣诞礼物超级满意。' }
          ]
        }
      ];

      const samples = buildInitialReviewRecords();
      const created = [];
      rawLines.slice(0, 10).forEach((line, idx) => {
        // 支持 "链接 | 自定义名称" 或纯链接/ID
        const [rawUrlPart, customName] = line.split(/[|｜]/).map((x) => x.trim());
        const plat = ECOM_PLATFORMS[selectedPlatform] ? selectedPlatform : detectPlatformFromUrl(rawUrlPart);
        const platMeta = ECOM_PLATFORMS[plat] || ECOM_PLATFORMS.douyin;
        const pid = isSafeUrl(rawUrlPart) ? extractProductIdFromUrl(rawUrlPart) : rawUrlPart;
        const demo = samples.find(r => r.productId === pid && r.platform === plat);
        if (demo) {
          created.push(buildReviewAnalysisRecord({ ...demo, id: '', importedAt: '', productName: customName || demo.productName, prompt, from, to }));
          return;
        }
        const tpl = templates.find(t => t.titlePrefix.includes('香薰') && /香薰/.test(customName)
          || t.titlePrefix.includes('抱枕') && /抱枕/.test(customName)
          || t.titlePrefix.includes('盲盒') && /盲盒|blind box/i.test(customName))
          || templates[((pid.charCodeAt(pid.length - 1) || 0) + idx) % templates.length];

        let items = tpl.items;
        if (plat === 'tiktok') {
          items = [
            { sku: 'Gift Box - Pink', rating: 2, date: '2026-12-21', text: 'Cute plushie, but the outer gift box arrived slightly dented during shipping.（礼盒运输略微压损）', hasImage: true },
            { sku: 'Standard - Pink', rating: 2, date: '2026-12-22', text: 'Smaller than it looked in the TikTok video, wish there was a size chart.（比视频里看着偏小）' },
            { sku: 'Gift Box - Pink', rating: 5, date: '2026-12-23', text: 'Super soft and adorable! My daughter loves it as a Christmas gift!（超级软萌，圣诞送礼超赞）', hasImage: true },
            { sku: 'Standard - Pink', rating: 5, date: '2026-12-24', text: 'Fast delivery and authentic quality, clipped it right onto my backpack!（发货快正版质感好）' }
          ];
        }

        const rec = buildReviewAnalysisRecord({
          platform: plat,
          productName: customName || tpl.titlePrefix + '（' + platMeta.short + (pid ? ' #' + pid.slice(-4) : '') + '）',
          productUrl: isSafeUrl(rawUrlPart) ? rawUrlPart : '',
          productId: pid,
          priceText: plat === 'tiktok' ? '$14.99' : tpl.price,
          soldText: tpl.sold,
          sourceLabel: '链接演示', from, to,
          items,
          prompt
        });
        created.push(rec);
      });

      return saveAnalyses(created);
    }

    function refreshProductAnalysis(recId) {
      return update(s => {
        const index = s.reviewAnalyses.findIndex(r => r.id === recId);
        if (index < 0) return;
        s.reviewAnalyses[index] = buildReviewAnalysisRecord({ ...s.reviewAnalyses[index], importedAt: '' });
      });
    }

    function askProductReviewAi(recId, question, sku = '', modelResult) {
      const q = String(question || '').trim();
      if (!q) throw new Error('请输入想追问的内容');
      let result = null;
      update((s) => {
        const rec = (s.reviewAnalyses || []).find((x) => x.id === recId);
        if (!rec) return;
        const ans = modelResult || answerProductReviewQuestion(scopeReview(rec, sku), q);
        if (!Array.isArray(rec.qaHistory)) rec.qaHistory = [];
        result = { q, a: ans.answer, citations: ans.citations, sku, onDevice: !!ans.onDevice, at: nowStamp() };
        rec.qaHistory.unshift(result);
        if (rec.qaHistory.length > 10) rec.qaHistory.length = 10;
      });
      return result;
    }

    function deleteReviewAnalysis(recId) {
      return update((s) => {
        if (!Array.isArray(s.reviewAnalyses)) return;
        s.reviewAnalyses = s.reviewAnalyses.filter((x) => x.id !== recId);
      });
    }

    function saveVideoAnalysis({ id, title, works, source, prompt = '', failures = [] }) {
      if (!works?.length) throw new Error('请至少选择一条作品');
      if (!works.some(w => w.comments.length)) throw new Error('没有获取到有效评论，请更换作品或粘贴评论。');
      const record = {
        id: id || 'vid-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
        title: title?.trim() || works[0].title + (works.length > 1 ? ' 等 ' + works.length + ' 部作品' : ''),
        importedAt: videoStamp(), works, source, prompt: prompt.trim(), failures
      };
      const next = { ...state, videoComments: [record, ...state.videoComments.filter(v => v.id !== record.id)] };
      if (id) {
        next.commentChats = { ...state.commentChats };
        delete next.commentChats[id];
      }
      // 不在本地存储满时悄悄丢弃用户刚刚获取的评论。
      try { storage?.setItem(STORAGE_KEY, JSON.stringify(next)); }
      catch { throw new Error('无法保存报告，请检查浏览器本地存储空间。'); }
      state = next;
      notify();
      return record;
    }

    function addCustomVideoText({ title, rawText, prompt }) {
      const comments = String(rawText || '').split(/\r?\n/).map(t => t.trim()).filter(Boolean).map(text => ({ text }));
      if (!comments.length) throw new Error('请至少粘贴 1 条评论，每行一条。');
      return saveVideoAnalysis({ title, source: 'text', prompt,
        works: [{ title: title?.trim() || '手动导入评论', platform: 'text', comments }] });
    }

    function deleteVideoComment(videoId) {
      return update((s) => {
        s.videoComments = s.videoComments.filter((v) => v.id !== videoId);
        if (s.commentChats && s.commentChats[videoId]) delete s.commentChats[videoId];
      });
    }

    function saveTitleOptimizations(records) {
      const replacements = new Map(records.map(r => [r.id,r]));
      const history = state.titleHistory.map(r => {
        const replacement = replacements.get(r.id);
        replacements.delete(r.id);
        return replacement || r;
      });
      return writeTitleHistory([...replacements.values(), ...history]);
    }

    function deleteTitleOptimization(id) {
      return writeTitleHistory(state.titleHistory.filter(r => r.id !== id));
    }

    // 批量导入可能触及存储上限。写入失败时保留原记录和表单。
    function writeTitleHistory(history) {
      if (storage) {
        try {
          storage.setItem(STORAGE_KEY, JSON.stringify({ ...state, titleHistory: history }));
        } catch {
          throw new Error('本地存储空间不足或不可用，未保存。请检查浏览器设置或分批导入。');
        }
      }
      state.titleHistory = history;
      notify();
      return state;
    }

    function askVideoCommentAi(videoId, question, result) {
      const video = state.videoComments.find((v) => v.id === videoId);
      if (!video) throw new Error('未找到对应视频');
      const cleanQ = String(question || '').trim();
      if (!cleanQ) throw new Error('请输入要追问的问题');
      const reply = result || answerCommentQuestion(video, cleanQ);
      update((s) => {
        if (!Array.isArray(s.commentChats[videoId])) s.commentChats[videoId] = [];
        s.commentChats[videoId].push(
          { role: 'user', text: cleanQ, at: nowStamp() },
          { role: 'ai', text: reply.answer, citations: reply.citations, refs: reply.refs, onDevice: !!reply.onDevice, at: nowStamp() }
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
      saveTitleOptimizations,
      deleteTitleOptimization,
      importReviewGroups,
      addImportedReviewAnalysis,
      analyzeProductLinks,
      refreshProductAnalysis,
      askProductReviewAi,
      deleteReviewAnalysis,
      saveVideoAnalysis,
      addCustomVideoText,
      deleteVideoComment,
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
    ECOM_PLATFORMS,
    localDate,
    detectPlatformFromUrl,
    extractProductIdFromUrl,
    classifyBadReviewText,
    scopeReview, evidenceSnippet,
    buildReviewAnalysisRecord,
    answerProductReviewQuestion,
    suggestPinnedReply,
    summarizeReviews,
    answerCommentQuestion,
    buildUploadFileName,
    createStore
  };
});
