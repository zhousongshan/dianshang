/* 公共素材模板血缘（模板溯源 + 69码商品血缘 + 文件MD5千川归因）前端演示模块 */
(() => {
  'use strict';

  const q = s => document.querySelector(s);
  const esc = str => typeof escapeHtml === 'function'
    ? escapeHtml(str)
    : String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STORAGE_KEY = 'chaoren-template-lineage-v1';
  const BARCODE_RE = /(69\d{11})/;

  // 与公共素材库约定的默认爆款模板 + 69码商品白底图目录和种子数据
  const VIRAL_SEED = {
    folders: [
      { id: 'public-viral-root', parentId: 'public-root', name: '爆款素材库', ownerId: 'user-2' },
      { id: 'public-viral-home', parentId: 'public-viral-root', name: '家居美妆', ownerId: 'user-2' },
      { id: 'public-viral-biz', parentId: 'public-viral-home', name: '商务-爆款素材', ownerId: 'user-2' },
      { id: 'public-viral-card', parentId: 'public-viral-home', name: '商品卡-爆款素材', ownerId: 'user-2' },
      { id: 'public-viral-video', parentId: 'public-viral-home', name: '短视频-爆款素材', ownerId: 'user-7' }
    ],
    images: [
      {
        id: 'pub-tpl-biz-01',
        folderId: 'public-viral-biz',
        name: '商务-爆款01 · 极简木桌光影场景',
        url: './login-assets-v2/home.png',
        kind: 'image',
        assetRole: 'template',
        templateCode: 'T0101',
        baseRemakeCount: 18,
        reviewStatus: 'approved'
      },
      {
        id: 'pub-tpl-biz-02',
        folderId: 'public-viral-biz',
        name: '商务-爆款02 · 奶油卧室治愈构图',
        url: './login-assets-v2/teddy-after-photo.png',
        kind: 'image',
        assetRole: 'template',
        templateCode: 'T0102',
        baseRemakeCount: 26,
        reviewStatus: 'approved'
      },
      {
        id: 'pub-tpl-biz-03',
        folderId: 'public-viral-biz',
        name: '商务-爆款03 · 氛围香薰暮光海报',
        url: './login-assets-v4/carousel-diffuser.png',
        kind: 'image',
        assetRole: 'template',
        templateCode: 'T0103',
        baseRemakeCount: 14,
        reviewStatus: 'approved'
      },
      {
        id: 'pub-tpl-card-01',
        folderId: 'public-viral-card',
        name: '商品卡-爆款01 · 奇境童话主图构图',
        url: './login-assets-v4/carousel-fairy-tale.png',
        kind: 'image',
        assetRole: 'template',
        templateCode: 'T0201',
        baseRemakeCount: 21,
        reviewStatus: 'approved'
      },
      {
        id: 'pub-tpl-card-02',
        folderId: 'public-viral-card',
        name: '商品卡-爆款02 · 清爽饮品自然光主图',
        url: './login-assets-v2/food.png',
        kind: 'image',
        assetRole: 'template',
        templateCode: 'T0202',
        baseRemakeCount: 11,
        reviewStatus: 'approved'
      },
      {
        id: 'pub-tpl-vid-01',
        folderId: 'public-viral-video',
        name: '短视频-爆款01 · 桌面开箱节奏脚本.mp4',
        url: './login-assets-v2/detail.png',
        thumbUrl: './login-assets-v2/detail.png',
        kind: 'video',
        duration: 11,
        assetRole: 'template',
        templateCode: 'T0301',
        baseRemakeCount: 32,
        reviewStatus: 'approved',
        syntheticDemoVideo: true
      },
      {
        id: 'pub-tpl-vid-02',
        folderId: 'public-viral-video',
        name: '短视频-爆款02 · 潮玩卖点近景转场.mp4',
        url: './login-assets-v4/rabbit-hero.png',
        thumbUrl: './login-assets-v4/rabbit-hero.png',
        kind: 'video',
        duration: 9,
        assetRole: 'template',
        templateCode: 'T0302',
        baseRemakeCount: 19,
        reviewStatus: 'approved',
        syntheticDemoVideo: true
      },
      {
        id: 'pub-prod-6901',
        folderId: 'public-product',
        name: '6941856910281-毛绒小熊白底图',
        url: './login-assets-v2/teddy-before.png',
        kind: 'image',
        assetRole: 'product',
        barcode69: '6941856910281',
        productName: '毛绒小熊公仔',
        reviewStatus: 'approved'
      },
      {
        id: 'pub-prod-6902',
        folderId: 'public-product',
        name: '6941856920514-无火香薰白底图',
        url: './login-assets-v4/carousel-diffuser.png',
        kind: 'image',
        assetRole: 'product',
        barcode69: '6941856920514',
        productName: '五星级酒店无火香薰',
        reviewStatus: 'approved'
      },
      {
        id: 'pub-prod-6903',
        folderId: 'public-product',
        name: '6941856930892-保温杯商品原图',
        url: './watch-product.png',
        kind: 'image',
        assetRole: 'product',
        barcode69: '6941856930892',
        productName: '极简保温杯',
        reviewStatus: 'approved'
      }
    ]
  };

  // 生成稳定的 32 位演示 MD5（相同内容/标识生成相同 MD5）
  function deterministicMd5(seedText) {
    const str = String(seedText || 'chaoren-asset');
    let h1 = 0xdeadbeef ^ str.length, h2 = 0x41c6ce57 ^ str.length;
    let h3 = 0x9e3779b9 ^ str.length, h4 = 0x85ebca6b ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
      h3 = Math.imul(h3 ^ (ch << 3), 2246822519);
      h4 = Math.imul(h4 ^ (ch << 5), 3266489917);
    }
    const hex = n => ((n >>> 0).toString(16)).padStart(8, '0');
    return `${hex(h1)}${hex(h2)}${hex(h3)}${hex(h4)}`;
  }

  function extractBarcode69(...texts) {
    for (const text of texts) {
      if (!text) continue;
      const m = String(text).normalize('NFKC').match(BARCODE_RE);
      if (m) return m[1];
    }
    return '';
  }

  function inferRole(publicItem, folderPathText = '') {
    if (!publicItem) return 'template';
    if (publicItem.assetRole === 'product' || publicItem.assetRole === 'template') return publicItem.assetRole;
    const barcode = publicItem.barcode69 || extractBarcode69(publicItem.name, publicItem.barcode, publicItem.productCode, folderPathText);
    if (barcode || /商品实拍|白底图|69码/.test(folderPathText + ' ' + (publicItem.name || ''))) {
      return 'product';
    }
    return 'template';
  }

  function templateCodeFor(item) {
    if (!item) return '';
    if (item.templateCode) return item.templateCode;
    const num = Math.abs([...String(item.id || item.name || '')].reduce((acc, ch) => ((acc * 31) + ch.charCodeAt(0)) | 0, 7)) % 899 + 100;
    return `T0${num}`;
  }

  function cleanProductNameFromBarcode(name = '', barcode = '') {
    return String(name || '')
      .replace(barcode, '')
      .replace(/^[\s\-_·]+|[\s\-_·]+$/g, '')
      .replace(/\.(png|jpe?g|webp|mp4|mov|webm)$/i, '')
      .replace(/白底图|商品原图/g, '')
      .trim() || '关联商品';
  }

  // 读取/保存持久化的扩展血缘（含人工补录的69码等）
  function readSavedOverrides() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
    } catch { return {}; }
  }

  function saveOverride(assetKey, lineage) {
    if (!assetKey) return;
    try {
      const all = readSavedOverrides();
      all[assetKey] = lineage;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch {}
  }

  function assetKeyOf(kind, item, index) {
    if (!item) return '';
    if (item.batchId) return `batch:${item.batchId}`;
    if (item.lineageKey) return item.lineageKey;
    return `${kind}:${item.name || index}`;
  }

  // 预置演示成品的双血缘数据（让用户一进素材库、公共素材、投放榜单就能看到真实关联）
  const SEED_ASSET_LINEAGE = {
    'image:可爱小猪玩偶主图': {
      templateRefs: [{
        publicAssetId: 'pub-tpl-biz-02',
        templateCode: 'T0102',
        name: '商务-爆款02 · 奶油卧室治愈构图',
        folderPath: '公共素材 / 爆款素材库 / 家居美妆 / 商务-爆款素材',
        kind: 'image',
        thumbUrl: './login-assets-v2/teddy-after-photo.png'
      }],
      productRefs: [{
        barcode69: '6941856910281',
        productName: '可爱小猪毛绒玩偶',
        publicAssetId: 'pub-prod-6901'
      }],
      fileMd5: deterministicMd5('可爱小猪玩偶主图-pub-tpl-biz-02'),
      qianchuanMatchMode: 'md5',
      qianchuanMaterialId: '7623297876753055753'
    },
    'image:抱枕场景图': {
      templateRefs: [{
        publicAssetId: 'pub-tpl-biz-01',
        templateCode: 'T0101',
        name: '商务-爆款01 · 极简木桌光影场景',
        folderPath: '公共素材 / 爆款素材库 / 家居美妆 / 商务-爆款素材',
        kind: 'image',
        thumbUrl: './login-assets-v2/home.png',
        inheritedFrom: '抱枕场景图-初稿01'
      }],
      productRefs: [{
        barcode69: '6941856910281',
        productName: '居家软萌抱枕',
        publicAssetId: 'pub-prod-6901'
      }],
      fileMd5: deterministicMd5('抱枕场景图-pub-tpl-biz-01'),
      qianchuanMatchMode: 'md5',
      qianchuanMaterialId: '7628156433734139944'
    },
    'image:护肤套装场景图': {
      templateRefs: [{
        publicAssetId: 'pub-tpl-biz-03',
        templateCode: 'T0103',
        name: '商务-爆款03 · 氛围香薰暮光海报',
        folderPath: '公共素材 / 爆款素材库 / 家居美妆 / 商务-爆款素材',
        kind: 'image',
        thumbUrl: './login-assets-v4/carousel-diffuser.png'
      }],
      productRefs: [{
        barcode69: '6941856920514',
        productName: '暮光香氛护肤套装',
        publicAssetId: 'pub-prod-6902'
      }],
      fileMd5: deterministicMd5('护肤套装场景图-pub-tpl-biz-03'),
      qianchuanMatchMode: 'api',
      qianchuanMaterialId: '7612578226049531945'
    },
    'image:床品柔光场景图': {
      templateRefs: [{
        publicAssetId: 'pub-tpl-biz-02',
        templateCode: 'T0102',
        name: '商务-爆款02 · 奶油卧室治愈构图',
        folderPath: '公共素材 / 爆款素材库 / 家居美妆 / 商务-爆款素材',
        kind: 'image',
        thumbUrl: './login-assets-v2/teddy-after-photo.png'
      }],
      productRefs: [],
      fileMd5: deterministicMd5('床品柔光场景图-pub-tpl-biz-02'),
      qianchuanMatchMode: 'filename',
      qianchuanMaterialId: ''
    },
    'image:柠檬饮料场景图': {
      templateRefs: [{
        publicAssetId: 'pub-tpl-card-02',
        templateCode: 'T0202',
        name: '商品卡-爆款02 · 清爽饮品自然光主图',
        folderPath: '公共素材 / 爆款素材库 / 家居美妆 / 商品卡-爆款素材',
        kind: 'image',
        thumbUrl: './login-assets-v2/food.png'
      }],
      productRefs: [{
        barcode69: '6941856930892',
        productName: '清爽柠檬气泡饮',
        publicAssetId: 'pub-prod-6903'
      }],
      fileMd5: deterministicMd5('柠檬饮料场景图-pub-tpl-card-02'),
      qianchuanMatchMode: 'md5',
      qianchuanMaterialId: '7606655053475119131'
    },
    'video:玩偶分享活动短视频': {
      templateRefs: [{
        publicAssetId: 'pub-tpl-vid-01',
        templateCode: 'T0301',
        name: '短视频-爆款01 · 桌面开箱节奏脚本.mp4',
        folderPath: '公共素材 / 爆款素材库 / 家居美妆 / 短视频-爆款素材',
        kind: 'video',
        thumbUrl: './login-assets-v2/detail.png'
      }],
      productRefs: [{
        barcode69: '6941856910281',
        productName: '毛绒小熊公仔',
        publicAssetId: 'pub-prod-6901'
      }],
      fileMd5: deterministicMd5('玩偶分享活动短视频-pub-tpl-vid-01'),
      qianchuanMatchMode: 'md5',
      qianchuanMaterialId: '7631078998780739630'
    },
    'video:保温杯卖点展示视频': {
      templateRefs: [{
        publicAssetId: 'pub-tpl-vid-02',
        templateCode: 'T0302',
        name: '短视频-爆款02 · 潮玩卖点近景转场.mp4',
        folderPath: '公共素材 / 爆款素材库 / 家居美妆 / 短视频-爆款素材',
        kind: 'video',
        thumbUrl: './login-assets-v4/rabbit-hero.png'
      }],
      productRefs: [{
        barcode69: '6941856930892',
        productName: '极简保温杯',
        publicAssetId: 'pub-prod-6903'
      }],
      fileMd5: deterministicMd5('保温杯卖点展示视频-pub-tpl-vid-02'),
      qianchuanMatchMode: 'api',
      qianchuanMaterialId: '7631488161063682054'
    }
  };

  function getPublicCatalog() {
    return window.PublicAssets?.getCatalogSnapshot?.() || { folders: [], images: [] };
  }

  function findPublicItem(publicAssetId) {
    if (!publicAssetId) return null;
    const snap = getPublicCatalog();
    return snap.images.find(item => item.id === publicAssetId) || null;
  }

  function publicFolderPath(folderId) {
    return window.PublicAssets?.folderPath?.(folderId) || '公共素材';
  }

  function ensureAssetLineage(item, kind = 'image', index = 0) {
    if (!item) return null;
    const key = assetKeyOf(kind, item, index);
    if (!item.lineage) {
      const saved = readSavedOverrides()[key];
      if (saved) {
        item.lineage = structuredClone(saved);
      } else if (SEED_ASSET_LINEAGE[key]) {
        item.lineage = structuredClone(SEED_ASSET_LINEAGE[key]);
      }
    }
    if (item.lineage && !item.lineage.fileMd5) {
      item.lineage.fileMd5 = deterministicMd5(`${kind}:${item.name}:${item.createdAt || ''}`);
    }
    return item.lineage || null;
  }

  function hydrateInitialAssets() {
    if (typeof mockAssets !== 'undefined') {
      mockAssets.forEach((item, index) => ensureAssetLineage(item, 'image', index));
    }
    if (typeof mockVideos !== 'undefined') {
      mockVideos.forEach((item, index) => ensureAssetLineage(item, 'video', index));
    }
  }

  // 从创作输入自动解析「双血缘」
  function extractFromInputs({ images = [], referenceImages = [], subjectImage = null, referenceVideo = null, inheritedLineage = null, parentName = '', assetName = '' } = {}) {
    const templateRefs = [];
    const productRefs = [];
    const seenTemplates = new Set();
    const seenBarcodes = new Set();

    const addTemplate = (ref, kindOverride) => {
      if (!ref) return;
      const pubId = ref.publicAssetId || (ref.assetSource === 'public' ? ref.id : '');
      if (!pubId) return;
      if (seenTemplates.has(pubId)) return;
      const live = findPublicItem(pubId);
      const path = live ? publicFolderPath(live.folderId) : (ref.path || ref.folderPath || '公共素材');
      seenTemplates.add(pubId);
      templateRefs.push({
        publicAssetId: pubId,
        templateCode: templateCodeFor(live || { id: pubId, name: ref.name }),
        name: live?.name || ref.name || '公共模板',
        folderPath: path,
        kind: kindOverride || live?.kind || ref.kind || 'image',
        thumbUrl: live?.thumbUrl || live?.url || ref.thumbUrl || ref.url || ''
      });
    };

    const addProduct = (ref) => {
      if (!ref) return;
      const pubId = ref.publicAssetId || (ref.assetSource === 'public' ? ref.id : '');
      const live = pubId ? findPublicItem(pubId) : null;
      const path = live ? publicFolderPath(live.folderId) : (ref.path || '');
      const barcode = ref.barcode69 || live?.barcode69 || extractBarcode69(ref.name, live?.name, path);
      if (!barcode) return;
      if (seenBarcodes.has(barcode)) return;
      seenBarcodes.add(barcode);
      productRefs.push({
        barcode69: barcode,
        productName: live?.productName || cleanProductNameFromBarcode(live?.name || ref.name, barcode),
        publicAssetId: pubId || ''
      });
    };

    // 1. 明确标了商品主体的（生视频/批量换品）
    if (subjectImage) {
      addProduct(subjectImage);
    }

    // 2. 明确标了参考图 / 参考视频的
    referenceImages.forEach(img => addTemplate(img, 'image'));
    if (referenceVideo) {
      addTemplate(referenceVideo, 'video');
    }

    // 3. 通用生图输入列表（按公共素材角色自动分流：69码商品白底图 vs 爆款模板）
    images.forEach(img => {
      const pubId = img.publicAssetId || (img.assetSource === 'public' ? img.id : '');
      const live = pubId ? findPublicItem(pubId) : null;
      const path = live ? publicFolderPath(live.folderId) : (img.path || '');
      const role = pubId ? inferRole(live || img, path) : (extractBarcode69(img.name) ? 'product' : 'none');
      if (role === 'product') {
        addProduct(img);
      } else if (role === 'template' && pubId) {
        addTemplate(img, 'image');
      }
    });

    // 4. 多轮微调血缘继承：
    // - 本轮未重新指定公共模板时，自动继承父成品/上一轮血缘；
    // - 若通过「重新编辑」带回同一套公共模板继续微调，同样标记为多轮继承，方便追溯迭代链。
    let inherited = false;
    if (!templateRefs.length && inheritedLineage?.templateRefs?.length) {
      inherited = true;
      inheritedLineage.templateRefs.forEach(ref => {
        templateRefs.push({
          ...ref,
          inheritedFrom: ref.inheritedFrom || parentName || '上一轮生成结果'
        });
      });
    } else if (templateRefs.length && parentName && inheritedLineage?.templateRefs?.length) {
      const parentIds = new Set(inheritedLineage.templateRefs.map(r => r.publicAssetId));
      templateRefs.forEach(ref => {
        if (parentIds.has(ref.publicAssetId)) {
          inherited = true;
          ref.inheritedFrom = parentName;
        }
      });
    }
    if (!productRefs.length && inheritedLineage?.productRefs?.length) {
      inheritedLineage.productRefs.forEach(ref => {
        if (!seenBarcodes.has(ref.barcode69)) {
          seenBarcodes.add(ref.barcode69);
          productRefs.push({ ...ref });
        }
      });
    }

    if (!templateRefs.length && !productRefs.length) {
      return {
        templateRefs: [],
        productRefs: [],
        fileMd5: deterministicMd5(`${assetName}-${Date.now()}`),
        qianchuanMatchMode: 'md5',
        qianchuanMaterialId: ''
      };
    }

    return {
      templateRefs,
      productRefs,
      inherited,
      parentName: inherited ? (parentName || '上一轮生成结果') : '',
      fileMd5: deterministicMd5(`${assetName}-${templateRefs.map(t => t.publicAssetId).join(',')}-${productRefs.map(p => p.barcode69).join(',')}-${Date.now()}`),
      qianchuanMatchMode: 'md5',
      qianchuanMaterialId: ''
    };
  }

  // 收集当前全部成品（图片 + 视频）
  function allGeneratedAssets() {
    hydrateInitialAssets();
    const list = [];
    if (typeof mockAssets !== 'undefined') {
      mockAssets.forEach((item, index) => {
        if (item.deleted || item.category !== '图片素材') return;
        list.push({ kind: 'image', index, item, lineage: ensureAssetLineage(item, 'image', index) });
      });
    }
    if (typeof mockVideos !== 'undefined') {
      mockVideos.forEach((item, index) => {
        if (item.deleted) return;
        list.push({ kind: 'video', index, item, lineage: ensureAssetLineage(item, 'video', index) });
      });
    }
    return list;
  }

  // 查询某个公共模板的所有衍生作品
  function derivedAssetsFor(publicAssetId) {
    if (!publicAssetId) return [];
    return allGeneratedAssets().filter(entry =>
      entry.lineage?.templateRefs?.some(ref => ref.publicAssetId === publicAssetId)
    );
  }

  // 计算公共模板的复刻热度（预置基数 + 当前库内真实衍生作品数）
  function remakeCountFor(publicItem) {
    if (!publicItem) return 0;
    const role = inferRole(publicItem, publicFolderPath(publicItem.folderId));
    if (role === 'product') return 0;
    const liveDerived = derivedAssetsFor(publicItem.id).length;
    return (Number(publicItem.baseRemakeCount) || 0) + liveDerived;
  }

  // 列出所有已被引用过或系统预置的公共模板（用于「我的素材」按模板筛选）
  function filterTemplateOptions() {
    const map = new Map();
    const catalog = getPublicCatalog();
    catalog.images.forEach(item => {
      if (item.archived || item.reviewStatus !== 'approved') return;
      if (inferRole(item, publicFolderPath(item.folderId)) !== 'template') return;
      map.set(item.id, {
        id: item.id,
        code: templateCodeFor(item),
        name: item.name,
        count: derivedAssetsFor(item.id).length
      });
    });
    allGeneratedAssets().forEach(entry => {
      (entry.lineage?.templateRefs || []).forEach(ref => {
        if (!map.has(ref.publicAssetId)) {
          map.set(ref.publicAssetId, {
            id: ref.publicAssetId,
            code: ref.templateCode || templateCodeFor({ id: ref.publicAssetId }),
            name: `${ref.name}（原模板已下架）`,
            count: derivedAssetsFor(ref.publicAssetId).length
          });
        }
      });
    });
    return [...map.values()].sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
  }

  // 标准千川导出文件名建议
  function buildStandardFilename(item, kind = 'image') {
    const lineage = ensureAssetLineage(item, kind);
    const now = new Date();
    const mmdd = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const user = (typeof currentReviewIdentity === 'function' ? currentReviewIdentity()?.name : '') || '运营';
    const barcode = lineage?.productRefs?.[0]?.barcode69;
    const tplCode = lineage?.templateRefs?.[0]?.templateCode;
    const cleanName = String(item?.name || '素材').replace(/\.(png|jpe?g|webp|mp4|mov|webm)$/i, '');
    const ext = kind === 'video' ? 'mp4' : 'png';
    const parts = [mmdd, user];
    if (barcode) parts.push(barcode);
    parts.push(cleanName);
    if (tplCode) parts.push(tplCode);
    parts.push('超韧AI');
    return `${parts.join('-')}.${ext}`;
  }

  // 合并成品引用的全部公共素材（包含爆款参考模板 + 公共库商品白底图），按顺序编号为 模板1、模板2…
  function collectPublicRefs(lineage) {
    if (!lineage) return [];
    const list = [];
    const seen = new Set();
    const shortDirOf = pathStr => {
      const parts = String(pathStr || '公共素材').split('/').map(s => s.trim()).filter(Boolean);
      return parts.length > 1 ? parts[parts.length - 1] : (parts[0] || '公共素材');
    };
    const pushRef = (ref, role) => {
      if (!ref || !ref.publicAssetId || seen.has(ref.publicAssetId)) return;
      seen.add(ref.publicAssetId);
      const live = findPublicItem(ref.publicAssetId);
      const fullPath = live ? publicFolderPath(live.folderId) : (ref.folderPath || (role === 'product' ? '公共素材 / 商品实拍' : '公共素材'));
      const displayName = live?.name || ref.name || ref.productName || '公共素材';
      const thumb = live?.thumbUrl || live?.url || ref.thumbUrl || './login-assets-v2/home.png';
      list.push({
        index: list.length + 1,
        publicAssetId: ref.publicAssetId,
        role,
        name: displayName,
        folderPath: fullPath,
        shortDir: shortDirOf(fullPath),
        kind: live?.kind || ref.kind || 'image',
        thumbUrl: thumb,
        archived: Boolean(live?.archived),
        inheritedFrom: ref.inheritedFrom || ''
      });
    };
    (lineage.templateRefs || []).forEach(r => pushRef(r, 'template'));
    (lineage.productRefs || []).forEach(p => {
      if (p.publicAssetId) pushRef(p, 'product');
    });
    return list;
  }

  // 卡片内极简来源条：直接显示「目录 / 素材名」，点击直达公共素材库定位
  function cardBadgesHtml(item, kind = 'image', index = 0) {
    const lineage = ensureAssetLineage(item, kind, index);
    const refs = collectPublicRefs(lineage);
    if (!refs.length) return '';

    const visible = refs.slice(0, 2);
    const rows = visible.map(ref => {
      const label = refs.length > 1 ? `模板${ref.index}` : (ref.role === 'product' ? '白底图' : '模板');
      return `<button type="button" class="tl-source-link ${ref.role === 'product' ? 'is-product' : ''}" data-tl-locate-asset="${esc(ref.publicAssetId)}" title="点击跳转到公共素材：${esc(ref.folderPath)} / ${esc(ref.name)}${ref.inheritedFrom ? `（多轮继承自 ${ref.inheritedFrom}）` : ''}">
        <span class="tl-source-idx">${esc(label)}</span>
        <span class="tl-source-text"><span class="tl-source-dir">${esc(ref.shortDir)} / </span><span class="tl-source-name">${esc(ref.name)}</span></span>
        <span class="tl-source-arrow" aria-hidden="true">↗</span>
      </button>`;
    }).join('');
    const extra = refs.length > 2 ? `<div class="tl-source-more-row">另有 ${refs.length - 2} 个公共参考素材，点击详情查看</div>` : '';
    return `<div class="tl-source-list">${rows}${extra}</div>`;
  }

  // 公共素材卡片上的轻量热度 / 69码叠加标识
  function publicCardOverlayHtml(item) {
    const path = publicFolderPath(item.folderId);
    const role = inferRole(item, path);
    if (role === 'product') {
      return `<span class="tl-barcode-badge">白底图素材</span>`;
    }
    const count = remakeCountFor(item);
    return count ? `<span class="tl-hot-badge" title="团队已使用该模板复刻生成 ${count} 个成品">已复刻 ${count} 次</span>` : '';
  }

  function publicCardMetaHtml(item) {
    const path = publicFolderPath(item.folderId);
    const role = inferRole(item, path);
    if (role === 'product') {
      const code = item.barcode69 || extractBarcode69(item.name, path);
      return code ? `<span class="tl-public-meta">69码 ${esc(code)}</span>` : '<span></span>';
    }
    const count = remakeCountFor(item);
    return `<span class="tl-public-meta-hot">已复刻 ${count} 次</span>`;
  }

  // 详情抽屉里的来源与双血缘渲染
  let activeDrawerTarget = null;
  function renderDrawerLineage(item, kind = 'image', index = 0) {
    activeDrawerTarget = { item, kind, index };
    let container = q('#drawerLineageHost');
    if (!container) {
      container = document.createElement('div');
      container.id = 'drawerLineageHost';
      const detailList = q('#assetDrawer .detail-list');
      if (detailList) detailList.after(container);
      else q('#assetDrawer .drawer')?.append(container);
    }
    const lineage = ensureAssetLineage(item, kind, index) || { templateRefs: [], productRefs: [], fileMd5: deterministicMd5(item?.name || '') };
    const refs = collectPublicRefs(lineage);
    const prods = lineage.productRefs || [];
    const primaryTpl = refs.find(r => r.role === 'template') || refs[0];

    const refsMarkup = refs.length ? `<div class="tl-perf-ref-list">${refs.map(ref => `
      <div class="tl-perf-ref-item">
        <div class="tl-ref-thumb"><img src="${esc(ref.thumbUrl)}" alt="${esc(ref.name)}" /></div>
        <div class="tl-ref-info">
          <p class="tl-ref-title">
            <span class="tl-pill ${ref.role === 'product' ? 'tl-pill-product' : 'tl-pill-index'}">模板 ${ref.index}</span>
            <span class="tl-ref-title-text" title="${esc(ref.name)}">${esc(ref.name)}</span>
          </p>
          <p class="tl-ref-path" title="${esc(ref.folderPath)}">${esc(ref.folderPath)}${ref.inheritedFrom ? ` · 继承自 ${esc(ref.inheritedFrom)}` : ''}</p>
        </div>
      </div>`).join('')}</div>
      <div class="tl-perf-actions">
        ${refs.map(ref => `<button type="button" class="tl-mini-btn" data-tl-locate-asset="${esc(ref.publicAssetId)}">查看模板 ${ref.index}</button>`).join('')}
        ${primaryTpl && !primaryTpl.archived ? `<button type="button" class="tl-mini-btn primary" data-tl-remake-template="${esc(primaryTpl.publicAssetId)}" data-tl-remake-mode="${primaryTpl.kind === 'video' ? 'video' : 'image'}">✦ 同款复刻</button>` : ''}
      </div>` : '<p class="tl-empty-hint">该成品未引用公共素材（原创生成或本地上传）。</p>';

    container.innerHTML = `
      <section class="tl-drawer-section">
        <div class="tl-drawer-section-head">
          <h3>参考公共素材</h3>
          <small>${refs.length ? `共 ${refs.length} 个` : '无'}</small>
        </div>
        ${refsMarkup}
      </section>
      <section class="tl-drawer-section">
        <div class="tl-drawer-section-head">
          <h3>关联商品 69 码</h3>
          <small>用于千川自动匹配商品链接</small>
        </div>
        ${prods.length ? `<div class="tl-kv-list"><div class="tl-kv-row"><span>当前 69 码</span><code>${esc(prods[0].barcode69)}</code></div></div>` : '<p class="tl-empty-hint">未绑定 69 码，可在下方补录。</p>'}
        <div class="tl-barcode-edit">
          <input type="text" id="tlDrawerBarcodeInput" maxlength="13" placeholder="输入 13 位 69 码（如 6941856910281）" value="${esc(prods[0]?.barcode69 || '')}" />
          <button type="button" class="tl-mini-btn" id="tlDrawerBarcodeSave">保存</button>
        </div>
      </section>
    `;
  }

  // 审核中心详情弹窗中的血缘补充
  function reviewLineageHtml(record) {
    if (!record || record.publicAssetId) return '';
    let matched = allGeneratedAssets().find(entry => entry.item.name === record.title);
    if (!matched && record.lineage) matched = { item: { name: record.title }, lineage: record.lineage };
    const refs = collectPublicRefs(matched?.lineage || record.lineage);
    if (!refs.length) return '';

    return `<div class="tl-review-lineage">
      <h4>参考公共素材</h4>
      <div class="tl-perf-ref-list">${refs.map(ref => `<div class="tl-perf-ref-item">
        <div class="tl-ref-thumb"><img src="${esc(ref.thumbUrl)}" alt="${esc(ref.name)}" /></div>
        <div class="tl-ref-info">
          <p class="tl-ref-title"><span class="tl-pill ${ref.role === 'product' ? 'tl-pill-product' : 'tl-pill-index'}">模板 ${ref.index}</span><span class="tl-ref-title-text">${esc(ref.name)}</span></p>
          <p class="tl-ref-path">${esc(ref.folderPath)}</p>
        </div>
      </div>`).join('')}</div>
      <div class="tl-perf-actions">${refs.map(ref => `<button type="button" class="tl-mini-btn" data-tl-locate-asset="${esc(ref.publicAssetId)}">查看模板 ${ref.index}</button>`).join('')}</div>
    </div>`;
  }

  // 投放榜单列表行 & 投放详情弹窗中的血缘映射
  function lineageForPerformanceAsset(asset, rows = []) {
    if (!asset) return null;
    const direct = allGeneratedAssets().find(entry => entry.kind === asset.kind && entry.item.name === asset.name);
    if (direct?.lineage?.templateRefs?.length) return direct.lineage;

    const name = String(asset.name || '');
    const isAi = /超[韧韌]\s*ai|\bai\b|minisoai|复刻/i.test(name);
    if (!isAi) return null;

    const pool = asset.kind === 'video'
      ? [VIRAL_SEED.images[5], VIRAL_SEED.images[6]]
      : [VIRAL_SEED.images[0], VIRAL_SEED.images[1], VIRAL_SEED.images[2], VIRAL_SEED.images[3]];
    const hash = Math.abs([...name].reduce((acc, c) => ((acc * 33) + c.charCodeAt(0)) | 0, 5381));
    const tpl = pool[hash % pool.length];
    const prod = VIRAL_SEED.images[7 + (hash % 3)];
    return {
      templateRefs: [{
        publicAssetId: tpl.id,
        templateCode: tpl.templateCode,
        name: tpl.name,
        folderPath: publicFolderPath(tpl.folderId),
        kind: tpl.kind,
        thumbUrl: tpl.thumbUrl || tpl.url
      }],
      productRefs: [{
        barcode69: prod.barcode69,
        productName: prod.productName,
        publicAssetId: prod.id
      }],
      fileMd5: deterministicMd5(name),
      qianchuanMatchMode: 'md5',
      qianchuanMaterialId: rows?.[0]?.materialId || ''
    };
  }

  function perfRowBadgeHtml(asset, rows = []) {
    const lineage = lineageForPerformanceAsset(asset, rows);
    const refs = collectPublicRefs(lineage);
    if (!refs.length) return '';
    const first = refs[0];
    return `<span class="tl-perf-row-badge" title="${esc(first.folderPath)} / ${esc(first.name)}">参考：${esc(first.shortDir)} / ${esc(first.name.split('·')[0].trim())}${refs.length > 1 ? ` 等${refs.length}个` : ''}</span>`;
  }

  function perfDetailLineageHtml(asset, rows = []) {
    const lineage = lineageForPerformanceAsset(asset, rows);
    const refs = collectPublicRefs(lineage);
    if (!refs.length) return '';
    const primaryTpl = refs.find(r => r.role === 'template') || refs[0];
    return `<section class="tl-perf-lineage">
      <div class="tl-perf-lineage-head">
        <h3>参考公共素材</h3>
        <small>共引用 ${refs.length} 个公共素材</small>
      </div>
      <div class="tl-perf-ref-list">
        ${refs.map(ref => `<div class="tl-perf-ref-item">
          <div class="tl-ref-thumb"><img src="${esc(ref.thumbUrl)}" alt="${esc(ref.name)}" /></div>
          <div class="tl-ref-info">
            <p class="tl-ref-title">
              <span class="tl-pill ${ref.role === 'product' ? 'tl-pill-product' : 'tl-pill-index'}">模板 ${ref.index}</span>
              <span class="tl-ref-title-text" title="${esc(ref.name)}">${esc(ref.name)}</span>
            </p>
            <p class="tl-ref-path" title="${esc(ref.folderPath)}">${esc(ref.folderPath)}</p>
          </div>
        </div>`).join('')}
      </div>
      <div class="tl-perf-actions">
        ${refs.map(ref => `<button type="button" class="tl-mini-btn" data-tl-locate-asset="${esc(ref.publicAssetId)}">查看模板 ${ref.index}</button>`).join('')}
        ${primaryTpl && !primaryTpl.archived ? `<button type="button" class="tl-mini-btn primary" data-tl-remake-template="${esc(primaryTpl.publicAssetId)}" data-tl-remake-mode="${primaryTpl.kind === 'video' ? 'video' : 'image'}">✦ 一键同款复刻</button>` : ''}
      </div>
    </section>`;
  }

  // 公共模板详情弹窗（查看原模板 + 复刻热度 + 衍生作品列表 + 一键套用）
  const modal = document.createElement('dialog');
  modal.id = 'tlTemplateDialog';
  modal.className = 'tl-dialog';
  modal.setAttribute('aria-labelledby', 'tlDialogTitle');
  document.body.append(modal);

  function closeTemplateDialog() {
    modal.querySelectorAll('video').forEach(v => v.pause());
    if (modal.open) modal.close();
  }

  function openTemplateDetail(publicAssetId, fallbackName = '') {
    const live = findPublicItem(publicAssetId);
    const derived = derivedAssetsFor(publicAssetId);
    const fallbackRef = derived[0]?.lineage?.templateRefs?.find(r => r.publicAssetId === publicAssetId);
    const item = live || (fallbackRef ? {
      id: publicAssetId,
      name: fallbackRef.name || fallbackName || '已下架公共模板',
      url: fallbackRef.thumbUrl || './login-assets-v2/home.png',
      kind: fallbackRef.kind || 'image',
      templateCode: fallbackRef.templateCode,
      folderPath: fallbackRef.folderPath,
      archived: true
    } : null);

    if (!item) {
      if (typeof showToast === 'function') showToast('未找到对应的公共素材记录。');
      return;
    }

    const path = live ? publicFolderPath(live.folderId) : (item.folderPath || '公共素材');
    const role = inferRole(item, path);
    const isProduct = role === 'product';
    const isArchived = Boolean(item.archived);
    const count = remakeCountFor(item);
    const code = isProduct ? (item.barcode69 || extractBarcode69(item.name, path)) : templateCodeFor(item);
    const mediaUrl = live ? (window.PublicAssets?.getImageUrl?.(live) || live.thumbUrl || live.url || '') : (item.url || '');
    const isRealVideo = item.kind === 'video' && !item.syntheticDemoVideo && /\.(mp4|mov|webm)|^blob:/i.test(mediaUrl);

    // 若是商品白底图，找使用该 69 码生成的成品
    const relatedList = isProduct
      ? allGeneratedAssets().filter(e => e.lineage?.productRefs?.some(p => p.barcode69 === code || p.publicAssetId === item.id))
      : derived;

    modal.innerHTML = `
      <header class="tl-dialog-head">
        <div>
          <h2 id="tlDialogTitle">
            ${isProduct ? `<span class="tl-pill tl-pill-product">白底图素材</span>` : `<span class="tl-pill tl-pill-index">公共模板</span>`}
            <span>${esc(item.name)}</span>
            ${isArchived ? '<span class="tl-pill tl-pill-muted">已下架</span>' : ''}
          </h2>
          <p>所在目录：${esc(path)}${item.createdAt ? ` · 入库时间：${esc(item.createdAt)}` : ''}</p>
        </div>
        <button type="button" class="tl-dialog-close" data-tl-close-dialog aria-label="关闭">×</button>
      </header>
      <div class="tl-dialog-body">
        <div class="tl-dialog-media">
          <div class="tl-dialog-preview">
            ${isRealVideo ? `<video src="${esc(mediaUrl)}" controls playsinline></video>` : `<img src="${esc(mediaUrl)}" alt="${esc(item.name)}" />`}
          </div>
          <div class="tl-dialog-stats">
            <div class="tl-stat-box">
              <span>${isProduct ? '关联商品 69 码' : '累计被复刻次数'}</span>
              <strong>${isProduct ? esc(code || '—') : `${count} 次`}</strong>
            </div>
            <div class="tl-stat-box">
              <span>${isProduct ? '关联衍生素材' : '当前素材库衍生品'}</span>
              <strong>${relatedList.length} 个</strong>
            </div>
          </div>
          ${!isArchived ? `<div class="tl-dialog-cta">
            ${isProduct ? `
              <button type="button" class="btn btn-primary" data-tl-remake-template="${esc(item.id)}" data-tl-remake-mode="image">✦ 用此 69 码商品生图</button>
              <button type="button" class="btn" data-tl-remake-template="${esc(item.id)}" data-tl-remake-mode="video">▶ 用于生视频主体</button>
            ` : item.kind === 'video' ? `
              <button type="button" class="btn btn-primary" data-tl-remake-template="${esc(item.id)}" data-tl-remake-mode="batch-video">⚡ 批量换品复刻</button>
              <button type="button" class="btn" data-tl-remake-template="${esc(item.id)}" data-tl-remake-mode="video">▶ 用此模板生视频</button>
            ` : `
              <button type="button" class="btn btn-primary" data-tl-remake-template="${esc(item.id)}" data-tl-remake-mode="image">✦ 用此模板生图</button>
              <button type="button" class="btn" data-tl-remake-template="${esc(item.id)}" data-tl-remake-mode="video">▶ 作为视频参考图</button>
            `}
          </div>` : ''}
          ${live ? `<button type="button" class="btn" data-tl-locate-public="${esc(live.folderId)}">在公共素材库中定位目录 →</button>` : ''}
        </div>
        <div class="tl-derived-section">
          <h3>${isProduct ? '该 69 码商品生成的素材' : '基于此模板生成的衍生作品'} <span class="tl-pill tl-pill-code">${relatedList.length}</span></h3>
          <p class="tl-derived-sub">${isProduct
            ? '所有成品已自动绑定 69 码商品血缘，支持后续千川自动匹配商品链接投放。'
            : '团队用此公共模板生成的图片/视频都会自动汇聚到这里，点击成品可查看详情与复刻。'}</p>
          ${relatedList.length ? `<div class="tl-derived-grid">${relatedList.map(entry => {
            const thumb = entry.item.previewUrl || './watch-product.png';
            const prodCode = entry.lineage?.productRefs?.[0]?.barcode69;
            return `<article class="tl-derived-card">
              <div class="tl-derived-thumb" data-tl-open-asset-kind="${entry.kind}" data-tl-open-asset-index="${entry.index}">
                ${entry.kind === 'video' && entry.item.previewUrl ? `<video src="${esc(thumb)}#t=0.1" muted playsinline preload="metadata"></video>` : `<img src="${esc(thumb)}" alt="${esc(entry.item.name)}" />`}
                <span class="tl-derived-kind">${entry.kind === 'video' ? '视频' : '图片'}</span>
              </div>
              <div class="tl-derived-body">
                <h4 class="tl-derived-name" title="${esc(entry.item.name)}">${esc(entry.item.name)}</h4>
                <div class="tl-derived-meta">${esc(entry.item.time || entry.item.assetDate || '近期生成')}</div>
                ${prodCode ? `<span class="tl-pill tl-pill-barcode">69码 ${esc(prodCode)}</span>` : ''}
                ${entry.lineage?.templateRefs?.[0]?.inheritedFrom ? `<span class="tl-pill tl-pill-inherited">↳ 多轮继承</span>` : ''}
              </div>
            </article>`;
          }).join('')}</div>` : `<div class="empty-state" style="padding:36px 16px">还没有基于该素材的生成记录，点击左侧按钮立即体验复刻！</div>`}
        </div>
      </div>
    `;

    // 关闭其他可能遮挡的弹窗
    q('#perfDetail')?.close?.();
    if (!modal.open) modal.showModal();
  }

  // 一键用同款模板复刻：自动带入公共素材并跳转到对应创作页
  function remakeWithTemplate(publicAssetId, mode = 'image') {
    const live = findPublicItem(publicAssetId);
    if (!live || live.archived) {
      if (typeof showToast === 'function') showToast('原公共素材已下架，无法直接复刻。');
      return;
    }
    const url = window.PublicAssets?.getImageUrl?.(live) || live.thumbUrl || live.url || '';
    const path = publicFolderPath(live.folderId);
    const role = inferRole(live, path);
    const descriptor = {
      id: live.id,
      publicAssetId: live.id,
      name: live.name,
      source: 'asset',
      assetSource: 'public',
      url,
      previewType: 'product',
      path,
      assetRole: role,
      barcode69: live.barcode69 || extractBarcode69(live.name, path)
    };

    closeTemplateDialog();
    q('#assetDrawer')?.classList.remove('show');
    q('#perfDetail')?.close?.();

    if (mode === 'batch-video') {
      if (typeof showPage === 'function') showPage('ai-apps');
      if (typeof openAiApplication === 'function') openAiApplication('batch-video');
      setTimeout(() => {
        window.BatchVideoPrefillTemplate?.({
          id: live.id,
          publicAssetId: live.id,
          name: live.name,
          url,
          duration: live.duration || 10,
          path,
          thumbUrl: live.thumbUrl || url
        });
      }, 60);
      if (typeof showToast === 'function') showToast(`已带入爆款模板「${live.name}」进入批量换品复刻。`);
      return;
    }

    if (mode === 'video') {
      if (typeof showPage === 'function') showPage('video-config');
      if (role === 'product') {
        if (typeof setTargetImages === 'function') setTargetImages('videoStart', [descriptor]);
      } else if (live.kind === 'video') {
        if (typeof videoReferenceVideos !== 'undefined') {
          videoReferenceVideos = [{
            id: live.id,
            publicAssetId: live.id,
            assetSource: 'public',
            name: live.name,
            url,
            duration: live.duration || 10,
            path,
            source: 'public'
          }];
          if (typeof renderVideoStartFrame === 'function') renderVideoStartFrame();
        }
      } else {
        if (typeof videoReferenceImages !== 'undefined') {
          if (!videoReferenceImages.some(x => x.publicAssetId === live.id)) {
            videoReferenceImages = [...videoReferenceImages, { ...descriptor, usage: 'reference' }];
          }
          if (typeof renderVideoStartFrame === 'function') renderVideoStartFrame();
        }
      }
      const input = q('#videoMotionPrompt');
      if (input) {
        if (!input.value.trim()) {
          input.value = role === 'product'
            ? `使用该 69 码商品白底图生成爆款带货短视频，保持商品包装与细节清晰。`
            : `参考公共爆款模板「${live.name}」的节奏与镜头构图，复刻一条高转化电商短视频。`;
          if (q('#videoMotionCount')) q('#videoMotionCount').textContent = String(input.value.length);
        }
        input.focus();
      }
      if (typeof showToast === 'function') showToast(`已自动带入「${live.name}」，补充你的商品图或创意即可生成。`);
      return;
    }

    // 默认跳到智能生图会话页
    if (typeof showPage === 'function') showPage('session');
    if (typeof setTargetImages === 'function' && typeof getTargetImages === 'function') {
      const current = getTargetImages('session').filter(x => x.publicAssetId !== live.id);
      setTargetImages('session', [descriptor, ...current].slice(0, 4));
    }
    const promptInput = q('#sessionPrompt');
    if (promptInput) {
      if (!promptInput.value.trim()) {
        promptInput.value = role === 'product'
          ? `保留 69 码商品「${live.productName || live.name}」外观细节，生成高点击率电商主图。`
          : `参考公共模板「${live.name}」的构图、光影与商业风格进行复刻，再输入 @69码 选择要替换的商品白底图。`;
        if (q('#sessionPromptCount')) q('#sessionPromptCount').textContent = String(promptInput.value.length);
      }
      promptInput.focus();
    }
    if (typeof showToast === 'function') showToast(`已带入公共模板「${live.name}」，输入 @69码 选品即可一键复刻。`);
  }

  // 全局事件委托
  document.addEventListener('click', event => {
    const closeBtn = event.target.closest('[data-tl-close-dialog]');
    if (closeBtn) { closeTemplateDialog(); return; }
    if (event.target === modal) { closeTemplateDialog(); return; }

    const locateAssetBtn = event.target.closest('[data-tl-locate-asset]');
    if (locateAssetBtn) {
      event.preventDefault();
      event.stopPropagation();
      closeTemplateDialog();
      q('#assetDrawer')?.classList.remove('show');
      q('#perfDetail')?.close?.();
      if (typeof closeReviewDetail === 'function') closeReviewDetail();
      window.PublicAssets?.locateAssetInLibrary?.(locateAssetBtn.dataset.tlLocateAsset);
      return;
    }

    const openTpl = event.target.closest('[data-tl-open-template]');
    if (openTpl) {
      event.preventDefault();
      event.stopPropagation();
      openTemplateDetail(openTpl.dataset.tlOpenTemplate, openTpl.dataset.tlFallbackName || '');
      return;
    }

    const remakeBtn = event.target.closest('[data-tl-remake-template]');
    if (remakeBtn) {
      event.preventDefault();
      event.stopPropagation();
      remakeWithTemplate(remakeBtn.dataset.tlRemakeTemplate, remakeBtn.dataset.tlRemakeMode || 'image');
      return;
    }

    const locateBtn = event.target.closest('[data-tl-locate-public]');
    if (locateBtn) {
      event.preventDefault();
      closeTemplateDialog();
      if (typeof showPage === 'function') showPage('assets');
      window.PublicAssets?.openFolderInLibrary?.(locateBtn.dataset.tlLocatePublic);
      return;
    }

    const openAsset = event.target.closest('[data-tl-open-asset-kind]');
    if (openAsset) {
      event.preventDefault();
      const kind = openAsset.dataset.tlOpenAssetKind;
      const index = Number(openAsset.dataset.tlOpenAssetIndex);
      const item = kind === 'video' ? mockVideos?.[index] : mockAssets?.[index];
      if (item && typeof openAssetDrawer === 'function') {
        closeTemplateDialog();
        openAssetDrawer(item, kind, index);
      }
      return;
    }

    const copyBtn = event.target.closest('[data-tl-copy]');
    if (copyBtn) {
      event.preventDefault();
      const val = copyBtn.dataset.tlCopy;
      const label = copyBtn.dataset.tlCopyLabel || '内容';
      navigator.clipboard?.writeText(val).then(
        () => showToast?.(`已复制${label}：${val}`),
        () => showToast?.(`${label}：${val}`)
      );
      return;
    }

    if (event.target.closest('#tlDrawerBarcodeSave')) {
      event.preventDefault();
      if (!activeDrawerTarget?.item) return;
      const raw = (q('#tlDrawerBarcodeInput')?.value || '').trim().normalize('NFKC');
      const lineage = ensureAssetLineage(activeDrawerTarget.item, activeDrawerTarget.kind, activeDrawerTarget.index) || {
        templateRefs: [], productRefs: [], fileMd5: deterministicMd5(activeDrawerTarget.item.name)
      };
      if (!raw) {
        lineage.productRefs = [];
      } else if (!/^69\d{11}$/.test(raw)) {
        showToast?.('请输入 13 位标准 69 码（以 69 开头，共 13 位数字）。');
        return;
      } else {
        lineage.productRefs = [{
          barcode69: raw,
          productName: activeDrawerTarget.item.name || '关联商品',
          publicAssetId: lineage.productRefs?.[0]?.publicAssetId || ''
        }];
      }
      activeDrawerTarget.item.lineage = lineage;
      saveOverride(assetKeyOf(activeDrawerTarget.kind, activeDrawerTarget.item, activeDrawerTarget.index), lineage);
      renderDrawerLineage(activeDrawerTarget.item, activeDrawerTarget.kind, activeDrawerTarget.index);
      if (typeof renderAssets === 'function') renderAssets();
      showToast?.(raw ? `已绑定商品 69 码：${raw}（千川自动投放可据此匹配商品链接）` : '已清除关联 69 码。');
    }
  });

  // 暴露全局 API 给 index.html / public-assets.js / batch-video.js / material-performance.js 调用
  window.TemplateLineage = {
    VIRAL_SEED,
    deterministicMd5,
    extractBarcode69,
    inferRole,
    templateCodeFor,
    hydrateInitialAssets,
    ensureAssetLineage,
    extractFromInputs,
    allGeneratedAssets,
    derivedAssetsFor,
    remakeCountFor,
    filterTemplateOptions,
    buildStandardFilename,
    cardBadgesHtml,
    publicCardOverlayHtml,
    publicCardMetaHtml,
    renderDrawerLineage,
    reviewLineageHtml,
    lineageForPerformanceAsset,
    perfRowBadgeHtml,
    perfDetailLineageHtml,
    openTemplateDetail,
    remakeWithTemplate
  };

  // 初始化预置成品血缘并刷新当前素材视图
  hydrateInitialAssets();
  if (typeof renderAssets === 'function') renderAssets();
})();
