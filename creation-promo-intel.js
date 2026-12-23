/* 创作平台「爆款热点」：抖音热点榜（热点/种草热点/飙升热点）+ 种草视频榜 + 小蓝词榜 */
(() => {
  'use strict';

  const Seed = window.OpsHubSeed;
  const StoreLib = window.OpsHubStore;
  if (!Seed || !StoreLib) return;

  const esc = StoreLib.escapeHtml;
  const store = window.__opsHubStore || (window.__opsHubStore = StoreLib.createStore());

  const TOP_BOARDS = [
    { id: 'douyin_hot', label: '抖音热点榜', isNew: true },
    { id: 'seeding_video', label: '种草视频榜' },
    { id: 'blue_word', label: '小蓝词榜' }
  ];

  const HOT_SUB_BOARDS = [
    { id: 'hot', label: '热点榜' },
    { id: 'seeding', label: '种草热点榜' },
    { id: 'rising', label: '飙升热点榜' }
  ];

  const HOT_PERIODS = {
    hour: { label: '小时榜', factor: 0.35 },
    day: { label: '日榜', factor: 1 },
    week: { label: '周榜', factor: 3.6 }
  };

  const STD_PERIODS = {
    day: { label: '日榜', factor: 1 },
    week: { label: '周榜', factor: 4.5 },
    month: { label: '月榜', factor: 14.8 }
  };

  const ui = {
    activeBoard: 'douyin_hot', // 'douyin_hot' | 'seeding_video' | 'blue_word'
    hotSub: 'seeding', // 默认落到「种草热点榜」
    hotPeriod: 'hour', // 'hour' | 'day' | 'week'
    stdPeriod: 'day', // 'day' | 'week' | 'month'
    category: '全部',
    query: '',
    brandQuery: '',
    videoSort: 'likesInc',
    blueSort: 'likesInc'
  };

  let tabBtn = null;
  let panelEl = null;
  let detailModal = null;
  let sparkUid = 0;

  function showToast(msg) {
    let el = document.querySelector('.ops-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'ops-toast';
      document.body.append(el);
    }
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('is-visible'), 2500);
  }

  function formatCompact(num) {
    const n = Math.round(Number(num) || 0);
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w';
    return String(n);
  }

  function scaleHeatString(rawStr, factor) {
    const m = String(rawStr || '').match(/([\d.]+)\s*w/i);
    if (!m) return rawStr || '-';
    const val = Number(m[1]) * factor;
    return val.toFixed(1) + 'w';
  }

  function renderCoverImg(video, altText) {
    if (!video || !video.coverImg) return '';
    const cls = video.coverCrop ? 'promo-cover-crop' : '';
    const pos = video.coverPos ? `object-position:${esc(video.coverPos)};` : '';
    return `<img src="./${esc(video.coverImg)}" alt="${esc(altText || video.title)}" class="${cls}" style="${pos}" loading="lazy" />`;
  }

  function trendSparklineSvg(values, mode) {
    const arr = Array.isArray(values) && values.length >= 2 ? values : [10, 18, 16, 24, 30];
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const span = Math.max(1, max - min);
    const w = 112;
    const h = 28;
    const padX = 5;
    const padY = 4;
    const ptsArr = arr.map((v, i) => {
      const x = Number(((i / (arr.length - 1)) * (w - padX * 2) + padX).toFixed(1));
      const y = Number((h - padY - ((v - min) / span) * (h - padY * 2)).toFixed(1));
      return [x, y];
    });
    const pts = ptsArr.map((p) => `${p[0]},${p[1]}`).join(' ');
    const areaPts = `${ptsArr[0][0]},${h - 2} ${pts} ${ptsArr[ptsArr.length - 1][0]},${h - 2}`;
    const lastPt = ptsArr[ptsArr.length - 1];

    const stroke = mode === 'burst' ? '#ea580c' : mode === 'down' ? '#64748b' : '#16a34a';
    const fillTop = mode === 'burst' ? 'rgba(234,88,12,0.22)' : mode === 'down' ? 'rgba(100,116,139,0.16)' : 'rgba(22,163,74,0.20)';
    const gid = `psg-${++sparkUid}`;

    return `<span class="promo-spark-box">
      <svg class="promo-sparkline" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${fillTop}" />
            <stop offset="100%" stop-color="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>
        <line x1="${padX}" y1="${h / 2}" x2="${w - padX}" y2="${h / 2}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="2 2" />
        <polygon fill="url(#${gid})" points="${areaPts}" />
        <polyline fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
        <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="2.4" fill="${stroke}" />
      </svg>
    </span>`;
  }

  function renderRankCell(idx, rankChange, deltaText) {
    const rankNum = idx + 1;
    const numCls = rankNum === 1 ? 'is-top1' : rankNum === 2 ? 'is-top2' : rankNum === 3 ? 'is-top3' : '';
    const numText = String(rankNum).padStart(2, '0');
    if (rankChange === undefined) {
      return `<span class="promo-rank-num ${numCls}">${numText}</span>`;
    }
    const deltaCls =
      rankChange === 'up'
        ? 'promo-delta-up'
        : rankChange === 'down'
        ? 'promo-delta-down'
        : rankChange === 'new'
        ? 'promo-delta-new'
        : 'promo-delta-flat';
    return `<span class="promo-rank-inline">
      <span class="promo-rank-num ${numCls}">${numText}</span>
      <span class="${deltaCls}">${esc(deltaText || '—')}</span>
    </span>`;
  }

  function setHomeTabActive(isPromo) {
    const discoverTab = document.getElementById('perfDiscoverTab');
    const analysisTab = document.getElementById('perfAnalysisTab');
    const discoverPanel = document.getElementById('inspirationDiscover');
    const analysisPanel = document.getElementById('performanceAnalysis');
    if (!panelEl || !tabBtn) return;

    if (isPromo) {
      if (discoverPanel) discoverPanel.hidden = true;
      if (analysisPanel) analysisPanel.hidden = true;
      panelEl.hidden = false;
      [discoverTab, analysisTab].forEach((b) => {
        if (!b) return;
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      tabBtn.classList.add('active');
      tabBtn.setAttribute('aria-selected', 'true');
      render();
    } else {
      panelEl.hidden = true;
      tabBtn.classList.remove('active');
      tabBtn.setAttribute('aria-selected', 'false');
    }
  }

  function mount() {
    const tabList = document.querySelector('#page-home .perf-home-tabs');
    const analysisPanel = document.getElementById('performanceAnalysis');
    if (!tabList || !analysisPanel) return false;

    if (!document.getElementById('promoIntelTab')) {
      tabBtn = document.createElement('button');
      tabBtn.id = 'promoIntelTab';
      tabBtn.type = 'button';
      tabBtn.setAttribute('role', 'tab');
      tabBtn.setAttribute('aria-selected', 'false');
      tabBtn.setAttribute('aria-controls', 'promoIntelPanel');
      tabBtn.dataset.promoHomeTab = 'promo';
      tabBtn.textContent = '爆款热点';
      tabList.append(tabBtn);
    } else {
      tabBtn = document.getElementById('promoIntelTab');
      tabBtn.textContent = '爆款热点';
    }

    if (!document.getElementById('promoIntelPanel')) {
      panelEl = document.createElement('section');
      panelEl.id = 'promoIntelPanel';
      panelEl.className = 'promo-intel';
      panelEl.setAttribute('role', 'tabpanel');
      panelEl.setAttribute('aria-labelledby', 'promoIntelTab');
      panelEl.hidden = true;
      analysisPanel.after(panelEl);
    } else {
      panelEl = document.getElementById('promoIntelPanel');
    }

    if (!document.getElementById('promoHookDialog')) {
      detailModal = document.createElement('dialog');
      detailModal.id = 'promoHookDialog';
      detailModal.className = 'ops-dialog';
      document.body.append(detailModal);
    } else {
      detailModal = document.getElementById('promoHookDialog');
    }

    tabList.addEventListener('click', (e) => {
      if (e.target.closest('[data-promo-home-tab]')) {
        setHomeTabActive(true);
      } else if (e.target.closest('[data-perf-home]')) {
        setHomeTabActive(false);
      }
    });

    return true;
  }

  function renderTopbar() {
    return `
      <div class="promo-rank-topbar">
        <div class="promo-rank-tabs" role="tablist" aria-label="爆款热点榜单">
          ${TOP_BOARDS.map(
            (b) => `<button type="button" class="promo-rank-tab ${ui.activeBoard === b.id ? 'active' : ''}" data-promo-board="${b.id}">
              <span>${esc(b.label)}</span>
              ${b.isNew ? '<span class="promo-new-badge">NEW</span>' : ''}
            </button>`
          ).join('')}
        </div>
      </div>
    `;
  }

  /* ==================== 1. 抖音热点榜（热点榜 / 种草热点榜 / 飙升热点榜） ==================== */
  function renderDouyinHotSection(state) {
    const boards = state.promoIntel.douyinHotBoards || {};
    const rows = boards[ui.hotSub] || [];
    const videos = state.promoIntel.videoRankings || [];
    const periodMeta = HOT_PERIODS[ui.hotPeriod] || HOT_PERIODS.hour;

    const headHtml = `
      <div class="promo-shell-head">
        ${renderTopbar()}
        <div class="promo-filter-panel">
          <div class="promo-filter-row">
            <div class="promo-filter-left">
              <div class="promo-sub-pills" role="tablist" aria-label="热点榜子分类">
                ${HOT_SUB_BOARDS.map(
                  (s) =>
                    `<button type="button" class="promo-sub-pill ${ui.hotSub === s.id ? 'active' : ''}" data-promo-hot-sub="${s.id}">${esc(s.label)}</button>`
                ).join('')}
              </div>
              <div class="promo-period-group" role="group" aria-label="热点榜单周期">
                ${Object.entries(HOT_PERIODS)
                  .map(
                    ([key, meta]) =>
                      `<button type="button" class="promo-period-btn ${ui.hotPeriod === key ? 'active' : ''}" data-promo-hot-period="${key}">${meta.label}</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const tableHtml = `
      <div class="promo-table-card">
        <div class="promo-rank-table-wrap">
          <table class="promo-rank-table">
            <thead>
              <tr>
                <th style="width:128px">排名</th>
                <th>热点词条 / 话题动态</th>
                <th class="is-num" style="width:140px">热度值</th>
                <th class="is-center" style="width:168px">热度趋势</th>
                <th class="is-center" style="width:184px">top3视频</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map((r, idx) => {
                  const topVideos = (r.relatedVideoIds || [])
                    .slice(0, 3)
                    .map((vid) => videos.find((v) => v.id === vid))
                    .filter(Boolean);
                  const badgeHtml =
                    r.badge === '爆'
                      ? '<span class="promo-badge-burst">爆</span>'
                      : r.badge === '热'
                      ? '<span class="promo-badge-hot">热</span>'
                      : r.badge === '新'
                      ? '<span class="promo-badge-new">新</span>'
                      : '';
                  const sparkMode =
                    r.badge === '爆' || (ui.hotSub === 'rising' && idx < 4)
                      ? 'burst'
                      : r.rankChange === 'down'
                      ? 'down'
                      : 'up';
                  const firstVidId = topVideos[0]?.id || '';
                  return `<tr>
                    <td>${renderRankCell(idx, r.rankChange, r.deltaText)}</td>
                    <td>
                      <div class="promo-hot-title-wrap">
                        <div class="promo-hot-title-row">
                          <span class="promo-hot-title" ${firstVidId ? `data-promo-open-detail="${esc(firstVidId)}"` : ''}>${esc(r.title)}</span>
                          ${badgeHtml}
                        </div>
                        <div class="promo-hot-meta">
                          ${r.topicTag ? `<span class="promo-hot-tag-pill">${esc(r.topicTag)}</span>` : ''}
                          ${r.videoCountText ? `<span>${esc(r.videoCountText)}</span>` : ''}
                        </div>
                      </div>
                    </td>
                    <td class="is-num">
                      <span class="promo-heat-val ${idx < 3 ? 'is-top' : ''}">${esc(scaleHeatString(r.heatValue, periodMeta.factor))}</span>
                    </td>
                    <td class="is-center">${trendSparklineSvg(r.trend, sparkMode)}</td>
                    <td class="is-center">
                      <div class="promo-top3-thumbs">
                        ${topVideos
                          .map(
                            (v) => `<button type="button" class="promo-top3-thumb" style="background:${esc(v.coverBg)}" data-promo-open-detail="${esc(v.id)}" title="点击查看视频：${esc(v.title)}">
                              ${renderCoverImg(v, v.title)}
                              <span class="promo-thumb-mini-play">▶</span>
                            </button>`
                          )
                          .join('')}
                      </div>
                    </td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    return headHtml + tableHtml;
  }

  /* ==================== 2. 种草视频榜 ==================== */
  function renderSeedingVideoSection(state) {
    const tags = state.promoIntel.rankingTags || ['全部'];
    const mult = STD_PERIODS[ui.stdPeriod]?.factor || 1;
    const q = ui.query.trim().toLowerCase();

    const rows = (state.promoIntel.videoRankings || [])
      .filter((v) => {
        if (ui.category !== '全部' && v.category !== ui.category && v.tag !== ui.category) return false;
        if (q && !`${v.title} ${v.author} ${v.brand || ''} ${v.category}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((v) => ({
        ...v,
        likesInc: Math.round(v.likesInc * mult),
        commentsInc: Math.round(v.commentsInc * mult),
        sharesInc: Math.round(v.sharesInc * mult)
      }))
      .sort((a, b) => (b[ui.videoSort] || 0) - (a[ui.videoSort] || 0));

    const sortBtn = (field, label) =>
      `<button type="button" class="promo-sort-btn ${ui.videoSort === field ? 'active' : ''}" data-promo-vsort="${field}">
        <span>${label}</span><span>${ui.videoSort === field ? '▾' : '⇅'}</span>
      </button>`;

    const headHtml = `
      <div class="promo-shell-head">
        ${renderTopbar()}
        <div class="promo-filter-panel">
          <div class="promo-filter-row">
            <div class="promo-filter-left">
              <div class="promo-period-group" role="group" aria-label="榜单周期">
                ${Object.entries(STD_PERIODS)
                  .map(
                    ([key, meta]) =>
                      `<button type="button" class="promo-period-btn ${ui.stdPeriod === key ? 'active' : ''}" data-promo-std-period="${key}">${meta.label}</button>`
                  )
                  .join('')}
              </div>
              <input type="search" class="promo-search-input" value="${esc(ui.query)}" placeholder="搜索视频标题 / 达人 / 品牌" data-promo-query aria-label="搜索视频标题关键词" />
            </div>
          </div>

          <div class="promo-tag-row">
            <span class="promo-row-label">种草品类</span>
            <div class="promo-tag-list">
              ${tags
                .map(
                  (t) =>
                    `<button type="button" class="promo-tag-item ${ui.category === t ? 'active' : ''}" data-promo-cat="${esc(t)}">${esc(t)}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    const tableHtml = `
      <div class="promo-table-card">
        ${
          rows.length
            ? `<div class="promo-rank-table-wrap"><table class="promo-rank-table">
                <thead><tr>
                  <th class="is-center" style="width:66px">排名</th>
                  <th>种草视频</th>
                  <th>达人</th>
                  <th>种草品牌</th>
                  <th>种草品类</th>
                  <th class="is-num">${sortBtn('likesInc', '点赞增量')}</th>
                  <th class="is-num">${sortBtn('commentsInc', '评论增量')}</th>
                  <th class="is-num">${sortBtn('sharesInc', '分享增量')}</th>
                  <th>发布时间</th>
                </tr></thead>
                <tbody>
                  ${rows
                    .map(
                      (r, idx) => `<tr>
                        <td class="is-center">${renderRankCell(idx)}</td>
                        <td>
                          <div class="promo-video-cell">
                            <div class="promo-thumb" style="background:${esc(r.coverBg)}" data-promo-open-detail="${esc(r.id)}" title="点击查看视频详情">
                              ${renderCoverImg(r, r.title)}
                              <span class="promo-thumb-duration">${esc(r.duration)}</span>
                            </div>
                            <div class="promo-video-info">
                              <div class="promo-video-title" data-promo-open-detail="${esc(r.id)}">${esc(r.title)}</div>
                              <div class="promo-video-sub">
                                <span class="promo-hot-tag-pill">${esc(r.coverTag || '种草爆款')}</span>
                                <span>收藏 ${formatCompact(r.collectsInc * mult)}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div class="promo-author-cell">
                            <span class="promo-avatar" style="background:${esc(r.avatarBg)}">${esc(r.author.slice(0, 1))}</span>
                            <div>
                              <div class="promo-author-name">${esc(r.author)}</div>
                              <div class="promo-author-fans">${esc(r.fans)} 粉丝</div>
                            </div>
                          </div>
                        </td>
                        <td><span class="promo-brand-text">${esc(r.brand || '-')}</span></td>
                        <td><span class="promo-cat-pill">${esc(r.category)}</span></td>
                        <td class="is-num"><span class="promo-metric-primary">${formatCompact(r.likesInc)}</span></td>
                        <td class="is-num"><span class="promo-metric-muted">${formatCompact(r.commentsInc)}</span></td>
                        <td class="is-num"><span class="promo-metric-muted">${formatCompact(r.sharesInc)}</span></td>
                        <td style="white-space:nowrap;color:#64748b;font-size:12px;font-variant-numeric:tabular-nums">${esc(r.publishTime)}</td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table></div>`
            : '<div class="ops-empty">该种草品类下暂无上榜视频。</div>'
        }
      </div>
    `;

    return headHtml + tableHtml;
  }

  /* ==================== 3. 小蓝词榜 ==================== */
  function renderBlueWordSection(state) {
    const tags = state.promoIntel.rankingTags || ['全部'];
    const mult = STD_PERIODS[ui.stdPeriod]?.factor || 1;
    const q = ui.query.trim().toLowerCase();
    const bq = ui.brandQuery.trim().toLowerCase();
    const allVideos = state.promoIntel.videoRankings || [];

    const rows = (state.promoIntel.blueWordRankings || [])
      .filter((b) => {
        if (ui.category !== '全部' && b.category !== ui.category && b.tag !== ui.category) return false;
        if (q && !String(b.word || '').toLowerCase().includes(q)) return false;
        if (bq && !String(b.brand || '').toLowerCase().includes(bq)) return false;
        return true;
      })
      .map((b) => ({
        ...b,
        videosCount: Math.round((b.videosCount || 20) * Math.sqrt(mult)),
        creatorsCount: Math.round((b.creatorsCount || 8) * Math.sqrt(mult)),
        likesInc: Math.round((b.likesInc || 1000) * mult),
        commentsInc: Math.round((b.commentsInc || 100) * mult),
        sharesInc: Math.round((b.sharesInc || 300) * mult),
        collectsInc: Math.round((b.collectsInc || 400) * mult)
      }))
      .sort((a, b) => (b[ui.blueSort] || 0) - (a[ui.blueSort] || 0));

    const sortBtn = (field, label) =>
      `<button type="button" class="promo-sort-btn ${ui.blueSort === field ? 'active' : ''}" data-promo-bsort="${field}">
        <span>${label}</span><span>${ui.blueSort === field ? '▾' : '⇅'}</span>
      </button>`;

    const headHtml = `
      <div class="promo-shell-head">
        ${renderTopbar()}
        <div class="promo-filter-panel">
          <div class="promo-filter-row">
            <div class="promo-filter-left">
              <div class="promo-period-group" role="group" aria-label="榜单周期">
                ${Object.entries(STD_PERIODS)
                  .map(
                    ([key, meta]) =>
                      `<button type="button" class="promo-period-btn ${ui.stdPeriod === key ? 'active' : ''}" data-promo-std-period="${key}">${meta.label}</button>`
                  )
                  .join('')}
              </div>
              <input type="search" class="promo-search-input" value="${esc(ui.query)}" placeholder="搜索小蓝词" data-promo-query style="min-width:170px" />
              <input type="search" class="promo-search-input" value="${esc(ui.brandQuery)}" placeholder="提及品牌" data-promo-brand style="min-width:150px" />
            </div>
          </div>

          <div class="promo-tag-row">
            <span class="promo-row-label">推广品类</span>
            <div class="promo-tag-list">
              ${tags
                .map(
                  (t) =>
                    `<button type="button" class="promo-tag-item ${ui.category === t ? 'active' : ''}" data-promo-cat="${esc(t)}">${esc(t)}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    const tableHtml = `
      <div class="promo-table-card">
        ${
          rows.length
            ? `<div class="promo-rank-table-wrap"><table class="promo-rank-table">
                <thead><tr>
                  <th class="is-center" style="width:62px">排名</th>
                  <th>小蓝词</th>
                  <th style="width:104px">推广品类</th>
                  <th class="is-center" style="width:184px">关联视频</th>
                  <th class="is-center" style="width:128px">关联达人</th>
                  <th class="is-num">${sortBtn('likesInc', '点赞增量')}</th>
                  <th class="is-num">${sortBtn('commentsInc', '评论增量')}</th>
                  <th class="is-num">${sortBtn('sharesInc', '分享增量')}</th>
                  <th class="is-num">${sortBtn('collectsInc', '收藏增量')}</th>
                </tr></thead>
                <tbody>
                  ${rows
                    .map((b, idx) => {
                      const top5Videos = getTopVideosForBlueWord(b, allVideos);
                      const top5Creators = getTopCreatorsForBlueWord(b, allVideos);
                      const creatorTitles = top5Creators.map((c) => `${c.author}（${c.fans}）`).join('、');
                      return `<tr>
                        <td class="is-center">${renderRankCell(idx)}</td>
                        <td>
                          <div class="promo-blueword-cell">
                            <span class="promo-blueword-text" data-promo-related-videos="${esc(b.id)}">🔍 ${esc(b.word)}</span>
                            ${b.brand ? `<span class="promo-hot-tag-pill">${esc(b.brand)}</span>` : ''}
                          </div>
                        </td>
                        <td><span class="promo-cat-pill">${esc(b.category)}</span></td>
                        <td class="is-center">
                          <div class="promo-top5-videos">
                            ${top5Videos
                              .map(
                                (v) => `<button type="button" class="promo-mini-cover" style="background:${esc(v.coverBg)}" data-promo-open-detail="${esc(v.id)}" title="${esc(v.title)}">
                                  ${renderCoverImg(v, v.title)}
                                </button>`
                              )
                              .join('')}
                          </div>
                        </td>
                        <td class="is-center">
                          <button type="button" class="promo-avatar-stack-btn" data-promo-related-creators="${esc(b.id)}" title="前5达人：${esc(creatorTitles)}">
                            ${top5Creators
                              .map(
                                (c) => `<span class="promo-stack-avatar" style="background:${esc(c.avatarBg)}">${esc(c.author.slice(0, 1))}</span>`
                              )
                              .join('')}
                          </button>
                        </td>
                        <td class="is-num"><span class="promo-metric-primary">${formatCompact(b.likesInc)}</span></td>
                        <td class="is-num"><span class="promo-metric-muted">${formatCompact(b.commentsInc)}</span></td>
                        <td class="is-num"><span class="promo-metric-muted">${formatCompact(b.sharesInc)}</span></td>
                        <td class="is-num"><span class="promo-metric-muted">${formatCompact(b.collectsInc)}</span></td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table></div>`
            : '<div class="ops-empty">该推广品类下暂无匹配的小蓝词。</div>'
        }
      </div>
    `;

    return headHtml + tableHtml;
  }

  /* ==================== 弹窗：视频详情预览 & Top 5 关联视频/达人 ==================== */
  function getTopVideosForBlueWord(bw, allVideos) {
    const picked = [];
    const seen = new Set();
    const push = (v) => {
      if (!v || seen.has(v.id)) return;
      seen.add(v.id);
      picked.push(v);
    };
    (bw.relatedVideoIds || []).forEach((id) => push(allVideos.find((v) => v.id === id)));
    allVideos.filter((v) => v.category === bw.category).forEach(push);
    allVideos.forEach(push);
    return picked.slice(0, 5);
  }

  function getTopCreatorsForBlueWord(bw, allVideos) {
    const videos = getTopVideosForBlueWord(bw, allVideos);
    const seenAuthors = new Set();
    const creators = [];
    videos.forEach((v) => {
      if (!v || seenAuthors.has(v.author)) return;
      seenAuthors.add(v.author);
      creators.push({
        author: v.author,
        avatarBg: v.avatarBg,
        fans: v.fans,
        category: v.category,
        brand: v.brand,
        sampleVideoId: v.id,
        sampleTitle: v.title,
        likesInc: v.likesInc,
        sharesInc: v.sharesInc
      });
    });
    return creators.slice(0, 5);
  }

  function openDetailDialog(videoId) {
    const item = (store.getState().promoIntel.videoRankings || []).find((v) => v.id === videoId);
    if (!item || !detailModal) return;

    const douyinUrl = `https://www.douyin.com/search/${encodeURIComponent(item.brand ? `${item.brand} ${item.category}` : item.title.slice(0, 18))}`;

    detailModal.innerHTML = `
      <div class="ops-dialog-head">
        <h3>视频详情</h3>
        <button type="button" class="ops-btn ops-btn-sm" data-promo-dialog-close>关闭</button>
      </div>
      <div class="ops-dialog-body">
        <div class="promo-video-detail-layout">
          <div class="promo-video-stage" style="background:${esc(item.coverBg)}">
            ${renderCoverImg(item, item.title)}
            <div class="promo-video-stage-overlay">
              <span class="promo-stage-play">▶</span>
              <span class="promo-stage-duration">${esc(item.duration)}</span>
            </div>
          </div>
          <div class="promo-video-detail-info">
            <h4 class="promo-detail-title">${esc(item.title)}</h4>
            <div class="promo-detail-tags">
              <span class="promo-cat-pill">${esc(item.category)}</span>
              ${item.brand ? `<span class="promo-hot-tag-pill">${esc(item.brand)}</span>` : ''}
              <span class="promo-hot-tag-pill">发布于 ${esc(item.publishTime)}</span>
            </div>
            <div class="promo-detail-author-card">
              <span class="promo-avatar" style="background:${esc(item.avatarBg)};width:38px;height:38px;font-size:14px">${esc(item.author.slice(0, 1))}</span>
              <div>
                <div class="promo-author-name" style="font-size:14px">${esc(item.author)}</div>
                <div class="promo-author-fans">${esc(item.fans)} 粉丝</div>
              </div>
            </div>
            <div class="promo-diag-grid" style="margin:14px 0 0">
              <div class="promo-diag-cell"><span>点赞增量</span><strong>${formatCompact(item.likesInc)}</strong></div>
              <div class="promo-diag-cell"><span>评论增量</span><strong>${formatCompact(item.commentsInc)}</strong></div>
              <div class="promo-diag-cell"><span>分享增量</span><strong>${formatCompact(item.sharesInc)}</strong></div>
              <div class="promo-diag-cell"><span>收藏增量</span><strong>${formatCompact(item.collectsInc)}</strong></div>
            </div>
          </div>
        </div>
      </div>
      <div class="ops-dialog-foot">
        <a href="${esc(douyinUrl)}" target="_blank" rel="noopener noreferrer" class="ops-btn" style="text-decoration:none">前往抖音查看 ↗</a>
        <button type="button" class="ops-btn ops-btn-primary" data-promo-dialog-close>关闭</button>
      </div>
    `;
    detailModal.showModal();
  }

  function openRelatedVideosDialog(blueWordId) {
    if (!detailModal) return;
    const state = store.getState();
    const bw = (state.promoIntel.blueWordRankings || []).find((x) => x.id === blueWordId);
    if (!bw) return;
    const list = getTopVideosForBlueWord(bw, state.promoIntel.videoRankings || []);

    detailModal.innerHTML = `
      <div class="ops-dialog-head">
        <h3>「${esc(bw.word)}」关联视频（Top 5）</h3>
        <button type="button" class="ops-btn ops-btn-sm" data-promo-dialog-close>关闭</button>
      </div>
      <div class="ops-dialog-body">
        ${
          list.length
            ? `<div class="ops-kw-list">
                ${list
                  .map(
                    (v, idx) => `<div class="ops-kw-row" style="align-items:center">
                      <div style="display:flex;gap:12px;align-items:center;min-width:0;flex:1">
                        ${renderRankCell(idx)}
                        <div class="promo-thumb" style="background:${esc(v.coverBg)};width:42px;height:56px" data-promo-switch-detail="${esc(v.id)}">${renderCoverImg(v, v.title)}</div>
                        <div style="min-width:0;flex:1">
                          <div style="font-size:13px;font-weight:600;color:#0f172a;line-height:1.4;cursor:pointer" data-promo-switch-detail="${esc(v.id)}">${esc(v.title)}</div>
                          <div style="font-size:11.5px;color:#64748b;margin-top:4px">
                            ${esc(v.author)} · 点赞 ${formatCompact(v.likesInc)} · 评论 ${formatCompact(v.commentsInc)} · 分享 ${formatCompact(v.sharesInc)}
                          </div>
                        </div>
                      </div>
                      <button type="button" class="ops-btn ops-btn-sm" data-promo-switch-detail="${esc(v.id)}">查看视频</button>
                    </div>`
                  )
                  .join('')}
              </div>`
            : '<div class="ops-empty">暂无关联视频</div>'
        }
      </div>
      <div class="ops-dialog-foot">
        <button type="button" class="ops-btn ops-btn-primary" data-promo-dialog-close>关闭</button>
      </div>
    `;
    detailModal.showModal();
  }

  function openRelatedCreatorsDialog(blueWordId) {
    if (!detailModal) return;
    const state = store.getState();
    const bw = (state.promoIntel.blueWordRankings || []).find((x) => x.id === blueWordId);
    if (!bw) return;
    const list = getTopCreatorsForBlueWord(bw, state.promoIntel.videoRankings || []);

    detailModal.innerHTML = `
      <div class="ops-dialog-head">
        <h3>「${esc(bw.word)}」关联达人（Top 5）</h3>
        <button type="button" class="ops-btn ops-btn-sm" data-promo-dialog-close>关闭</button>
      </div>
      <div class="ops-dialog-body">
        ${
          list.length
            ? `<div class="ops-kw-list">
                ${list
                  .map(
                    (c, idx) => `<div class="ops-kw-row" style="align-items:center">
                      <div style="display:flex;gap:12px;align-items:center;min-width:0;flex:1">
                        ${renderRankCell(idx)}
                        <span class="promo-avatar" style="background:${esc(c.avatarBg)};width:36px;height:36px;font-size:13px">${esc(c.author.slice(0, 1))}</span>
                        <div style="min-width:0;flex:1">
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                            <span style="font-size:13.5px;font-weight:700;color:#0f172a">${esc(c.author)}</span>
                            <span style="font-size:11.5px;color:#64748b">${esc(c.fans)} 粉丝</span>
                            <span class="promo-hot-tag-pill">${esc(c.category)}</span>
                          </div>
                          <div style="font-size:11.5px;color:#64748b;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                            代表作：${esc(c.sampleTitle)}
                          </div>
                        </div>
                      </div>
                      <button type="button" class="ops-btn ops-btn-sm" data-promo-switch-detail="${esc(c.sampleVideoId)}">看代表作</button>
                    </div>`
                  )
                  .join('')}
              </div>`
            : '<div class="ops-empty">暂无关联达人</div>'
        }
      </div>
      <div class="ops-dialog-foot">
        <button type="button" class="ops-btn ops-btn-primary" data-promo-dialog-close>关闭</button>
      </div>
    `;
    detailModal.showModal();
  }

  function render() {
    if (!panelEl || panelEl.hidden) return;
    sparkUid = 0;
    const state = store.getState();

    if (ui.activeBoard === 'seeding_video') panelEl.innerHTML = renderSeedingVideoSection(state);
    else if (ui.activeBoard === 'blue_word') panelEl.innerHTML = renderBlueWordSection(state);
    else panelEl.innerHTML = renderDouyinHotSection(state);
  }

  function bindEvents() {
    panelEl.addEventListener('click', (e) => {
      const t = e.target;

      const boardBtn = t.closest('[data-promo-board]');
      if (boardBtn) {
        ui.activeBoard = boardBtn.dataset.promoBoard;
        ui.query = '';
        ui.brandQuery = '';
        render();
        return;
      }

      const hotSub = t.closest('[data-promo-hot-sub]');
      if (hotSub) {
        ui.hotSub = hotSub.dataset.promoHotSub;
        render();
        return;
      }

      const hotPeriod = t.closest('[data-promo-hot-period]');
      if (hotPeriod) {
        ui.hotPeriod = hotPeriod.dataset.promoHotPeriod;
        render();
        return;
      }

      const stdPeriod = t.closest('[data-promo-std-period]');
      if (stdPeriod) {
        ui.stdPeriod = stdPeriod.dataset.promoStdPeriod;
        render();
        return;
      }

      const catBtn = t.closest('[data-promo-cat]');
      if (catBtn) {
        ui.category = catBtn.dataset.promoCat;
        render();
        return;
      }

      const vsort = t.closest('[data-promo-vsort]');
      if (vsort) {
        ui.videoSort = vsort.dataset.promoVsort;
        render();
        return;
      }

      const bsort = t.closest('[data-promo-bsort]');
      if (bsort) {
        ui.blueSort = bsort.dataset.promoBsort;
        render();
        return;
      }

      const detailBtn = t.closest('[data-promo-open-detail]');
      if (detailBtn) {
        openDetailDialog(detailBtn.dataset.promoOpenDetail);
        return;
      }

      const relBtn = t.closest('[data-promo-related-videos]');
      if (relBtn) {
        openRelatedVideosDialog(relBtn.dataset.promoRelatedVideos);
        return;
      }

      const relCreatorBtn = t.closest('[data-promo-related-creators]');
      if (relCreatorBtn) {
        openRelatedCreatorsDialog(relCreatorBtn.dataset.promoRelatedCreators);
      }
    });

    panelEl.addEventListener('input', (e) => {
      if (e.target.matches('[data-promo-query]')) {
        ui.query = e.target.value;
        render();
        const next = panelEl.querySelector('[data-promo-query]');
        if (next) {
          next.focus();
          next.setSelectionRange(ui.query.length, ui.query.length);
        }
      } else if (e.target.matches('[data-promo-brand]')) {
        ui.brandQuery = e.target.value;
        render();
        const next = panelEl.querySelector('[data-promo-brand]');
        if (next) {
          next.focus();
          next.setSelectionRange(ui.brandQuery.length, ui.brandQuery.length);
        }
      }
    });

    detailModal.addEventListener('click', (e) => {
      if (e.target.closest('[data-promo-dialog-close]')) {
        detailModal.close();
        return;
      }
      const switchDet = e.target.closest('[data-promo-switch-detail]');
      if (switchDet) {
        openDetailDialog(switchDet.dataset.promoSwitchDetail);
      }
    });
  }

  function init() {
    if (!mount()) return;
    bindEvents();
    store.subscribe(render);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
