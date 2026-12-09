/* CRM 2.0 升级模块：
 * 1. 达人库新增「AI分析」存档列（程序算均/最高 + AI写适合/建议 + 更新时间），操作列直达 AI 助手
 * 2. 豆包风全能 AI 助手（锁定当前达人上下文 + 4大内置技能 + 联网/抖音/小红书/热榜工具 + 一键存档回原表）
 * 3. 数据中心（100% 实时读取达人库真实数据的大盘 + 按时间/项目/形式筛选 + 有效反链/预估消耗/爆文/下月策略）
 * 4. 达人反链 & 扒取（物流签收 + 前7天自动追数/手动刷新 + 授权合规锁无水印扒取）
 */
(() => {
  'use strict';

  const fmt = n => Number(n || 0).toLocaleString('zh-CN');
  const fmtW = n => n >= 10000 ? (n / 10000).toFixed(1) + '万' : fmt(n);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const num = v => Number(v || 0) || 0;
  const totalOf = r => num(r.totalInteractions) || (num(r.likes) + num(r.comments) + num(r.shares) + num(r.collects));
  const isUrl = v => /^https?:\/\//i.test(String(v || '').trim());
  const nowStamp = () => {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };

  let activeExtView = null; // null(原达人库/标签管理) | 'datacenter' | 'backlinks' | 'rules'
  let dcStart = '';
  let dcEnd = '';
  let dcDateInited = false;
  let dcProject = '';
  let dcSender = '';
  let dcForm = '';
  let dcRankTab = 'project'; // project | sender | track | sku
  let dcSkuQuery = '';
  let dcWorkTab = 'top';     // top | anomaly
  let blFilter = 'all';
  let aiTargetRecordId = null; // 当前 AI 聚焦的达人记录 ID（null 表示全库）

  function bridge() { return window.__crmBridge; }
  function toast(msg) { bridge()?.showToast(msg); }

  function init() {
    // 替换为阿里云生产库最新 10 条带真实作品链接、OKData 实测互动与异常状态标记的记录
    try {
      const seedFlag = 'chaoren-crm-prod-seed-10-anomaly-v3';
      if (Array.isArray(window.__CRM_PROD_SEED_10) && localStorage.getItem(seedFlag) !== '1') {
        const b = bridge();
        if (b && b.updateCreators(window.__CRM_PROD_SEED_10)) {
          localStorage.setItem(seedFlag, '1');
        }
      }
    } catch {}

    const crmNav = document.querySelector('.crm-nav');
    const crmPreview = document.querySelector('#crm-preview');
    if (!crmNav || !crmPreview) return;

    const oldCustomers = crmNav.querySelector('[data-crm-view="customers"]');
    const oldTags = crmNav.querySelector('[data-crm-view="tags"]');
    if (oldCustomers) {
      const sp = oldCustomers.querySelector('span');
      if (sp) sp.textContent = '达人库';
    }

    const mkNav = (key, svg, text) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'crm-nav-button'; b.dataset.crmiExt = key;
      b.innerHTML = `${svg}<span>${text}</span>`;
      return b;
    };
    const svgChart = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/></svg>';
    const svgVideo = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 10 4-2v8l-4-2"/></svg>';
    const svgRule = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>';

    const btnDc = mkNav('datacenter', svgChart, '数据中心');

    if (oldCustomers) {
      oldCustomers.before(btnDc);
    } else {
      crmNav.prepend(btnDc);
    }

    const ext = document.createElement('section');
    ext.id = 'crmi-ext-page';
    ext.setAttribute('aria-label', 'CRM 数据与反链工作台');
    crmPreview.after(ext);

    document.body.insertAdjacentHTML('beforeend', `
      <!-- 同步作品数据弹窗 -->
      <div class="crmi-modal-mask" id="crmiSyncModal">
        <div class="crmi-modal">
          <h3>同步作品数据</h3>
          <p style="font-size:12.5px;color:#6B7280;margin:0 0 12px">填入抖音/小红书作品链接后，前 7 天每天自动同步一次赞/评/转/藏；此处支持对已勾选达人立即手动刷新。</p>
          <div id="crmiSyncInfo" style="background:#F8F9FC;border:1px solid #EAEDF3;border-radius:10px;padding:12px 14px;font-size:12.5px;margin-bottom:16px;line-height:1.8"></div>
          <div style="display:flex;justify-content:flex-end;gap:8px">
            <button type="button" class="crmi-btn" id="crmiSyncCancel">取消</button>
            <button type="button" class="crmi-btn crmi-btn-primary" id="crmiSyncRun">立即同步</button>
          </div>
        </div>
      </div>

      <!-- 无水印扒取弹窗 -->
      <div class="crmi-modal-mask" id="crmiScrapeModal">
        <div class="crmi-modal">
          <h3>已授权视频无水印扒取</h3>
          <div id="crmiScrapeBody" style="font-size:12.5px;color:#4B5563;line-height:1.75;margin-bottom:16px"></div>
          <div style="display:flex;justify-content:flex-end;gap:8px">
            <button type="button" class="crmi-btn" id="crmiScrapeClose">关闭</button>
            <button type="button" class="crmi-btn crmi-btn-primary" id="crmiScrapeGo">下载无水印原片 & 推送素材库</button>
          </div>
        </div>
      </div>

      <!-- 豆包工作级 · 极简纯白全能 AI 助手抽屉 -->
      <div class="crmi-ai-mask" id="crmiAiMask">
        <div class="crmi-ai-panel">
          <div class="crmi-ai-topbar">
            <div id="crmiAiCtxBar"></div>
            <div style="display:flex;gap:4px;align-items:center">
              <button type="button" class="crmi-ai-icon-btn" id="crmiAiMore" title="更多与历史对话" aria-label="更多菜单">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
              </button>
              <button type="button" class="crmi-ai-icon-btn" id="crmiAiClose" title="关闭" aria-label="关闭">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>
            <div class="crmi-more-menu" id="crmiMoreMenu"></div>
          </div>

          <div class="crmi-ai-welcome" id="crmiAiWelcome">
            <div class="crmi-ai-hero">
              <div class="crmi-ai-avatar"><span class="crmi-bear-hi">Hi~</span><img src="./chaoren-ai-mascot.png?v=20261209o" alt="小熊助手" /></div>
              <h2 id="crmiAiHeroTitle">小熊助手，让 AI 帮你干活</h2>
              <p id="crmiAiHeroSub">已连接真实达人库、抖音/小红书、实时热榜与联网搜索</p>
            </div>
            <div class="crmi-rec-block">
              <div class="crmi-rec-label">为你推荐</div>
              <div class="crmi-rec-list" id="crmiAiRecList"></div>
            </div>
          </div>

          <div class="crmi-ai-msgs" id="crmiAiMsgs"></div>

          <div class="crmi-ai-composer-wrap">
            <div class="crmi-ai-composer">
              <div class="crmi-composer-files" id="crmiAiFiles"></div>
              <input id="crmiAiInput" type="text" placeholder="发消息或创建任务... / 选常用功能 @ 达人" />
              <div class="crmi-composer-bar">
                <div>
                  <input type="file" id="crmiAiFileInput" multiple hidden accept=".xlsx,.xls,.csv,.pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp" />
                  <button type="button" class="crmi-add-file-btn" id="crmiAiAddFile" title="添加本地文件（Excel / PDF / 图片 / 文档）" aria-label="添加本地文件">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                  </button>
                </div>
                <button type="button" class="crmi-send-circle" id="crmiAiSend" aria-label="发送">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `);

    // 导航切换
    crmNav.addEventListener('click', e => {
      const extBtn = e.target.closest('[data-crmi-ext]');
      if (extBtn) {
        activeExtView = extBtn.dataset.crmiExt;
        syncNav();
        renderExt();
        return;
      }
      if (e.target.closest('[data-crm-view]')) {
        activeExtView = null;
        syncNav();
      }
    });

    // 全局点击代理
    document.addEventListener('click', e => {
      if (e.target.closest('[data-platform]')) { setTimeout(syncNav, 20); return; }

      const aiBtn = e.target.closest('[data-crmi-ai]');
      if (aiBtn) { openAiAssistant(aiBtn.dataset.crmiAi); return; }

      const syncBtn = e.target.closest('[data-crmi-sync]');
      if (syncBtn) { if (!syncBtn.disabled) openSyncModal(false); return; }

      const fab = e.target.closest('#crmAiLauncher');
      if (fab && document.body.classList.contains('platform-crm')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        openAiAssistant(null);
      }
    }, true);

    document.getElementById('crmiSyncModal').addEventListener('click', e => { if (e.target.id === 'crmiSyncModal') closeSync(); });
    document.getElementById('crmiSyncCancel').addEventListener('click', closeSync);
    document.getElementById('crmiSyncRun').addEventListener('click', runSync);
    document.getElementById('crmiScrapeModal').addEventListener('click', e => { if (e.target.id === 'crmiScrapeModal') closeScrape(); });
    document.getElementById('crmiScrapeClose').addEventListener('click', closeScrape);

    document.getElementById('crmiAiMask').addEventListener('click', e => { if (e.target.id === 'crmiAiMask') closeAi(); });
    document.getElementById('crmiAiClose').addEventListener('click', closeAi);
    document.getElementById('crmiAiMore').addEventListener('click', e => { e.stopPropagation(); toggleMoreMenu(); });
    document.addEventListener('click', e => {
      if (!e.target.closest('#crmiMoreMenu') && !e.target.closest('#crmiAiMore')) closeMoreMenu();
    });
    document.getElementById('crmiAiSend').addEventListener('click', () => runAiQuery());
    document.getElementById('crmiAiInput').addEventListener('keydown', e => { if (e.key === 'Enter') runAiQuery(); });
    document.getElementById('crmiAiAddFile').addEventListener('click', () => document.getElementById('crmiAiFileInput').click());
    document.getElementById('crmiAiFileInput').addEventListener('change', handleAiFiles);

    syncNav();
  }

  function syncNav() {
    const isCrm = document.body.classList.contains('platform-crm');
    const showExt = isCrm && Boolean(activeExtView);
    document.body.classList.toggle('crmi-ext-active', showExt);
    document.querySelectorAll('[data-crmi-ext]').forEach(b => {
      b.classList.toggle('crmi-ext-on', showExt && b.dataset.crmiExt === activeExtView);
    });
    if (showExt) document.querySelectorAll('[data-crm-view]').forEach(b => b.classList.remove('active'));
    if (!isCrm) closeAi();
  }

  function renderExt() {
    const el = document.getElementById('crmi-ext-page');
    if (!el || !activeExtView) return;
    if (activeExtView === 'datacenter') renderDataCenter(el);
    else if (activeExtView === 'rules') renderRules(el);
  }

  // ==================== 模块 1：行业标杆级数据中心（异常预警 + 履约漏斗 + 多维归因 + 红黑榜 + 行动策略） ====================
  function renderDataCenter(el) {
    const all = bridge()?.getCreators() || [];
    const projects = [...new Set(all.map(r => (r.category || '').trim()).filter(Boolean))];
    const senders = [...new Set(all.map(r => (r.sender || '').trim()).filter(Boolean))];
    const forms = [...new Set(all.map(r => (r.contentType || '').trim()).filter(Boolean))];

    // 默认自定义日期区间：近 7 天（以库内最新记录日期为终点向前推 6 天，真实生产中即今天往前 7 天）
    const pad2 = n => String(n).padStart(2, '0');
    const fmtIso = dt => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
    const getDefault7dRange = () => {
      const dates = all.map(r => (r.publishedAt || r.date || '').trim()).filter(Boolean).sort();
      const endDt = dates.length ? new Date(dates[dates.length - 1] + 'T00:00:00') : new Date();
      const startDt = new Date(endDt.getFullYear(), endDt.getMonth(), endDt.getDate() - 6);
      return [fmtIso(startDt), fmtIso(endDt)];
    };
    if (!dcDateInited) {
      [dcStart, dcEnd] = getDefault7dRange();
      dcDateInited = true;
    }

    // 按自定义时间、项目、寄样人、内容形式动态过滤
    const rows = all.filter(r => {
      if (dcProject && (r.category || '').trim() !== dcProject) return false;
      if (dcSender && (r.sender || '').trim() !== dcSender) return false;
      if (dcForm && (r.contentType || '').trim() !== dcForm) return false;
      const dStr = (r.publishedAt || r.date || '').trim();
      if (dcStart && dStr && dStr < dcStart) return false;
      if (dcEnd && dStr && dStr > dcEnd) return false;
      return true;
    });

    const isInvalid = r => r.linkStatus === 'invalid';
    const isZero = r => !isInvalid(r) && (r.linkStatus === 'zero' || ((isUrl(r.workUrl) || r.publishedAt) && totalOf(r) === 0));
    const isValidBacklink = r => !isInvalid(r) && (isUrl(r.workUrl) || Boolean(r.publishedAt));

    const uniqueCreators = new Set(rows.map(r => (r.name || '').trim()).filter(Boolean)).size;
    const invalidRows = rows.filter(isInvalid);
    const zeroRows = rows.filter(isZero);
    const pendingInvalid = invalidRows.filter(r => !r.anomalyResolved);
    const pendingZero = zeroRows.filter(r => !r.anomalyResolved);
    const validRows = rows.filter(isValidBacklink);
    const activeRows = validRows.filter(r => totalOf(r) > 0);
    const highPotRows = validRows.filter(r => totalOf(r) >= 100);
    const bw1k = validRows.filter(r => totalOf(r) >= 1000).length;
    const authRows = validRows.filter(r => r.authorized === '是');
    const unauthHighPot = highPotRows.filter(r => r.authorized !== '是');

    const linkRate = rows.length ? Math.round(validRows.length / rows.length * 1000) / 10 : 0;
    const totInter = validRows.reduce((s, r) => s + totalOf(r), 0);
    const avgInter = validRows.length ? Math.round(totInter / validRows.length) : 0;
    const totLikes = validRows.reduce((s, r) => s + num(r.likes), 0);
    const totComments = validRows.reduce((s, r) => s + num(r.comments), 0);
    const totShares = validRows.reduce((s, r) => s + num(r.shares), 0);
    const totCollects = validRows.reduce((s, r) => s + num(r.collects), 0);

    const estCost = rows.reduce((s, r) => s + (num(r.cost) || 35), 0); // 暂无样品单价字段时按 ¥35/单估算
    const costPerValid = validRows.length ? Math.round(estCost / validRows.length) : 0;
    const cpe = totInter ? (estCost / totInter).toFixed(2) : '—';
    const authRate = validRows.length ? Math.round(authRows.length / validRows.length * 100) : 0;

    // 履约转化漏斗（5 步）
    const funnelSteps = [
      { label: '寄样总单量', val: rows.length, tone: 'f1', sub: `覆盖 ${uniqueCreators} 位达人` },
      { label: '有效反链（剔除失效）', val: validRows.length, tone: 'f2', sub: invalidRows.length ? `已剔除 ${invalidRows.length} 条失效/404` : '全部有效' },
      { label: '产生真实互动（>0）', val: activeRows.length, tone: 'f3', sub: zeroRows.length ? `${zeroRows.length} 条 0 互动待查` : '无 0 互动' },
      { label: '高潜/爆文（≥100互动）', val: highPotRows.length, tone: 'f4', sub: `其中爆文(≥1k) ${bw1k} 篇` },
      { label: '已授权可二创投流', val: authRows.length, tone: 'f5', sub: unauthHighPot.length ? `${unauthHighPot.length} 篇高潜待补授权` : '高潜均已授权' }
    ];

    // 聚合工具：按项目 / 按寄样人 / 按赛道
    const groupBy = (keyFn, fallback) => {
      const m = new Map();
      rows.forEach(r => {
        const k = (keyFn(r) || '').trim() || fallback;
        const cur = m.get(k) || { name: k, total: 0, valid: 0, invalid: 0, zero: 0, inter: 0, high: 0 };
        cur.total++;
        if (isInvalid(r)) cur.invalid++;
        else if (isValidBacklink(r)) {
          cur.valid++;
          const it = totalOf(r);
          cur.inter += it;
          if (it === 0) cur.zero++;
          if (it >= 100) cur.high++;
        }
        m.set(k, cur);
      });
      return [...m.values()].sort((a, b) => b.inter - a.inter || b.valid - a.valid || b.total - a.total);
    };
    const projList = groupBy(r => r.category, '未分类项目');
    const senderList = groupBy(r => r.sender, '未填寄样人');
    const trackList = groupBy(r => r.track, '未标赛道');

    // 单品 Top 10 聚合（支持搜品名，防止几万 SKU 平铺）
    const skuAll = groupBy(r => (r.productName || '').split('\n')[0], '未填产品').filter(s => s.name !== '未填产品');
    const skuQ = dcSkuQuery.trim().toLowerCase();
    const skuList = (skuQ ? skuAll.filter(s => s.name.toLowerCase().includes(skuQ)) : skuAll).slice(0, 10);

    const activeRankList = dcRankTab === 'sender'
      ? senderList
      : (dcRankTab === 'track' ? trackList : (dcRankTab === 'sku' ? skuList : projList));
    const maxRankInter = Math.max(1, ...activeRankList.map(x => x.inter));

    // 走势图跟随全局自定义日期区间，按跨度自动适配（≤14天按日 / 15-90天按周 / >90天按月）
    const niceMax = (v, steps = 4) => {
      if (v <= 0) return steps;
      const raw = v / steps;
      const mag = Math.pow(10, Math.floor(Math.log10(raw)));
      const norm = raw / mag;
      const step = norm <= 1 ? mag : (norm <= 2 ? 2 * mag : (norm <= 5 ? 5 * mag : 10 * mag));
      return step * steps;
    };
    const buildTrendBuckets = () => {
      const [defS, defE] = getDefault7dRange();
      const sDt = new Date((dcStart || defS) + 'T00:00:00');
      const eDt = new Date((dcEnd || defE) + 'T00:00:00');
      const spanDays = Math.max(1, Math.round((eDt.getTime() - sDt.getTime()) / 86400000) + 1);
      const dated = rows.map(r => ({ r, ds: (r.publishedAt || r.date || '').trim(), d: new Date((r.publishedAt || r.date || '') + 'T00:00:00') })).filter(x => !Number.isNaN(x.d.getTime()));
      const buckets = [];
      if (spanDays <= 14) {
        for (let i = 0; i < spanDays; i++) {
          const dt = new Date(sDt.getFullYear(), sDt.getMonth(), sDt.getDate() + i);
          const key = fmtIso(dt);
          buckets.push({ key, label: `${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`, full: key, valid: 0, inter: 0 });
        }
        dated.forEach(({ r, ds }) => {
          const b = buckets.find(x => x.key === ds);
          if (b && isValidBacklink(r)) { b.valid++; b.inter += totalOf(r); }
        });
      } else if (spanDays <= 90) {
        const cur = new Date(sDt.getTime());
        while (cur.getTime() <= eDt.getTime()) {
          const we = new Date(Math.min(eDt.getTime(), cur.getTime() + 6 * 86400000));
          buckets.push({
            start: cur.getTime(),
            end: we.getTime() + 86399999,
            label: `${pad2(cur.getMonth() + 1)}/${pad2(cur.getDate())}周`,
            full: `${fmtIso(cur)} ~ ${fmtIso(we)}`,
            valid: 0,
            inter: 0
          });
          cur.setDate(cur.getDate() + 7);
        }
        dated.forEach(({ r, d }) => {
          const t = d.getTime();
          const b = buckets.find(x => t >= x.start && t <= x.end);
          if (b && isValidBacklink(r)) { b.valid++; b.inter += totalOf(r); }
        });
      } else {
        const cur = new Date(sDt.getFullYear(), sDt.getMonth(), 1);
        const endM = new Date(eDt.getFullYear(), eDt.getMonth(), 1);
        while (cur.getTime() <= endM.getTime()) {
          const key = `${cur.getFullYear()}-${pad2(cur.getMonth() + 1)}`;
          buckets.push({ key, label: `${cur.getMonth() + 1}月`, full: `${cur.getFullYear()}年${cur.getMonth() + 1}月`, valid: 0, inter: 0 });
          cur.setMonth(cur.getMonth() + 1);
        }
        dated.forEach(({ r, d }) => {
          const k = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
          const b = buckets.find(x => x.key === k);
          if (b && isValidBacklink(r)) { b.valid++; b.inter += totalOf(r); }
        });
      }
      return buckets;
    };
    const trendList = buildTrendBuckets();
    const buildTrendChartHtml = list => {
      const W = 540, H = 224, padL = 42, padR = 36, padT = 22, padB = 34;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const maxInter = niceMax(Math.max(40, ...list.map(x => x.inter)), 4);
      const maxValid = niceMax(Math.max(4, ...list.map(x => x.valid)), 4);
      const n = list.length;
      const colW = plotW / n;
      const xOf = i => padL + colW * (i + 0.5);
      const yInter = v => padT + plotH - (v / maxInter) * plotH;
      const yValid = v => padT + plotH - (v / maxValid) * plotH;

      const grids = [0, 1, 2, 3, 4].map(step => {
        const ratio = step / 4;
        const y = padT + plotH - ratio * plotH;
        const iv = Math.round(maxInter * ratio);
        const vv = Math.round(maxValid * ratio);
        return `
          <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${step === 0 ? '#E5E7EB' : '#F1F3F8'}" ${step === 0 ? '' : 'stroke-dasharray="3 3"'} />
          <text x="${padL - 8}" y="${y + 3.5}" text-anchor="end" fill="#94A3B8" font-size="10.5">${fmtW(iv)}</text>
          <text x="${W - padR + 8}" y="${y + 3.5}" text-anchor="start" fill="#94A3B8" font-size="10.5">${vv}</text>
        `;
      }).join('');

      const bars = list.map((d, i) => {
        const cx = xOf(i);
        const topY = yValid(d.valid);
        const bh = Math.max(0, padT + plotH - topY);
        return bh > 0
          ? `<rect class="crmi-tbar" data-tidx="${i}" x="${(cx - 10).toFixed(1)}" y="${topY.toFixed(1)}" width="20" height="${bh.toFixed(1)}" rx="5" fill="url(#crmiBarGrad)" />`
          : '';
      }).join('');

      // 平滑三次贝塞尔曲线（防越界压平）
      const pts = list.map((d, i) => [xOf(i), yInter(d.inter)]);
      let smoothD = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        const mx = (x0 + x1) / 2;
        smoothD += ` C${mx.toFixed(1)},${y0.toFixed(1)} ${mx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
      }
      const areaD = `${smoothD} L${pts[pts.length - 1][0].toFixed(1)},${(padT + plotH).toFixed(1)} L${pts[0][0].toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

      const cols = list.map((d, i) => {
        const [x, y] = pts[i];
        const avg = d.valid ? Math.round(d.inter / d.valid) : 0;
        return `
          <g class="crmi-tcol" data-tidx="${i}" data-tlabel="${esc(d.full)}" data-tinter="${d.inter}" data-tvalid="${d.valid}" data-tavg="${avg}">
            <rect x="${(padL + colW * i).toFixed(1)}" y="${padT}" width="${colW.toFixed(1)}" height="${plotH}" fill="transparent" />
            <line class="crmi-tguide" x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke="#C7D2FE" stroke-dasharray="3 3" opacity="0" />
            <circle class="crmi-tdot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${d.inter > 0 ? 4 : 3}" fill="#FFFFFF" stroke="#5B5CE6" stroke-width="2.2" />
            <text x="${x.toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#64748B" font-size="11">${esc(d.label)}</text>
          </g>
        `;
      }).join('');

      return `
        <div class="crmi-trend-stage">
          <svg viewBox="0 0 ${W} ${H}" class="crmi-trend-svg" role="img" aria-label="反链与互动走势图">
            <defs>
              <linearGradient id="crmiTrendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#5B5CE6" stop-opacity="0.18" />
                <stop offset="100%" stop-color="#5B5CE6" stop-opacity="0.01" />
              </linearGradient>
              <linearGradient id="crmiBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#93C5FD" stop-opacity="0.55" />
                <stop offset="100%" stop-color="#DBEAFE" stop-opacity="0.35" />
              </linearGradient>
            </defs>
            ${grids}
            ${bars}
            <path d="${areaD}" fill="url(#crmiTrendGrad)" />
            <path d="${smoothD}" fill="none" stroke="#5B5CE6" stroke-width="2.2" stroke-linecap="round" />
            ${cols}
          </svg>
          <div class="crmi-trend-tip" id="crmiTrendTip" hidden></div>
        </div>
      `;
    };

    // 作品列表（未处理的异常才留在待处理，处理后自动消失）
    const topWorks = [...validRows].sort((a, b) => totalOf(b) - totalOf(a)).slice(0, 5);
    const anomalyWorks = [...pendingInvalid, ...pendingZero];

    // 异常预警汇总文案（仅统计尚未处理的异常）
    const alerts = [];
    if (pendingInvalid.length) alerts.push(`<b>${pendingInvalid.length} 条</b>待核实失效链（404/已删）`);
    if (pendingZero.length) alerts.push(`<b>${pendingZero.length} 条</b>待排查 0 互动作品`);
    if (unauthHighPot.length) alerts.push(`<b>${unauthHighPot.length} 篇</b>高潜内容未拿授权`);

    // 自定义日期筛选展示文案（默认近 7 天）
    const [defStart, defEnd] = getDefault7dRange();
    const isCustomChanged = (dcStart !== defStart || dcEnd !== defEnd);
    const dateLabel = `${dcStart || defStart} 至 ${dcEnd || defEnd}`;

    const icCal = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
    const icChev = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
    const icBox = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>';
    const icLink = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
    const icHeart = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
    const icCoin = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-5 0c0 2 5 1.5 5 4a2.5 2.5 0 0 1-5 0"/><path d="M12 6v1.5M12 16.5V18"/></svg>';
    const icFlame = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c1 4-2 6-2 10a4 4 0 0 0 8 0c0-3-2-5-2-7 2 1 5 4 5 8a9 9 0 1 1-18 0c0-4 3-7 5-9 0 2 1 3 2 3 0-2 1-4 2-5z"/></svg>';

    el.innerHTML = `
      <div class="crmi-head">
        <div>
          <h1>数据中心</h1>
        </div>
      </div>

      <!-- 统一筛选栏：仅提供自定义日期范围（默认近 7 天）+ 多维筛选 -->
      <div class="crmi-filter-bar">
        <div class="crmi-filter-group">
          <div class="crmi-dp-wrap" id="crmiDpWrap">
            <button type="button" class="crmi-dp-trigger ${isCustomChanged?'is-active':''}" id="crmiDpBtn" aria-expanded="false">
              ${icCal}
              <span>${esc(dateLabel)}</span>
              ${icChev}
            </button>
            <div class="crmi-dp-pop is-single" id="crmiDpPop">
              <div class="crmi-dp-custom">
                <div class="crmi-dp-title">自定义日期范围（默认近 7 天）</div>
                <label class="crmi-dp-field"><span>开始日期</span><input type="date" id="crmiDcStart" value="${esc(dcStart)}" /></label>
                <label class="crmi-dp-field"><span>结束日期</span><input type="date" id="crmiDcEnd" value="${esc(dcEnd)}" /></label>
                <div class="crmi-dp-foot">
                  <button type="button" class="crmi-btn crmi-btn-sm" id="crmiDpReset7">恢复近 7 天</button>
                  <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-primary" id="crmiDpApply">确定</button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="crmi-filter-group">
          <select class="crmi-select" id="crmiDcProj">
            <option value="">全部项目 / 品类</option>
            ${projects.map(p => `<option value="${esc(p)}" ${dcProject===p?'selected':''}>${esc(p)}</option>`).join('')}
          </select>
          <select class="crmi-select" id="crmiDcSender">
            <option value="">全部寄样人</option>
            ${senders.map(s => `<option value="${esc(s)}" ${dcSender===s?'selected':''}>${esc(s)}</option>`).join('')}
          </select>
          <select class="crmi-select" id="crmiDcForm">
            <option value="">全部内容形式</option>
            ${forms.map(f => `<option value="${esc(f)}" ${dcForm===f?'selected':''}>${esc(f)}</option>`).join('')}
          </select>
          ${(isCustomChanged||dcProject||dcSender||dcForm) ? '<button type="button" class="crmi-btn crmi-btn-sm" id="crmiDcReset">重置筛选</button>' : ''}
        </div>
      </div>

      ${alerts.length ? `
        <!-- 异常风险智能预警条 -->
        <div class="crmi-alert-bar">
          <div class="crmi-alert-left">
            <span class="crmi-alert-dot"></span>
            <span>当前监测到风险与机会：${alerts.join(' · ')}</span>
          </div>
          <button type="button" class="crmi-alert-link" id="crmiJumpAnomaly">定位异常清单 ↓</button>
        </div>
      ` : ''}

      <!-- 第一层：4 张严谨口径 KPI 卡（100% 真实字段） -->
      <div class="crmi-kpi-4">
        <div class="crmi-kpi-card">
          <div class="crmi-kpi-top"><span class="crmi-kpi-label">寄样总单量</span><span class="crmi-kpi-icon">${icBox}</span></div>
          <div class="crmi-kpi-val">${fmt(rows.length)}</div>
          <div class="crmi-kpi-sub">覆盖 <b>${fmt(uniqueCreators)}</b> 位去重达人</div>
        </div>
        <div class="crmi-kpi-card">
          <div class="crmi-kpi-top"><span class="crmi-kpi-label">有效反链（剔除失效）</span><span class="crmi-kpi-icon is-purple">${icLink}</span></div>
          <div class="crmi-kpi-val" style="color:var(--ci-brand)">${fmt(validRows.length)}<span class="crmi-kpi-unit">/ ${rows.length}</span></div>
          <div>
            <div class="crmi-kpi-sub">
              <span class="crmi-tag crmi-t-brand">有效率 ${linkRate}%</span>
              ${invalidRows.length ? `<span class="crmi-tag crmi-t-red">异常 ${invalidRows.length} 条</span>` : ''}
            </div>
            <div class="crmi-mini-bar"><div class="crmi-mini-fill" style="width:${Math.min(100, linkRate)}%"></div></div>
          </div>
        </div>
        <div class="crmi-kpi-card">
          <div class="crmi-kpi-top"><span class="crmi-kpi-label">累计总互动</span><span class="crmi-kpi-icon is-cyan">${icHeart}</span></div>
          <div class="crmi-kpi-val">${fmtW(totInter)}</div>
          <div class="crmi-kpi-sub">篇均 <b>${fmt(avgInter)}</b> · 赞${fmtW(totLikes)} 评${fmtW(totComments)} 转${fmtW(totShares)} 藏${fmtW(totCollects)}</div>
        </div>
        <div class="crmi-kpi-card">
          <div class="crmi-kpi-top"><span class="crmi-kpi-label">高潜产出 & 授权</span><span class="crmi-kpi-icon is-green">${icFlame}</span></div>
          <div class="crmi-kpi-val">${fmt(highPotRows.length)}<span class="crmi-kpi-unit">篇高潜</span></div>
          <div class="crmi-kpi-sub"><span class="crmi-tag crmi-t-green">授权 ${authRows.length} 篇 (${authRate}%)</span><span>爆文 ${bw1k}</span></div>
        </div>
      </div>

      <!-- 第二层：寄样履约漏斗 + 多维归因排行（项目/寄样人/赛道 3 Tab） -->
      <div class="crmi-grid-2">
        <div class="crmi-card">
          <div class="crmi-card-head">
            <div>
              <div class="crmi-card-title">寄样履约全链路漏斗</div>
              <div class="crmi-card-desc">诊断从寄样到授权二创的每一步转化与流失卡点</div>
            </div>
          </div>
          <div class="crmi-funnel">
            ${funnelSteps.map((st, i) => {
              const pct = rows.length ? Math.round(st.val / rows.length * 100) : 0;
              const prev = i > 0 ? funnelSteps[i - 1].val : st.val;
              const stepRate = prev ? Math.round(st.val / prev * 100) : 0;
              return `
                <div class="crmi-funnel-row">
                  <div class="crmi-funnel-meta">
                    <span><strong>${st.label}</strong> <small>${st.sub}</small></span>
                    <span class="crmi-funnel-num"><b>${st.val}</b><em>${i === 0 ? '100%' : `较上步 ${stepRate}% · 占总 ${pct}%`}</em></span>
                  </div>
                  <div class="crmi-funnel-track">
                    <div class="crmi-funnel-bar ${st.tone}" style="width:${st.val ? Math.max(8, pct) : 0}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="crmi-card">
          <div class="crmi-card-head">
            <div>
              <div class="crmi-card-title">多维效果归因排行</div>
              <div class="crmi-card-desc">切换视角查看项目产出、媒介人效、达人赛道与头部单品 Top 10</div>
            </div>
            <div class="crmi-mini-tabs" role="tablist">
              <button type="button" class="${dcRankTab==='project'?'active':''}" data-ranktab="project">项目/品类</button>
              <button type="button" class="${dcRankTab==='sender'?'active':''}" data-ranktab="sender">媒介人效</button>
              <button type="button" class="${dcRankTab==='track'?'active':''}" data-ranktab="track">达人赛道</button>
              <button type="button" class="${dcRankTab==='sku'?'active':''}" data-ranktab="sku">单品 Top 10</button>
            </div>
          </div>
          ${dcRankTab === 'sku' ? `
            <div class="crmi-sku-search-row">
              <input type="search" id="crmiSkuSearch" class="crmi-sku-search" value="${esc(dcSkuQuery)}" placeholder="搜索单品名称（当前仅展示 Top 10）" />
            </div>
          ` : ''}
          ${activeRankList.length ? activeRankList.map((p, idx) => {
            const pct = p.inter ? Math.max(8, Math.round(p.inter / maxRankInter * 100)) : 0;
            const lr = p.total ? Math.round(p.valid / p.total * 100) : 0;
            const avg = p.valid ? Math.round(p.inter / p.valid) : 0;
            return `
              <div class="crmi-bar-row">
                <div class="crmi-bar-label">
                  <span style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0">
                    <span class="crmi-rank ${idx<3?'r'+(idx+1):''}">${idx+1}</span>
                    <strong style="max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(p.name)}">${esc(p.name)}</strong>
                    <span style="color:#8B95A5;font-size:11.5px">有效 ${p.valid}/${p.total} (${lr}%) · 篇均 ${fmt(avg)}</span>
                    ${p.invalid ? `<span class="crmi-tag crmi-t-red">失效 ${p.invalid}</span>` : ''}
                  </span>
                  <span class="crmi-num" style="color:${p.inter?'var(--ci-brand)':'#9CA3AF'};flex-shrink:0">${fmtW(p.inter)} 互动</span>
                </div>
                <div class="crmi-bar-track"><div class="crmi-bar-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          }).join('') : '<div style="color:#9CA3AF;padding:24px 0;text-align:center">当前筛选条件下暂无数据</div>'}
        </div>
      </div>

      <!-- 第三层：反链与互动走势图（跟随自定义时间，自动适配日/周/月） + 重点作品与异常监控 -->
      <div class="crmi-grid-2" id="crmiWorkSection">
        <div class="crmi-card">
          <div class="crmi-card-head">
            <div>
              <div class="crmi-card-title">反链与互动走势</div>
              <div class="crmi-card-desc">跟随顶部日期范围，左轴为总互动曲线、右轴为有效反链篇数</div>
            </div>
            <div class="crmi-trend-legend">
              <span><i style="background:#5B5CE6"></i>总互动</span>
              <span><i style="background:#93C5FD"></i>有效反链</span>
            </div>
          </div>
          <div class="crmi-trend-wrap">
            ${buildTrendChartHtml(trendList)}
          </div>
        </div>

        <div class="crmi-card">
          <div class="crmi-card-head">
            <div>
              <div class="crmi-card-title">重点作品与异常监控</div>
              <div class="crmi-card-desc">高潜作品抓复投补授权 · 异常按「寄样人」自动归属，处理完结后自动移出</div>
            </div>
            <div class="crmi-mini-tabs" role="tablist">
              <button type="button" class="${dcWorkTab==='top'?'active':''}" data-worktab="top">高潜 Top (${topWorks.length})</button>
              <button type="button" class="${dcWorkTab==='anomaly'?'active is-red':''}" data-worktab="anomaly">异常待处理 (${anomalyWorks.length})</button>
            </div>
          </div>
          <div class="crmi-work-list">
            ${dcWorkTab === 'top' ? (
              topWorks.length ? topWorks.map((r, i) => `
                <div class="crmi-work-item">
                  <div class="crmi-work-main">
                    <div class="crmi-work-title">
                      <span class="crmi-rank ${i<3?'r'+(i+1):''}">${i+1}</span>
                      <strong>${esc(r.name)}</strong>
                      <span class="crmi-tag ${r.authorized==='是'?'crmi-t-green':'crmi-t-amber'}">${r.authorized==='是'?'已授权':'未授权'}</span>
                    </div>
                    <div class="crmi-work-sub">${esc((r.productName||'').split('\n')[0].slice(0, 26))} · 负责人 ${esc(r.sender||'—')}</div>
                    <div class="crmi-work-metrics">总互动 <b>${fmt(totalOf(r))}</b>（赞${fmt(r.likes)} · 评${fmt(r.comments)} · 转${fmt(r.shares)} · 藏${fmt(r.collects)}）</div>
                  </div>
                  <div class="crmi-work-ops">
                    ${r.authorized !== '是' && totalOf(r) >= 100
                      ? `<button type="button" class="crmi-btn crmi-btn-sm crmi-btn-soft" data-dc-ai-id="${esc(r.id)}" data-dc-ai-q="帮我写一段发给「${esc(r.name)}」的微信话术，表扬她这条 ${totalOf(r)} 互动的作品并沟通补签二创投流授权">补签授权话术</button>`
                      : `<button type="button" class="crmi-btn crmi-btn-sm" data-dc-ai-id="${esc(r.id)}" data-dc-ai-q="帮我分析「${esc(r.name)}」这条高互动作品的爆款原因，并给出下一步复投选品建议">AI 复盘</button>`}
                  </div>
                </div>
              `).join('') : '<div style="color:#9CA3AF;padding:24px 0;text-align:center">暂无有效作品数据</div>'
            ) : (
              anomalyWorks.length ? anomalyWorks.map(r => {
                const inv = isInvalid(r);
                const owner = r.sender || '未分配';
                return `
                  <div class="crmi-work-item is-anomaly-item">
                    <div class="crmi-work-main">
                      <div class="crmi-work-title">
                        <span class="crmi-tag ${inv?'crmi-t-red':'crmi-t-amber'}">${inv?'链接失效 404':'0 互动限流'}</span>
                        <strong>${esc(r.name)}</strong>
                        <span class="crmi-owner-pill">责任人：${esc(owner)}</span>
                      </div>
                      <div class="crmi-work-sub">${esc((r.productName||'').split('\n')[0].slice(0, 28))}</div>
                      <div class="crmi-work-metrics" style="color:${inv?'#DC2626':'#B45309'}">${esc(r.linkStatusNote || (inv ? '视频已删除或设为私密' : '发布后 0 互动，疑似限流'))}</div>
                    </div>
                    <div class="crmi-work-ops crmi-work-ops-row">
                      <button type="button" class="crmi-btn crmi-btn-sm" data-dc-remind="${esc(owner)}" data-dc-remind-name="${esc(r.name)}">催办 ${esc(owner)}</button>
                      <button type="button" class="crmi-btn crmi-btn-sm crmi-btn-soft" data-dc-resolve="${esc(r.id)}">标记已处理</button>
                    </div>
                  </div>
                `;
              }).join('') : '<div style="color:#059669;padding:28px 0;text-align:center;font-weight:600">当前筛选下待处理异常已全部清零 🎉</div>'
            )}
          </div>
        </div>
      </div>
    `;

    // 自定义日期选择器交互（默认近 7 天）
    const dpBtn = el.querySelector('#crmiDpBtn');
    const dpPop = el.querySelector('#crmiDpPop');
    dpBtn?.addEventListener('click', e => {
      e.stopPropagation();
      const open = dpPop.classList.toggle('open');
      dpBtn.setAttribute('aria-expanded', String(open));
    });
    dpPop?.addEventListener('click', e => e.stopPropagation());
    el.querySelector('#crmiDpReset7')?.addEventListener('click', () => {
      [dcStart, dcEnd] = getDefault7dRange();
      renderDataCenter(el);
    });
    el.querySelector('#crmiDpApply')?.addEventListener('click', () => {
      const s = el.querySelector('#crmiDcStart').value;
      const e = el.querySelector('#crmiDcEnd').value;
      if (s && e && s > e) { toast('开始日期不能晚于结束日期'); return; }
      dcStart = s || defStart;
      dcEnd = e || defEnd;
      renderDataCenter(el);
    });
    const closeDpOnce = e => {
      if (!e.target.closest('#crmiDpWrap')) {
        dpPop?.classList.remove('open');
        dpBtn?.setAttribute('aria-expanded', 'false');
      }
    };
    document.removeEventListener('click', window.__crmiCloseDp);
    window.__crmiCloseDp = closeDpOnce;
    document.addEventListener('click', closeDpOnce);

    // 催办责任人 & 标记已处理（处理后立刻移出异常待办）
    el.querySelectorAll('[data-dc-remind]').forEach(b => b.addEventListener('click', () => {
      toast(`已向责任人「${b.dataset.dcRemind}」发送企微/系统催办提醒（达人：${b.dataset.dcRemindName}）`);
    }));
    el.querySelectorAll('[data-dc-resolve]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.dcResolve;
      const br = bridge();
      if (!br) return;
      const target = br.getCreators().find(x => x.id === id);
      const next = br.getCreators().map(r => r.id === id ? {
        ...r,
        anomalyResolved: true,
        mark: { ...(r.mark || { tags: [], note: '', group: '' }), note: `${(r.mark?.note || '').replace(/（已处理.*$/, '')}（已处理 ${nowStamp()}）` }
      } : r);
      br.updateCreators(next);
      renderDataCenter(el);
      toast(`已将「${target?.name || '该记录'}」标记为已处理并移出异常待办`);
    }));

    el.querySelector('#crmiDcProj').addEventListener('change', e => { dcProject = e.target.value; renderDataCenter(el); });
    el.querySelector('#crmiDcSender').addEventListener('change', e => { dcSender = e.target.value; renderDataCenter(el); });
    el.querySelector('#crmiDcForm').addEventListener('change', e => { dcForm = e.target.value; renderDataCenter(el); });
    el.querySelector('#crmiDcReset')?.addEventListener('click', () => { [dcStart, dcEnd] = getDefault7dRange(); dcProject = ''; dcSender = ''; dcForm = ''; renderDataCenter(el); });
    el.querySelectorAll('[data-ranktab]').forEach(b => b.addEventListener('click', () => { dcRankTab = b.dataset.ranktab; renderDataCenter(el); }));
    const tipEl = el.querySelector('#crmiTrendTip');
    const stageEl = el.querySelector('.crmi-trend-stage');
    el.querySelectorAll('.crmi-tcol').forEach(g => {
      g.addEventListener('mouseenter', e => {
        g.querySelector('.crmi-tguide')?.setAttribute('opacity', '1');
        g.querySelector('.crmi-tdot')?.setAttribute('r', '5.5');
        if (!tipEl || !stageEl) return;
        tipEl.innerHTML = `<div class="crmi-tt-h">${esc(g.dataset.tlabel)}</div><div>总互动：<b>${fmt(g.dataset.tinter)}</b></div><div>有效反链：<b>${fmt(g.dataset.tvalid)} 篇</b></div><div>篇均互动：<b>${fmt(g.dataset.tavg)}</b></div>`;
        tipEl.hidden = false;
        const rect = stageEl.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const left = x > rect.width * 0.62 ? Math.max(8, x - 156) : Math.min(rect.width - 156, x + 14);
        tipEl.style.left = left + 'px';
        tipEl.style.top = '18px';
      });
      g.addEventListener('mouseleave', () => {
        g.querySelector('.crmi-tguide')?.setAttribute('opacity', '0');
        g.querySelector('.crmi-tdot')?.setAttribute('r', Number(g.dataset.tinter) > 0 ? '4' : '3');
        if (tipEl) tipEl.hidden = true;
      });
    });
    el.querySelector('#crmiSkuSearch')?.addEventListener('input', e => {
      dcSkuQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderDataCenter(el);
      const inp = el.querySelector('#crmiSkuSearch');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    });
    el.querySelectorAll('[data-worktab]').forEach(b => b.addEventListener('click', () => { dcWorkTab = b.dataset.worktab; renderDataCenter(el); }));
    const jumpToAnomaly = () => {
      dcWorkTab = 'anomaly';
      renderDataCenter(el);
      document.getElementById('crmiWorkSection')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    el.querySelector('#crmiJumpAnomaly')?.addEventListener('click', jumpToAnomaly);
    el.querySelector('#crmiStratAnomaly')?.addEventListener('click', jumpToAnomaly);
    el.querySelectorAll('[data-dc-ai-q]').forEach(b => b.addEventListener('click', () => {
      openAiAssistant(b.dataset.dcAiId || null);
      runAiQuery(b.dataset.dcAiQ);
    }));
  }

  // ==================== 模块 2：达人反链（物流签收 + 7天自动追踪 + 无水印扒取） ====================
  function renderBacklinks(el) {
    const all = bridge()?.getCreators() || [];
    const enriched = all.map((r, idx) => {
      const hasWork = isUrl(r.workUrl);
      const trackNo = r.trackingNo || ('YT76304' + String(10080 + idx * 17));
      const daysSince = r.date ? Math.max(0, Math.round((Date.now() - Date.parse(r.date)) / 86400000)) : 5;
      const shipStatus = (!hasWork && daysSince <= 2) ? '运输中' : '已签收';
      const shipDays = shipStatus === '已签收' ? Math.max(1, daysSince - 2) : 0;
      const isOverdue = !hasWork && shipStatus === '已签收' && shipDays >= 10;
      const trackDay = hasWork ? ((idx % 7) + 1) : 0;
      const authYes = r.authorized === '是';
      return { ...r, hasWork, trackNo, shipStatus, shipDays, isOverdue, trackDay, authYes };
    });

    const filtered = enriched.filter(r => {
      if (blFilter === 'shipping') return r.shipStatus === '运输中';
      if (blFilter === 'pending') return !r.hasWork && r.shipStatus === '已签收' && !r.isOverdue;
      if (blFilter === 'overdue') return r.isOverdue;
      if (blFilter === 'tracking') return r.hasWork;
      if (blFilter === 'auth') return r.hasWork && r.authYes;
      return true;
    });

    el.innerHTML = `
      <div class="crmi-head">
        <div>
          <h1>达人反链 & 素材扒取</h1>
          <p>物流签收自动倒计时 · 前 7 天每日自动更新互动（支持随时手点刷新） · 已授权视频一键无水印扒取</p>
        </div>
        <div class="crmi-actions">
          <button type="button" class="crmi-btn" id="crmiBlLogi">同步物流签收状态</button>
          <button type="button" class="crmi-btn crmi-btn-primary" id="crmiBlSync">批量刷新互动</button>
        </div>
      </div>

      <div class="crmi-pill-bar">
        <button type="button" class="crmi-filter-pill ${blFilter==='all'?'active':''}" data-blf="all">全部 (${enriched.length})</button>
        <button type="button" class="crmi-filter-pill ${blFilter==='shipping'?'active':''}" data-blf="shipping">运输中 (${enriched.filter(x=>x.shipStatus==='运输中').length})</button>
        <button type="button" class="crmi-filter-pill ${blFilter==='pending'?'active':''}" data-blf="pending">已签收待发 (${enriched.filter(x=>!x.hasWork&&x.shipStatus==='已签收'&&!x.isOverdue).length})</button>
        <button type="button" class="crmi-filter-pill ${blFilter==='overdue'?'active':''}" data-blf="overdue">超期未反链 (${enriched.filter(x=>x.isOverdue).length})</button>
        <button type="button" class="crmi-filter-pill ${blFilter==='tracking'?'active':''}" data-blf="tracking">7天追踪中 (${enriched.filter(x=>x.hasWork).length})</button>
        <button type="button" class="crmi-filter-pill ${blFilter==='auth'?'active':''}" data-blf="auth">已授权可扒用 (${enriched.filter(x=>x.hasWork&&x.authYes).length})</button>
      </div>

      <div class="crmi-card">
        <div class="crmi-table-wrap">
          <table class="crmi-table">
            <thead>
              <tr><th>达人 / 寄样产品</th><th>物流签收</th><th>作品链接 & 7天追踪</th><th style="text-align:right">最新互动</th><th>授权</th><th>操作</th></tr>
            </thead>
            <tbody>
              ${filtered.map(r => `
                <tr>
                  <td><strong>${esc(r.name)}</strong><div class="crmi-sub">${esc((r.productName || '未填产品').slice(0, 26))} · ${esc(r.sender || '未填寄样人')}</div></td>
                  <td>
                    <span class="crmi-tag ${r.shipStatus==='运输中'?'crmi-t-gray':(r.isOverdue?'crmi-t-red':'crmi-t-green')}">
                      ${r.shipStatus==='运输中' ? '运输中' : (r.hasWork ? '已签收并反链' : `已签收第 ${r.shipDays} 天`)}
                    </span>
                    <div class="crmi-sub">${esc(r.trackNo)}</div>
                  </td>
                  <td>
                    ${r.hasWork
                      ? `<a href="${esc(r.workUrl)}" target="_blank" rel="noopener" style="color:var(--ci-brand);font-weight:600;text-decoration:none">查看原视频 ↗</a>
                         <div class="crmi-sub">${r.trackDay < 7 ? `前7天自动更新（第 ${r.trackDay}/7 天）` : '已完成7天追踪'}</div>`
                      : `<span class="crmi-tag ${r.isOverdue?'crmi-t-red':'crmi-t-amber'}">${r.isOverdue ? '超期未交链' : '待发布'}</span>`}
                  </td>
                  <td style="text-align:right">
                    ${totalOf(r) ? `<div class="crmi-num" style="color:var(--ci-brand)">${fmt(totalOf(r))}</div><div class="crmi-sub">赞${fmtW(num(r.likes))} 转${fmtW(num(r.shares))}</div>` : '<span style="color:#9CA3AF">—</span>'}
                  </td>
                  <td><span class="crmi-tag ${r.authYes?'crmi-t-green':'crmi-t-gray'}">${r.authYes ? '已授权' : '未授权'}</span></td>
                  <td style="white-space:nowrap">
                    ${r.hasWork
                      ? `<button type="button" class="crmi-btn crmi-btn-sm" data-bl-refresh="${esc(r.id)}">手动刷新</button>
                         <button type="button" class="crmi-btn crmi-btn-sm ${r.authYes?'crmi-btn-soft':''}" data-bl-scrape="${esc(r.id)}" ${r.authYes?'':'disabled title="未授权禁止扒取"'} style="margin-left:4px">无水印扒取</button>`
                      : `<button type="button" class="crmi-btn crmi-btn-sm crmi-btn-soft" data-crmi-ai="${esc(r.id)}">AI 写催链话术</button>`}
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="6" style="text-align:center;color:#9CA3AF;padding:28px">暂无记录</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-blf]').forEach(b => b.addEventListener('click', () => { blFilter = b.dataset.blf; renderBacklinks(el); }));
    el.querySelector('#crmiBlLogi').addEventListener('click', () => toast('已同步最新快递签收状态'));
    el.querySelector('#crmiBlSync').addEventListener('click', openSyncModal);
    el.querySelectorAll('[data-bl-refresh]').forEach(b => b.addEventListener('click', () => refreshSingle(b.dataset.blRefresh, el)));
    el.querySelectorAll('[data-bl-scrape]').forEach(b => b.addEventListener('click', () => openScrape(b.dataset.blScrape)));
  }

  function refreshSingle(id, el) {
    const b = bridge();
    if (!b) return;
    const next = b.getCreators().map((r, i) => {
      if (r.id !== id) return r;
      const lk = (num(r.likes) || (3200 + i * 1900)) + 260;
      const cm = (num(r.comments) || Math.round(lk * 0.03)) + 12;
      const sh = (num(r.shares) || Math.round(lk * 0.25)) + 65;
      const cl = (num(r.collects) || Math.round(lk * 0.1)) + 28;
      return { ...r, likes: String(lk), comments: String(cm), shares: String(sh), collects: String(cl), totalInteractions: String(lk + cm + sh + cl) };
    });
    b.updateCreators(next);
    renderBacklinks(el);
    toast('已手动刷新该视频最新互动数据');
  }

  function openScrape(id) {
    const r = (bridge()?.getCreators() || []).find(x => x.id === id);
    if (!r) return;
    document.getElementById('crmiScrapeBody').innerHTML = `
      <div>达人：<strong>${esc(r.name)}</strong>（已核验授权）</div>
      <div>产品：<strong>${esc(r.productName || '未填')}</strong></div>
      <div style="margin-top:10px;padding:10px 12px;background:#F8F9FC;border-radius:9px;border:1px solid #EAEDF3">
        已解析出 <b>1080P 无水印 MP4 原片</b>，点击确认即可下载本地，并自动标记为「已扒用」、推送至创作平台素材库。
      </div>
    `;
    document.getElementById('crmiScrapeGo').onclick = () => {
      const b = bridge();
      if (b) b.updateCreators(b.getCreators().map(x => x.id === id ? { ...x, scraped: '是', authorized: '是' } : x));
      closeScrape();
      if (activeExtView === 'backlinks') renderExt();
      toast('无水印原片已开始下载，并同步标记「已扒用」');
    };
    document.getElementById('crmiScrapeModal').classList.add('open');
  }
  function closeScrape() { document.getElementById('crmiScrapeModal').classList.remove('open'); }

  // ==================== 模块 3：协作规则 ====================
  function renderRules(el) {
    el.innerHTML = `
      <div class="crmi-head"><div><h1>团队协作与自动化规则</h1><p>统一防撞单公私海、签收倒计时、前 7 天自动更新与 AI 存档机制</p></div></div>
      <div class="crmi-grid-2">
        <div class="crmi-card">
          <div class="crmi-card-title" style="margin-bottom:10px">防撞单与公私海规则</div>
          <ul style="padding-left:18px;display:grid;gap:8px;font-size:12.5px;color:#4B5563">
            <li>查重主键优先级：抖音/小红书主页 UID > 手机号 > 达人昵称。</li>
            <li>私海保护期 <b>15 天</b>，超期未寄样或上次合作满 <b>30 天</b>未复投自动释放回公海。</li>
            <li>同品类 15 天内硬拦截，跨品类仅提示对接人；D 级吞样黑名单全员永久拦截。</li>
          </ul>
        </div>
        <div class="crmi-card">
          <div class="crmi-card-title" style="margin-bottom:10px">自动更新与合规机制</div>
          <ul style="padding-left:18px;display:grid;gap:8px;font-size:12.5px;color:#4B5563">
            <li>物流接口回调「已签收」后自动计时：第 5 天温和提醒，第 10 天标红超期。</li>
            <li>填入作品链接后 <b>前 7 天每天自动同步 1 次</b>赞/评/转/藏，之后支持随时手动刷新。</li>
            <li>无水印扒取强制校验 <b>是否授权 = 是</b>；AI 分析结果支持一键存档并记录更新时间。</li>
          </ul>
        </div>
      </div>
    `;
  }

  // ==================== 同步作品数据（按勾选同步） ====================
  let syncAllowAll = false;
  function openSyncModal(allowAll = false) {
    const b = bridge();
    if (!b) return;
    syncAllowAll = Boolean(allowAll);
    const all = b.getCreators();
    const sel = new Set(b.getSelectedIds());
    if (!syncAllowAll && !sel.size) {
      toast('请先勾选需要同步作品数据的达人');
      return;
    }
    const targets = sel.size ? all.filter(r => sel.has(r.id)) : all.filter(r => isUrl(r.workUrl));
    const names = targets.slice(0, 4).map(r => r.name).join('、') + (targets.length > 4 ? ` 等 ${targets.length} 位` : '');
    document.getElementById('crmiSyncInfo').innerHTML = `
      <div>待同步达人：<strong>${targets.length} 条</strong>${names ? `（${esc(names)}）` : ''}</div>
      <div>同步字段：点赞、评论、转发、收藏与总互动</div>
      <div>自动策略：发布前 7 天每日自动更新，支持随时手动同步</div>
    `;
    document.getElementById('crmiSyncModal').classList.add('open');
  }
  function closeSync() { document.getElementById('crmiSyncModal').classList.remove('open'); }
  function runSync() {
    const b = bridge();
    if (!b) return;
    const all = b.getCreators();
    const sel = new Set(b.getSelectedIds());
    if (!syncAllowAll && !sel.size) {
      closeSync();
      toast('请先勾选需要同步作品数据的达人');
      return;
    }
    const btn = document.getElementById('crmiSyncRun');
    btn.textContent = '同步中...'; btn.disabled = true;
    setTimeout(() => {
      const list = sel.size ? all.filter(r => sel.has(r.id)) : all.filter(r => isUrl(r.workUrl));
      const ids = new Set(list.map(r => r.id));
      const tracks = ['泛好物分享', '宠物赛道', '场景美学', '手工创作', '剧情情感', '颜值赛道'];
      const next = all.map((r, i) => {
        if (!ids.has(r.id)) return r;
        const lk = num(r.likes) + (isUrl(r.workUrl) ? 3 : 0);
        const cm = num(r.comments);
        const sh = num(r.shares) + (isUrl(r.workUrl) ? 1 : 0);
        const cl = num(r.collects);
        return { ...r, likes: String(lk), comments: String(cm), shares: String(sh), collects: String(cl), totalInteractions: String(lk + cm + sh + cl), track: r.track || tracks[i % tracks.length], authorized: r.authorized || '否', scraped: r.scraped || '否' };
      });
      b.updateCreators(next);
      btn.textContent = '立即同步'; btn.disabled = false;
      closeSync();
      if (activeExtView) renderExt();
      toast(`已同步 ${ids.size} 条勾选记录的最新作品互动数据`);
    }, 600);
  }

  // ==================== 豆包工作级 · 全能 AI 助手（业务高频推荐 + 一键存档回原表） ====================
  function openAiAssistant(recordId) {
    aiTargetRecordId = recordId || null;
    renderAiContext();
    showAiWelcome();
    document.getElementById('crmiAiMask').classList.add('open');
  }

  function showAiWelcome() {
    document.getElementById('crmiAiWelcome').style.display = 'flex';
    const box = document.getElementById('crmiAiMsgs');
    box.innerHTML = '';
    box.classList.remove('has-msgs');
  }

  function renderAiContext() {
    const bar = document.getElementById('crmiAiCtxBar');
    const titleEl = document.getElementById('crmiAiHeroTitle');
    const subEl = document.getElementById('crmiAiHeroSub');
    const recListEl = document.getElementById('crmiAiRecList');
    const all = bridge()?.getCreators() || [];
    const rec = aiTargetRecordId ? all.find(r => r.id === aiTargetRecordId) : null;
    const svgLayer = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>';

    bar.innerHTML = '';
    let recs = [];
    if (rec) {
      const shortProd = (rec.productName || '新品').split('\n')[0].slice(0, 14);
      titleEl.textContent = '小熊助手，让 AI 帮你干活';
      subEl.textContent = `${rec.category || '毛绒/周边'} · ${shortProd} · 可一键存档结论到原表`;
      recs = [
        { k: '适配选品', v: `帮我分析「${rec.name}」适合推什么品、给复投建议并存档`, q: `请结合程序统计的均/最高互动与历史记录，为达人「${rec.name}」生成「适合推什么品 + 合作建议」并准备存档` },
        { k: '建联催链', v: `帮我写一段发给「${rec.name}」的新品邀约或催反链话术`, q: `请帮我写一段自然、高回复率的新品邀约或催反链微信话术给达人「${rec.name}」（产品：${shortProd}）` },
        { k: '爆款脚本', v: `结合今日抖音热榜，帮她写一条「${shortProd}」拍摄 Brief`, q: `请结合今日抖音和小红书实时热榜，帮达人「${rec.name}」写一条「${shortProd}」爆款拍摄 Brief` },
        { k: '跨网背调', v: `查一下她抖音/小红书近期流量和评论口碑，值不值得继续跟`, q: `请调用抖音/小红书接口并联网背调达人「${rec.name}」的近期自然流量与评论口碑` }
      ];
    } else {
      titleEl.textContent = '小熊助手，让 AI 帮你干活';
      subEl.textContent = '基于达人库、抖音/小红书、实时热榜与联网搜索随时协助决策';
      recs = [
        { k: '下月推品', v: '结合互动与爆款评论区，总结下个月最该加投哪几款品', q: '基于我当前达人库数据和爆款评论区反馈，总结下个月最该加投哪几款品、收缩哪几款？' },
        { k: '选人发样', v: '从达人库挑一批高潜、近期没撞单的达人准备寄新品', q: '从我当前达人库里挑一批适合推新品、近期没撞单的高潜达人，并给出优先顺序' },
        { k: '评论复盘', v: '拆解近期爆款评论区，提炼用户高频买点和吐槽痛点', q: '请结合抖音/小红书爆款评论区，提炼用户最常问的买点、送礼场景和吐槽痛点' },
        { k: '热点选题', v: '抓今日抖音/小红书热榜，出 3 个能直接拍的种草方向', q: '请抓取今日抖音和小红书实时热榜，结合我库里在推品类出 3 个爆款种草拍摄方向' }
      ];
    }

    renderAiFiles();

    recListEl.innerHTML = recs.map((r, i) => `
      <button type="button" class="crmi-rec-pill" data-rec-idx="${i}">
        <span class="crmi-rec-ic">${svgLayer}</span>
        <span class="crmi-rec-k">${esc(r.k)}</span>
        <span class="crmi-rec-v">${esc(r.v)}</span>
      </button>
    `).join('');
    recListEl.querySelectorAll('.crmi-rec-pill').forEach(btn => {
      btn.addEventListener('click', () => runAiQuery(recs[Number(btn.dataset.recIdx)].q));
    });
  }

  let aiAttachedFiles = [];

  function handleAiFiles(e) {
    const files = [...(e.target.files || [])];
    if (!files.length) return;
    files.forEach(f => {
      if (!aiAttachedFiles.some(x => x.name === f.name && x.size === f.size)) {
        aiAttachedFiles.push({ name: f.name, size: f.size });
      }
    });
    e.target.value = '';
    renderAiFiles();
  }

  function renderAiFiles() {
    const wrap = document.getElementById('crmiAiFiles');
    if (!wrap) return;
    const all = bridge()?.getCreators() || [];
    const rec = aiTargetRecordId ? all.find(r => r.id === aiTargetRecordId) : null;
    const ctxHtml = rec ? `
      <span class="crmi-ctx-chip" title="当前聚焦达人：${esc(rec.name)}">
        <span class="crmi-ctx-ava">${esc((rec.name || '达').slice(0, 1))}</span>
        <span>${esc(rec.name)}</span>
        <button type="button" id="crmiClearCtxChip" aria-label="移除当前达人">×</button>
      </span>
    ` : '';
    const filesHtml = aiAttachedFiles.map((f, i) => `
      <span class="crmi-file-chip" title="${esc(f.name)}">
        <span>📎 ${esc(f.name)}</span>
        <button type="button" data-rm-file="${i}" aria-label="移除文件">×</button>
      </span>
    `).join('');
    wrap.innerHTML = ctxHtml + filesHtml;
    wrap.querySelector('#crmiClearCtxChip')?.addEventListener('click', () => {
      aiTargetRecordId = null;
      renderAiContext();
      if (!document.getElementById('crmiAiMsgs').classList.contains('has-msgs')) showAiWelcome();
    });
    wrap.querySelectorAll('[data-rm-file]').forEach(b => b.addEventListener('click', () => {
      aiAttachedFiles.splice(Number(b.dataset.rmFile), 1);
      renderAiFiles();
    }));
  }

  // ==================== 历史对话管理 & ⋮ 多级菜单（完全复刻参考交互） ====================
  const AI_HIST_KEY = 'chaoren-crm-bear-sessions-v1';
  const DEFAULT_SESSIONS = [
    { id: 's_demo_1', title: '啵啵猪下月推品与评论痛点复盘', updatedAt: '12-09 11:40', msgs: [
      { role: 'user', html: '基于我当前达人库数据和爆款评论区反馈，总结下个月最该加投哪几款品？' },
      { role: 'ai', trace: '已调用：CRM 库 · 抖音/小红书 · 实时热榜', html: '<strong>下月推品核心建议</strong><br/>• <b>重点加投</b>：啵啵猪升级工艺趴姿（鎏金/幻彩/翅膀）与墩墩鸡桌面轻周边（冰箱贴/鼓鼓笔袋）。<br/>• <b>评论区必改点</b>：统一要求达人置顶官方蓝词，化解“识图搜不到”痛点。' }
    ]},
    { id: 's_demo_2', title: '抖音内容创作者适配度解析', updatedAt: '12-09 10:15', msgs: [
      { role: 'user', html: '哪些赛道的达人最适合推毛绒大公仔？' },
      { role: 'ai', trace: '已调用：CRM 库 · 抖音/小红书', html: '<b>萌宠赛道</b>（体型反差爆文率极高）、<b>泛好物分享</b>（稳定基本盘）与<b>娃圈/场景美学</b>（高收藏高复购）表现最好。' }
    ]},
    { id: 's_demo_3', title: '墩墩鸡开学季爆款脚本 Brief', updatedAt: '12-08 17:30', msgs: [
      { role: 'user', html: '给墩墩鸡鼓鼓笔袋和午睡毯写一个爆款拍摄方向' },
      { role: 'ai', trace: '已调用：实时热榜 · 抖音/小红书', html: '主打<b>“闺蜜一人一个 / 放课桌午睡”</b>治愈校园场景，前 3 秒展示塞满棉花的 Q 弹质感，结尾引导 @闺蜜 换同款。' }
    ]},
    { id: 's_demo_4', title: '温和催反链微信话术模板', updatedAt: '12-08 15:20', msgs: [
      { role: 'user', html: '帮我写一段高回复率的温和催反链话术' },
      { role: 'ai', trace: '已调用：CRM 库', html: '“哈喽宝子！之前寄出的样品显示已签收啦，方便同步下预计发布时间吗？顺手发你一条同款爆款参考视频，拍起来超轻松～”' }
    ]},
    { id: 's_demo_5', title: '近期爆款视频评论区卖点提炼', updatedAt: '12-07 18:05', msgs: [
      { role: 'user', html: '近期爆款评论区大家最常讨论什么？' },
      { role: 'ai', trace: '已调用：抖音/小红书', html: '约 25%~30% 热评集中在 <b>@对象/闺蜜索要</b> 与 <b>求当头像</b>，鎏金款触发“金色传说”强玩梗传播。' }
    ]},
    { id: 's_demo_6', title: '短视频爆款钩子与转场参考', updatedAt: '12-07 14:42', msgs: [
      { role: 'user', html: '毛绒新品前 3 秒怎么拍完播最高？' },
      { role: 'ai', trace: '已调用：实时热榜 · 联网搜索', html: '优先用<b>反转悬念梗</b>（“千万别和它一起洗，洗出金猪了”）或<b>萌宠同框比胖瘦</b>，比平铺开箱完播高 2 倍以上。' }
    ]}
  ];

  let aiSessions = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(AI_HIST_KEY) || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return DEFAULT_SESSIONS.map(s => ({ ...s, msgs: [...s.msgs] }));
  })();
  let currentSessionId = null;
  let moreMenuView = 'root'; // root | more | settings

  function saveAiSessions() {
    try { localStorage.setItem(AI_HIST_KEY, JSON.stringify(aiSessions.slice(0, 30))); } catch {}
  }

  function toggleMoreMenu() {
    const menu = document.getElementById('crmiMoreMenu');
    const btn = document.getElementById('crmiAiMore');
    const open = !menu.classList.contains('open');
    if (open) {
      moreMenuView = 'root';
      renderMoreMenu();
    }
    menu.classList.toggle('open', open);
    btn.classList.toggle('is-active', open);
  }
  function closeMoreMenu() {
    document.getElementById('crmiMoreMenu')?.classList.remove('open');
    document.getElementById('crmiAiMore')?.classList.remove('is-active');
  }

  function renderMoreMenu() {
    const menu = document.getElementById('crmiMoreMenu');
    const panel = document.querySelector('.crmi-ai-panel');
    const isPop = panel?.classList.contains('is-popout');
    const icPop = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><rect x="13" y="9" width="5" height="6" rx="1" fill="currentColor" stroke="none"/></svg>';
    const icLines = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h10"/></svg>';
    const icDots = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
    const icNew = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>';
    const icTrash = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>';

    const sessRow = s => `
      <div class="crmi-menu-item ${s.id===currentSessionId?'is-current':''}" data-load-sess="${esc(s.id)}" role="button" tabindex="0">
        <span class="m-ic">${icLines}</span>
        <span class="m-body">
          <span class="m-txt">${esc(s.title)}</span>
          <span class="m-time">${esc(s.updatedAt || '刚刚')}</span>
        </span>
        <button type="button" class="m-del" data-del-sess="${esc(s.id)}" title="删除对话" aria-label="删除对话">${icTrash}</button>
      </div>
    `;

    const bindSessionActions = () => {
      menu.querySelectorAll('[data-load-sess]').forEach(el => el.addEventListener('click', e => {
        if (e.target.closest('[data-del-sess]')) return;
        loadSession(el.dataset.loadSess);
        closeMoreMenu();
      }));
      menu.querySelectorAll('[data-del-sess]').forEach(btn => btn.addEventListener('click', e => {
        e.stopPropagation();
        const delId = btn.dataset.delSess;
        aiSessions = aiSessions.filter(x => x.id !== delId);
        saveAiSessions();
        if (currentSessionId === delId) { currentSessionId = null; showAiWelcome(); }
        renderMoreMenu();
        toast('已删除该历史对话');
      }));
    };

    if (moreMenuView === 'more') {
      menu.innerHTML = `
        <button type="button" class="crmi-menu-back" id="crmiMenuBack">‹ 返回</button>
        ${aiSessions.length ? aiSessions.map(sessRow).join('') : '<div style="padding:14px 12px;font-size:12px;color:#9CA3AF;text-align:center">暂无历史对话</div>'}
      `;
      menu.querySelector('#crmiMenuBack').addEventListener('click', e => { e.stopPropagation(); moreMenuView = 'root'; renderMoreMenu(); });
      bindSessionActions();
      return;
    }

    const recent = aiSessions.slice(0, 5);
    menu.innerHTML = `
      <button type="button" class="crmi-menu-item" id="crmiMenuPop"><span class="m-ic">${icPop}</span><span class="m-txt">${isPop ? '贴靠回右侧栏' : '弹出对话框'}</span></button>
      <div class="crmi-menu-sep"></div>
      ${recent.map(sessRow).join('')}
      <button type="button" class="crmi-menu-item" id="crmiMenuNew"><span class="m-ic">${icNew}</span><span class="m-txt">开启新对话</span></button>
      <button type="button" class="crmi-menu-item" id="crmiMenuMore"><span class="m-ic">${icDots}</span><span class="m-txt">更多对话</span><span class="m-arrow">›</span></button>
    `;

    menu.querySelector('#crmiMenuPop').addEventListener('click', () => {
      panel?.classList.toggle('is-popout');
      closeMoreMenu();
    });
    menu.querySelector('#crmiMenuNew').addEventListener('click', () => {
      currentSessionId = null; showAiWelcome(); closeMoreMenu();
    });
    menu.querySelector('#crmiMenuMore').addEventListener('click', e => {
      e.stopPropagation(); moreMenuView = 'more'; renderMoreMenu();
    });
    bindSessionActions();
  }

  function buildAiToolbarHtml(rec, archiveSummary, plainText, q) {
    const icUp = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>';
    const icDown = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg>';
    const icRetry = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
    const icCopy = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
    const saveBtn = (rec && archiveSummary) ? `<button type="button" class="crmi-save-pill crmi-save-ai" data-rid="${esc(rec.id)}" data-sum="${esc(archiveSummary)}">存档到「AI 分析」</button>` : '';
    return `
      <div class="crmi-msg-toolbar">
        <button type="button" class="crmi-act-ic crmi-ic-like" title="有帮助">${icUp}</button>
        <button type="button" class="crmi-act-ic crmi-ic-dislike" title="没帮助">${icDown}</button>
        <button type="button" class="crmi-act-ic crmi-ic-retry" data-retry-q="${esc(q || '')}" title="重新生成">${icRetry}</button>
        <button type="button" class="crmi-act-ic crmi-ic-copy" data-copy-t="${esc(plainText || '')}" title="复制">${icCopy}</button>
        ${saveBtn}
      </div>
      <div class="crmi-ai-disclaimer">小熊助手是一款 AI 工具，其分析与建议仅供参考。</div>
    `;
  }

  function bindAiMsgActions(el, rec) {
    el.querySelector('.crmi-ic-like')?.addEventListener('click', e => {
      e.currentTarget.classList.toggle('is-active');
      el.querySelector('.crmi-ic-dislike')?.classList.remove('is-active');
    });
    el.querySelector('.crmi-ic-dislike')?.addEventListener('click', e => {
      e.currentTarget.classList.toggle('is-active');
      el.querySelector('.crmi-ic-like')?.classList.remove('is-active');
    });
    el.querySelector('.crmi-ic-copy')?.addEventListener('click', e => {
      const txt = e.currentTarget.dataset.copyT || el.querySelector('.crmi-ai-body')?.innerText || '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
      toast('已复制回复内容');
    });
    el.querySelector('.crmi-ic-retry')?.addEventListener('click', e => {
      const rq = e.currentTarget.dataset.retryQ;
      if (rq) runAiQuery(rq);
    });
    el.querySelector('.crmi-save-ai')?.addEventListener('click', e => {
      const btn = e.currentTarget;
      const ts = nowStamp();
      if (bridge()?.saveAiAnalysis(btn.dataset.rid, btn.dataset.sum, ts)) {
        btn.textContent = `已存档 (${ts})`;
        btn.disabled = true;
        toast(`已存档至「${rec?.name || '该达人'}」的 AI 分析列`);
      }
    });
  }

  function loadSession(id) {
    const s = aiSessions.find(x => x.id === id);
    if (!s) return;
    currentSessionId = id;
    document.getElementById('crmiAiWelcome').style.display = 'none';
    const box = document.getElementById('crmiAiMsgs');
    box.classList.add('has-msgs');
    box.innerHTML = s.msgs.map(m => m.role === 'user'
      ? `<div class="crmi-msg crmi-msg-user">${m.html}</div>`
      : `<div class="crmi-msg crmi-msg-ai">${m.trace ? `<div class="crmi-trace-subtle">${esc(m.trace)}</div>` : ''}<div class="crmi-ai-body">${m.html}</div>${buildAiToolbarHtml(null, '', '', '')}</div>`
    ).join('');
    box.querySelectorAll('.crmi-msg-ai').forEach(el => bindAiMsgActions(el, null));
    box.scrollTop = box.scrollHeight;
  }

  function closeAi() { closeMoreMenu(); document.getElementById('crmiAiMask').classList.remove('open'); }

  function runAiQuery(preset) {
    const inp = document.getElementById('crmiAiInput');
    const q = (preset || inp.value).trim();
    const attached = [...aiAttachedFiles];
    if (!q && !attached.length) return;
    if (!preset) { inp.value = ''; aiAttachedFiles = []; renderAiFiles(); }
    document.getElementById('crmiAiWelcome').style.display = 'none';
    const box = document.getElementById('crmiAiMsgs');
    box.classList.add('has-msgs');
    const fileNote = attached.length ? `<div style="font-size:11.5px;color:#4F46E5;margin-bottom:4px">📎 ${attached.map(f => esc(f.name)).join('、')}</div>` : '';
    const displayQ = q || '请帮我分析刚上传的本地文件';
    box.innerHTML += `<div class="crmi-msg crmi-msg-user">${fileNote}${esc(displayQ)}</div>`;
    const isGreeting = /^(你好|您好|嗨|哈喽|hi|hello|在吗|早上好|下午好|晚上好)[！!。,.，\s~～]*$/i.test(displayQ) && !attached.length;
    const lid = 'ai_msg_' + Date.now();
    box.innerHTML += `<div class="crmi-msg crmi-msg-ai" id="${lid}"><div class="crmi-ai-thinking"><span class="crmi-ai-dot"></span><span>${isGreeting ? '小熊正在回复...' : '正在分析数据与检索信息...'}</span></div></div>`;
    box.scrollTop = box.scrollHeight;

    setTimeout(() => {
      const all = bridge()?.getCreators() || [];
      const rec = aiTargetRecordId ? all.find(r => r.id === aiTargetRecordId) : null;
      const who = rec ? rec.name : '当前达人库';
      const track = rec?.track || '泛好物/居家场景';
      const shortProd = (rec?.productName || '升级款毛绒公仔').split('\n')[0].slice(0, 18);
      const archiveSummary = (rec && !isGreeting)
        ? `适合产品：${track}类高颜值升级公仔、治愈系桌面周边与节日礼盒\n跟进建议：履约稳定，建议优先复投新品原生种草视频，发样时附同赛道爆款链接并置顶官方蓝词`
        : '';

      let trace = isGreeting ? '' : (attached.length ? '已参考：上传的本地文件、CRM 达人库' : '已参考：CRM 达人库、抖音/小红书、实时热榜');
      let body = '';
      if (isGreeting) {
        body = `<p>你好！很高兴见到你。今天有什么我可以帮你的吗？</p><p>无论是分析某个达人的合作价值、起草建联/催链话术、结合今日热榜写拍摄 Brief，还是总结下个月该重点推什么品，直接告诉我或者上传表格文件就行。</p>`;
      } else if (q.includes('话术') || q.includes('催')) {
        body = `<p>为你准备了 2 版可直接发给 <strong>${esc(who)}</strong> 的微信话术：</p>
          <p><b>① 温和催反链版：</b><br/>“哈喽 ${esc(who)} 宝子！之前寄出的「${esc(shortProd)}」应该已经收到啦，方便同步下预计发布时间吗？这里顺手发你一条同款爆款参考视频，拍起来超省事～”</p>
          <p><b>② 新品复投邀约版：</b><br/>“哈喽 ${esc(who)}！我们刚上了一批特别契合你风格的新品，想优先给你寄样合作，看最近档期方便吗？”</p>`;
      } else if (rec && (q.includes('存档') || q.includes('适合') || q.includes('数据分析'))) {
        body = `<p>结合 <strong>${esc(who)}</strong> 的历史合作记录与跨平台表现，分析结论如下：</p>
          <p>• <b>适合品类</b>：${esc(track)}垂类，优先匹配高视觉记忆点单品（升级工艺大公仔、创意桌面周边），避开低情绪价值配件。</p>
          <p>• <b>合作建议</b>：优先复投原生种草视频，发样时附带 1 条同赛道爆款参考链接，并在评论区置顶品牌蓝词承接搜索。</p>`;
      } else if (q.includes('热榜') || q.includes('下个月') || q.includes('Brief') || q.includes('选题')) {
        body = `<p>结合今日抖音/小红书热榜与当前互动大盘，建议从这 3 个方向推进：</p>
          <p>• <b>抖音热榜切入</b>：紧扣 #年度好运玄学 与反转玩梗，前 3 秒用“开出隐藏款/意外变身”制造悬念，结尾引导 @闺蜜/对象 转发。</p>
          <p>• <b>小红书热词切入</b>：主攻 #冬天就要软乎乎 与桌面治愈氛围，拍 1:1 奶油风头像或萌宠同框。</p>
          <p>• <b>下月推品重点</b>：加投高颜值升级款与桌面轻周边，收缩低互动配件。</p>`;
      } else if (q.includes('抖音') || q.includes('背调') || q.includes('联网')) {
        body = `<p><strong>${esc(who)}</strong> 的跨平台背调结果如下：</p>
          <p>• <b>流量质量</b>：近期抖音/小红书自然互动稳健，粉丝画像与年轻女性消费群高度吻合，无明显水号特征。</p>
          <p>• <b>商单口碑</b>：软植入自然，评论区正反馈集中于颜值与送礼场景，建议持续跟进复投。</p>`;
      } else {
        body = `<p>基于当前达人库（共 ${all.length} 条记录）的分析：建议优先对高反链达人复投升级工艺主力款，并在建联时同步附带同赛道爆款链接与官方蓝词要求。你也可以指定某位达人或某个具体产品，我帮你展开细拆。</p>`;
      }

      const el = document.getElementById(lid);
      if (el) {
        const plain = body.replace(/<[^>]+>/g, '');
        el.innerHTML = `${trace ? `<div class="crmi-trace-subtle">${esc(trace)}</div>` : ''}<div class="crmi-ai-body">${body}</div>${buildAiToolbarHtml(rec, archiveSummary, plain, displayQ)}`;
        bindAiMsgActions(el, rec);
      }
      // 自动记入历史对话（带更新时间）
      if (!currentSessionId) {
        currentSessionId = 's_' + Date.now();
        aiSessions.unshift({ id: currentSessionId, title: displayQ.slice(0, 18), updatedAt: nowStamp(), msgs: [] });
      }
      const sess = aiSessions.find(x => x.id === currentSessionId);
      if (sess) {
        sess.updatedAt = nowStamp();
        sess.msgs.push({ role: 'user', html: fileNote + esc(displayQ) }, { role: 'ai', trace, html: body });
        saveAiSessions();
      }
      box.scrollTop = box.scrollHeight;
    }, 500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
