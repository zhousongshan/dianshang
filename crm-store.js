/* 超韧AI CRM · 六模块解耦单一事实源状态仓（v5）
 * 核心数据实体：
 * 1. 大项目（Projects）：项目名称、自由填写品牌、项目简介
 * 2. 子项目（SubProjects）：名称、简介、起止时间 + 内部合作规划（月规划、甘特图排期阶段、日常规划待办）
 * 3. 样品申请单（SampleRequests）：项目/子项目级备货申领，实时统计已寄出与剩余可用件数
 * 4. 合作履约行（Collaborations）：连接【子项目达人】↔【样品管理·寄样发货】↔【返链管理】↔【达人库】↔【数据中心】
 */
(() => {
  'use strict';

  const KEY_PROJECTS = 'chaoren-crm-projects-v5';
  const KEY_SUBPROJECTS = 'chaoren-crm-subprojects-v5';
  const KEY_SAMPLE_REQS = 'chaoren-crm-sample-reqs-v5';
  const KEY_COLLABS = 'chaoren-crm-collabs-v5';
  const KEY_STRATEGIES = 'chaoren-crm-strategies-v5';
  const KEY_SOP_TEMPLATES = 'chaoren-crm-sop-templates-v1';
  const KEY_SAMPLE_ORDERS = 'chaoren-crm-sample-orders-v6';
  const KEY_REFUND_SAMPLES = 'chaoren-crm-refund-samples-v6';
  const KEY_CREATOR_CRM_META = 'chaoren-crm-creator-meta-v6';
  const KEY_DEMO_ACCOUNT = 'chaoren-crm-demo-account-v1';

  const DEMO_ACCOUNTS = [
    { id: 'u_lulu', name: '廖露露', role: 'approver', roleLabel: '审核主管', dept: '商务部' },
    { id: 'u_liya', name: '李娅', role: 'approver', roleLabel: '审核主管', dept: '媒介组' },
    { id: 'u_zhouxiang', name: '周湘', role: 'staff', roleLabel: '普通商务', dept: '商务组' },
    { id: 'u_wangyb', name: '王钰冰', role: 'staff', roleLabel: '普通商务', dept: '媒介组' },
    { id: 'u_admin', name: '系统管理员', role: 'admin', roleLabel: '管理员', dept: '全局管理' }
  ];
  let currentAccountId = (() => {
    try {
      const saved = localStorage.getItem(KEY_DEMO_ACCOUNT);
      return getDemoAccounts().some(a => a.id === saved) ? saved : DEMO_ACCOUNTS[0].id;
    } catch { return DEMO_ACCOUNTS[0].id; }
  })();
  function getDemoAccounts() {
    return [...DEMO_ACCOUNTS, ...(window.getCrmUserDirectory?.() || [])];
  }
  function resolvePerson(name, id, review = false) {
    const candidates = getDemoAccounts().filter(a => a.name === name && (!review || a.role === 'approver'));
    return candidates.find(a => a.id === id)?.id || (candidates.length === 1 ? candidates[0].id : '');
  }
  function assignedTo(order, account) {
    return order.approverId === undefined ? (order.approver || '廖露露') === account.name : order.approverId === account.id;
  }
  function getCurrentAccount() {
    return getDemoAccounts().find(a => a.id === currentAccountId) || DEMO_ACCOUNTS[0];
  }
  function setCurrentAccount(id) {
    if (!getDemoAccounts().some(a => a.id === id)) return getCurrentAccount();
    currentAccountId = id;
    try { localStorage.setItem(KEY_DEMO_ACCOUNT, id); } catch {}
    emit('setCurrentAccount');
    return getCurrentAccount();
  }

  const listeners = new Set();
  const bridge = () => window.__crmBridge;
  const num = v => Number(v || 0) || 0;
  const totalOf = r => num(r.totalInteractions) || (num(r.likes) + num(r.comments) + num(r.shares) + num(r.collects));
  const norm = s => String(s || '').trim().toLowerCase();

  const DEFAULT_UID_MAP = {
    '奶油兔叽酱': '10849273612',
    '桃桃书桌日记': '29481056233',
    '阿圆日常Vlog': '35719284019',
    '绵绵拆礼物': '41209384751',
    '盲盒欧皇小K': '58920147362',
    '云朵软装志': '62039481725',
    '栗子甜妹穿搭': '74819203648'
  };
  const APPROVER_LIST = [
    { name: '廖露露', role: '商务主管' },
    { name: '李娅', role: '媒介组长' },
    { name: '王钰冰', role: '媒介组长' }
  ];
  function makePseudoUid(name) {
    let h = 10000000000;
    const s = String(name || 'dy');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 89999999999;
    return String(10000000000 + Math.abs(h));
  }

  function todayIso() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function nowStamp() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function addDays(iso, offset) {
    const t = Date.parse((iso || todayIso()) + 'T00:00:00');
    if (!Number.isFinite(t)) return todayIso();
    const d = new Date(t + offset * 86400000);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function daysBetween(d1, d2) {
    const t1 = Date.parse(d1), t2 = Date.parse(d2);
    if (!Number.isFinite(t1) || !Number.isFinite(t2)) return 0;
    return Math.round((t2 - t1) / 86400000);
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch {
      return false;
    }
  }

  function emit(reason = 'update') {
    listeners.forEach(fn => {
      try { fn(reason); } catch {}
    });
  }

  // ==================== 智能解析：快递识别 & 微信地址一键拆解 ====================
  function detectCarrier(trackingNo) {
    const code = String(trackingNo || '').trim().toUpperCase();
    if (!code) return '';
    if (/^SF[0-9A-Z]{8,}/.test(code)) return '顺丰速运';
    if (/^YT[0-9A-Z]{8,}/.test(code)) return '圆通速递';
    if (/^JD[0-9A-Z]{8,}/.test(code)) return '京东物流';
    if (/^JT[0-9A-Z]{8,}/.test(code)) return '极兔速递';
    if (/^(ZT|73|75|78)\d{9,}/.test(code)) return '中通快递';
    if (/^(ST|77)\d{9,}/.test(code)) return '申通快递';
    if (/^(YD|31|43|46)\d{9,}/.test(code)) return '韵达速递';
    if (/^(EMS|11|12)\d{9,}/.test(code)) return '邮政EMS';
    return '快递包裹';
  }

  function parseWechatAddress(rawText) {
    const raw = String(rawText || '').trim();
    if (!raw) return { name: '', phone: '', address: '', formatted: '' };
    const phoneMatch = raw.match(/1[3-9]\d{9}/);
    const phone = phoneMatch ? phoneMatch[0] : '';
    const rest = raw
      .replace(/1[3-9]\d{9}/g, ' ')
      .replace(/收件人[:：]?|姓名[:：]?|电话[:：]?|手机[:：]?|地址[:：]?|收货地址[:：]?/g, ' ')
      .replace(/[,，;；|\n\r\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const parts = rest.split(' ').filter(Boolean);
    let name = '', address = rest;
    if (parts.length >= 2) {
      const addrRegex = /省|市|区|县|镇|街道|路|大道|弄|号|室|栋|大厦|园|苑/;
      const idx = parts.findIndex(p => p.length <= 7 && !addrRegex.test(p));
      if (idx !== -1) {
        name = parts[idx];
        address = parts.filter((_, i) => i !== idx).join('');
      } else {
        name = parts[0];
        address = parts.slice(1).join('');
      }
    }
    const formatted = [name, phone, address].filter(Boolean).join(' · ') || raw;
    return { name, phone, address, formatted };
  }

  // 内置行业标准 SOP 模板（支持 T-0 发布基准日自动倒推计算公历日期）
  const BUILTIN_SOP_TEMPLATES = [
    {
      id: 'tpl_brand_seeding_30d',
      name: '品牌种草标准版（T-30 ~ T+7 · 9节点）',
      builtin: true,
      nodes: [
        { tNode: 'T-30', offsetStart: -30, offsetEnd: -26, name: '月规划', action: '完成下月定品、输出媒介规划，提交品牌审批', requirement: '月度种草规划表', owner: '运营提报 / 品牌审批' },
        { tNode: 'T-25', offsetStart: -25, offsetEnd: -22, name: '资料样品准备', action: '样品申请、手卡与 brief 制作', requirement: '样品申请单、手卡与 brief 初版', owner: '运营' },
        { tNode: 'T-24', offsetStart: -24, offsetEnd: -18, name: '达人筛选', action: '完成候选筛选、优先锁档期', requirement: '达人池储备', owner: '媒介' },
        { tNode: 'T-20', offsetStart: -20, offsetEnd: -14, name: '商务与寄样', action: '确认合作样品、同步 brief 并寄出', requirement: '合作确认寄样', owner: '媒介' },
        { tNode: 'T-15~T-10', offsetStart: -15, offsetEnd: -6, name: '内容创作', action: '再次强调创作方向和发布时间', requirement: 'brief 签收确认', owner: '媒介、达人' },
        { tNode: 'T-5~T-3', offsetStart: -5, offsetEnd: -3, name: '内容审核', action: '内部一审、品牌二审、定稿', requirement: '严格注意品牌红线', highlight: true, owner: '媒介、品牌' },
        { tNode: 'T-0', offsetStart: 0, offsetEnd: 0, name: '发布', action: '按约定时间发布，挂车、带话题', requirement: '发布链接', owner: '达人 / 媒介' },
        { tNode: 'T+0.5', offsetStart: 1, offsetEnd: 1, name: '链接回收', action: '回收链接与截图，检查挂车与话题是否正常', requirement: '链接与截图归档', owner: '媒介' },
        { tNode: 'T+7', offsetStart: 1, offsetEnd: 7, name: '数据收集', action: '收集 7 天互动与转化数据复盘', requirement: '每日报告、周报', owner: '媒介汇总 / 运营确认' }
      ]
    },
    {
      id: 'tpl_koc_fast_10d',
      name: 'KOC 极速带货短周期（T-10 ~ T+3 · 5节点）',
      builtin: true,
      nodes: [
        { tNode: 'T-10', offsetStart: -10, offsetEnd: -8, name: '定品与样品确认', action: '确认带货单品机制、佣金与备货库存', requirement: '产品手卡与佣金链接', owner: '运营' },
        { tNode: 'T-8', offsetStart: -8, offsetEnd: -5, name: '达人建联与寄样', action: '批量筛垂直带货达人并导巨益ERP发样品', requirement: '收件地址与物流单号', owner: '媒介' },
        { tNode: 'T-4~T-1', offsetStart: -4, offsetEnd: -1, name: '签收拍摄（免二审）', action: '签收后提醒按手卡卖点直拍直出', requirement: '前3秒钩子与价格机制准确', owner: '媒介、达人' },
        { tNode: 'T-0', offsetStart: 0, offsetEnd: 0, name: '挂车集中发布', action: '统一挂小黄车发布并回填返链', requirement: '有效抖音返链', owner: '达人 / 媒介' },
        { tNode: 'T+3', offsetStart: 1, offsetEnd: 3, name: '放量与复盘', action: '筛选自然流高赞作品补授权投千川', requirement: '高潜视频授权入素材池', owner: '运营 / 投放' }
      ]
    },
    {
      id: 'tpl_blank_custom',
      name: '空白自定义模板（从零添加节点）',
      builtin: true,
      nodes: []
    }
  ];

  function instantiateTemplateNodes(nodes, launchDate, doneBeforeToday = false) {
    const anchor = launchDate || todayIso();
    const today = todayIso();
    return (nodes || []).map((n, idx) => {
      const s = addDays(anchor, num(n.offsetStart));
      const e = addDays(anchor, num(n.offsetEnd));
      let status = n.status || '未开始';
      if (doneBeforeToday) {
        if (e < today) status = '已完成';
        else if (s <= today && e >= today) status = '进行中';
      }
      return {
        id: 'gs_' + Date.now().toString(36) + '_' + idx + '_' + Math.random().toString(36).slice(2, 4),
        tNode: n.tNode || '自定义',
        offsetStart: num(n.offsetStart),
        offsetEnd: num(n.offsetEnd),
        name: n.name || '未命名阶段',
        action: n.action || '',
        requirement: n.requirement || '',
        highlight: Boolean(n.highlight),
        start: s,
        end: e < s ? s : e,
        owner: n.owner || '运营',
        status
      };
    });
  }

  // 根据子项目起止日期自动生成贴合飞书 SOP 的默认甘特排期模板
  function buildDefaultGanttStages(startDate, endDate, owners = '李娅') {
    const launch = endDate ? addDays(endDate, -2) : addDays(startDate || todayIso(), 15);
    return instantiateTemplateNodes(BUILTIN_SOP_TEMPLATES[0].nodes, launch, true);
  }

  // ==================== 默认演示种子数据 ====================
  function defaultProjects() {
    return [
      {
        id: 'proj_disney_dec',
        brand: '迪士尼',
        name: '迪士尼 2026 冬季毛绒种草项目',
        briefNote: '围绕圣诞与跨年双节点展开 KOC/KOL 矩阵种草，统一置顶迪士尼正版产品蓝词，作品保留期 ≥90 天。',
        createdAt: '2026-12-01'
      },
      {
        id: 'proj_miniso_oct',
        brand: '名创优品',
        name: '名创优品秋日毛绒 & 香氛上新项目',
        briefNote: '覆盖吉伊卡哇护手霜、小猪B-BO夜光挂件与俏女孩香水三大单品波次，沉淀真实返链互动与二创素材。',
        createdAt: '2026-10-12'
      },
      {
        id: 'proj_asap_dec',
        brand: 'ASAP',
        name: 'ASAP 潮玩盲盒达人带货冲量项目',
        briefNote: '主打短视频挂小黄车直发与隐藏款拆盒测款，基础佣金 20%，高赞自然流视频同步补授权投千川。',
        createdAt: '2026-12-04'
      }
    ];
  }

  function defaultSubProjects() {
    return [
      {
        id: 'sub_dis_lotso',
        projectId: 'proj_disney_dec',
        name: '草莓熊冬日围巾挂件·圣诞波次',
        briefNote: '主打草莓香氛毛绒与书包/书桌冬日治愈氛围，瞄准圣诞交换礼物心智。',
        startDate: '2026-12-01',
        endDate: '2026-12-18',
        monthPlan: {
          monthLabel: '2026年12月',
          bizMode: '种草',
          sku: '迪士尼草莓熊冬日围巾挂件（限定款）',
          targetCreators: 8,
          targetPosts: 6,
          owners: '李娅、王钰冰',
          budgetNote: '置换为主，优质 KOC 可给 150~300 元车马费，需签 90 天授权'
        },
        ganttStages: [
          { id: 'gs_lotso_1', name: '选品确认与样品申请', start: '2026-12-01', end: '2026-12-03', owner: '廖露露', status: '已完成' },
          { id: 'gs_lotso_2', name: '达人建联与地址收集', start: '2026-12-02', end: '2026-12-07', owner: '李娅、王钰冰', status: '已完成' },
          { id: 'gs_lotso_3', name: '巨益打单寄样与签收', start: '2026-12-03', end: '2026-12-10', owner: '李娅', status: '进行中' },
          { id: 'gs_lotso_4', name: '达人拍摄与集中上稿', start: '2026-12-08', end: '2026-12-16', owner: '李娅、王钰冰', status: '进行中' },
          { id: 'gs_lotso_5', name: '返链追数与授权回收', start: '2026-12-10', end: '2026-12-18', owner: '廖露露', status: '进行中' }
        ],
        dailyTasks: [
          { id: 'dt_1', date: '2026-12-10', title: '跟催「奶油兔叽酱」交返链（已签收满6天）', owner: '李娅', done: false },
          { id: 'dt_2', date: '2026-12-10', title: '导出「绵绵拆礼物」待寄样表发仓库打单并回填单号', owner: '李娅', done: false },
          { id: 'dt_3', date: '2026-12-09', title: '确认「桃桃书桌日记」返链置顶蓝词并归档授权', owner: '李娅', done: true },
          { id: 'dt_4', date: '2026-12-11', title: '向「栗子甜妹穿搭」收齐收件地址安排第二批寄样', owner: '王钰冰', done: false }
        ]
      },
      {
        id: 'sub_dis_mickey',
        projectId: 'proj_disney_dec',
        name: '米奇冬日毛绒抱枕·宅家波次',
        briefNote: '聚焦冬日卧室与客厅软装改造场景，图文与 25s 治愈 Vlog 双线铺量。',
        startDate: '2026-12-06',
        endDate: '2026-12-24',
        monthPlan: {
          monthLabel: '2026年12月',
          bizMode: '种草',
          sku: '迪士尼米奇冬日毛绒抱枕（45cm）',
          targetCreators: 6,
          targetPosts: 5,
          owners: '王钰冰、周湘',
          budgetNote: '纯样品置换，重点挑场景美学与时尚生活赛道'
        },
        ganttStages: buildDefaultGanttStages('2026-12-06', '2026-12-24', '王钰冰、周湘'),
        dailyTasks: [
          { id: 'dt_m1', date: '2026-12-10', title: '安排「云朵软装志」寄样打单', owner: '周湘', done: false },
          { id: 'dt_m2', date: '2026-12-11', title: '跟进「木木的治愈小窝」周末拍摄进度', owner: '王钰冰', done: false }
        ]
      },
      {
        id: 'sub_dis_zootopia',
        projectId: 'proj_disney_dec',
        name: '疯狂动物城情侣挂件·跨年预热波次',
        briefNote: '瞄准跨年闺蜜/情侣互送礼物，重点铺校园与学生党高转发账号。',
        startDate: '2026-12-12',
        endDate: '2026-12-30',
        monthPlan: {
          monthLabel: '2026年12月',
          bizMode: '种草',
          sku: '疯狂动物城尼克&朱迪磁吸挂件一对',
          targetCreators: 10,
          targetPosts: 8,
          owners: '李娅、吴婷婷',
          budgetNote: '预计备货 12 套，12-14 前完成样品到仓'
        },
        ganttStages: buildDefaultGanttStages('2026-12-12', '2026-12-30', '李娅、吴婷婷'),
        dailyTasks: [
          { id: 'dt_z1', date: '2026-12-11', title: '在样品管理提报 12 套尼克朱迪挂件备货单', owner: '廖露露', done: true }
        ]
      },
      {
        id: 'sub_ms_chiikawa',
        projectId: 'proj_miniso_oct',
        name: '吉伊卡哇联名护手霜·校园种草波次',
        briefNote: '学生党桌面好物与秋冬随身伴手礼，已完结沉淀高赞爆文。',
        startDate: '2026-10-12',
        endDate: '2026-10-25',
        monthPlan: {
          monthLabel: '2026年10月',
          bizMode: '种草',
          sku: 'MINISO吉伊卡哇系列水嫩护手霜',
          targetCreators: 4,
          targetPosts: 2,
          owners: '李艳玲、吴婷婷',
          budgetNote: '已结案，头部单篇互动 339'
        },
        ganttStages: buildDefaultGanttStages('2026-10-12', '2026-10-25', '李艳玲').map(g => ({ ...g, status: '已完成' })),
        dailyTasks: []
      },
      {
        id: 'sub_ms_bbo',
        projectId: 'proj_miniso_oct',
        name: '小猪B-BO夜光挂件 & 美乐蒂·万圣波次',
        briefNote: '关灯夜光实拍前 3 秒视觉钩子，挂小黄车冲万圣节礼赠。',
        startDate: '2026-10-14',
        endDate: '2026-10-26',
        monthPlan: {
          monthLabel: '2026年10月',
          bizMode: '带货',
          sku: '小猪B-BO系列-夜光南瓜女巫猪猪挂件',
          targetCreators: 5,
          targetPosts: 5,
          owners: '李娅、洪樱瑞、周湘',
          budgetNote: '核查鱼一一 404 删稿异常'
        },
        ganttStages: buildDefaultGanttStages('2026-10-14', '2026-10-26', '李娅').map(g => ({ ...g, status: '已完成' })),
        dailyTasks: []
      },
      {
        id: 'sub_ms_beauty',
        projectId: 'proj_miniso_oct',
        name: '俏女孩香水 & 立式骨梳·平价美妆波次',
        briefNote: '宿舍梳妆台原生切入，规避生硬促销词防限流。',
        startDate: '2026-10-13',
        endDate: '2026-10-26',
        monthPlan: {
          monthLabel: '2026年10月',
          bizMode: '种草',
          sku: 'MINISO俏女孩香水（新） / 立式长柄骨梳',
          targetCreators: 4,
          targetPosts: 3,
          owners: '李艳玲、吴婷婷',
          budgetNote: '薯香饼 184 互动待补签二创授权'
        },
        ganttStages: buildDefaultGanttStages('2026-10-13', '2026-10-26', '吴婷婷').map(g => ({ ...g, status: '已完成' })),
        dailyTasks: []
      },
      {
        id: 'sub_asap_box1',
        projectId: 'proj_asap_dec',
        name: 'ASAP 潮玩一代端盒·拆盒带货波次',
        briefNote: '摇盒听声 + 拆隐藏款悬念开场，挂小黄车基础佣金 20%。',
        startDate: '2026-12-04',
        endDate: '2026-12-22',
        monthPlan: {
          monthLabel: '2026年12月',
          bizMode: '带货',
          sku: 'ASAP 潮玩盲盒端盒（6只整盒装）',
          targetCreators: 8,
          targetPosts: 6,
          owners: '周湘、洪樱瑞',
          budgetNote: '高货值端盒，需优先挑娃圈/手工垂直达人'
        },
        ganttStages: buildDefaultGanttStages('2026-12-04', '2026-12-22', '周湘、洪樱瑞'),
        dailyTasks: [
          { id: 'dt_a1', date: '2026-12-10', title: '确认「盲盒欧皇小K」今晚 20:00 挂车发布', owner: '周湘', done: false }
        ]
      }
    ];
  }

  function defaultSampleRequests() {
    return [
      {
        id: 'sr_101',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        sku: '迪士尼草莓熊冬日围巾挂件（限定款）',
        requestedQty: 15,
        arrivalDate: '2026-12-03',
        applicant: '廖露露',
        status: '已到仓',
        note: '圣诞波次首批 KOC 寄样备货，存放在广州仓 A3 货架',
        createdAt: '2026-12-01'
      },
      {
        id: 'sr_102',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_mickey',
        sku: '迪士尼米奇冬日毛绒抱枕（45cm）',
        requestedQty: 10,
        arrivalDate: '2026-12-07',
        applicant: '王钰冰',
        status: '已到仓',
        note: '宅家软装波次专用，需配迪士尼正版防伪吊牌',
        createdAt: '2026-12-05'
      },
      {
        id: 'sr_103',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_zootopia',
        sku: '疯狂动物城尼克&朱迪磁吸挂件一对',
        requestedQty: 12,
        arrivalDate: '2026-12-14',
        applicant: '廖露露',
        status: '已审批备货中',
        note: '跨年情侣波次备货，品牌方已批复调拨单',
        createdAt: '2026-12-09'
      },
      {
        id: 'sr_104',
        projectId: 'proj_asap_dec',
        subProjectId: 'sub_asap_box1',
        sku: 'ASAP 潮玩盲盒端盒（6只整盒装）',
        requestedQty: 8,
        arrivalDate: '2026-12-05',
        applicant: '陈秋瑾',
        status: '已到仓',
        note: '高客单端盒，出库需核对达人实名地址',
        createdAt: '2026-12-04'
      }
    ];
  }

  function defaultActiveCollabs() {
    return [
      {
        id: 'col_dis_201',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        creatorRecordId: '',
        creatorName: '奶油兔叽酱',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_naiyou',
        track: '场景美学',
        brand: '迪士尼',
        category: '迪士尼-毛绒',
        bizMode: '种草',
        contentType: '种草-视频',
        sender: '李娅',
        sku: '迪士尼草莓熊冬日围巾挂件（限定款）',
        qty: 1,
        recipientName: '林小兔',
        recipientPhone: '13800138120',
        recipientAddress: '浙江省杭州市滨江区网商路699号',
        recipientInfo: '林小兔 · 13800138120 · 浙江省杭州市滨江区网商路699号',
        carrier: '顺丰速运',
        trackingNo: 'SF1498201129',
        shippedAt: '2026-12-03',
        signedAt: '2026-12-04',
        workUrl: '',
        publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending',
        authorized: '是',
        scraped: '否',
        note: '已签收 6 天尚未交返链，今日重点跟催',
        updatedAt: '12-10 09:30'
      },
      {
        id: 'col_dis_202',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        creatorRecordId: '',
        creatorName: '桃桃书桌日记',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_taotao',
        track: '校园/学生党',
        brand: '迪士尼',
        category: '迪士尼-毛绒',
        bizMode: '种草',
        contentType: '种草-图文',
        sender: '李娅',
        sku: '迪士尼草莓熊冬日围巾挂件（限定款）',
        qty: 1,
        recipientName: '苏桃',
        recipientPhone: '13655719920',
        recipientAddress: '江苏省南京市仙林大学城文苑路9号',
        recipientInfo: '苏桃 · 13655719920 · 江苏省南京市仙林大学城文苑路9号',
        carrier: '圆通速递',
        trackingNo: 'YT7529103847',
        shippedAt: '2026-12-05',
        signedAt: '2026-12-07',
        workUrl: 'https://v.douyin.com/iLotsoXmas88/',
        publishedAt: '2026-12-09',
        likes: '412', comments: '38', shares: '64', collects: '29', totalInteractions: '543',
        linkStatus: 'ok',
        authorized: '是',
        scraped: '否',
        note: '冬日书包挂件图文反响很好',
        updatedAt: '12-09 21:15'
      },
      {
        id: 'col_dis_203',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        creatorRecordId: '',
        creatorName: '阿圆日常Vlog',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_ayuan',
        track: '时尚生活',
        brand: '迪士尼',
        category: '迪士尼-毛绒',
        bizMode: '种草',
        contentType: '种草-视频',
        sender: '王钰冰',
        sku: '迪士尼草莓熊冬日围巾挂件（限定款）',
        qty: 1,
        recipientName: '陈阿圆',
        recipientPhone: '13922118802',
        recipientAddress: '广东省广州市天河区体育西路101号',
        recipientInfo: '陈阿圆 · 13922118802 · 广东省广州市天河区体育西路101号',
        carrier: '中通快递',
        trackingNo: '758823910482',
        shippedAt: '2026-12-08',
        signedAt: '',
        workUrl: '',
        publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending',
        authorized: '否',
        scraped: '否',
        note: '广州同城派件中',
        updatedAt: '12-09 18:00'
      },
      {
        id: 'col_dis_204',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        creatorRecordId: '',
        creatorName: '绵绵拆礼物',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_mianmian',
        track: '泛好物分享',
        brand: '迪士尼',
        category: '迪士尼-毛绒',
        bizMode: '种草',
        contentType: '种草-视频',
        sender: '李娅',
        sku: '迪士尼草莓熊冬日围巾挂件（限定款）',
        qty: 1,
        recipientName: '周绵绵',
        recipientPhone: '13711092831',
        recipientAddress: '湖南省长沙市岳麓区麓山南路299号',
        recipientInfo: '周绵绵 · 13711092831 · 湖南省长沙市岳麓区麓山南路299号',
        carrier: '',
        trackingNo: '',
        shippedAt: '',
        signedAt: '',
        workUrl: '',
        publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending',
        authorized: '否',
        scraped: '否',
        note: '地址已收齐，待今日导给仓库打单',
        updatedAt: '12-10 09:50'
      },
      {
        id: 'col_dis_205',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        creatorRecordId: '',
        creatorName: '栗子甜妹穿搭',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_lizi',
        track: '颜值赛道',
        brand: '迪士尼',
        category: '迪士尼-毛绒',
        bizMode: '种草',
        contentType: '种草-图文',
        sender: '王钰冰',
        sku: '迪士尼草莓熊冬日围巾挂件（限定款）',
        qty: 1,
        recipientName: '',
        recipientPhone: '',
        recipientAddress: '',
        recipientInfo: '',
        carrier: '',
        trackingNo: '',
        shippedAt: '',
        signedAt: '',
        workUrl: '',
        publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending',
        authorized: '否',
        scraped: '否',
        note: '已加微信等达人发收件地址',
        updatedAt: '12-10 10:05'
      },
      {
        id: 'col_dis_301',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_mickey',
        creatorRecordId: '',
        creatorName: '木木的治愈小窝',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_mumu',
        track: '场景美学',
        brand: '迪士尼',
        category: '迪士尼-毛绒',
        bizMode: '种草',
        contentType: '种草-视频',
        sender: '王钰冰',
        sku: '迪士尼米奇冬日毛绒抱枕（45cm）',
        qty: 1,
        recipientName: '林木木',
        recipientPhone: '15821093341',
        recipientAddress: '上海市静安区愚园路433号',
        recipientInfo: '林木木 · 15821093341 · 上海市静安区愚园路433号',
        carrier: '顺丰速运',
        trackingNo: 'SF1498883210',
        shippedAt: '2026-12-08',
        signedAt: '2026-12-09',
        workUrl: '',
        publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending',
        authorized: '是',
        scraped: '否',
        note: '昨日已签收，周末拍摄客厅改造',
        updatedAt: '12-09 19:20'
      },
      {
        id: 'col_dis_302',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_mickey',
        creatorRecordId: '',
        creatorName: '云朵软装志',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_yunduo',
        track: '时尚生活',
        brand: '迪士尼',
        category: '迪士尼-毛绒',
        bizMode: '种草',
        contentType: '种草-图文',
        sender: '周湘',
        sku: '迪士尼米奇冬日毛绒抱枕（45cm）',
        qty: 1,
        recipientName: '赵云朵',
        recipientPhone: '18611209944',
        recipientAddress: '四川省成都市武侯区天府三街88号',
        recipientInfo: '赵云朵 · 18611209944 · 四川省成都市武侯区天府三街88号',
        carrier: '',
        trackingNo: '',
        shippedAt: '',
        signedAt: '',
        workUrl: '',
        publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending',
        authorized: '否',
        scraped: '否',
        note: '待今日统一导单寄样',
        updatedAt: '12-10 09:10'
      },
      {
        id: 'col_asap_401',
        projectId: 'proj_asap_dec',
        subProjectId: 'sub_asap_box1',
        creatorRecordId: '',
        creatorName: '盲盒欧皇小K',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_xiaok',
        track: '娃圈/谷圈',
        brand: 'ASAP',
        category: 'ASAP-盲盒',
        bizMode: '带货',
        contentType: '带货-视频',
        sender: '周湘',
        sku: 'ASAP 潮玩盲盒端盒（6只整盒装）',
        qty: 1,
        recipientName: '张凯',
        recipientPhone: '13588421092',
        recipientAddress: '广东省深圳市南山区粤海街道科技南路18号',
        recipientInfo: '张凯 · 13588421092 · 广东省深圳市南山区粤海街道科技南路18号',
        carrier: '京东物流',
        trackingNo: 'JDVA293847102',
        shippedAt: '2026-12-06',
        signedAt: '2026-12-08',
        workUrl: '',
        publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending',
        authorized: '是',
        scraped: '否',
        note: '已排期今晚 20:00 挂车发布',
        updatedAt: '12-10 10:12'
      }
    ];
  }

  function defaultStrategies() {
    return {
      combos: [
        {
          id: 'cmb_1',
          brand: '名创优品',
          title: '桌面开箱 + 闺蜜送礼情绪 + 评论区蓝词搜同款',
          tags: ['前3秒高颜值桌面切入', '29.9元平价礼赠反差', '评论区置顶搜索蓝词'],
          avgInter: 339,
          hitRate: '68%',
          source: '提炼自「你吃牛油果吗」吉伊卡哇护手霜高赞图文'
        },
        {
          id: 'cmb_2',
          brand: '名创优品',
          title: '关灯夜光视觉奇观 + 书包挂件OOTD + 艾特好友裂变',
          tags: ['前2秒关灯夜光反转', '双人情侣/闺蜜挂件展示', '引导@闺蜜买给我'],
          avgInter: 142,
          hitRate: '54%',
          source: '提炼自「来瓶冰阔乐」小猪B-BO夜光挂件 30% 高转发样本'
        },
        {
          id: 'cmb_3',
          brand: '迪士尼',
          title: '正版IP质感特写 + 圣诞跨年仪式感 + 痛包/沙发改造',
          tags: ['草莓香氛/刺绣细节微距', '圣诞跨年交换礼物场景', '软萌治愈BGM卡点'],
          avgInter: 280,
          hitRate: '62%',
          source: '提炼自迪士尼冬日毛绒种草 SOP 高转化范式'
        }
      ],
      elements: [
        { id: 'el_1', lv2: '关灯瞬间夜光反差开场（前 2 秒留存钩子）', lv1: '黄金前3秒钩子', brand: '名创优品', source: '小猪B-BO夜光挂件高转发视频', author: '李娅', addedAt: '2026-10-23' },
        { id: 'el_2', lv2: '宿舍/工位桌面治愈系摆放 + 留香描述', lv1: '核心卖点可视化', brand: '名创优品', source: '吉伊卡哇护手霜 339 互动爆文', author: '李艳玲', addedAt: '2026-10-24' },
        { id: 'el_3', lv2: '评论区首评置顶品牌官方蓝词引导看后搜', lv1: '后链路搜索承接', brand: '迪士尼', source: '迪士尼种草验收 SOP 标准动作', author: '廖露露', addedAt: '2026-11-15' },
        { id: 'el_4', lv2: '摇盒听声猜隐藏款 + 拆袋高能反应切镜', lv1: '带货转化钩子', brand: 'ASAP', source: '潮玩盲盒挂车短视频 Top 样本', author: '陈秋瑾', addedAt: '2026-12-02' },
        { id: 'el_5', lv2: '50元以内圣诞交换礼物不踩雷清单切入', lv1: '黄金前3秒钩子', brand: '迪士尼', source: '12月抖音种草热点话题榜', author: '王钰冰', addedAt: '2026-12-06' }
      ]
    };
  }

  // ==================== 状态初始化与生产库 10 条真实记录挂载 ====================
  let projects = loadJson(KEY_PROJECTS, null);
  if (!Array.isArray(projects) || !projects.length) {
    projects = defaultProjects();
    saveJson(KEY_PROJECTS, projects);
  }

  let subProjects = loadJson(KEY_SUBPROJECTS, null);
  if (!Array.isArray(subProjects) || !subProjects.length) {
    subProjects = defaultSubProjects();
    saveJson(KEY_SUBPROJECTS, subProjects);
  }

  let sampleRequests = loadJson(KEY_SAMPLE_REQS, null);
  if (!Array.isArray(sampleRequests) || !sampleRequests.length) {
    sampleRequests = defaultSampleRequests();
    saveJson(KEY_SAMPLE_REQS, sampleRequests);
  }

  let creatorMetaMap = loadJson(KEY_CREATOR_CRM_META, {});
  if (!creatorMetaMap || typeof creatorMetaMap !== 'object') creatorMetaMap = {};
  let collabs = loadJson(KEY_COLLABS, null);
  if (!Array.isArray(collabs) || !collabs.length) {
    collabs = defaultActiveCollabs();
    saveJson(KEY_COLLABS, collabs);
  }

  let strategies = loadJson(KEY_STRATEGIES, null);
  if (!strategies || !Array.isArray(strategies.combos)) {
    strategies = defaultStrategies();
    saveJson(KEY_STRATEGIES, strategies);
  }

  let customSopTemplates = loadJson(KEY_SOP_TEMPLATES, []);
  if (!Array.isArray(customSopTemplates)) customSopTemplates = [];

  function getSopTemplates() {
    return [...BUILTIN_SOP_TEMPLATES, ...customSopTemplates];
  }

  function ensureSubSopPlan(subId) {
    const sub = getSubProjectById(subId);
    if (!sub) return null;
    if (!sub.launchDate) sub.launchDate = sub.endDate ? addDays(sub.endDate, -2) : todayIso();
    // 兼容旧版 5 阶段无 tNode/action 的数据结构，升级为标准 SOP 节点结构
    if (!Array.isArray(sub.ganttStages) || (sub.ganttStages.length && !sub.ganttStages[0].tNode && !sub.ganttStages[0].action)) {
      sub.ganttStages = instantiateTemplateNodes(BUILTIN_SOP_TEMPLATES[0].nodes, sub.launchDate, true);
      saveJson(KEY_SUBPROJECTS, subProjects);
    }
    return sub;
  }

  function applySubSopTemplate(subId, templateId, launchDate) {
    const sub = getSubProjectById(subId);
    const tpl = getSopTemplates().find(t => t.id === templateId);
    if (!sub || !tpl) return false;
    sub.launchDate = launchDate || sub.launchDate || todayIso();
    sub.sopTemplateName = tpl.name;
    sub.ganttStages = instantiateTemplateNodes(tpl.nodes, sub.launchDate, true);
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('applySopTemplate');
    return true;
  }

  function updateSubLaunchDate(subId, newLaunchDate) {
    const sub = ensureSubSopPlan(subId);
    if (!sub || !newLaunchDate) return false;
    const oldAnchor = sub.launchDate || todayIso();
    const diff = daysBetween(oldAnchor, newLaunchDate);
    sub.launchDate = newLaunchDate;
    (sub.ganttStages || []).forEach(g => {
      if (Number.isFinite(g.offsetStart) && Number.isFinite(g.offsetEnd) && g.tNode && g.tNode.startsWith('T')) {
        g.start = addDays(newLaunchDate, g.offsetStart);
        g.end = addDays(newLaunchDate, g.offsetEnd);
        if (g.end < g.start) g.end = g.start;
      } else if (diff !== 0) {
        g.start = addDays(g.start, diff);
        g.end = addDays(g.end, diff);
      }
    });
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('updateLaunchDate');
    return true;
  }

  function saveCustomSopTemplate(name, stages, launchDate) {
    const cleanName = String(name || '').trim();
    if (!cleanName) return null;
    const anchor = launchDate || todayIso();
    const tpl = {
      id: 'tpl_custom_' + Date.now().toString(36),
      name: `${cleanName}（自定义 · ${(stages || []).length}节点）`,
      builtin: false,
      nodes: (stages || []).map(g => ({
        tNode: g.tNode || '自定义',
        offsetStart: daysBetween(anchor, g.start),
        offsetEnd: daysBetween(anchor, g.end),
        name: g.name,
        action: g.action || '',
        requirement: g.requirement || '',
        highlight: Boolean(g.highlight),
        owner: g.owner || '运营'
      }))
    };
    customSopTemplates.push(tpl);
    saveJson(KEY_SOP_TEMPLATES, customSopTemplates);
    emit('saveCustomSopTemplate');
    return tpl;
  }

  function mapCreatorToSubProject(r) {
    const prod = String(r.productName || '');
    const cat = String(r.category || '');
    if (prod.includes('吉伊卡哇') || prod.includes('护手霜')) return 'sub_ms_chiikawa';
    if (prod.includes('香水') || prod.includes('梳') || cat.includes('美妆')) return 'sub_ms_beauty';
    return 'sub_ms_bbo';
  }

  function seedBackedCollabs() {
    const creators = bridge()?.getCreators() || [];
    // 返链同步到达人库后，不能把同一作品再推导成一条项目合作。兼容未记录来源的旧数据。
    const works = new Map(creators.map(r => [r.id, r.workUrl]));
    const overrides = new Set(collabs
      .filter(c => c.creatorRecordId && (c.subProjectId || (c.workUrl && works.get(c.creatorRecordId) === c.workUrl)))
      .map(c => c.creatorRecordId));
    return creators
      .filter(r => !overrides.has(r.id) && !r.poolOnly && !r.sourceCollabId)
      .map((r, idx) => {
        const subId = mapCreatorToSubProject(r);
        const addrText = r.address || (r.addressParts ? [r.addressParts.provinceName, r.addressParts.cityName, r.addressParts.districtName, r.addressParts.detail].filter(Boolean).join('') : '');
        const hasWork = !!(r.workUrl && r.workUrl.trim());
        const linkSt = !hasWork
          ? 'pending'
          : (r.linkStatus === 'invalid' ? 'invalid' : (totalOf(r) === 0 || r.linkStatus === 'zero' ? 'zero' : 'ok'));
        return {
          id: 'col_seed_' + r.id,
          isSeedBacked: true,
          createdAt: r.createdAt || r.date || '',
          projectId: 'proj_miniso_oct',
          subProjectId: subId,
          creatorRecordId: r.id,
          creatorUid: creatorMetaMap[r.id]?.uid || r.uid,
          creatorName: r.name || '未命名达人',
          profileUrl: r.profileUrl || '',
          track: r.track || '泛好物分享',
          brand: '名创优品',
          category: r.category || 'miniso-毛绒',
          bizMode: (r.contentType || '').includes('带货') ? '带货' : '种草',
          contentType: r.contentType || '种草-视频',
          sender: r.sender || '李娅',
          sku: (r.productName || '').split('\n')[0] || '名创优品主推品',
          qty: 1,
          recipientName: r.recipientName || r.name || '',
          recipientPhone: r.phone || '',
          recipientAddress: addrText || '已归档历史收件地址',
          recipientInfo: [r.name, r.phone, addrText || '已归档历史收件地址'].filter(Boolean).join(' · '),
          carrier: '圆通速递',
          trackingNo: `YT202610${String(1700 + idx)}`,
          shippedAt: r.date || '2026-10-16',
          signedAt: r.date || '2026-10-18',
          workUrl: r.workUrl || '',
          publishedAt: r.publishedAt || '',
          likes: String(num(r.likes)),
          comments: String(num(r.comments)),
          shares: String(num(r.shares)),
          collects: String(num(r.collects)),
          totalInteractions: String(totalOf(r)),
          linkStatus: linkSt,
          linkStatusNote: r.linkStatusNote || '',
          authorized: r.authorized || '否',
          scraped: r.scraped || '否',
          note: r.mark?.note || '',
          updatedAt: r.aiAnalysisUpdatedAt || '10-23 18:00'
        };
      });
  }

  function deriveShortSku(sku) {
    const s = String(sku || '').trim();
    if (!s) return '待填写';
    return s.replace(/^MINISO|^迪士尼|^名创优品/g, '').replace(/[（(].*?[）)]/g, '').trim().slice(0, 14) || s.slice(0, 14);
  }
  function deriveMallId(sku, idx) {
    let h = 372819400000000;
    const s = String(sku || 'sku') + String(idx || 0);
    for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i) * (i + 17) * 9973) % 379999999999999;
    return String(372800000000000 + Math.abs(h % 99999999999));
  }
  function normalizeIsoDate(raw) {
    const s = String(raw || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    if (/^\d{2}-\d{2}/.test(s)) return `${todayIso().slice(0, 4)}-${s.slice(0, 5)}`;
    return todayIso();
  }
  function deriveCreatedAt(r) {
    // 历史记录只有日期时保留原精度，避免用列表序号推算分钟。
    const stamp = String(r.createdAt || '').replace('T', ' ');
    if (/^\d{4}-\d{2}-\d{2}/.test(stamp)) return stamp.slice(0, 16);
    const date = r.coopDate || r.publishedAt || r.shippedAt;
    return date ? normalizeIsoDate(date) : '';
  }
  function enrichCollabRow(r, idx) {
    return {
      ...r,
      coopDate: normalizeIsoDate(r.coopDate || r.publishedAt || r.shippedAt || r.updatedAt),
      createdAt: deriveCreatedAt(r),
      creatorUid: r.creatorUid || creatorMetaMap[r.creatorRecordId]?.uid || DEFAULT_UID_MAP[r.creatorName] || makePseudoUid(r.creatorName),
      mallProductId: r.mallProductId || (r.goalId?'':deriveMallId(r.sku, idx)),
      productShortName: r.productShortName || deriveShortSku(r.sku)
    };
  }

  function getAllCollabs() {
    return [...collabs, ...seedBackedCollabs()].map((r, i) => enrichCollabRow(r, i));
  }

  // ==================== 状态自动推导 ====================
  function backlinkState(row) {
    if (row.workUrl?.trim()) return 'done';
    return row.contentType === '带货-直播' ? 'live' : 'pending';
  }
  function deriveRowStatus(row) {
    if (backlinkState(row) === 'live' && row.signedAt) return {key:'signed',label:'已签收',sub:'直播合作',tone:'blue',signedDays:0};
    const hasWork = !!(row.workUrl && String(row.workUrl).trim());
    if (hasWork) {
      if (row.linkStatus === 'invalid') {
        return { key: 'invalid', label: '链接失效 404', sub: '需核查删稿', tone: 'red', signedDays: 0 };
      }
      if (row.linkStatus === 'zero' || totalOf(row) === 0) {
        return { key: 'zero', label: '已返链 · 0互动', sub: '疑似限流待查', tone: 'amber', signedDays: 0 };
      }
      return { key: 'published', label: '已返链', sub: row.publishedAt ? `${row.publishedAt.slice(5)} 发布` : '追数正常', tone: 'green', signedDays: 0 };
    }
    const hasTrack = !!(row.trackingNo && String(row.trackingNo).trim());
    if (hasTrack) {
      if (row.signedAt) {
        const waitDays = Math.max(0, daysBetween(row.signedAt, todayIso()));
        if (waitDays >= 5) {
          return { key: 'overdue', label: `签收 ${waitDays} 天未返链`, sub: '已超期，请立即催返链', tone: 'red', isOverdue: true, signedDays: waitDays };
        }
        return { key: 'signed', label: `已签收 (${waitDays}天)`, sub: '待达人发布返链', tone: 'purple', signedDays: waitDays };
      }
      return { key: 'shipped', label: '运输中', sub: row.shippedAt ? `${row.shippedAt.slice(5)} 寄出` : '物流在途', tone: 'blue', signedDays: 0 };
    }
    const hasAddr = !!((row.recipientAddress && row.recipientAddress.trim()) || (row.recipientInfo && row.recipientInfo.trim()));
    if (hasAddr) {
      return { key: 'ready_ship', label: '待填单发货', sub: '地址已齐可导ERP', tone: 'cyan', signedDays: 0 };
    }
    return { key: 'pending_addr', label: '待补收件地址', sub: '等待达人发地址', tone: 'gray', signedDays: 0 };
  }

  // ==================== 查询与汇总统计 ====================
  const getProjectById = id => projects.find(p => p.id === id) || null;
  const getSubProjectById = id => subProjects.find(s => s.id === id) || null;
  const getSubProjectsByProject = pid => subProjects.filter(s => s.projectId === pid);
  const getCollabsBySubProject = subId => getAllCollabs().filter(c => c.subProjectId === subId);
  const getCollabsByProject = pid => getAllCollabs().filter(c => c.projectId === pid);

  function getSubProjectStats(subId) {
    const sub = getSubProjectById(subId);
    const list = getCollabsBySubProject(subId);
    const mp = sub?.monthPlan || {};
    const targetCreators = Math.max(1, num(mp.targetCreators) || 6);
    const targetPosts = Math.max(1, num(mp.targetPosts) || 5);
    const selectedCount = list.length;
    const shippedCount = list.filter(c => !!(c.trackingNo || c.workUrl)).length;
    const validPosts = list.filter(c => c.workUrl && c.linkStatus !== 'invalid').length;
    const overdueCount = list.filter(c => deriveRowStatus(c).key === 'overdue').length;
    const totalInter = list.reduce((s, c) => s + (c.linkStatus === 'invalid' ? 0 : totalOf(c)), 0);
    const today = todayIso();

    let state = { label: '推进中', tone: 'blue' };
    if (sub && today < sub.startDate) state = { label: '待启动', tone: 'gray' };
    else if (sub && today > sub.endDate) state = { label: '已结束', tone: 'green' };

    return {
      targetCreators,
      targetPosts,
      selectedCount,
      shippedCount,
      validPosts,
      overdueCount,
      totalInter,
      postPct: Math.min(100, Math.round((validPosts / targetPosts) * 100)),
      state
    };
  }

  function getProjectStats(projectId) {
    const subs = getSubProjectsByProject(projectId);
    const list = getCollabsByProject(projectId);
    const targetPosts = subs.reduce((s, x) => s + (num(x.monthPlan?.targetPosts) || 5), 0);
    const shippedCount = list.filter(c => !!(c.trackingNo || c.workUrl)).length;
    const validPosts = list.filter(c => c.workUrl && c.linkStatus !== 'invalid').length;
    const overdueCount = list.filter(c => deriveRowStatus(c).key === 'overdue').length;
    const pendingShipCount = list.filter(c => deriveRowStatus(c).key === 'ready_ship').length;
    const totalInter = list.reduce((s, c) => s + (c.linkStatus === 'invalid' ? 0 : totalOf(c)), 0);
    return {
      subCount: subs.length,
      totalCreators: list.length,
      shippedCount,
      targetPosts: Math.max(targetPosts, 0),
      validPosts,
      overdueCount,
      pendingShipCount,
      totalInter
    };
  }

  function getSampleRequestUsage(req) {
    const rows = getCollabsBySubProject(req.subProjectId);
    const shippedQty = rows
      .filter(r => !!(r.trackingNo || r.workUrl) && (!req.sku || norm(r.sku) === norm(req.sku) || norm(r.sku).includes(norm(req.sku).slice(0, 6))))
      .reduce((s, r) => s + (num(r.qty) || 1), 0);
    const remainingQty = Math.max(0, num(req.requestedQty) - shippedQty);
    return { shippedQty, remainingQty };
  }

  // ==================== 风控校验 ====================
  function checkCreatorRisk(creatorOrName, targetSubId) {
    const creators = bridge()?.getCreators() || [];
    const rec = typeof creatorOrName === 'object' && creatorOrName
      ? creatorOrName
      : creators.find(x => norm(x.name) === norm(creatorOrName));

    if (rec) {
      const isBlack = creatorMetaMap[rec.id]?.contactStatus === '黑名单' || rec.incident === '爽约' || rec.incident === '发布后拒交反链'
        || (rec.mark?.tags || []).some(t => t.includes('黑名单') || t.includes('吞样'));
      if (isBlack) {
        return { level: 'block', tag: '黑名单预警', reason: `历史异常（${rec.incident || '黑名单'}），禁止寄样` };
      }
      if (rec.linkStatus === 'invalid') {
        return { level: 'warn', tag: '曾删稿404', reason: '上次合作视频 404，复投前请确认保留期' };
      }
    }

    const sub = getSubProjectById(targetSubId);
    const proj = sub ? getProjectById(sub.projectId) : null;
    const nameKey = norm(rec ? rec.name : creatorOrName);
    if (nameKey) {
      const all = getAllCollabs();
      const sameCreator = c => rec?.id && c.creatorRecordId
        ? rec.id === c.creatorRecordId : norm(c.creatorName) === nameKey;
      const sameSub = all.find(c => c.subProjectId === targetSubId && sameCreator(c));
      if (sameSub) return { level: 'dup', tag: '已在子项目中', reason: `已在当前子项目名单中（商务：${sameSub.sender}）` };
      const sameBrand = all.find(c => c.subProjectId !== targetSubId && proj && c.brand === proj.brand && sameCreator(c) && !c.workUrl);
      if (sameBrand) {
        const otherSub = getSubProjectById(sameBrand.subProjectId);
        return { level: 'warn', tag: '防撞单提醒', reason: `${sameBrand.sender} 正在「${otherSub?.name || sameBrand.brand}」跟进该达人` };
      }
    }
    return { level: 'ok', tag: '', reason: '' };
  }

  function checkAddressDuplicate(addressStr, excludeRowId) {
    const key = norm(addressStr).replace(/\s+/g, '');
    if (!key || key.length < 7 || key.includes('已归档历史')) return null;
    const hit = getAllCollabs().find(c => c.id !== excludeRowId && norm(c.recipientAddress).replace(/\s+/g, '') === key);
    return hit ? `与达人「${hit.creatorName}」收件地址完全一致，警惕一址多号骗样` : null;
  }

  // ==================== 写操作：大项目 / 子项目 / 月规划 / 甘特排期 / 日常规划 / 样品申请 / 寄样 / 返链 ====================
  function createProject(payload) {
    const p = {
      id: 'proj_' + Date.now().toString(36),
      brand: (payload.brand || '').trim() || '自定义品牌',
      name: (payload.name || '').trim() || '新建营销项目',
      briefNote: (payload.briefNote || '').trim(),
      createdAt: todayIso()
    };
    projects.unshift(p);
    saveJson(KEY_PROJECTS, projects);
    emit('createProject');
    return p;
  }

  function createSubProject(payload) {
    const start = payload.startDate || todayIso();
    const end = payload.endDate || addDays(start, 20);
    const sub = {
      id: 'sub_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
      projectId: payload.projectId,
      name: (payload.name || '').trim() || '新建子项目',
      briefNote: (payload.briefNote || '').trim(),
      startDate: start,
      endDate: end,
      monthPlan: {
        monthLabel: start.slice(0, 7).replace('-', '年') + '月',
        bizMode: '种草',
        sku: (payload.name || '').trim() || '待填写主打单品',
        targetCreators: 8,
        targetPosts: 6,
        owners: '李娅',
        budgetNote: ''
      },
      ganttStages: buildDefaultGanttStages(start, end, '李娅'),
      dailyTasks: []
    };
    subProjects.push(sub);
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('createSubProject');
    return sub;
  }

  function updateSubProjectPlan(subId, patch) {
    const sub = getSubProjectById(subId);
    if (!sub) return false;
    ['name', 'briefNote', 'startDate', 'endDate'].forEach(k => {
      if (patch[k] !== undefined) sub[k] = String(patch[k]).trim();
    });
    if (patch.monthPlan) {
      sub.monthPlan = {
        ...(sub.monthPlan || {}),
        ...patch.monthPlan,
        targetCreators: Math.max(1, Number(patch.monthPlan.targetCreators) || 1),
        targetPosts: Math.max(1, Number(patch.monthPlan.targetPosts) || 1)
      };
    }
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('updateSubProjectPlan');
    return true;
  }

  function upsertSubGanttStage(subId, stage) {
    const sub = getSubProjectById(subId);
    if (!sub) return false;
    if (!Array.isArray(sub.ganttStages)) sub.ganttStages = [];
    const idx = stage.id ? sub.ganttStages.findIndex(g => g.id === stage.id) : -1;
    const prev = idx >= 0 ? sub.ganttStages[idx] : {};
    const anchor = sub.launchDate || todayIso();
    const s = stage.start || prev.start || sub.startDate || todayIso();
    const e = stage.end || prev.end || s;
    const item = {
      ...prev,
      id: stage.id || ('gs_' + Date.now().toString(36)),
      tNode: stage.tNode !== undefined ? String(stage.tNode).trim() : (prev.tNode || '自定义'),
      name: stage.name !== undefined ? (String(stage.name).trim() || '未命名阶段') : (prev.name || '未命名阶段'),
      action: stage.action !== undefined ? String(stage.action).trim() : (prev.action || ''),
      requirement: stage.requirement !== undefined ? String(stage.requirement).trim() : (prev.requirement || ''),
      highlight: stage.highlight !== undefined ? Boolean(stage.highlight) : Boolean(prev.highlight),
      start: s,
      end: e < s ? s : e,
      offsetStart: daysBetween(anchor, s),
      offsetEnd: daysBetween(anchor, e < s ? s : e),
      owner: stage.owner !== undefined ? (String(stage.owner).trim() || '运营') : (prev.owner || '运营'),
      status: stage.status || prev.status || '未开始'
    };
    if (idx >= 0) sub.ganttStages[idx] = item;
    else sub.ganttStages.push(item);
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('updateSubGantt');
    return true;
  }

  function deleteSubGanttStage(subId, stageId) {
    const sub = getSubProjectById(subId);
    if (!sub || !Array.isArray(sub.ganttStages)) return false;
    sub.ganttStages = sub.ganttStages.filter(g => g.id !== stageId);
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('updateSubGantt');
    return true;
  }

  function getDefaultDailyBrief(sub) {
    const mp = sub?.monthPlan || {};
    const isLotso = sub?.id === 'sub_dis_lotso';
    return {
      infoCollection: {
        productBasic: isLotso
          ? '名称：迪士尼草莓熊冬日围巾挂件（限定款）｜系列：迪士尼冬日毛绒系列｜规格：12cm 挂件｜定价：¥39.9｜链接：https://haohuo.jinritemai.com/views/product/detail?id=lotso2026'
          : (mp.sku ? `名称：${mp.sku}｜系列 / 规格 / 价格 / 产品链接待补充` : ''),
        sellingPoints: isLotso
          ? '外观材质：亲肤短绒+可拆卸针织红围巾｜设计亮点：自带淡淡草莓香氛，可挂书包/钥匙/工位｜故事背景：玩具总动员人气IP冬日限定造型｜活动机制：双旦礼盒满2件减10元'
          : '',
        mediaGoal: isLotso
          ? `${mp.bizMode || '种草'}为主｜目标选人 ${mp.targetCreators || 8} 人、目标有效返链 ${mp.targetPosts || 6} 篇`
          : `${mp.bizMode || '种草'}｜目标 ${mp.targetPosts || 6} 篇`,
        platform: '抖音',
        schedule: `开始：${sub?.startDate || todayIso()} ｜ 筹备：${sub?.startDate || todayIso()} ~ ${addDays(sub?.startDate || todayIso(), 6)} ｜ 集中发布：${addDays(sub?.startDate || todayIso(), 7)} ~ ${sub?.endDate || todayIso()} ｜ 产品上新：${addDays(sub?.startDate || todayIso(), 7)}`,
        creatorReq: isLotso
          ? '账号调性：治愈系生活Vlog、校园/学生党、高颜值桌面美学｜创作方向：圣诞交换礼物开箱、冬日书包挂件OOTD、闺蜜互送氛围感'
          : ''
      },
      deliverables: {
        detailSheet: {
          title: '产品详情表',
          purpose: '内部使用',
          starred: false,
          status: isLotso ? '已定稿' : '未开始',
          fileName: isLotso ? '迪士尼草莓熊圣诞限定_产品详情表.xlsx' : '',
          fileUrl: isLotso ? 'https://feishu.cn/sheets/demo_detail_lotso' : '',
          note: isLotso ? '已同步 SKU 编码、拿货价与主图素材链接' : ''
        },
        mediaPlan: {
          title: '产品媒介方案',
          purpose: '品牌审核后执行',
          starred: true,
          status: isLotso ? '品牌已通过' : '未开始',
          fileName: isLotso ? '迪士尼冬日毛绒_草莓熊波次媒介投放方案v2.pdf' : '',
          fileUrl: isLotso ? 'https://feishu.cn/docx/demo_mediaplan_lotso' : '',
          note: isLotso ? '品牌方已确认 80% KOC 铺量 + 20% 垂类种草节奏' : ''
        },
        creatorBrief: {
          title: '达人合作 Brief (bf)',
          purpose: '种草达人需求、品牌审核信息和问题',
          starred: false,
          status: isLotso ? '已定稿' : '未开始',
          fileName: isLotso ? '草莓熊挂件_抖音种草达人拍摄Brief.docx' : '',
          fileUrl: isLotso ? 'https://feishu.cn/docx/demo_brief_lotso' : '',
          note: isLotso ? '含必带话题 #迪士尼草莓熊、评论区置顶蓝词及违禁词清单' : ''
        },
        productCard: {
          title: '产品手卡',
          purpose: '带货达人需求、品牌审核信息和问题',
          starred: false,
          isImage: true,
          status: isLotso ? '待品牌审核' : '未开始',
          fileName: isLotso ? '草莓熊冬日挂件_带货卖点手卡v1.png' : '',
          fileUrl: '',
          previewDataUrl: '',
          note: isLotso ? '已整理前3秒钩子、价格话术与售后Q&A，待品牌终审' : ''
        }
      }
    };
  }

  function getSubDailyBrief(subId) {
    const sub = getSubProjectById(subId);
    if (!sub) return null;
    const def = getDefaultDailyBrief(sub);
    if (!sub.dailyBrief) {
      sub.dailyBrief = def;
      saveJson(KEY_SUBPROJECTS, subProjects);
    } else {
      sub.dailyBrief.infoCollection = { ...def.infoCollection, ...(sub.dailyBrief.infoCollection || {}) };
      sub.dailyBrief.deliverables = {
        detailSheet: { ...def.deliverables.detailSheet, ...(sub.dailyBrief.deliverables?.detailSheet || {}) },
        mediaPlan: { ...def.deliverables.mediaPlan, ...(sub.dailyBrief.deliverables?.mediaPlan || {}) },
        creatorBrief: { ...def.deliverables.creatorBrief, ...(sub.dailyBrief.deliverables?.creatorBrief || {}) },
        productCard: { ...def.deliverables.productCard, ...(sub.dailyBrief.deliverables?.productCard || {}) }
      };
    }
    return sub.dailyBrief;
  }

  function updateSubInfoCollection(subId, patch) {
    const brief = getSubDailyBrief(subId);
    if (!brief) return false;
    Object.keys(brief.infoCollection).forEach(k => {
      if (patch[k] !== undefined) brief.infoCollection[k] = String(patch[k]).trim();
    });
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('updateDailyBrief');
    return true;
  }

  function updateSubDeliverable(subId, key, patch) {
    const brief = getSubDailyBrief(subId);
    if (!brief || !brief.deliverables[key]) return false;
    brief.deliverables[key] = { ...brief.deliverables[key], ...patch };
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('updateDailyBrief');
    return true;
  }

  function addSubDailyTask(subId, task) {
    const sub = getSubProjectById(subId);
    if (!sub) return null;
    if (!Array.isArray(sub.dailyTasks)) sub.dailyTasks = [];
    const item = {
      id: 'dt_' + Date.now().toString(36),
      date: task.date || todayIso(),
      title: String(task.title || '').trim(),
      owner: String(task.owner || '').trim() || '李娅',
      done: false
    };
    if (!item.title) return null;
    sub.dailyTasks.unshift(item);
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('updateDailyTasks');
    return item;
  }

  function toggleSubDailyTask(subId, taskId) {
    const sub = getSubProjectById(subId);
    const t = sub?.dailyTasks?.find(x => x.id === taskId);
    if (!t) return false;
    t.done = !t.done;
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('updateDailyTasks');
    return true;
  }

  function deleteSubDailyTask(subId, taskId) {
    const sub = getSubProjectById(subId);
    if (!sub || !Array.isArray(sub.dailyTasks)) return false;
    sub.dailyTasks = sub.dailyTasks.filter(x => x.id !== taskId);
    saveJson(KEY_SUBPROJECTS, subProjects);
    emit('updateDailyTasks');
    return true;
  }

  // 样品申请 CRUD（样品管理 Tab 1）
  function createSampleRequest(payload) {
    const req = {
      id: 'sr_' + Date.now().toString(36),
      projectId: payload.projectId,
      subProjectId: payload.subProjectId,
      sku: String(payload.sku || '').trim() || '主推样品',
      requestedQty: Math.max(1, Number(payload.requestedQty) || 10),
      arrivalDate: payload.arrivalDate || addDays(todayIso(), 3),
      applicant: String(payload.applicant || '').trim() || '廖露露',
      status: payload.status || '待审核',
      note: String(payload.note || '').trim(),
      createdAt: todayIso()
    };
    sampleRequests.unshift(req);
    saveJson(KEY_SAMPLE_REQS, sampleRequests);
    emit('createSampleRequest');
    return req;
  }

  function updateSampleRequestStatus(reqId, nextStatus) {
    const req = sampleRequests.find(r => r.id === reqId);
    if (!req) return false;
    req.status = nextStatus;
    saveJson(KEY_SAMPLE_REQS, sampleRequests);
    emit('updateSampleRequest');
    return true;
  }

  function ensureMutableRow(rowId) {
    let row = collabs.find(c => c.id === rowId);
    if (row) return row;
    const seeded = seedBackedCollabs().find(c => c.id === rowId);
    if (!seeded) return null;
    const copy = { ...seeded, isSeedBacked: false };
    collabs.unshift(copy);
    saveJson(KEY_COLLABS, collabs);
    return copy;
  }

  function addLibraryCreatorsToSubProject(creatorIds, subId, defaultSender) {
    const sub = getSubProjectById(subId);
    const proj = sub ? getProjectById(sub.projectId) : null;
    if (!sub || !proj) return { added: [], blocked: [], warnings: [] };
    const mp = sub.monthPlan || {};
    const creators = bridge()?.getCreators() || [];
    const added = [], blocked = [], warnings = [];

    creatorIds.forEach(cid => {
      const rec = creators.find(r => r.id === cid);
      if (!rec) return;
      const risk = checkCreatorRisk(rec, subId);
      if (risk.level === 'block' || risk.level === 'dup') {
        blocked.push({ name: rec.name, reason: risk.reason });
        return;
      }
      if (risk.level === 'warn') warnings.push({ name: rec.name, reason: risk.reason });
      const addrText = rec.address || (rec.addressParts ? [rec.addressParts.provinceName, rec.addressParts.cityName, rec.addressParts.districtName, rec.addressParts.detail].filter(Boolean).join('') : '');
      const row = {
        id: 'col_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        projectId: proj.id,
        subProjectId: sub.id,
        creatorRecordId: rec.id,
        creatorUid: creatorMetaMap[rec.id]?.uid || rec.uid,
        creatorName: rec.name,
        profileUrl: rec.profileUrl || '',
        track: rec.track || '泛好物分享',
        brand: proj.brand,
        category: `${proj.brand}-${mp.bizMode || '种草'}`,
        bizMode: mp.bizMode || '种草',
        contentType: (mp.bizMode || '种草') === '带货' ? '带货-视频' : '种草-视频',
        sender: defaultSender || (mp.owners || '').split(/[、,，\s]+/)[0] || rec.sender || '李娅',
        sku: mp.sku || sub.name,
        qty: 1,
        recipientName: rec.recipientName || '',
        recipientPhone: rec.phone || '',
        recipientAddress: addrText,
        recipientInfo: [rec.recipientName, rec.phone, addrText].filter(Boolean).join(' · '),
        carrier: '', trackingNo: '', shippedAt: '', signedAt: '',
        workUrl: '', publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending',
        authorized: '否', scraped: '否',
        riskHint: risk.reason || '',
        note: '',
        createdAt: `${todayIso()} ${nowStamp().slice(6)}`,
        updatedAt: nowStamp()
      };
      collabs.unshift(row);
      added.push(row);
    });

    if (added.length) {
      saveJson(KEY_COLLABS, collabs);
      emit('addCreatorsToSubProject');
    }
    return { added, blocked, warnings };
  }

  function quickAddNewCreatorsToSubProject(items, subId, sender) {
    const sub = getSubProjectById(subId);
    const proj = sub ? getProjectById(sub.projectId) : null;
    if (!sub || !proj) return { added: [], warnings: [] };
    const mp = sub.monthPlan || {};
    const b = bridge();
    const libList = b ? [...b.getCreators()] : [];
    const added = [], warnings = [];

    items.forEach(item => {
      const name = String(item.name || '').trim();
      if (!name) return;
      const risk = checkCreatorRisk(name, subId);
      if (risk.level === 'dup') { warnings.push({ name, reason: risk.reason }); return; }
      if (risk.level === 'warn' || risk.level === 'block') warnings.push({ name, reason: risk.reason });
      const parsedAddr = parseWechatAddress(item.addressRaw || '');
      const profileUrl = String(item.profileUrl || '').trim();
      const track = item.track || '泛好物分享';
      const bd = sender || item.sender || (mp.owners || '').split(/[、,，\s]+/)[0] || '李娅';

      let existing = libList.find(r => norm(r.name) === norm(name));
      let recordId = existing ? existing.id : '';
      if (!existing && b) {
        recordId = 'crm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
        libList.unshift({
          id: recordId,
          date: todayIso(),
          createdAt: `${todayIso()} ${nowStamp().slice(6)}`,
          name,
          sender: bd,
          workUrl: '',
          category: `${proj.brand}-${mp.bizMode || '种草'}`,
          profileUrl,
          contentType: (mp.bizMode || '种草') === '带货' ? '带货-视频' : '种草-视频',
          productName: mp.sku || sub.name,
          publishedAt: '',
          stage: parsedAddr.address ? '待寄样' : '仅建联',
          delivery: '', quality: '', incident: '',
          track,
          totalInteractions: '0',
          likes: '0', comments: '0', shares: '0', collects: '0',
          authorized: '否', scraped: '否',
          aiAnalysis: '', aiAnalysisUpdatedAt: '',
          mark: { tags: [], note: `从子项目「${sub.name}」建档入库`, group: '' }
        });
      }

      const row = {
        id: 'col_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        projectId: proj.id,
        subProjectId: sub.id,
        creatorRecordId: recordId,
        creatorName: name,
        profileUrl,
        track,
        brand: proj.brand,
        category: `${proj.brand}-${mp.bizMode || '种草'}`,
        bizMode: mp.bizMode || '种草',
        contentType: (mp.bizMode || '种草') === '带货' ? '带货-视频' : '种草-视频',
        sender: bd,
        sku: item.sku || mp.sku || sub.name,
        qty: Number(item.qty) || 1,
        recipientName: parsedAddr.name,
        recipientPhone: parsedAddr.phone,
        recipientAddress: parsedAddr.address,
        recipientInfo: parsedAddr.formatted,
        carrier: '', trackingNo: '', shippedAt: '', signedAt: '',
        workUrl: '', publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending',
        authorized: '否', scraped: '否',
        riskHint: risk.reason || '',
        note: '',
        createdAt: `${todayIso()} ${nowStamp().slice(6)}`,
        updatedAt: nowStamp()
      };
      collabs.unshift(row);
      added.push(row);
    });

    if (added.length) {
      if (b) b.updateCreators(libList);
      saveJson(KEY_COLLABS, collabs);
      emit('quickAddCreators');
    }
    return { added, warnings };
  }

  function updateRowAddressAndSku(rowId, payload) {
    const row = ensureMutableRow(rowId);
    if (!row) return null;
    if (payload.sku !== undefined) row.sku = String(payload.sku).trim() || row.sku;
    if (payload.qty !== undefined) row.qty = Math.max(1, Number(payload.qty) || 1);
    if (payload.recipientName !== undefined) row.recipientName = String(payload.recipientName).trim();
    if (payload.recipientPhone !== undefined) row.recipientPhone = String(payload.recipientPhone).trim();
    if (payload.recipientAddress !== undefined) row.recipientAddress = String(payload.recipientAddress).trim();
    row.recipientInfo = [row.recipientName, row.recipientPhone, row.recipientAddress].filter(Boolean).join(' · ');
    row.updatedAt = nowStamp();
    saveJson(KEY_COLLABS, collabs);
    emit('updateRowAddress');
    return row;
  }

  function fillRowTracking(rowId, trackingNo, carrierOverride) {
    const row = ensureMutableRow(rowId);
    if (!row) return null;
    const cleanNo = String(trackingNo || '').trim();
    row.trackingNo = cleanNo;
    if (cleanNo) {
      row.carrier = carrierOverride || detectCarrier(cleanNo);
      if (!row.shippedAt) row.shippedAt = todayIso();
    } else {
      row.carrier = ''; row.shippedAt = ''; row.signedAt = '';
    }
    row.updatedAt = nowStamp();
    syncRowToCreatorLibrary(row);
    saveJson(KEY_COLLABS, collabs);
    emit('fillRowTracking');
    return row;
  }

  function batchFillTracking(linesText, subIdFilter = '') {
    const list = subIdFilter ? getCollabsBySubProject(subIdFilter) : getAllCollabs();
    const lines = String(linesText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let matched = 0;
    const unmatched = [];
    lines.forEach(line => {
      const tokens = line.split(/[\t,，|;\s]+/).filter(Boolean);
      if (tokens.length < 2) { unmatched.push(line); return; }
      const trackIdx = tokens.findIndex(t => /^[A-Za-z0-9-]{8,}$/.test(t) && !/^1[3-9]\d{9}$/.test(t));
      const trackNo = trackIdx !== -1 ? tokens[trackIdx] : tokens[1];
      const keyToken = trackIdx === 0 ? tokens[1] : tokens[0];
      const carrierToken = tokens.find((t, idx) => idx !== trackIdx && t !== keyToken && /顺丰|圆通|中通|申通|韵达|京东|极兔|邮政|EMS/.test(t)) || '';
      const target = list.find(r => norm(r.creatorName) === norm(keyToken) || (r.recipientPhone && r.recipientPhone === keyToken) || norm(r.recipientName) === norm(keyToken));
      if (target) { fillRowTracking(target.id, trackNo, carrierToken || undefined); matched++; }
      else unmatched.push(line);
    });
    return { matched, unmatched };
  }

  function toggleRowSigned(rowId, forceSigned) {
    const row = ensureMutableRow(rowId);
    if (!row) return null;
    const nextSigned = forceSigned !== undefined ? forceSigned : !row.signedAt;
    row.signedAt = nextSigned ? todayIso() : '';
    row.updatedAt = nowStamp();
    saveJson(KEY_COLLABS, collabs);
    emit('toggleRowSigned');
    return row;
  }

  function fillRowBacklink(rowId, workUrl) {
    const row = ensureMutableRow(rowId);
    if (!row) return null;
    const previousUrl = row.workUrl;
    const cleanUrl = String(workUrl || '').trim();
    row.workUrl = cleanUrl;
    if (!cleanUrl) {
      row.publishedAt = '';
      row.likes = '0'; row.comments = '0'; row.shares = '0'; row.collects = '0'; row.totalInteractions = '0';
      row.linkStatus = 'pending';
      row.linkStatusNote = '';
    } else {
      if (!row.publishedAt) row.publishedAt = todayIso();
      if (!row.signedAt && row.trackingNo) row.signedAt = todayIso();
      if (/404|del|invalid/i.test(cleanUrl)) {
        row.likes = '0'; row.comments = '0'; row.shares = '0'; row.collects = '0'; row.totalInteractions = '0';
        row.linkStatus = 'invalid';
        row.linkStatusNote = 'OKData 检测返回 404，视频已删除或设为私密，请尽快联系达人核实';
      } else if (num(row.totalInteractions) === 0 || row.linkStatus !== 'ok') {
        let h = 0;
        for (let i = 0; i < cleanUrl.length; i++) h = ((h << 5) - h + cleanUrl.charCodeAt(i)) | 0;
        const seed = Math.abs(h);
        const lk = 120 + (seed % 520), cm = 8 + (seed % 46), sh = 14 + (seed % 85), cl = 6 + (seed % 38);
        row.likes = String(lk); row.comments = String(cm); row.shares = String(sh); row.collects = String(cl);
        row.totalInteractions = String(lk + cm + sh + cl);
        row.linkStatus = 'ok';
        row.linkStatusNote = '';
      }
    }
    row.updatedAt = nowStamp();
    syncRowToCreatorLibrary(row, true, previousUrl);
    saveJson(KEY_COLLABS, collabs);
    emit('submitPublishedWork');
    return row;
  }

  function refreshBacklinkMetrics(targetId, isSingleRow = true) {
    const targets = isSingleRow
      ? [ensureMutableRow(targetId)].filter(Boolean)
      : getAllCollabs().filter(r => (!targetId || r.subProjectId === targetId) && r.workUrl && r.linkStatus !== 'invalid').map(r => ensureMutableRow(r.id)).filter(Boolean);
    targets.forEach(row => {
      if (!row.workUrl || row.linkStatus === 'invalid') return;
      const lk = num(row.likes) + 18, cm = num(row.comments) + 3, sh = num(row.shares) + 5, cl = num(row.collects) + 2;
      row.likes = String(lk); row.comments = String(cm); row.shares = String(sh); row.collects = String(cl);
      row.totalInteractions = String(lk + cm + sh + cl);
      if (lk + cm + sh + cl > 0 && row.linkStatus === 'zero') row.linkStatus = 'ok';
      row.updatedAt = nowStamp();
      syncRowToCreatorLibrary(row, false);
    });
    saveJson(KEY_COLLABS, collabs);
    emit('refreshMetrics');
    return targets.length;
  }

  function toggleRowFlag(rowId, field, explicitVal) {
    const row = ensureMutableRow(rowId);
    if (!row || !['authorized', 'scraped'].includes(field)) return null;
    const next = explicitVal || (row[field] === '是' ? '否' : '是');
    row[field] = next;
    if (field === 'scraped' && next === '是') row.authorized = '是';
    row.updatedAt = nowStamp();
    syncRowToCreatorLibrary(row, false);
    saveJson(KEY_COLLABS, collabs);
    emit('toggleRowFlag');
    return row;
  }

  function updateRowSenderOrNote(rowId, patch) {
    const row = ensureMutableRow(rowId);
    if (!row) return null;
    if (patch.sender !== undefined) row.sender = String(patch.sender).trim() || row.sender;
    if (patch.note !== undefined) row.note = String(patch.note).trim();
    if (patch.track !== undefined) row.track = String(patch.track).trim() || row.track;
    if (patch.profileUrl !== undefined) row.profileUrl = String(patch.profileUrl).trim();
    if (patch.progressStage !== undefined) row.progressStage = String(patch.progressStage).trim();
    if (patch.coopDate !== undefined) row.coopDate = String(patch.coopDate).trim();
    if (patch.creatorName !== undefined) row.creatorName = String(patch.creatorName).trim() || row.creatorName;
    if (patch.creatorUid !== undefined) row.creatorUid = String(patch.creatorUid).trim();
    if (patch.contentType !== undefined) row.contentType = String(patch.contentType).trim();
    if (patch.category !== undefined) row.category = String(patch.category).trim();
    for(const field of ['goalSaleOwner','tradeSince','tradeUrl'])if(patch[field]!==undefined)row[field]=String(patch[field]).trim();
    if (patch.goalId !== undefined) row.goalId=patch.goalId;
    if (patch.goalDir !== undefined) row.goalDir=patch.goalDir;
    if (patch.extraGoals !== undefined) row.extraGoals=patch.extraGoals;
    if (patch.publishedAt && (patch.workUrl||row.workUrl)) row.publishedAt=patch.publishedAt;
    if (patch.mallProductId !== undefined) row.mallProductId = String(patch.mallProductId).trim();
    if (patch.productShortName !== undefined) row.productShortName = String(patch.productShortName).trim();
    if (patch.sku !== undefined) row.sku = String(patch.sku).trim() || row.sku;
    if (patch.projectId !== undefined) row.projectId = String(patch.projectId).trim();
    if (patch.subProjectId !== undefined) row.subProjectId = String(patch.subProjectId).trim();
    if (patch.authorized !== undefined) row.authorized = patch.authorized === '是' ? '是' : '否';
    row.updatedAt = nowStamp();
    syncRowToCreatorLibrary(row, false);
    saveJson(KEY_COLLABS, collabs);
    emit('updateRowMeta');
    return row;
  }

  function createBacklinkRecord(payload) {
    const workUrl = String(payload.workUrl || '').trim();
    const row = {
      id: 'col_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
      projectId: payload.projectId ?? projects[0]?.id ?? '',
      subProjectId: payload.subProjectId ?? subProjects[0]?.id ?? '',
      creatorRecordId: payload.creatorRecordId || '',
      creatorName: String(payload.creatorName || '').trim() || '未填达人',
      creatorUid: String(payload.creatorUid || '').trim() || makePseudoUid(payload.creatorName),
      profileUrl: '',
      track: '泛好物分享',
      brand: '名创优品',
      coopDate: String(payload.coopDate || todayIso()).trim(),
      category: String(payload.category || '名创-种草').trim(),
      bizMode:payload.contentType?.includes('带货')?'带货':'种草',
      contentType: String(payload.contentType || '种草-视频').trim(),
      sender: String(payload.sender || '李娅').trim(),
      goalSaleOwner:payload.goalSaleOwner||'',tradeUrl:payload.tradeUrl||'',tradeSince:payload.tradeSince||'',goalId: payload.goalId||'',goalDir:payload.goalDir||'',extraGoals:payload.extraGoals||[],
      mallProductId: String(payload.mallProductId || '').trim(),
      productShortName: String(payload.productShortName || '').trim(),
      sku: String(payload.productShortName || '寄样单品').trim(),
      qty: 1,
      recipientName: '', recipientPhone: '', recipientAddress: '', recipientInfo: '',
      carrier: '', trackingNo: '', shippedAt: '', signedAt: '',
      workUrl: '', publishedAt: '',
      likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
      linkStatus: 'pending', authorized: payload.authorized === '是' ? '是' : '否', scraped: '否',
      note: String(payload.note || '').trim(),
      createdAt: `${todayIso()} ${nowStamp().slice(6)}`,
      updatedAt: nowStamp()
    };
    collabs.unshift(row);
    saveJson(KEY_COLLABS, collabs);
    if (workUrl) {row.publishedAt=payload.publishedAt||todayIso();fillRowBacklink(row.id, workUrl);}
    else emit('createBacklinkRecord');
    return row;
  }

  function removeCollabRow(rowId) {
    const before = collabs.length;
    collabs = collabs.filter(c => c.id !== rowId);
    if (collabs.length !== before) {
      saveJson(KEY_COLLABS, collabs);
      emit('removeCollabRow');
      return true;
    }
    return false;
  }

  function syncRowToCreatorLibrary(row, createIfMissing = false, previousUrl = '') {
    const b = bridge();
    if (!b) return;
    const list = [...b.getCreators()];
    const idx = list.findIndex(r =>
      (row.creatorRecordId && r.id === row.creatorRecordId)
      || (row.workUrl && r.workUrl === row.workUrl)
      || (!r.workUrl && norm(r.name) === norm(row.creatorName) && (!r.uid || !row.creatorUid || r.uid === row.creatorUid))
    );
    if (idx !== -1) {
      const cur = list[idx];
      row.creatorRecordId = cur.id;
      const syncWork = !!row.workUrl || cur.sourceCollabId === row.id || (!!previousUrl && previousUrl === cur.workUrl);
      list[idx] = {
        ...cur,
        ...(syncWork ? { sourceCollabId: row.id, uid: row.creatorUid || cur.uid, contentType: row.contentType } : {}),
        sender: row.sender || cur.sender,
        productName: row.sku || cur.productName,
        category: row.category || cur.category,
        track: row.track || cur.track,
        stage: (row.trackingNo || row.workUrl) ? '已寄样' : (row.recipientAddress ? '待寄样' : cur.stage),
        workUrl: syncWork ? row.workUrl : cur.workUrl,
        publishedAt: syncWork ? row.publishedAt : cur.publishedAt,
        likes: syncWork ? row.likes : cur.likes,
        comments: syncWork ? row.comments : cur.comments,
        shares: syncWork ? row.shares : cur.shares,
        collects: syncWork ? row.collects : cur.collects,
        totalInteractions: syncWork ? row.totalInteractions : cur.totalInteractions,
        linkStatus: syncWork ? row.linkStatus : cur.linkStatus,
        linkStatusNote: syncWork ? (row.linkStatusNote || '') : cur.linkStatusNote,
        authorized: row.authorized || cur.authorized,
        scraped: row.scraped || cur.scraped
      };
      b.updateCreators(list);
    } else if (createIfMissing && row.workUrl) {
      const newId = 'crm_' + Date.now().toString(36);
      row.creatorRecordId = newId;
      list.unshift({
        id: newId,
        sourceCollabId: row.id,
        uid: row.creatorUid,
        date: row.shippedAt || todayIso(),
        name: row.creatorName,
        sender: row.sender,
        workUrl: row.workUrl,
        category: row.category || `${row.brand}-项目`,
        profileUrl: row.profileUrl || '',
        contentType: row.contentType || (row.bizMode === '带货' ? '带货-视频' : '种草-视频'),
        productName: row.sku,
        publishedAt: row.publishedAt || todayIso(),
        stage: '已寄样', delivery: '正常发布', quality: '好', incident: '',
        track: row.track || '泛好物分享',
        totalInteractions: row.totalInteractions,
        likes: row.likes, comments: row.comments, shares: row.shares, collects: row.collects,
        authorized: row.authorized || '否', scraped: row.scraped || '否',
        linkStatus: row.linkStatus || 'ok', linkStatusNote: row.linkStatusNote || '',
        aiAnalysis: `适合产品：${row.sku}（项目实测返链 ${row.totalInteractions} 互动）\n跟进建议：按期交付返链，持续追踪前 7 天自然流表现`,
        aiAnalysisUpdatedAt: nowStamp(),
        mark: { tags: [], note: '来自返链管理同步', group: '项目交付组' }
      });
      b.updateCreators(list);
    }
  }

  function getCreatorFullProfile(recordIdOrName) {
    const creators = bridge()?.getCreators() || [];
    const rec = creators.find(r => r.id === recordIdOrName) || creators.find(r => norm(r.name) === norm(recordIdOrName));
    const targetName = rec ? rec.name : String(recordIdOrName || '');
    const sameNameRecords = creators.filter(r => norm(r.name) === norm(targetName) &&
      (!rec || r.id === rec.id || (!rec.poolOnly && !r.poolOnly && (!rec.uid || !r.uid || rec.uid === r.uid))));
    const ids = new Set(sameNameRecords.map(r => r.id));
    const historyCollabs = getAllCollabs().filter(c => rec && c.creatorRecordId
      ? ids.has(c.creatorRecordId) : !rec?.poolOnly && norm(c.creatorName) === norm(targetName));
    const validWorks = historyCollabs.filter(c => c.workUrl && c.linkStatus !== 'invalid');
    const interactions = validWorks.map(c => totalOf(c));
    const totalSum = interactions.reduce((a, b) => a + b, 0);
    return {
      record: rec || { id: '', name: targetName, track: historyCollabs[0]?.track || '泛好物分享', sender: historyCollabs[0]?.sender || '李娅', profileUrl: historyCollabs[0]?.profileUrl || '', authorized: historyCollabs[0]?.authorized || '否', aiAnalysis: '', mark: { tags: [], note: '', group: '' } },
      sameNameRecords,
      historyCollabs,
      stats: {
        coopCount: Math.max(sameNameRecords.filter(r => !r.poolOnly).length, historyCollabs.length),
        validWorkCount: validWorks.length,
        avgInter: validWorks.length ? Math.round(totalSum / validWorks.length) : 0,
        maxInter: interactions.length ? Math.max(...interactions) : 0,
        totalSum
      }
    };
  }

  function markCreatorScraped(recordId) {
    const b = bridge();
    if (!b) return false;
    b.updateCreators(b.getCreators().map(r => r.id === recordId ? { ...r, scraped: '是', authorized: '是' } : r));
    collabs.forEach(c => { if (c.creatorRecordId === recordId) { c.scraped = '是'; c.authorized = '是'; } });
    saveJson(KEY_COLLABS, collabs);
    emit('markScraped');
    return true;
  }

  function addStrategyElement(el) {
    strategies.elements.unshift({
      id: 'el_' + Date.now().toString(36),
      lv2: el.lv2 || '',
      lv1: el.lv1 || '黄金前3秒钩子',
      brand: el.brand || '名创优品',
      source: el.source || '人工复盘沉淀',
      author: el.author || '运营专员',
      addedAt: todayIso()
    });
    saveJson(KEY_STRATEGIES, strategies);
    emit('addStrategyElement');
  }

  // ==================== 飞瓜智星级「样品订单（多SKU包裹） / 样品审批 / 退样记录」引擎 ====================
  function defaultSampleOrders() {
    return [
      {
        id: 'SY2026120901',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        collabId: 'col_dis_201',
        creatorRecordId: '',
        creatorName: '奶油兔叽酱',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_naiyou',
        track: '场景美学',
        recipientName: '林小兔',
        recipientPhone: '13800138120',
        recipientAddress: '浙江省杭州市滨江区网商路699号',
        items: [
          { sku: '迪士尼草莓熊冬日围巾挂件（限定款）', spec: '草莓香氛·红围巾', qty: 1, merchantCode: 'DIS-LOTSO-01', unitPrice: 39.9 },
          { sku: '迪士尼圣诞定制礼品袋', spec: '中号', qty: 1, merchantCode: 'DIS-BAG-M', unitPrice: 9.9 }
        ],
        totalAmount: 49.8,
        coopMode: '短视频',
        feeCost: 0,
        otherCost: 0,
        note: '圣诞礼赠场景，要求评论区置顶蓝词',
        voucherName: '微信确认合作截图.png',
        voucherDataUrl: '',
        status: '已签收',
        rejectReason: '',
        carrier: '顺丰速运',
        trackingNo: 'SF1498201129',
        shippedAt: '2026-12-03',
        signedAt: '2026-12-04',
        sender: '李娅',
        createdAt: '2026-12-02 15:20',
        approvedBy: '廖露露',
        approvedAt: '2026-12-02 16:10'
      },
      {
        id: 'SY2026120902',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        collabId: 'col_dis_202',
        creatorRecordId: '',
        creatorName: '桃桃书桌日记',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_taotao',
        track: '校园/学生党',
        recipientName: '苏桃',
        recipientPhone: '13655719920',
        recipientAddress: '江苏省南京市仙林大学城文苑路9号',
        items: [
          { sku: '迪士尼草莓熊冬日围巾挂件（限定款）', spec: '草莓香氛·红围巾', qty: 1, merchantCode: 'DIS-LOTSO-01', unitPrice: 39.9 }
        ],
        totalAmount: 39.9,
        coopMode: '图文',
        feeCost: 0,
        otherCost: 0,
        note: '已按时发布高互动图文返链',
        voucherName: '',
        voucherDataUrl: '',
        status: '已签收',
        rejectReason: '',
        carrier: '圆通速递',
        trackingNo: 'YT7529103847',
        shippedAt: '2026-12-05',
        signedAt: '2026-12-07',
        sender: '李娅',
        createdAt: '2026-12-04 11:05',
        approvedBy: '自动免审',
        approvedAt: '2026-12-04 11:05'
      },
      {
        id: 'SY2026120903',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        collabId: 'col_dis_203',
        creatorRecordId: '',
        creatorName: '阿圆日常Vlog',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_ayuan',
        track: '时尚生活',
        recipientName: '陈阿圆',
        recipientPhone: '13922118802',
        recipientAddress: '广东省广州市天河区体育西路101号',
        items: [
          { sku: '迪士尼草莓熊冬日围巾挂件（限定款）', spec: '草莓香氛·红围巾', qty: 2, merchantCode: 'DIS-LOTSO-01', unitPrice: 39.9 }
        ],
        totalAmount: 79.8,
        coopMode: '短视频',
        feeCost: 0,
        otherCost: 0,
        note: '双挂件闺蜜同框拍摄',
        voucherName: '',
        voucherDataUrl: '',
        status: '已发货',
        rejectReason: '',
        carrier: '中通快递',
        trackingNo: '758823910482',
        shippedAt: '2026-12-08',
        signedAt: '',
        sender: '王钰冰',
        createdAt: '2026-12-07 14:30',
        approvedBy: '自动免审',
        approvedAt: '2026-12-07 14:30'
      },
      {
        id: 'SY2026121004',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        collabId: 'col_dis_204',
        creatorRecordId: '',
        creatorName: '绵绵拆礼物',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_mianmian',
        track: '泛好物分享',
        recipientName: '周绵绵',
        recipientPhone: '13711092831',
        recipientAddress: '湖南省长沙市岳麓区麓山南路299号',
        items: [
          { sku: '迪士尼草莓熊冬日围巾挂件（限定款）', spec: '草莓香氛·红围巾', qty: 1, merchantCode: 'DIS-LOTSO-01', unitPrice: 39.9 }
        ],
        totalAmount: 39.9,
        coopMode: '短视频',
        feeCost: 0,
        otherCost: 0,
        note: '地址已核对，待今天导给巨益ERP打单发货',
        voucherName: '地址确认记录.jpg',
        voucherDataUrl: '',
        status: '待发货',
        rejectReason: '',
        carrier: '',
        trackingNo: '',
        shippedAt: '',
        signedAt: '',
        sender: '李娅',
        createdAt: '2026-12-10 09:40',
        approvedBy: '自动免审',
        approvedAt: '2026-12-10 09:40'
      },
      {
        id: 'SY2026121005',
        projectId: 'proj_asap_dec',
        subProjectId: 'sub_asap_box1',
        collabId: 'col_asap_401',
        creatorRecordId: '',
        creatorName: '盲盒欧皇小K',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_xiaok',
        track: '娃圈/谷圈',
        recipientName: '张凯',
        recipientPhone: '13588421092',
        recipientAddress: '广东省深圳市南山区粤海街道科技南路18号',
        items: [
          { sku: 'ASAP 潮玩盲盒端盒（6只整盒装）', spec: '一代整端6只', qty: 1, merchantCode: 'ASAP-BOX-01', unitPrice: 354.0 }
        ],
        totalAmount: 354.0,
        coopMode: '短视频',
        feeCost: 300,
        otherCost: 0,
        note: '高客单整端盲盒 + 300元保底车马费，需主管审批后安排出库',
        voucherName: '达人报价与排期确认.png',
        voucherDataUrl: '',
        status: '待审核',
        rejectReason: '',
        carrier: '',
        trackingNo: '',
        shippedAt: '',
        signedAt: '',
        sender: '周湘',
        createdAt: '2026-12-10 10:15',
        approvedBy: '',
        approvedAt: ''
      },
      {
        id: 'SY2026121006',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_mickey',
        collabId: 'col_dis_302',
        creatorRecordId: '',
        creatorName: '云朵软装志',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_yunduo',
        track: '时尚生活',
        recipientName: '赵云朵',
        recipientPhone: '18611209944',
        recipientAddress: '四川省成都市武侯区天府三街88号',
        items: [
          { sku: '迪士尼米奇冬日毛绒抱枕（45cm）', spec: '经典米奇', qty: 1, merchantCode: 'DIS-MK-45', unitPrice: 79.0 },
          { sku: '迪士尼米妮冬日毛绒抱枕（45cm）', spec: '粉色米妮', qty: 1, merchantCode: 'DIS-MN-45', unitPrice: 79.0 }
        ],
        totalAmount: 158.0,
        coopMode: '图文',
        feeCost: 150,
        otherCost: 0,
        note: '客厅情侣双抱枕改造，含150元图文授权费',
        voucherName: '微信沟通截图.png',
        voucherDataUrl: '',
        status: '待审核',
        rejectReason: '',
        carrier: '',
        trackingNo: '',
        shippedAt: '',
        signedAt: '',
        sender: '周湘',
        createdAt: '2026-12-10 10:42',
        approvedBy: '',
        approvedAt: ''
      },
      {
        id: 'SY2026121007',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_lotso',
        collabId: 'col_dis_205',
        creatorRecordId: '',
        creatorName: '栗子甜妹穿搭',
        profileUrl: 'https://www.douyin.com/user/MS4wLjABAAAA_lizi',
        track: '颜值赛道',
        recipientName: '',
        recipientPhone: '',
        recipientAddress: '',
        items: [
          { sku: '迪士尼草莓熊冬日围巾挂件（限定款）', spec: '草莓香氛·红围巾', qty: 1, merchantCode: 'DIS-LOTSO-01', unitPrice: 39.9 }
        ],
        totalAmount: 39.9,
        coopMode: '图文',
        feeCost: 0,
        otherCost: 0,
        note: '等达人发收件地址后提交',
        voucherName: '',
        voucherDataUrl: '',
        status: '草稿',
        rejectReason: '',
        carrier: '',
        trackingNo: '',
        shippedAt: '',
        signedAt: '',
        sender: '王钰冰',
        createdAt: '2026-12-10 11:08',
        approvedBy: '',
        approvedAt: ''
      }
    ];
  }

  function defaultRefundSamples() {
    return [
      {
        id: 'TY2026120801',
        sampleOrderId: 'SY2026120901',
        projectId: 'proj_asap_dec',
        subProjectId: 'sub_asap_box1',
        creatorName: '潮玩改娃研究所',
        itemsText: 'ASAP 潮玩盲盒端盒（6只整盒装） ×1',
        reason: '达人临时档期冲突取消合作，协商原样寄回',
        status: '退样中',
        carrier: '顺丰速运',
        trackingNo: 'SF1499002817',
        sender: '洪樱瑞',
        createdAt: '2026-12-08',
        receivedAt: ''
      },
      {
        id: 'TY2026121002',
        sampleOrderId: 'SY2026121006',
        projectId: 'proj_disney_dec',
        subProjectId: 'sub_dis_mickey',
        creatorName: '木木的治愈小窝',
        itemsText: '迪士尼米奇冬日毛绒抱枕（展示样） ×1',
        reason: '高客单寄拍样品，拍摄完成后需寄回仓库复用',
        status: '待退样',
        carrier: '',
        trackingNo: '',
        sender: '王钰冰',
        createdAt: '2026-12-10',
        receivedAt: ''
      }
    ];
  }

  const DEFAULT_CREATOR_BY_MAP = {
    'SY2026120901': '廖露露',
    'SY2026120902': '李娅',
    'SY2026120903': '王钰冰',
    'SY2026121004': '廖露露',
    'SY2026121005': '周湘',
    'SY2026121006': '廖露露',
    'SY2026121007': '王钰冰'
  };
  const DEFAULT_BARCODE_MAP = {
    'SY2026120901': '6977653621576 6977653621903',
    'SY2026120902': '6977653621576',
    'SY2026120903': '6977653621576',
    'SY2026121004': '6977653621576',
    'SY2026121005': '6975812049182',
    'SY2026121006': '6977653622108 6977653622115',
    'SY2026121007': '6977653621576'
  };
  const DEFAULT_CAT_MAP = {
    'proj_disney_dec': 'miniso-毛绒',
    'proj_miniso_oct': 'miniso-美妆',
    'proj_asap_dec': 'ASAP-盲盒'
  };
  function makeMockBarcode(sku) {
    let h = 6977653000000;
    const s = String(sku || 'mns');
    for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i) * (i + 7) * 919) % 6979999999999;
    return String(6977000000000 + Math.abs(h % 999999999));
  }

  let sampleOrders = loadJson(KEY_SAMPLE_ORDERS, null);
  if (!Array.isArray(sampleOrders)) {
    sampleOrders = defaultSampleOrders();
  }
  const DEFAULT_APPROVER_BY_ORDER = {
    SY2026121005: '廖露露',
    SY2026121006: '廖露露',
    SY2026121007: '李娅'
  };
  sampleOrders = sampleOrders.map(o => {
    const status = o.status === '草稿' ? '待审核' : o.status;
    const createdBy = o.createdBy || DEFAULT_CREATOR_BY_MAP[o.id] || o.sender || '廖露露';
    const approver = o.approver || DEFAULT_APPROVER_BY_ORDER[o.id] || (o.approvedBy && o.approvedBy !== '自动免审' ? o.approvedBy : '廖露露');
    let history = Array.isArray(o.approvalHistory) && o.approvalHistory.length ? o.approvalHistory : null;
    if (!history) {
      history = [{ time: o.createdAt || nowStamp(), actor: createdBy, action: '发起申样', note: `指定审批人：${approver}` }];
      if (status === '已驳回') {
        history.push({ time: o.approvedAt || nowStamp(), actor: o.approvedBy || approver, action: '审批驳回', note: o.rejectReason || '不符合申样标准' });
      } else if (status === '已撤回') {
        history.push({ time: o.approvedAt || nowStamp(), actor: createdBy, action: '撤回申请', note: '发起人主动撤回' });
      } else if (['待发货', '已发货', '已签收'].includes(status)) {
        history.push({ time: o.approvedAt || o.createdAt || nowStamp(), actor: o.approvedBy || approver, action: o.approvedBy === '自动免审' ? '免审通过' : '审批通过', note: '已流转至【样品管理 · 待发货】' });
      }
    }
    return {
      ...o,
      status,
      approver: o.id === 'SY2026121007' && status === '待审核' && (!o.approver || o.approver === '廖露露') ? '李娅' : approver,
      creatorUid: o.creatorUid || DEFAULT_UID_MAP[o.creatorName] || makePseudoUid(o.creatorName),
      createdBy,
      contentType: o.contentType || (o.coopMode === '图文' ? '种草-图文' : (o.coopMode === '直播' ? '带货-直播' : '种草-视频')),
      category: o.category || DEFAULT_CAT_MAP[o.projectId] || 'miniso-毛绒',
      barcode69: o.barcode69 || DEFAULT_BARCODE_MAP[o.id] || makeMockBarcode((o.items || [])[0]?.sku),
      logisticsNode: o.logisticsNode || (o.signedAt ? `已签收 (${o.signedAt.slice(5)})` : (o.trackingNo ? '运输中 · 物流接口自动同步' : '')),
      feedbackText: o.feedbackText !== undefined ? o.feedbackText : (o.status === '已签收' ? '样品包装完好，毛绒质感好评，已安排本周拍摄' : ''),
      feedbackImages: Array.isArray(o.feedbackImages) ? o.feedbackImages : [],
      approvalHistory: history
    };
  });
  saveJson(KEY_SAMPLE_ORDERS, sampleOrders);

  let refundSamples = loadJson(KEY_REFUND_SAMPLES, null);
  if (!Array.isArray(refundSamples)) {
    refundSamples = defaultRefundSamples();
    saveJson(KEY_REFUND_SAMPLES, refundSamples);
  }

  function getSampleOrderLinkedCollab(order) {
    if (!order) return null;
    const all = getAllCollabs();
    if (order.collabId) return all.find(c => c.id === order.collabId) || null;
    if (!order.subProjectId) return null;
    return all.find(c => c.subProjectId === order.subProjectId &&
      (order.creatorRecordId && c.creatorRecordId ? order.creatorRecordId === c.creatorRecordId : norm(c.creatorName) === norm(order.creatorName))) || null;
  }

  function syncSampleOrderToCollab(order) {
    if (!order) return;
    const sub = getSubProjectById(order.subProjectId);
    const proj = getProjectById(order.projectId);
    const skuSummary = (order.items || []).map(it => `${it.sku}${it.qty > 1 ? '×' + it.qty : ''}`).join(' + ') || '样品包裹';
    const totalQty = (order.items || []).reduce((s, it) => s + (num(it.qty) || 1), 0) || 1;
    const recInfo = [order.recipientName, order.recipientPhone, order.recipientAddress].filter(Boolean).join(' · ');

    let row = order.collabId ? collabs.find(c => c.id === order.collabId) : null;
    if (!row && order.subProjectId && !order.independentSample) {
      row = collabs.find(c => c.subProjectId === order.subProjectId &&
        (order.creatorRecordId && c.creatorRecordId ? order.creatorRecordId === c.creatorRecordId : norm(c.creatorName) === norm(order.creatorName)));
    }
    if (!row) {
      row = {
        id: 'col_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
        projectId: order.projectId,
        subProjectId: order.subProjectId,
        creatorRecordId: order.creatorRecordId || '',
        creatorUid: order.creatorUid,
        creatorName: order.creatorName,
        profileUrl: order.profileUrl || '',
        track: order.track || '泛好物分享',
        brand: proj?.brand || '名创优品',
        category: order.category || `${proj?.brand || 'miniso'}-${sub?.monthPlan?.bizMode || '种草'}`,
        bizMode: order.contentType?.split('-')[0] || sub?.monthPlan?.bizMode || '种草',
        contentType: order.contentType || (order.coopMode === '图文' ? '种草-图文' : (order.coopMode === '直播' ? '带货-直播' : '种草-视频')),
        sender: order.sender || '李娅',
        sku: skuSummary,
        qty: totalQty,
        recipientName: order.recipientName || '',
        recipientPhone: order.recipientPhone || '',
        recipientAddress: order.recipientAddress || '',
        recipientInfo: recInfo,
        carrier: order.carrier || '',
        trackingNo: order.trackingNo || '',
        shippedAt: order.shippedAt || '',
        signedAt: order.signedAt || '',
        workUrl: '', publishedAt: '',
        likes: '0', comments: '0', shares: '0', collects: '0', totalInteractions: '0',
        linkStatus: 'pending', authorized: '否', scraped: '否',
        note: order.note || '',
        createdAt: `${todayIso()} ${nowStamp().slice(6)}`,
        updatedAt: nowStamp()
      };
      collabs.unshift(row);
    } else {
      row.sku = skuSummary;
      row.qty = totalQty;
      row.recipientName = order.recipientName || row.recipientName;
      row.recipientPhone = order.recipientPhone || row.recipientPhone;
      row.recipientAddress = order.recipientAddress || row.recipientAddress;
      row.recipientInfo = recInfo || row.recipientInfo;
      if (order.trackingNo) {
        row.trackingNo = order.trackingNo;
        row.carrier = order.carrier || detectCarrier(order.trackingNo);
        row.shippedAt = order.shippedAt || todayIso();
      }
      if (order.signedAt) row.signedAt = order.signedAt;
      row.updatedAt = nowStamp();
    }
    if (order.contentType?.includes('带货')) {
      row.goalSaleOwner ||= order.items[0]?.goalSaleOwner || order.sender;
      row.tradeSince ||= order.createdAt?.slice(0,10) || todayIso();
    }
    if (!row.workUrl && order.items[0]?.goalOwner) row.sender = order.items[0].goalOwner;
    if(order.items[0]?.goalId){
      const it=order.items[0];
      const product=window.GoalModel.get(it.goalMonth||window.GoalModel.current()).live.items.find(t=>window.GoalModel.matchId(t,it.goalId));
      if(!row.workUrl){
        row.goalId=it.goalId;row.goalDir=it.goalDir;row.sender=order.contentType?.includes('种草')?it.goalOwner||order.sender:row.goalSaleOwner||order.sender;
        row.productShortName=product?.name||it.sku;row.mallProductId=product?.mall||row.mallProductId||'';
        row.category=product?.cat||order.category;
      }
    }
    order.collabId = row.id;
    saveJson(KEY_COLLABS, collabs);
  }

  // 创建 1 批（1~N位达人）三步申样单
  function createSampleOrdersBatch(payload) {
    const targets = Array.isArray(payload.targets) ? payload.targets : [];
    const items = (Array.isArray(payload.items) ? payload.items : []).filter(it => String(it.sku || '').trim());
    const created = [];
    const problem = window.CrmCommerce.validate(items,targets.length,undefined,payload.contentType);
    if (problem) return [];
    const usedIds = new Set(sampleOrders.map(o => o.id));
    const prefix = 'SY' + todayIso().replace(/-/g, '');
    let serial = sampleOrders.length + 21;
    const batches = payload.splitItems ? items.map(item => [item]) : [items];
    for (const batch of batches) {
      const sender = batch[0]?.sender?.trim() || payload.sender?.trim() || getCurrentAccount().name;
      const approver = batch[0]?.approver?.trim() || payload.approver?.trim() || '廖露露';
      const totalAmount = Number(batch.reduce((s, it) => s + (num(it.qty) || 1) * (num(it.unitPrice) || 0), 0).toFixed(2));
      const feeCost = num(payload.feeCost);
      const otherCost = num(payload.otherCost);
      const isDraft = Boolean(payload.isDraft);
      const needApproval = !isDraft && (payload.approvalMode === 'approve' || (payload.approvalMode !== 'direct' && (feeCost > 0 || totalAmount >= 150)));
      const status = isDraft ? '草稿' : (needApproval ? '待审核' : '待发货');
      const nowStr = `${todayIso()} ${nowStamp().slice(6)}`;

      targets.forEach(t => {
        while (usedIds.has(prefix + serial)) serial++;
        const id = prefix + serial++;
        usedIds.add(id);
        const order = {
          id,
          projectId: payload.projectId,
          subProjectId: payload.subProjectId,
          loanDue: payload.loanDue || '',
          independentSample: Boolean(payload.splitItems),
          collabId: batch[0]?.goalId ? '' : t.collabId || '',
          creatorRecordId: t.creatorRecordId || '',
          creatorName: t.creatorName,
          creatorUid: t.creatorUid || DEFAULT_UID_MAP[t.creatorName] || makePseudoUid(t.creatorName),
          profileUrl: t.profileUrl || '',
          track: t.track || '泛好物分享',
          recipientName: t.recipientName || '',
          recipientPhone: t.recipientPhone || '',
          recipientAddress: t.recipientAddress || '',
          items: batch.map(it => ({
            stockId:it.stockId, warehouse:it.warehouse, goalId:it.goalId||'',
            goalSaleOwner:payload.contentType?.includes('带货')?it.goalSaleOwner||sender:'',goalMonth:it.goalMonth||'',goalOwner:it.goalOwner||'',goalDir:it.goalDir||'',goalDue:it.goalDue||'',goalType:payload.contentType||'',
            sku: String(it.sku).trim(),
            spec: String(it.spec || '默认规格').trim(),
            qty: Math.max(1, num(it.qty) || 1),
            merchantCode: String(it.merchantCode || '').trim(),
            unitPrice: num(it.unitPrice)
          })),
          totalAmount,
          coopMode: payload.coopMode || '短视频',
          contentType: payload.contentType || (payload.coopMode === '图文' ? '种草-图文' : (payload.coopMode === '直播' ? '带货-直播' : '种草-视频')),
          category: String(batch[0]?.category || payload.category || DEFAULT_CAT_MAP[payload.projectId] || 'miniso-毛绒').trim(),
          barcode69: String(batch[0]?.barcode69 || payload.barcode69 || makeMockBarcode(batch[0]?.sku)).trim(),
          feedbackText: '',
          feedbackImages: [],
          feeCost,
          otherCost,
          note: String(payload.note || '').trim(),
          voucherName: payload.voucherName || '',
          voucherDataUrl: payload.voucherDataUrl || '',
          status,
          rejectReason: '',
          carrier: '',
          trackingNo: '',
          shippedAt: '',
          signedAt: '',
          sender,
          senderId: resolvePerson(sender, batch[0]?.senderId || payload.senderId),
          approverId: needApproval ? resolvePerson(approver, batch[0]?.approverId || payload.approverId, true) : '',
          createdBy: payload.createdBy || getCurrentAccount().name || sender || '廖露露',
          approver: status === '待审核' ? String(approver).trim() : '自动免审',
          createdAt: nowStr,
          approvedBy: status === '待发货' ? '自动免审' : '',
          approvedAt: status === '待发货' ? nowStr : '',
          approvalHistory: status === '待审核'
            ? [{ time: nowStr, actor: payload.createdBy || getCurrentAccount().name || sender || '廖露露', action: '发起申样', note: `指定审批人：${String(approver).trim()}` }]
            : [
                { time: nowStr, actor: payload.createdBy || getCurrentAccount().name || sender || '廖露露', action: '发起申样', note: '选择免审直达待发货' },
                { time: nowStr, actor: '系统免审', action: '免审通过', note: '已流转至【样品管理 · 待发货】' }
              ]
        };
        sampleOrders.unshift(order);
        created.push(order);
      });

    }
    if (!saveJson(KEY_SAMPLE_ORDERS, sampleOrders)) {
      sampleOrders.splice(0, created.length);
      return [];
    }
    if (!payload.isDraft) {
      created.forEach(syncSampleOrderToCollab);
      saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    }
    emit('createSampleOrder');
    return created;
  }

  function approveSampleOrders(orderIds, approved = true, reason = '', actorOverride = '') {
    const ids = new Set(orderIds || []);
    const nowStr = `${todayIso()} ${nowStamp().slice(6)}`;
    const curAcc = getCurrentAccount();
    const actor = actorOverride || curAcc.name || '廖露露';
    let changed = 0;
    sampleOrders.forEach(o => {
      if (!ids.has(o.id) || o.status !== '待审核') return;
      o.status = approved ? '待发货' : '已驳回';
      o.rejectReason = approved ? '' : (reason || '不符合本次申样标准');
      o.approvedBy = actor;
      o.approvedAt = nowStr;
      if (!Array.isArray(o.approvalHistory)) o.approvalHistory = [];
      const isProxy = curAcc.role === 'admin' && o.approver && o.approver !== actor;
      o.approvalHistory.push({
        time: nowStr,
        actor,
        action: approved ? (isProxy ? '管理员代审通过' : '审批通过') : (isProxy ? '管理员代审驳回' : '审批驳回'),
        note: approved ? '已流转至【样品管理 · 待发货】' : o.rejectReason
      });
      if (approved) syncSampleOrderToCollab(o);
      changed++;
    });
    if (changed) {
      saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
      emit('approveSampleOrders');
    }
    return changed;
  }

  function withdrawSampleOrder(orderId) {
    const o = sampleOrders.find(x => x.id === orderId);
    if (!o || o.status !== '待审核') return false;
    const nowStr = `${todayIso()} ${nowStamp().slice(6)}`;
    o.status = '已撤回';
    o.approvedAt = nowStr;
    if (!Array.isArray(o.approvalHistory)) o.approvalHistory = [];
    o.approvalHistory.push({
      time: nowStr,
      actor: getCurrentAccount().name || o.createdBy || o.sender,
      action: '撤回申请',
      note: '发起人主动撤回审批，可修改后重新提交'
    });
    saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    emit('withdrawSampleOrder');
    return true;
  }

  function remindSampleOrderApprover(orderId) {
    const o = sampleOrders.find(x => x.id === orderId);
    if (!o || o.status !== '待审核') return null;
    const nowStr = `${todayIso()} ${nowStamp().slice(6)}`;
    o.remindedAt = nowStr;
    if (!Array.isArray(o.approvalHistory)) o.approvalHistory = [];
    o.approvalHistory.push({
      time: nowStr,
      actor: getCurrentAccount().name || o.createdBy || o.sender,
      action: '发送催办',
      note: `已向审批人「${o.approver || '廖露露'}」发送企微/系统催办提醒`
    });
    saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    emit('remindSampleOrder');
    return o;
  }

  function resubmitSampleOrder(orderId, approverOverride, approverId) {
    const o = sampleOrders.find(x => x.id === orderId);
    if (!o || !['已驳回', '已撤回', '草稿'].includes(o.status)) return false;
    const nowStr = `${todayIso()} ${nowStamp().slice(6)}`;
    if (window.CrmCommerce.validate(o.items,1,o.id)) return false;
    if (approverOverride) o.approver = String(approverOverride).trim();
    o.approverId = resolvePerson(o.approver, approverId || o.approverId, true);
    o.status = '待审核';
    o.rejectReason = '';
    if (!Array.isArray(o.approvalHistory)) o.approvalHistory = [];
    o.approvalHistory.push({
      time: nowStr,
      actor: getCurrentAccount().name || o.createdBy || o.sender,
      action: '重新提交',
      note: `重新提交至「${o.approver || '廖露露'}」审批`
    });
    saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    emit('resubmitSampleOrder');
    return true;
  }

  function submitDraftSampleOrder(orderId) {
    const o = sampleOrders.find(x => x.id === orderId);
    if (!o || !['草稿', '已驳回'].includes(o.status)) return false;
    if (window.CrmCommerce.validate(o.items,1,o.id)) return false;
    const needApproval = o.feeCost > 0 || o.totalAmount >= 150;
    o.status = needApproval ? '待审核' : '待发货';
    o.rejectReason = '';
    syncSampleOrderToCollab(o);
    saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    emit('submitSampleOrder');
    return o.status;
  }

  function fillSampleOrderTracking(orderId, trackingNo) {
    const o = sampleOrders.find(x => x.id === orderId);
    if (!o) return null;
    const code = String(trackingNo || '').trim();
    if (!['待发货','已发货','已签收'].includes(o.status) || !code) return null;
    if (!o.shippedAt) o.stockOutAt = new Date().toISOString();
    o.trackingNo = code;
    o.carrier = detectCarrier(code);
    if (!o.shippedAt) o.shippedAt = todayIso();
    if (!o.signedAt) o.status = '已发货';
    o.logisticsNode = o.signedAt ? `已签收 (${o.signedAt.slice(5)})` : '已揽收 · 物流接口自动同步中';
    syncSampleOrderToCollab(o);
    saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    emit('fillSampleTracking');
    return o;
  }

  // 模拟调用第三方物流接口（快递100/菜鸟）根据单号自动同步物流轨迹与签收状态
  function syncSampleOrderLogistics(orderId) {
    const o = sampleOrders.find(x => x.id === orderId);
    if (!o || !o.trackingNo) return null;
    if (!o.signedAt) {
      o.signedAt = todayIso();
      o.status = '已签收';
      o.logisticsNode = `已签收 (${o.signedAt.slice(5)} · 接口同步)`;
    } else {
      o.logisticsNode = `已签收 (${o.signedAt.slice(5)} · 接口已核验)`;
    }
    syncSampleOrderToCollab(o);
    saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    emit('syncSampleLogistics');
    return o;
  }

  function batchFillSampleOrderTracking(linesText) {
    const lines = String(linesText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let matched = 0;
    const unmatched = [];
    lines.forEach(line => {
      const tokens = line.split(/[\t,，|;\s]+/).filter(Boolean);
      if (tokens.length < 2) { unmatched.push(line); return; }
      const trackIdx = tokens.findIndex(t => /^[A-Za-z0-9-]{8,}$/.test(t) && !/^1[3-9]\d{9}$/.test(t) && !/^SY\d+$/i.test(t));
      const trackNo = trackIdx !== -1 ? tokens[trackIdx] : tokens[1];
      const keyToken = trackIdx === 0 ? tokens[1] : tokens[0];
      const target = sampleOrders.find(o =>
        norm(o.id) === norm(keyToken) || norm(o.creatorName) === norm(keyToken) || o.recipientPhone === keyToken
      );
      if (target && fillSampleOrderTracking(target.id, trackNo)) matched++;
      else unmatched.push(line);
    });
    return { matched, unmatched };
  }

  function toggleSampleOrderSigned(orderId) {
    const o = sampleOrders.find(x => x.id === orderId);
    if (!o || !o.trackingNo) return null;
    if (o.signedAt) {
      o.signedAt = '';
      o.status = '已发货';
    } else {
      o.signedAt = todayIso();
      o.status = '已签收';
    }
    syncSampleOrderToCollab(o);
    saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    emit('toggleSampleSigned');
    return o;
  }

  function createRefundSample(payload) {
    const r = {
      id: `TY${todayIso().replace(/-/g, '')}${Date.now().toString().slice(-7)}`,
      sampleOrderId: payload.sampleOrderId || '',
      projectId: payload.projectId || '',
      subProjectId: payload.subProjectId || '',
      creatorName: String(payload.creatorName || '').trim() || '未填达人',
      itemsText: String(payload.itemsText || '').trim() || '样品退回',
      reason: String(payload.reason || '').trim() || '协商退样',
      note: String(payload.note || '').trim(),
      status: payload.trackingNo ? '退样中' : '待退样',
      carrier: payload.trackingNo ? detectCarrier(payload.trackingNo) : '',
      trackingNo: String(payload.trackingNo || '').trim(),
      sender: payload.sender || '李娅',
      createdAt: todayIso(),
      receivedAt: ''
    };
    refundSamples.unshift(r);
    saveJson(KEY_REFUND_SAMPLES, refundSamples);
    emit('createRefundSample');
    return r;
  }

  function updateSampleOrder(orderId, patch) {
    const o = sampleOrders.find(x => x.id === orderId);
    if (!o) return null;
    if (patch.sku !== undefined && o.items?.length) {
      const first = o.items[0];
      if (patch.sku !== first.sku || patch.spec !== first.spec || (o.shippedAt && +patch.qty !== +first.qty)) return null;
      if (['待审核','待发货'].includes(o.status) && window.CrmCommerce.validate([{...first,qty:patch.qty},...o.items.slice(1)],1,o.id,patch.contentType||o.contentType)) return null;
    }
    if (patch.creatorName !== undefined) o.creatorName = String(patch.creatorName).trim() || o.creatorName;
    if (patch.creatorUid !== undefined) o.creatorUid = String(patch.creatorUid).trim();
    if (patch.recipientName !== undefined) o.recipientName = String(patch.recipientName).trim();
    if (patch.recipientPhone !== undefined) o.recipientPhone = String(patch.recipientPhone).trim();
    if (patch.recipientAddress !== undefined) o.recipientAddress = String(patch.recipientAddress).trim();
    if (patch.sender !== undefined) {
      o.sender = String(patch.sender).trim() || o.sender;
      o.senderId = resolvePerson(o.sender, patch.senderId || o.senderId);
    }
    if (patch.note !== undefined) o.note = String(patch.note).trim();
    if (patch.contentType !== undefined) o.contentType = String(patch.contentType).trim();
    if (patch.category !== undefined) o.category = String(patch.category).trim();
    if (patch.barcode69 !== undefined) o.barcode69 = String(patch.barcode69).trim();
    if (patch.feedbackText !== undefined) o.feedbackText = String(patch.feedbackText).trim();
    if (Array.isArray(patch.feedbackImages)) o.feedbackImages = patch.feedbackImages.slice(0, 6);
    if (patch.sku !== undefined && Array.isArray(o.items) && o.items.length) {
      o.items[0].sku = String(patch.sku).trim() || o.items[0].sku;
      if (patch.spec !== undefined) o.items[0].spec = String(patch.spec).trim();
      if (patch.qty !== undefined) o.items[0].qty = Math.max(1, num(patch.qty) || 1);
      o.totalAmount = Number(o.items.reduce((s, it) => s + (num(it.qty) || 1) * (num(it.unitPrice) || 0), 0).toFixed(2));
    }

    if (o.status !== '草稿' && Object.keys(patch).some(k => k !== 'note')) syncSampleOrderToCollab(o);
    saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    emit('updateSampleOrder');
    return o;
  }

  function deleteSampleOrder(orderId) {
    const idx = sampleOrders.findIndex(x => x.id === orderId);
    if (idx === -1 || sampleOrders[idx].shippedAt) return false;
    sampleOrders.splice(idx, 1);
    saveJson(KEY_SAMPLE_ORDERS, sampleOrders);
    emit('deleteSampleOrder');
    return true;
  }

  function updateRefundSampleTracking(refundId, trackingNo) {
    const r = refundSamples.find(x => x.id === refundId);
    if (!r) return null;
    r.trackingNo = String(trackingNo || '').trim();
    r.carrier = r.trackingNo ? detectCarrier(r.trackingNo) : '';
    r.status = r.trackingNo ? '退样中' : '待退样';
    saveJson(KEY_REFUND_SAMPLES, refundSamples);
    emit('updateRefundSample');
    return r;
  }

  function confirmRefundSampleReceived(refundId) {
    const r = refundSamples.find(x => x.id === refundId);
    if (!r) return false;
    r.status = '已退样';
    r.receivedAt = todayIso();
    saveJson(KEY_REFUND_SAMPLES, refundSamples);
    emit('updateRefundSample');
    return true;
  }

  function confirmRefundSamplesBatch(ids) {
    const idSet = new Set(ids || []);
    let count = 0;
    refundSamples.forEach(r => {
      if (idSet.has(r.id) && r.status !== '已退样' && r.status !== '已取消') {
        r.status = '已退样';
        r.receivedAt = todayIso();
        count++;
      }
    });
    if (count) {
      saveJson(KEY_REFUND_SAMPLES, refundSamples);
      emit('updateRefundSample');
    }
    return count;
  }

  function syncRefundSampleLogistics(refundId) {
    const r = refundSamples.find(x => x.id === refundId);
    if (!r || !r.trackingNo) return null;
    if (r.status === '退样中') {
      r.status = '已退样';
      r.receivedAt = todayIso();
      r.logisticsNode = `${todayIso().slice(5)} 仓库已签收，待验收（第三方物流自动同步）`;
    } else if (r.status === '已退样') {
      r.logisticsNode = `${(r.receivedAt || todayIso()).slice(5)} 仓库已签收，待验收（第三方物流已核验）`;
    }
    saveJson(KEY_REFUND_SAMPLES, refundSamples);
    emit('updateRefundSample');
    return r;
  }

  function updateRefundSample(refundId, patch) {
    const r = refundSamples.find(x => x.id === refundId);
    if (!r) return null;
    if (patch.creatorName !== undefined) r.creatorName = String(patch.creatorName).trim() || r.creatorName;
    if (patch.itemsText !== undefined) r.itemsText = String(patch.itemsText).trim() || r.itemsText;
    if (patch.sampleOrderId !== undefined) r.sampleOrderId = String(patch.sampleOrderId).trim();
    if (patch.sender !== undefined) r.sender = String(patch.sender).trim() || r.sender;
    if (patch.reason !== undefined) r.reason = String(patch.reason).trim();
    if (patch.note !== undefined) r.note = String(patch.note).trim();
    if (patch.trackingNo !== undefined) {
      r.trackingNo = String(patch.trackingNo).trim();
      r.carrier = r.trackingNo ? detectCarrier(r.trackingNo) : '';
    }
    if (patch.status && ['待退样', '退样中', '已退样', '已取消'].includes(patch.status)) {
      r.status = patch.status;
      if (r.status === '已退样' && !r.receivedAt) r.receivedAt = todayIso();
      if (r.status !== '已退样') r.receivedAt = '';
    }
    saveJson(KEY_REFUND_SAMPLES, refundSamples);
    emit('updateRefundSample');
    return r;
  }

  function deleteRefundSample(refundId) {
    const idx = refundSamples.findIndex(x => x.id === refundId);
    if (idx === -1) return false;
    refundSamples.splice(idx, 1);
    saveJson(KEY_REFUND_SAMPLES, refundSamples);
    emit('deleteRefundSample');
    return true;
  }

  // ==================== 达人库私域资产扩展（建联状态 / 抖音号 / UID / 手机号 / 收货地址 / 跟进记录） ====================

  function makeDouyinNo(name, idx) {
    let h = 3004400000;
    const s = String(name || 'dy') + String(idx || 0);
    for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i) * (i + 13) * 1997) % 8999999999;
    return String(1000000000 + Math.abs(h % 8999999999));
  }
  function makeMockPhone(name, idx) {
    const heads = ['138', '139', '136', '137', '158', '186', '135', '159'];
    let h = 10000000;
    const s = String(name || 'p') + String(idx || 0);
    for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) % 89999999;
    return heads[Math.abs(h) % heads.length] + String(10000000 + Math.abs(h % 89999999));
  }

  function getCreatorPoolList() {
    const raw = (window.__crmBridge?.getRecords?.() || window.__crmBridge?.getCreators?.() || []);
    const allCollabs = getAllCollabs();
    const defaultAddrs = [
      '浙江省杭州市滨江区网商路699号',
      '江苏省南京市仙林大学城文苑路9号',
      '广东省广州市天河区体育西路101号',
      '湖南省长沙市岳麓区麓山南路299号',
      '广东省深圳市南山区粤海街道科技南路18号',
      '四川省成都市武侯区天府三街88号',
      '上海市徐汇区漕河泾开发区88号',
      '北京市朝阳区三里屯SOHO 3号楼'
    ];
    const defaultStatuses = ['已建联', '已建联', '建联中', '未建联', '已建联', '建联中', '已建联', '暂不合作'];
    const defaultNotes = [
      '已发圣诞款产品手卡，达人确认本周五前出初稿',
      '达人反馈对毛绒挂件很感兴趣，已加微信待确认收货地址',
      '首轮私信已读未回，计划明早二次触达',
      '历史返链互动率高，已纳入圣诞核心复投池',
      '达人要求带150元车马费，已同步给主管评估'
    ];

    const profiles = new Map();
    for (const record of raw) {
      const key = record.poolOnly ? record.id : window.CreatorManagement.key(record.name);
      if (!profiles.has(key)) profiles.set(key, []);
      profiles.get(key).push(record);
    }
    const summaries = new Map([...profiles].map(([key,records]) =>
      [key, window.CreatorManagement.summarize(records, todayIso()).summary]));
    return raw.map((r, idx) => {
      const id = String(r.id || `cr_${idx}`);
      const name = r.creatorName || r.name || '未命名达人';
      const meta = creatorMetaMap[id] || {};
      const matchedCollab = allCollabs.find(c => c.creatorRecordId === id)
        || (!r.poolOnly && allCollabs.find(c => !c.creatorRecordId && norm(c.creatorName) === norm(name)));
      const parsedAddr = parseWechatAddress(r.recipientInfo || '');
      const phone = meta.phone !== undefined ? meta.phone : (r.phone || matchedCollab?.recipientPhone || parsedAddr.phone || makeMockPhone(name, idx));
      const rawAddr = r.address || matchedCollab?.recipientAddress || parsedAddr.address || '';
      const cleanAddr = (rawAddr && !rawAddr.includes('已归档')) ? rawAddr : defaultAddrs[idx % defaultAddrs.length];
      const address = (meta.address !== undefined && !String(meta.address).includes('已归档')) ? meta.address : cleanAddr;
      const douyinNo = meta.douyinNo ?? (r.douyinNo || makeDouyinNo(name, idx));
      const linkedUid = matchedCollab?.creatorRecordId === id && matchedCollab.creatorUid;
      const uid = String(meta.uid || r.uid || linkedUid || DEFAULT_UID_MAP[name] || makePseudoUid(name)).trim();
      const contactStatus = meta.contactStatus || defaultStatuses[idx % defaultStatuses.length];
      const followups = Array.isArray(meta.followups) ? meta.followups : (
        contactStatus === '未建联' ? [] : [{
          id: `fu_seed_${id}`,
          time: `${todayIso().slice(5)} ${String(10 + (idx % 8)).padStart(2, '0')}:${String(12 + (idx * 7) % 45).padStart(2, '0')}`,
          owner: r.sender || '李娅',
          type: contactStatus === '已建联' ? '确认建联' : '微信跟进',
          content: defaultNotes[idx % defaultNotes.length]
        }]
      );
      const inter = totalOf(r);
      const tags = Array.isArray(meta.tags) ? meta.tags : (r.mark?.tags || []);
      const summary = summaries.get(r.poolOnly ? id : window.CreatorManagement.key(name)) || '';

      return {
        id,
        createdAt: r.createdAt || r.date || '',
        creatorName: name,
        douyinNo,
        uid,
        profileUrl: meta.profileUrl !== undefined ? meta.profileUrl : (r.profileUrl || `https://www.douyin.com/user/MS4wLjABAAAA_${idx + 101}`),
        sender: meta.sender !== undefined ? meta.sender : (r.sender || '李娅'),
        tags,
        note: r.mark?.note || '',
        group: r.mark?.group || '',
        summary,
        track: r.track || tags[0] || '泛好物分享',
        phone,
        address,
        addressParts: meta.addressParts || r.addressParts || null,
        recipientName: meta.recipientName || r.recipientName || matchedCollab?.recipientName || name,
        contactStatus,
        followups,
        latestFollowup: followups[0] || null,
        totalInteractions: inter,
        aiAnalysis: (meta.aiAnalysis && meta.aiAnalysis.fit) ? meta.aiAnalysis : {
          avgInter: inter || 0,
          maxInter: Math.round((inter || 0) * 1.4),
          fit: inter >= 200 ? '主打IP毛绒 / 礼赠挂件' : '轻周边 / 桌面治愈好物',
          advice: inter >= 200 ? '优先复投，附同赛道爆文参考' : '小成本置换测款，关注完播率',
          updatedAt: r.aiUpdatedAt || '12-09'
        },
        rawRecord: r
      };
    });
  }

  function ensureCreatorMeta(id) {
    if (!creatorMetaMap[id]) {
      const item = getCreatorPoolList().find(x => x.id === id);
      creatorMetaMap[id] = item ? {
        douyinNo: item.douyinNo,
        uid: item.uid,
        phone: item.phone,
        address: item.address,
        contactStatus: item.contactStatus,
        followups: [...item.followups],
        tags: [...item.tags],
        sender: item.sender,
        profileUrl: item.profileUrl
      } : { followups: [], tags: ['泛好物分享'], contactStatus: '未建联' };
    }
    return creatorMetaMap[id];
  }

  function confirmCreatorContact(id, owner = '李娅') {
    const meta = ensureCreatorMeta(id);
    meta.contactStatus = '已建联';
    meta.followups.unshift({
      id: 'fu_' + Date.now().toString(36),
      time: nowStamp(),
      owner: owner || meta.sender || '李娅',
      type: '确认建联',
      content: '已与达人确认建联并核对合作意向，可推进寄样合作'
    });
    saveJson(KEY_CREATOR_CRM_META, creatorMetaMap);
    emit('confirmCreatorContact');
    return meta;
  }

  function addCreatorFollowup(id, payload) {
    const meta = ensureCreatorMeta(id);
    const content = String(payload.content || '').trim();
    if (!content) return null;
    if (payload.contactStatus) meta.contactStatus = payload.contactStatus;
    const entry = {
      id: 'fu_' + Date.now().toString(36),
      time: nowStamp(),
      owner: String(payload.owner || meta.sender || '李娅').trim(),
      type: String(payload.type || '微信跟进').trim(),
      content
    };
    meta.followups.unshift(entry);
    saveJson(KEY_CREATOR_CRM_META, creatorMetaMap);
    emit('addCreatorFollowup');
    return entry;
  }

  function parseMarkTags(value) {
    if (Array.isArray(value)) return [...new Set(value.map(t=>t.trim()).filter(Boolean))];
    return [...new Set(String(value || '').split(/[,，、\s]+/).filter(Boolean))];
  }

  function updateCreatorMark(id, field, value) {
    if (!['tags', 'note', 'group'].includes(field)) return false;
    const list = bridge().getCreators().slice();
    const index = list.findIndex(r => String(r.id) === String(id));
    if (index < 0) return false;
    const record = list[index];
    const next = field === 'tags' ? parseMarkTags(value) : value.trim();
    list[index] = { ...record, mark: { tags: [], note: '', group: '', ...record.mark, [field]: next } };
    if (!bridge().updateCreators(list)) return false;
    if (field === 'tags' && creatorMetaMap[id]) {
      creatorMetaMap[id].tags = next;
      saveJson(KEY_CREATOR_CRM_META, creatorMetaMap);
    }
    emit('updateCreatorMark');
    return true;
  }

  function upsertCreatorPoolRecord(id, payload) {
    const b = window.__crmBridge;
    const list = (b?.getRecords?.() || b?.getCreators?.() || []).slice();
    const uid = String(payload.uid || '').trim();
    // Reject a stale match instead of creating a second profile or overwriting another UID.
    const pool = getCreatorPoolList();
    if (!uid || (!pool.some(r => r.id === id && r.uid === uid) && pool.some(r => r.uid === uid))) return null;
    const tags = parseMarkTags(payload.tags);
    const targetId = id || ('cr_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5));
    const idx = list.findIndex(r => String(r.id) === String(targetId));

    if (id && idx < 0) return null;
    const basePatch = {
      uid,
      phone: payload.phone || '',
      address: payload.address || '',
      addressParts: payload.addressParts || null,
      recipientName: payload.recipient || list[idx]?.recipientName || '',
      creatorName: String(payload.creatorName || '').trim() || '未命名达人',
      name: String(payload.creatorName || '').trim() || '未命名达人',
      profileUrl: String(payload.profileUrl || '').trim(),
      sender: String(payload.sender || '李娅').trim(),
      track: list[idx]?.track || payload.track || '泛好物分享',
      mark: {
        tags,
        note: payload.note ?? list[idx]?.mark?.note ?? '',
        group: payload.group ?? list[idx]?.mark?.group ?? ''
      },
      recipientInfo: [payload.creatorName, payload.phone, payload.address].filter(Boolean).join(' ')
    };
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...basePatch };
    } else {
      list.push({
        id: targetId,
        poolOnly: true,
        createdAt: `${todayIso()} ${nowStamp().slice(6)}`,
        ...basePatch,
        date: todayIso(),
        totalInteractions: '0',
        likes: '0', comments: '0', shares: '0', collects: '0',
        authorized: '否', scraped: '否'
      });
    }
    const previous = b?.getCreators?.();
    const previousMeta = creatorMetaMap[targetId];
    if (!b?.updateCreators?.(list)) return null;

    const meta = idx < 0 ? (creatorMetaMap[targetId] = {followups: []}) : (creatorMetaMap[targetId] = {...ensureCreatorMeta(targetId)});
    meta.douyinNo = String(payload.douyinNo || '').trim();
    meta.uid = uid;
    meta.recipientName = basePatch.recipientName;
    meta.phone = String(payload.phone || '').trim();
    meta.address = String(payload.address || '').trim();
    meta.addressParts = payload.addressParts || null;
    meta.sender = basePatch.sender;
    meta.profileUrl = basePatch.profileUrl;
    if (payload.contactStatus) meta.contactStatus = payload.contactStatus;
    meta.tags = tags;
    if (!saveJson(KEY_CREATOR_CRM_META, creatorMetaMap)) {
      if (previousMeta) creatorMetaMap[targetId] = previousMeta;
      else delete creatorMetaMap[targetId];
      b.updateCreators(previous);
      return null;
    }
    emit('upsertCreatorPoolRecord');
    return targetId;
  }

  function deleteCreatorPoolRecord(id) {
    const b = window.__crmBridge;
    const list = (b?.getRecords?.() || b?.getCreators?.() || []).slice();
    const next = list.filter(r => String(r.id) !== String(id));
    if (next.length === list.length) return false;
    b?.updateCreators?.(next);
    delete creatorMetaMap[id];
    saveJson(KEY_CREATOR_CRM_META, creatorMetaMap);
    emit('deleteCreatorPoolRecord');
    return true;
  }

  window.CRMStore = {
    todayIso,
    addDays,
    daysBetween,
    detectCarrier,
    parseWechatAddress,
    deriveRowStatus,
    backlinkState,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    // 三级项目与合作规划
    getProjects: () => projects,
    getProjectById,
    getProjectStats,
    getSubProjects: () => subProjects,
    getSubProjectById,
    getSubProjectsByProject,
    getSubProjectStats,
    createProject,
    createSubProject,
    updateSubProjectPlan,
    getSopTemplates,
    ensureSubSopPlan,
    applySubSopTemplate,
    updateSubLaunchDate,
    saveCustomSopTemplate,
    upsertSubGanttStage,
    deleteSubGanttStage,
    getSubDailyBrief,
    updateSubInfoCollection,
    updateSubDeliverable,
    addSubDailyTask,
    toggleSubDailyTask,
    deleteSubDailyTask,
    // 样品管理（样品订单 / 样品审批 / 退样记录）
    getDemoAccounts,
    getCurrentAccount,
    setCurrentAccount,
    getSampleOrders: () => sampleOrders,
    getSampleOrderLinkedCollab,
    createSampleOrdersBatch,
    approveSampleOrders,
    withdrawSampleOrder,
    remindSampleOrderApprover,
    resubmitSampleOrder,
    submitDraftSampleOrder,
    fillSampleOrderTracking,
    syncSampleOrderLogistics,
    batchFillSampleOrderTracking,
    toggleSampleOrderSigned,
    updateSampleOrder,
    deleteSampleOrder,
    assignedTo,
    getApprovers: () => getDemoAccounts().filter(a => a.role === 'approver').map(a => ({
      name: a.name, role: APPROVER_LIST.find(r => r.name === a.name)?.role || a.roleLabel
    })),
    getRefundSamples: () => refundSamples,
    createRefundSample,
    updateRefundSampleTracking,
    confirmRefundSampleReceived,
    confirmRefundSamplesBatch,
    syncRefundSampleLogistics,
    updateRefundSample,
    deleteRefundSample,
    getSampleRequests: () => sampleRequests,
    getSampleRequestUsage,
    createSampleRequest,
    updateSampleRequestStatus,
    // 寄样发货 & 返链管理统一数据行
    getAllCollabs,
    getCollabsByProject,
    getCollabsBySubProject,
    checkCreatorRisk,
    checkAddressDuplicate,
    addLibraryCreatorsToSubProject,
    quickAddNewCreatorsToSubProject,
    updateRowAddressAndSku,
    fillRowTracking,
    batchFillTracking,
    toggleRowSigned,
    fillRowBacklink,
    refreshBacklinkMetrics,
    toggleRowFlag,
    updateRowSenderOrNote,
    createBacklinkRecord,
    removeCollabRow,
    // 达人档案 & 策略素材
    getCreatorPoolList,
    updateCreatorMark,
    confirmCreatorContact,
    addCreatorFollowup,
    upsertCreatorPoolRecord,
    deleteCreatorPoolRecord,
    getCreatorFullProfile,
    markCreatorScraped,
    getStrategies: () => strategies,
    addStrategyElement
  };
})();
