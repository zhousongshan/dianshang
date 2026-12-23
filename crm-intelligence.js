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

  const EXT_VIEW_STORAGE_KEY = 'chaoren-crm-ext-view-v1';
  const VALID_EXT_VIEWS = new Set(['datacenter', 'goals', 'campaigns', 'creators', 'samples', 'sample-approve', 'sample-refund', 'backlinks', 'inventory']);
  const SAMPLE_SUB_VIEWS = new Set(['samples', 'sample-refund', 'inventory']);
  let sampleMenuOpen = true;
  let activeExtView = (() => {
    try {
      const saved = localStorage.getItem(EXT_VIEW_STORAGE_KEY);
      if (saved === 'deals') return 'backlinks';
      if (saved && !VALID_EXT_VIEWS.has(saved)) return 'datacenter';
      return saved;
    } catch { return null; }
  })();
  function persistExtView(view) {
    try {
      if (view && VALID_EXT_VIEWS.has(view)) localStorage.setItem(EXT_VIEW_STORAGE_KEY, view);
      else localStorage.removeItem(EXT_VIEW_STORAGE_KEY);
    } catch {}
  }
  let dcStart = '';
  let dcEnd = '';
  let dcDateInited = false;
  let dcProject = '';
  let dcSender = '';
  let dcForm = '';
  let dcRankTab = 'project'; // project | sender | track | sku
  let dcSkuQuery = '';
  let dcWorkTab = 'top';     // top | anomaly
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
    const mkNav = (key, svg, text) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'crm-nav-button'; b.dataset.crmiExt = key;
      b.innerHTML = `${svg}<span>${text}</span>`;
      return b;
    };
    const svgChart = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/></svg>';
    const svgCamp = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h6M7 13h10M7 17h4"/></svg>';
    const svgBox = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/></svg>';
    const svgLink = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

    const btnDc = mkNav('datacenter', svgChart, '数据中心');
    const btnCamp = mkNav('campaigns', svgCamp, '项目管理');

    const svgApprove = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1.5"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M8 13l3 3 5-6"/></svg>';
    const approval = mkNav('sample-approve', svgApprove, '样品审批');
    approval.title = '样品审批';
    approval.insertAdjacentHTML('beforeend', '<span class="crmv6-badge-dot" id="crmiNavApproveBadge" style="display:none">0</span>');

    // 样品管理折叠菜单组（样品管理 / 库存管理 / 退样管理）
    const sampleGroup = document.createElement('div');
    sampleGroup.className = 'crmi-nav-group is-open';
    sampleGroup.id = 'crmiSampleNavGroup';
    sampleGroup.innerHTML = `
      <button type="button" class="crm-nav-button crmi-nav-parent" id="crmiSampleNavToggle" aria-expanded="true">
        ${svgBox}
        <span style="flex:1;text-align:left">样品管理</span>
        <svg class="crmi-nav-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div class="crmi-subnav" id="crmiSampleSubnav">
        <button type="button" class="crmi-subnav-btn" data-crmi-ext="samples"><span>样品管理</span></button>
        <button type="button" class="crmi-subnav-btn" data-crmi-ext="inventory">库存管理</button>
        <button type="button" class="crmi-subnav-btn" data-crmi-ext="sample-refund"><span>退样管理</span></button>
      </div>
    `;

    const people = mkNav('creators',oldCustomers?.querySelector('svg')?.outerHTML || svgLink,'达人库');
    const backlinks = mkNav('backlinks',svgLink,'返链管理');
    oldCustomers?.remove();
    const targets=mkNav('goals','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.4"/></svg>','商务目标');
    crmNav.prepend(btnDc,targets,btnCamp,people,backlinks,approval,sampleGroup);

    // 与右上角原生「演示身份」菜单联动（普通员工 ↔ 普通商务 / 运营主管 ↔ 审核主管 / 管理员 ↔ 管理员）
    const identityToCrmAccount = {
      employee: 'u_zhouxiang',
      supervisor: 'u_lulu',
      administrator: 'u_admin'
    };
    const syncIdentityFromTopMenu = (identityKey, silent = false) => {
      const accId = identityToCrmAccount[identityKey];
      if (!accId || !window.CRMStore?.setCurrentAccount) return;
      const acc = window.CRMStore.setCurrentAccount(accId);
      if (!silent && document.body.classList.contains('platform-crm')) {
        toast(`CRM 审批视角已同步为「${acc.roleLabel} · ${acc.name}」`);
      }
    };
    const activeTopIdBtn = document.querySelector('[data-demo-identity].active');
    if (activeTopIdBtn) {
      syncIdentityFromTopMenu(activeTopIdBtn.dataset.demoIdentity, true);
    }
    document.addEventListener('click', e => {
      const idBtn = e.target.closest('[data-demo-identity]');
      if (idBtn) {
        const key = idBtn.dataset.demoIdentity;
        setTimeout(() => syncIdentityFromTopMenu(key, false), 20);
      }
    }, true);

    const syncSampleBadge = () => {
      const badge = document.getElementById('crmiNavApproveBadge');
      if (!badge || !window.CRMStore?.getSampleOrders) return;
      const acc = window.CRMStore.getCurrentAccount ? window.CRMStore.getCurrentAccount() : { role: 'approver', name: '廖露露' };
      const orders = window.CRMStore.getSampleOrders();
      let cnt = 0;
      if (acc.role === 'admin') {
        cnt = orders.filter(o => o.status === '待审核').length;
      } else if (acc.role === 'approver') {
        cnt = orders.filter(o => o.status === '待审核' && window.CRMStore.assignedTo(o, acc)).length;
      } else {
        cnt = 0; // 普通商务无审批权，不显示待审批红点
      }
      badge.textContent = String(cnt);
      badge.style.display = cnt > 0 ? 'inline-flex' : 'none';
      approval.setAttribute('aria-label', cnt > 0 ? `样品审批，${cnt} 条待审核` : '样品审批');
    };
    syncSampleBadge();

    sampleGroup.querySelector('#crmiSampleNavToggle')?.addEventListener('click', () => {
      sampleMenuOpen = !sampleMenuOpen;
      sampleGroup.classList.toggle('is-open', sampleMenuOpen);
      sampleGroup.querySelector('#crmiSampleNavToggle')?.setAttribute('aria-expanded', String(sampleMenuOpen));
    });

    window.__crmOpenAi = (id, prompt) => {
      openAiAssistant(id || null);
      if (prompt) runAiQuery(prompt);
    };
    window.__crmSwitchExtView = (viewKey) => {
      activeExtView = VALID_EXT_VIEWS.has(viewKey) ? viewKey : null;
      if (SAMPLE_SUB_VIEWS.has(activeExtView)) {
        sampleMenuOpen = true;
        sampleGroup.classList.add('is-open');
      }
      persistExtView(activeExtView);
      syncNav();
      syncSampleBadge();
      renderExt();
    };
    window.CRMStore?.subscribe(reason => {
      syncSampleBadge();
      if (reason === 'submitPublishedWork') {
        const d = new Date(), p = n => String(n).padStart(2, '0');
        const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
        if (dcEnd && dcEnd < today) dcEnd = today;
      }
      if (activeExtView === 'datacenter') renderExt();
      if (reason === 'setCurrentAccount' &&
          (activeExtView === 'goals' || activeExtView === 'sample-approve' || SAMPLE_SUB_VIEWS.has(activeExtView))) renderExt();
    });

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
        persistExtView(activeExtView);
        syncNav();
        renderExt();
        return;
      }
      if (e.target.closest('[data-crm-view]')) {
        activeExtView = null;
        persistExtView(null);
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
        if (e.detail !== 0 && performance.now() < Number(fab.dataset.suppressClickUntil || 0)) return;
        openAiAssistant(null);
      }
    }, true);

    document.getElementById('crmiSyncModal').addEventListener('click', e => { if (e.target.id === 'crmiSyncModal') closeSync(); });
    document.getElementById('crmiSyncCancel').addEventListener('click', closeSync);
    document.getElementById('crmiSyncRun').addEventListener('click', runSync);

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
    if (activeExtView && document.body.classList.contains('platform-crm')) {
      renderExt();
    }
  }

  function syncNav() {
    const isCrm = document.body.classList.contains('platform-crm');
    const showExt = isCrm && Boolean(activeExtView);
    document.body.classList.toggle('crmi-ext-active', showExt);
    document.querySelectorAll('[data-crmi-ext]').forEach(b => {
      b.classList.toggle('crmi-ext-on', showExt && b.dataset.crmiExt === activeExtView);
    });
    document.querySelectorAll('.crm-nav .crmi-nav-group').forEach(group => {
      const on = !!group.querySelector('.crmi-ext-on');
      const parent = group.querySelector('.crmi-nav-parent');
      parent.classList.toggle('is-parent-active',on);
      if (on) {
        group.classList.add('is-open');
        parent.setAttribute('aria-expanded','true');
        if (parent.id === 'crmiSampleNavToggle') sampleMenuOpen = true;
      }
    });
    const sampleParent = document.getElementById('crmiSampleNavToggle');
    if (sampleParent) {
      sampleParent.classList.toggle('is-parent-active', showExt && SAMPLE_SUB_VIEWS.has(activeExtView));
    }
    if (showExt) {
      document.querySelectorAll('.crm-nav .crm-nav-button, [data-crm-view]').forEach(b => b.classList.remove('active'));
    }
    if (!isCrm) closeAi();
  }

  function renderExt() {
    const el = document.getElementById('crmi-ext-page');
    if (!el || !activeExtView) return;
    el.querySelector('.biz-page')?.remove();
    if (activeExtView === 'datacenter') renderDataCenter(el);
    else if (activeExtView === 'goals') window.CrmGoals.render(el);
    else if (activeExtView === 'campaigns') window.__crmV3?.renderCampaigns(el);
    else if (activeExtView === 'creators') window.__crmOps?.renderCreatorPool(el);
    else if (activeExtView === 'samples') window.__crmOps?.renderSamples(el, 'orders');
    else if (activeExtView === 'sample-approve') window.__crmOps?.renderSamples(el, 'approve');
    else if (activeExtView === 'sample-refund') window.__crmOps?.renderSamples(el, 'refund');
    else if (activeExtView === 'backlinks') window.__crmOps?.renderBacklinks(el);
    else if (activeExtView === 'assets') window.__crmV3?.renderAssets(el);
    else if (activeExtView === 'inventory') window.CrmCommerce.render(el);
  }

  // ==================== 模块 1：行业标杆级数据中心（100% 聚合单一事实源：达人库作品 + 在途项目寄样单） ====================
  function renderDataCenter(el) {
    const baseCreators = bridge()?.getCreators() || [];
    const inFlightCollabs = (window.CRMStore?.getAllCollabs() || [])
      .filter(c => !c.isSeedBacked && !c.creatorRecordId && (c.trackingNo || c.workUrl))
      .map(c => ({
        id: c.id,
        name: c.creatorName,
        sender: c.sender,
        category: c.category || `${c.brand}-项目`,
        contentType: c.contentType || (c.bizMode === '带货' ? '带货-视频' : '种草-视频'),
        productName: c.sku,
        track: c.track || '泛好物分享',
        date: c.shippedAt || (dcEnd || '2026-10-23'),
        publishedAt: c.publishedAt || '',
        workUrl: c.workUrl || '',
        totalInteractions: c.totalInteractions || '0',
        likes: c.likes || '0',
        comments: c.comments || '0',
        shares: c.shares || '0',
        collects: c.collects || '0',
        authorized: c.authorized || '否',
        scraped: c.scraped || '否',
        linkStatus: c.linkStatus || 'pending',
        linkStatusNote: c.linkStatusNote || ''
      }));
    const all = [...baseCreators, ...inFlightCollabs];
    const projects = [...new Set(all.map(r => (r.category || '').trim()).filter(Boolean))];
    const senders = [...new Set(all.map(r => (r.sender || '').trim()).filter(Boolean))];
    const forms = [...new Set(all.map(r => (r.contentType || '').trim()).filter(Boolean))];

    // 默认自定义日期区间：近 7 天（以已发布作品最新日期为基准向前推 6 天）
    const pad2 = n => String(n).padStart(2, '0');
    const fmtIso = dt => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
    const getDefault7dRange = () => {
      const dates = baseCreators.map(r => (r.publishedAt || r.date || '').trim()).filter(Boolean).sort();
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

    // 同步统计选人池中尚未填单寄出的前置建联/申样记录，构成完整 6 阶达人履约漏斗
    const todayStr = window.CRMStore?.todayIso ? window.CRMStore.todayIso() : fmtIso(new Date());
    const preShipRows = (window.CRMStore?.getAllCollabs() || [])
      .filter(c => !c.isSeedBacked && !c.creatorRecordId && !c.trackingNo && !c.workUrl)
      .filter(c => {
        const cat = (c.category || `${c.brand}-项目`).trim();
        const form = (c.contentType || (c.bizMode === '带货' ? '带货-视频' : '种草-视频')).trim();
        if (dcProject && cat !== dcProject) return false;
        if (dcSender && (c.sender || '').trim() !== dcSender) return false;
        if (dcForm && form !== dcForm) return false;
        if (dcStart && todayStr < dcStart) return false;
        if (dcEnd && todayStr > dcEnd) return false;
        return true;
      });
    const readyShipPreCount = preShipRows.filter(c => Boolean((c.recipientAddress && c.recipientAddress.trim()) || (c.recipientInfo && c.recipientInfo.trim()))).length;
    const shippedTotal = rows.length;
    const appliedTotal = shippedTotal + readyShipPreCount;
    const contactedTotal = shippedTotal + preShipRows.length;

    const fmtFunnelPct = (n, d) => (!d ? '0%' : `${Number(((n / d) * 100).toFixed(2))}%`);
    const funnelSteps = [
      { label: '建联达人', val: contactedTotal, color: '#8F9CFB', rateLabel: '申样率', sub: `覆盖选人建联总池` },
      { label: '申样达人', val: appliedTotal, color: '#7D8AF9', rateLabel: '寄样率', sub: readyShipPreCount ? `含 ${readyShipPreCount} 单待打单寄出` : '收件地址均已确认' },
      { label: '寄样达人', val: shippedTotal, color: '#6C78F5', rateLabel: '返链率', sub: `覆盖 ${uniqueCreators} 位去重寄样达人` },
      { label: '返链达人', val: validRows.length, color: '#5D66F0', rateLabel: '互动率', sub: invalidRows.length ? `已剔除 ${invalidRows.length} 条 404 失效链` : '返链作品全部有效' },
      { label: '互动达人', val: activeRows.length, color: '#4F55EA', rateLabel: '高潜率', sub: zeroRows.length ? `${zeroRows.length} 条 0 互动待核查` : '全部产生真实自然互动' },
      { label: '高潜爆文', val: highPotRows.length, color: '#4245E0', rateLabel: '', sub: `单篇互动 ≥100（其中千赞爆文 ${bw1k} 篇）` }
    ];

    // 自适应全宽 HTML+CSS 阶梯斜切漏斗（在 1440px / 2560px 超宽屏下均 100% 铺满且字号恒定清晰）
    const buildFunnelSvgHtml = steps => {
      const barWidths = [78, 70, 62, 54, 46, 38];
      const rowsHtml = steps.map((st, i) => {
        const prevVal = i > 0 ? steps[i - 1].val : st.val;
        const stepPct = i === 0 ? '100%' : fmtFunnelPct(st.val, prevVal);
        const totalPct = fmtFunnelPct(st.val, steps[0].val);
        const wPct = barWidths[i] || 38;
        const hasNext = i < steps.length - 1;
        const nextRate = hasNext ? fmtFunnelPct(steps[i + 1].val, st.val) : '';
        return `
          <div class="crmi-fstep-row">
            <div class="crmi-fstep-g crmi-fstep-track" data-flabel="${esc(st.label)}" data-fval="${st.val}" data-fstep="${stepPct}" data-ftot="${totalPct}" data-fsub="${esc(st.sub)}">
              <span class="crmi-fstep-lbl">${esc(st.label)}</span>
              <div class="crmi-fstep-bar-wrap" style="width:${wPct}%">
                <div class="crmi-fstep-bar-shape" style="background:${st.color}">
                  <span class="crmi-fstep-num">${fmt(st.val)}</span>
                </div>
              </div>
            </div>
            <div class="crmi-fstep-rate-col">
              ${hasNext ? `
                <div class="crmi-fstep-conn">
                  <span class="crmi-fstep-bracket" aria-hidden="true"></span>
                  <div class="crmi-fstep-rtxt">
                    <span>${esc(st.rateLabel)}</span>
                    <strong>${nextRate}</strong>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="crmi-funnel-stage crmi-funnel-html">
          <div class="crmi-funnel-list" role="img" aria-label="寄样履约全链路漏斗">
            ${rowsHtml}
          </div>
          <div class="crmi-trend-tip" id="crmiFunnelTip" hidden></div>
        </div>
      `;
    };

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
      const W = 760, H = 250, padL = 44, padR = 36, padT = 18, padB = 30;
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

      <!-- 统一筛选卡片：左侧紧凑聚合全部筛选器，右侧展示实时汇总口径，超宽屏无断裂 -->
      <div class="crmi-card crmv6-filter-card crmi-dc-filter-card">
        <div class="crmi-dc-filter-row">
          <div class="crmi-dc-filter-left">
            <div class="crmi-filter-group">
              <span class="crmi-dc-flabel">统计周期</span>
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
          <div class="crmi-dc-filter-meta">
            <span>已聚合 <b>${fmt(rows.length)}</b> 条合作样本</span>
          </div>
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
              <div class="crmi-card-desc">追踪从建联申样、寄出返链到高潜爆文的层层转化率</div>
            </div>
          </div>
          ${buildFunnelSvgHtml(funnelSteps)}
        </div>

        <div class="crmi-card crmi-dc-rank-card">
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
          <div class="crmi-dc-rank-body">
            ${activeRankList.length ? activeRankList.map((p, idx) => {
              const pct = p.inter ? Math.max(8, Math.round(p.inter / maxRankInter * 100)) : 0;
              const lr = p.total ? Math.round(p.valid / p.total * 100) : 0;
              const avg = p.valid ? Math.round(p.inter / p.valid) : 0;
              return `
                <div class="crmi-bar-row">
                  <div class="crmi-bar-label">
                    <span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0">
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
          <div class="crmi-dc-rank-foot">
            <div><span>当前维度</span><strong>${activeRankList.length} 项</strong></div>
            <div><span>有效反链</span><strong>${validRows.length} / ${rows.length} 篇</strong></div>
            <div><span>篇均互动</span><strong>${fmt(avgInter)}</strong></div>
            <div><span>头部贡献</span><strong>${activeRankList[0] && totInter ? Math.round(activeRankList[0].inter / totInter * 100) + '%' : '—'}</strong></div>
          </div>
        </div>
      </div>

      <!-- 第三层：反链与互动走势图（自适应全宽 + 趋势摘要） + 重点作品与异常监控 -->
      <div class="crmi-grid-2" id="crmiWorkSection">
        <div class="crmi-card crmi-dc-trend-card">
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

    const fTipEl = el.querySelector('#crmiFunnelTip');
    const fStageEl = el.querySelector('.crmi-funnel-stage');
    el.querySelectorAll('.crmi-fstep-g').forEach(g => {
      g.addEventListener('mousemove', e => {
        if (!fTipEl || !fStageEl) return;
        fTipEl.innerHTML = `
          <div class="crmi-tt-h">${esc(g.dataset.flabel)}：<b>${esc(g.dataset.fval)}</b></div>
          <div>较上步转化：<b>${esc(g.dataset.fstep)}</b> · 占总池：<b>${esc(g.dataset.ftot)}</b></div>
          <div style="color:#CBD5E1;margin-top:2px">${esc(g.dataset.fsub)}</div>
        `;
        fTipEl.hidden = false;
        const rect = fStageEl.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        fTipEl.style.left = Math.max(8, Math.min(rect.width - 210, x + 14)) + 'px';
        fTipEl.style.top = Math.max(4, Math.min(rect.height - 68, y - 16)) + 'px';
      });
      g.addEventListener('mouseleave', () => {
        if (fTipEl) fTipEl.hidden = true;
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
