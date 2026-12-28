/* 商品评价、视频评论共用的样本口径。输入记录保持原样，方便追溯和重新分析。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.OpsFeedback = factory();
})(globalThis, function () {
  'use strict';

  const limits = { repeat: 3, frequent: 5, share: 0.1, small: 20 };
  function level(count, total) {
    if (!count) return '';
    if (count >= limits.frequent && count >= limits.share * total) return '高频反馈';
    return count >= limits.repeat ? '重复反馈' : '个别反馈';
  }

  function exclusion(text, compact) {
    if (!compact || /^(?:哈+|呵+|嘿+|嘻+|哈哈哈笑死|笑死我了|啊+|hhh+|lol|666+|笑哭|捂脸)$/i.test(compact)) return '无实质内容';
    if (/^(?:路过|打卡|路过打卡|签到|前排|沙发|来了|互赞|互关|占楼|第一|围观|顶顶?)[啦了呀]*$/.test(compact)) return '无关互动';
    if (/^(?:(?:系统|平台|自动|默认|评价)(?:自动|默认|给出|给予|生成|填写|的)*好评|系统默认评价|(?:此|该)?(?:用户|买家)(?:未|没有)(?:及时)?(?:填写|给出|作出|做出|进行|留下)?(?:任何)?评价(?:内容|默认好评|系统默认好评)?|好评模板)$/.test(compact)) return '默认评价';
    if (/(?:加[我个]?(?:微信|vx|v信|薇信|微[信芯])|私信我(?:领|赚|返)|点击头像|点我主页|关注我领|刷单|招代理|扫码领|兼职日结|日赚\d+|免费领券|加群领|联系(?:微信|qq)|返现请加)/i.test(compact) || /^https?:\/\/\S+$/i.test(text)) return '广告引流';
    return '';
  }

  function screen(rows, scope) {
    const kept = [], excluded = [], seen = new Set();
    for (const row of rows) {
      const text = row.text.trim();
      const compact = text.normalize('NFKC').toLowerCase().replace(/\[[^\]]{1,8}\]/gu, '').replace(/[^\p{L}\p{N}]/gu, '');
      let why = exclusion(text, compact);
      // 同一个作品或规格内，有作者信息时去重。匿名短评可能来自不同的买家。
      const author = String(row.userId || row.user || '').trim();
      const identity = author && !/^(匿名.*|用户|买家|匿名用户|anonymous)$/i.test(author);
      const keys = [];
      if (row.id) keys.push(JSON.stringify([scope,'id',row.id]));
      if (identity) keys.push(JSON.stringify([scope, row.sku, 'user', author, compact]));
      if (!why && keys.some(k => seen.has(k))) why = '重复内容';
      if (why) excluded.push({ ...row, excludedReason: why });
      else {
        kept.push(row);
        keys.forEach(k => seen.add(k));
      }
    }
    return { kept, excluded };
  }

  function risk(text) {
    const clean = text.replace(/(?:没有|没|不会|并未|未发现|无|避免)(?:出现|发生|发现|任何)?(?:起火|冒烟|漏电|触电|爆炸|烫伤|割伤|安全隐患|严重质量问题|断裂)/g, '');
    return /起火|自燃|冒烟|漏电|触电|燃烧起来|发生爆炸|电池爆炸|烫伤|割伤|划伤(?:手|人|皮肤)|误吞|窒息|中毒|严重过敏|安全隐患|严重质量问题|一用就断裂|caught fire|electric shock/i.test(clean);
  }

  return { screen, risk, level, limits };
});
