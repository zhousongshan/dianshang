/* 商品卡单品与批量共用预检。只使用商品资料和已确认的图片特征。 */
(function(root,factory) {
  if (typeof module==='object' && module.exports) {
    module.exports = factory(require('./ops-hub-store.js'),require('./ops-titles.js'));
  } else root.OpsTitleBatch = factory(root.OpsHubStore,root.OpsTitles);
})(globalThis,function(Store,Titles) {
  'use strict';

  const fields = {
    productName:['商品名称',/^(?:商品名|产品名(?:称)?|品名|(?:product)?name)$/i],
    imageLinks:['商品图片链接',/^(?:(?:商品)?(?:图片|主图|图)(?:地址|链接|url)?|image(?:links?|urls?)?|photourl)$/i],
    sellingPoints:['商品简介',/简介|卖点|描述|核心信息|selling|description/i],
    productUrl:['商品链接',/^(?:(?:商品|产品)(?:地址|网址|url)|产品链接|(?:product|item)?url|link)$/i],
    oldTitle:['原标题',/^(?:当前标题|原商品标题|商品标题|标题|(?:old)?title)$/i],
    productId:['商品ID',/^(?:货号|(?:product)?id)$/i],
    orderWords:['成交词',/成交词/],trafficWords:['引流词',/引流词/],compassWords:['罗盘搜索词',/罗盘|参考词|热词|搜索词|keyword/i],
    mustInclude:['必含词',/必含|must/i],banWords:['禁用词',/禁用|屏蔽|ban/i]
  };
  const labels = {ready:'可生成',pending:'待补充',error:'异常'};
  function readSheet(sheet,utils) {
    // 新模板第 1 行为说明。旧模板和待处理商品导出表直接从表头开始。
    const first=String(sheet.A1?.v ?? '').trim();
    const skip=/^(填写|使用)说明/.test(first) || (!first && sheet.A2?.v==='商品名称');
    return utils.sheet_to_json(sheet,skip ? {defval:'',range:1} : {defval:''});
  }
  function sheetRows(sheet) {
    const headers = Object.keys(sheet[0] || {});
    const columns = {};
    for (const [key,[label,pattern]] of Object.entries(fields)) {
      const header = headers.find(name=>{
        const clean = name.replace(/[\s_*]/g,'').replace(/[（(].*$/,'');
        return clean.toLowerCase()===label.toLowerCase() || pattern.test(clean);
      });
      if (header) columns[key]=header;
    }
    if (!columns.productName && !columns.oldTitle && !columns.productUrl && !columns.productId) {
      throw new Error('请检查表头，至少需要商品名称、原标题或商品链接列。');
    }
    const result=[];
    sheet.forEach((row,i)=>{
      const data = {source:'表格导入'};
      for (const [key,col] of Object.entries(columns)) data[key]=String(row[col] ?? '').trim();
      if (!Object.values(columns).some(col=>String(row[col] ?? '').trim())) return;
      if (typeof row[columns.productId]==='number' && data.productId.length>15) data.idImprecise=true;
      result.push({line:(row.__rowNum__ ?? i+1)+1,data});
    });
    return result;
  }
  function linkRows(text) {
    return text.split(/\r?\n/).map((line,i)=>({line:i+1,data:{productUrl:line.trim(),source:'链接导入'}}))
      .filter(row=>row.data.productUrl);
  }
  function images(text) {
    return Titles.unique(String(text || '').split(/[\n\r，；、;]+|[,\t ]+(?=https?:\/\/)/i).map(w=>w.trim()));
  }
  function validUrl(text) {
    if (!/^https?:\/\/[^\s]+$/i.test(text) || !Store.isSafeUrl(text)) return false;
    const u=new URL(text);
    return !u.username && !u.password;
  }

  // 不以填写的列数或总字数判断，一项有效的规格、材质或用途就可以区分商品。
  const generic = /^(?:未知|暂无?|无|没有|其他|待定|待补充|不详|同上|见图|如图|见详情|测试(?:产品|商品)?|新品|商品|产品|样品|默认|爆款|热卖|好用|好看|好物|优质|精品|高品质|推荐|通用|填写|略|null|n\/a|[a-z]{0,5}\d+|x+)[\s\d_-]*$/i;
  const features = /\d+(?:\.\d+)?\s*(?:ml|cm|mm|kg|mg|gb|mah|[lgm]|克|千克|斤|英寸|寸|毫米|厘米|毫升|升|件|只|支|包|片|袋|瓶|个装|层|色)|不锈钢|纯棉|短毛绒|长毛绒|羊毛|涤纶|陶瓷|真皮|硅胶|帆布|木质|玻璃|亚克力|塑料|合金|防水|防静电|可拆|便携|加厚|折叠|无火|礼盒|联名|系列|[黑白棕紫黄蓝粉绿红橙灰米青]色|通勤|送礼|生日礼物|旅行|居家|宿舍|车载|办公|户外|挂包/i;
  const attributesOnly = new RegExp(features.source,'gi');
  function useful(word) {
    return !!word && !generic.test(word) && /[\u3400-\u9fffa-z]/i.test(word);
  }
  function quality(record) {
    const name=record.productName.trim(), info=record.sellingPoints || '';
    const identity=name.replace(attributesOnly,'').replace(/[\s，,、。()（）/+-]+/g,'');
    if (!useful(name) || !useful(identity) || /^(?:https?:|www\.)/i.test(name)) return {status:'error',reason:'请填写具体商品名称'};
    const details = Titles.analyse(record).keys.extras.filter(w=>useful(w) && !['名称','材质','尺寸','规格','卖点','场景'].includes(w));
    if (features.test(name) || details.some(w=>features.test(w) || w.length>=2)) {
      return {status:'ready',reason:''};
    }
    const reason = /杯|壶|瓶/.test(name) ? '建议补充容量或材质' : /挂件|公仔|抱枕|玩偶/.test(name) ?
      '建议补充尺寸、材质或款式' : /香薰|香水/.test(name) ? '建议补充香型或容量' :
      info ? '请补充具体的规格、材质或用途' : '建议补充规格、卖点或用途';
    return {status:'pending',reason};
  }

  function inspect(data,state,media=[]) {
    const fail=reason=>({status:'error',reason});
    try {
      if (data.idImprecise) return fail('商品 ID 可能丢失精度，请以文本重新填写');
      if (data.productUrl && !validUrl(data.productUrl)) return fail('商品链接格式不正确');
      const urls=images(data.imageLinks);
      const position=i=>urls.length>1?'第 '+(i+1)+' 张':'';
      const invalid=urls.findIndex(url=>!validUrl(url));
      if (invalid>=0) return fail(position(invalid)+'图片链接格式不正确');
      const broken=media.findIndex(item=>!item.ok);
      if (broken>=0) return fail(position(broken)+'图片无法加载，请更换或移除链接');
      const matched=Titles.lookup(data,state);
      if (!matched && !data.productName && !data.oldTitle) {
        return fail(data.productUrl ? '未匹配到本地商品，请补填名称' : '缺少商品名称或商品链接');
      }
      const record=Titles.create({...data,titleMode:data.oldTitle?'optimize':'create'},state);
      if (urls.length) {
        record.imageLinks=urls;
        record.image=urls[0];
      }
      if (matched?.sourceLabel==='示例数据') record.source='示例数据';
      return {...quality(record),record,matched:!!matched};
    } catch (err) { return fail(err.message); }
  }
  function exportProblems(rows) {
    const include=Object.keys(fields).filter((key,i)=>i<5 || rows.some(row=>row.data[key]));
    return rows.filter(row=>row.status!=='ready').map(({line,data,reason,status})=>({
      原行号:line, ...Object.fromEntries(include.map(key=>[fields[key][0],data[key] || ''])),
      预检状态:labels[status],处理建议:reason
    }));
  }
  return {fields,labels,images,quality,inspect,readSheet,sheetRows,linkRows,exportProblems,validUrl};
});
