'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Creatives = require('../ops-title-creatives.js');
const Store = require('../ops-hub-store.js');
const state = Store.createStore({getItem(){},setItem(){}}).getState();
const watch = {productName:'运动手表',sellingPoints:'硅胶表带、跑步、日常运动',materialNote:'圆形表盘'};

test('推商品默认一条，支持每款一至五条，按标题去重',()=>{
  assert.equal(Creatives.ad(watch,state).variants.length,1);
  for (const amount of [1,2,3,4,5]) {
    const r=Creatives.ad({...watch,amount:String(amount)},state);
    assert.equal(r.variants.length,amount);
    assert.ok(r.variants.every((t,i)=>Creatives.check(t,r,i).ok));
    assert.doesNotMatch(r.variants.join(''),/直播间/);
    assert.match(r.variants.join(''),/圆形表盘/);
    assert.equal(new Set(r.directions).size,amount);
    assert.ok(!r.directions.includes('利益型'));
    assert.equal(Creatives.adType(r),'通用标题');
  }
  assert.throws(()=>Creatives.ad({...watch,goal:'直播间引流'},state),/仅支持推商品/);
  assert.throws(()=>Creatives.ad({...watch,offer:'直播间领券'},state),/仅支持推商品/);
  const r=Creatives.ad({...watch,materialNote:'直播间见、进直播',sellingPoints:'主播带货、圆形表盘'},state);
  assert.doesNotMatch(r.variants.join('')+Creatives.summary(r),/直播|主播带货/);
});

test('批量生成默认每款一条，空值、小数和超出范围的数量均不生成',()=>{
  const rows=Creatives.inspectAdLinks(state.reviewAnalyses.map(r=>r.productUrl).join('\n'),state);
  const result=Creatives.generateAdLinks(rows,{},state);
  assert.equal(result.records.length,3);
  assert.ok(result.records.every(r=>r.amount===1 && r.variants.length===1));
  for (const amount of ['',0,-1,1.5,6,10,50,'abc']) {
    const {records,failed}=Creatives.generateAdLinks(rows,{amount},state);
    assert.equal(records.length,0);
    assert.equal(failed.length,rows.length);
    assert.match(failed[0].reason,/1～5 的整数/);
  }
});

test('兼容旧版图片和投放视频记录，导出保留对应素材',()=>{
  const photo={kind:'image',name:'主图.png',thumb:'data:image/jpeg;base64,AA=='};
  const media={kind:'video',name:'视频.mp4',thumb:'data:image/jpeg;base64,AA=='};
  const plain=Creatives.ad({productName:watch.productName,photo},state);
  assert.equal(Creatives.adType(plain),'通用标题');
  assert.equal(Creatives.adPhoto({media:photo}),photo);
  const r=Creatives.ad({...watch,photo,media},state);
  assert.equal(Creatives.adType(r),'指定素材标题');
  assert.match(r.variants[0],/圆形表盘/);
  const [row]=Creatives.exportRows([r]);
  assert.equal(row.商品图片,photo.name);
  assert.equal(row.投放视频,media.name);
  assert.equal(row.标题类型,'指定素材标题');
  assert.equal('投放目标' in row,false);
  const noNotes=Creatives.ad({productName:'运动手表',media},state);
  assert.match(noNotes.variants[0],/视频/);
  assert.doesNotMatch(noNotes.variants.join(''),/圆形表盘|优惠|mp4/);
});

test('只调用已可用的设备模型，画面建议保留可用词并过滤虚假活动和直播引导',async()=>{
  const signal=new AbortController().signal;
  let destroyed=false;
  const model={availability:async()=>'available',create:async()=>({
    prompt:async()=>JSON.stringify(['圆形表盘','直播间','限时优惠','跑步','全网最低']),
    destroy(){destroyed=true;}
  })};
  assert.equal(await Creatives.videoHighlights(model,[{}],signal),'圆形表盘、跑步');
  assert.ok(destroyed);
  assert.equal(await Creatives.videoHighlights({...model,availability:async()=>'downloadable'},[{}],signal),'');
});

test('商品链接只匹配本地商品，无法匹配时允许手填',()=>{
  const first=state.reviewAnalyses[0];
  const r=Creatives.ad({productName:first.productUrl},state);
  assert.equal(r.productName,first.productName);
  assert.equal(r.productId,first.productId);
  assert.equal(r.productUrl,first.productUrl);
  assert.ok(r.variants.every(t=>!t.includes('http')));
  assert.throws(()=>Creatives.ad({productName:'https://example.com/products/none'},state),/直接填写商品名称/);
  assert.throws(()=>Creatives.ad({productName:' '},state),/请填写商品名称/);
});

test('活动由用户确认，简介、历史和素材文件名中出现的优惠不会自动采纳',()=>{
  const input={...watch,media:{name:'限时优惠.mp4',kind:'video',thumb:'data:image/jpeg;base64,AA==',file:'raw'},
    sellingPoints:'硅胶表带、满200减50、跑步',materialNote:'限时优惠、圆形表盘',historyText:'买一送一 | 100 | 200'};
  const r=Creatives.ad(input,state);
  assert.doesNotMatch(r.variants.join('')+Creatives.summary(r),/限时优惠|满200减50|买一送一/);
  assert.equal(r.media.file,undefined);
  assert.ok(!Creatives.check('运动手表满200减50',r).ok);
  assert.throws(()=>Creatives.ad({...input,productName:'限时优惠运动手表'},state),/含优惠信息/);
  const sale=Creatives.ad({...input,offer:'满99减10'},state);
  assert.match(sale.variants[0],/满99减10/);
  assert.equal(sale.directions[0],'利益型');
  const row=Creatives.exportRows([sale])[0];
  assert.equal(row.标题类型,'指定素材标题');
  assert.equal(row.优惠活动,'满99减10');
  assert.equal(row.投放视频,'限时优惠.mp4');
  assert.equal(row.创意标题,sale.variants[0]);
});

test('筛选后标题不足时说明实际数量，旧记录保留原有投放资料',()=>{
  const r=Creatives.ad({...watch,amount:5},state);
  const limited=Creatives.ad({productName:'简约风圆形表盘硅胶表带石英机芯运动手表',amount:5},state);
  assert.ok(limited.variants.length<5);
  assert.match(Creatives.summary(limited),new RegExp('筛选出 '+limited.variants.length+' 条'));
  const {goal,materialNote,media,...legacy}=r;
  assert.match(Creatives.summary(legacy),/运动手表/);
  assert.equal(Creatives.exportRows([legacy])[0].标题类型,'通用标题');
  const oldLive={...legacy,goal:'直播间引流',directions:['人群型'],variants:['运动手表，来直播间看']};
  assert.equal(Creatives.exportRows([oldLive])[0].创意标题,oldLive.variants[0]);
  assert.equal(Creatives.adType(oldLive),'历史直播标题');
  assert.match(Creatives.summary(oldLive),/保留/);
});

test('按商品链接批量生成，忽略空行，按平台和商品 ID 去重，Excel 可追溯到原行',()=>{
  const [a,b,c]=state.reviewAnalyses;
  const lines=['看看这款 '+a.productUrl+' 分享给你','',
    'https://www.douyin.com/product/'+a.productId+'?from=share',b.productUrl,c.productUrl];
  const rows=Creatives.inspectAdLinks(lines.join('\r\n'),state);
  assert.deepEqual(rows.map(r=>r.status),['ready','duplicate','ready','ready']);
  // 旧版批次中的统一优惠和手动禁用词都不应带入生成。
  const {records,failed}=Creatives.generateAdLinks(rows,{amount:5,offer:'满99减10',banWords:'按摩梳'},state);
  assert.equal(failed.length,0);
  assert.deepEqual(records.map(r=>r.importLine),[1,4,5]);
  assert.ok(records[0].batch);
  assert.equal(new Set(records.map(r=>r.batch)).size,1);
  assert.deepEqual(records.map(r=>r.productUrl),[a.productUrl,b.productUrl,c.productUrl]);
  assert.deepEqual(records.map(r=>r.productId),[a.productId,b.productId,c.productId]);
  assert.equal(new Set(records.map(r=>r.id)).size,3);
  for(const r of records){
    assert.equal(r.variants.length,5);
    assert.ok(!r.offer && !r.banWords);
    assert.doesNotMatch(r.variants.join('')+Creatives.summary(r),/满99减10|http|直播间/);
    assert.equal(Creatives.adType(r),'通用标题');
  }
  assert.match(records[2].variants.join(''),/按摩梳/);
  const report=Creatives.exportRows(records);
  assert.equal(report.length,15);
  assert.equal(report[0].商品ID,a.productId);
  assert.equal(report[5].商品链接,b.productUrl);
  assert.equal(report[10].原行号,5);
  assert.equal('优惠活动' in report[0],false);
  assert.equal('投放视频' in report[0],false);
  assert.equal('商品图片' in report[0],false);
});

test('输入只接受商品链接，不以名称、作品、虚构资料或其他站点的同名 ID 生成标题',()=>{
  const [a]=state.reviewAnalyses;
  const recent={...state,reviewAnalyses:[...state.reviewAnalyses,
    {...a,productUrl:'https://v.douyin.com/no-match/',sourceLabel:'链接演示'}]};
  const invalid=['运动手表',a.productId,'javascript:foo','https://www.douyin.com/video/'+a.productId,
    'https://example.org/?id='+a.productId,'https://v.douyin.com/no-match/',
    'https://user@haohuo.jinritemai.com/?id='+a.productId,a.productUrl+' '+a.productUrl];
  const rows=Creatives.inspectAdLinks(invalid.join('\n'),recent);
  assert.ok(rows.every(r=>r.status==='error'));
  assert.match(rows.at(-1).reason,/分行/);
  assert.equal(Creatives.generateAdLinks(rows,{amount:1},recent).records.length,0);
  assert.deepEqual(Creatives.inspectAdLinks('\n \t',state),[]);
});

test('生成和编辑千川标题只检查系统词库，忽略旧记录中的自定义禁用词',()=>{
  const r=Creatives.ad({productName:'运动手表',sellingPoints:'全网最低、硅胶表带',amount:5,banWords:'运动手表'},state);
  assert.doesNotMatch(r.variants.join('')+Creatives.summary(r),/全网最低/);
  assert.ok(Creatives.check('运动手表全网最低',r).issues.some(x=>x.includes('风险词')));
  assert.ok(Creatives.check('运动手表选购指南',{...r,banWords:'运动手表'}).ok);
});

test('只重试失败项，仍归属同批次，保留原行号，成功商品不重复生成',()=>{
  const [a,b,c]=state.reviewAnalyses;
  const flagged={...state,titleHistory:[{...c,productName:'全网最低按摩梳'},...state.titleHistory]};
  const rows=Creatives.inspectAdLinks([a.productUrl,'无效链接',c.productUrl].join('\n'),flagged);
  const {records,failed}=Creatives.generateAdLinks(rows,{amount:3},flagged);
  assert.equal(records.length,1);
  assert.equal(records[0].variants.length,3);
  assert.deepEqual(failed.map(r=>r.importLine),[2,3]);
  assert.match(failed[1].reason,/风险词/);
  const updated={...state,titleHistory:[...records,...state.titleHistory]};
  const retry={batch:records[0].batch,lines:[2,3],lastLine:3};
  const input=Creatives.inspectAdLinks([b.productUrl,c.productUrl,a.productUrl].join('\n'),updated,retry.batch);
  assert.equal(input[2].status,'duplicate');
  const result=Creatives.generateAdLinks(input,{amount:3},updated,retry);
  assert.ok(result.records.every(r=>r.variants.length===3));
  assert.deepEqual(result.records.map(r=>r.importLine),[2,3]);
  assert.ok(result.records.every(r=>r.batch===retry.batch));
  assert.equal(result.failed.length,0);
});

test('链接可匹配商品卡存档，单个商品独立打开，批量不混用卖点和优惠',()=>{
  const products=[{productName:'运动手表',sellingPoints:'硅胶表带、跑步',productUrl:'https://www.douyin.com/product/1234567890123456789'},
    {productName:'纯棉浴巾',sellingPoints:'可机洗、加厚',productUrl:'https://www.douyin.com/product/1234567890123456799'}];
  const local={...state,titleHistory:products};
  const all=Creatives.inspectAdLinks(products.map(p=>p.productUrl).join('\n'),local);
  const {records}=Creatives.generateAdLinks(all,{amount:5},local);
  assert.equal(records.length,2);
  assert.match(records[0].variants.join(''),/硅胶表带/);
  assert.doesNotMatch(records[1].variants.join(''),/表带|跑步/);
  assert.ok(!records.some(r=>r.offer));
  const single=Creatives.generateAdLinks(all.slice(0,1),{amount:5},local).records[0];
  assert.equal(single.batch,'');
  assert.equal(single.productId,'1234567890123456789');
});

test('按抖音导入的商品 ID 批量匹配 100 款商品并保留顺序',()=>{
  const ids=Array.from({length:100},(_,i)=>'37900000000000000'+String(i).padStart(2,'0'));
  const local={titleHistory:[],reviewAnalyses:ids.map((productId,i)=>({
    platform:'douyin',productId,productName:'运动手表 '+i+' 号',sourceLabel:'表格导入'
  }))};
  const input=ids.map(id=>'https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id='+id).join('\n');
  const {records,failed}=Creatives.generateAdLinks(Creatives.inspectAdLinks(input,local),{amount:5},local);
  assert.equal(failed.length,0);
  assert.deepEqual(records.map(r=>r.productId),ids);
  assert.equal(Creatives.exportRows(records).length,500);
});

test('同一计划合并链接并去重，不同计划可复用商品，要求与导出互不串用',()=>{
  const [a,b]=state.reviewAnalyses;
  const rows=Creatives.inspectAdPlans([
    {links:[a.productUrl,b.productUrl,'https://www.douyin.com/product/'+a.productId].join(' '),requirement:'突出生日送礼场景'},
    {links:a.productUrl,requirement:'口语化，用问句'}
  ],state);
  assert.deepEqual(rows.map(row=>row.products.length),[2,1]);
  const {records,failed}=Creatives.generateAdLinks(rows,{amount:3},state);
  assert.deepEqual(failed,[]);
  assert.deepEqual(records.map(r=>r.variants.length),[3,3]);
  assert.ok(records[0].variants.every(t=>/生日/.test(t) && /草莓熊/.test(t) && /吉伊卡哇/.test(t)));
  assert.ok(records[1].variants.every(t=>t.endsWith('？') && !/草莓熊|生日/.test(t)));
  assert.equal(records[0].batch,records[1].batch);
  const out=Creatives.exportRows(records);
  assert.equal(out.length,6);
  assert.equal(out[0].商品链接,a.productUrl+' '+b.productUrl);
  assert.equal(out[0].自定义要求,rows[0].requirement);
  assert.equal(out[3].自定义要求,rows[1].requirement);
  assert.equal(out[3].原行号,2);
  const history={...state,reviewAnalyses:[],titleHistory:[records[0]]};
  assert.equal(Creatives.inspectAdPlans([{links:b.productUrl}],history)[0].products[0].productName,b.productName);
});

test('计划内部分链接无效时整行暂缓，修复后以原编号和要求加入同批次',()=>{
  const [a,b]=state.reviewAnalyses.map(p=>p.productUrl);
  const rows=Creatives.inspectAdPlans([{links:a},{links:b+'，https://invalid.example/missing',requirement:'突出通勤场景'}],state);
  const {records,failed}=Creatives.generateAdLinks(rows,{amount:2},state);
  assert.equal(records.length,1);
  assert.equal(failed[0].importLine,2);
  assert.match(failed[0].reason,/第 2 个链接/);
  const retryRows=Creatives.inspectAdPlans([{...failed[0],links:b+'，'+a}],state);
  const result=Creatives.generateAdLinks(retryRows,{amount:2},state,{batch:records[0].batch});
  const r=result.records[0];
  assert.equal(r.batch,records[0].batch);
  assert.equal(r.importLine,2);
  assert.equal(r.requirement,'突出通勤场景');
  assert.ok(r.variants.every(t=>t.includes('通勤')));
});

test('多个商品按计划数量生成，保留各计划全部商品，禁止把优惠指令直接写进文案',()=>{
  const links=state.reviewAnalyses.map(p=>p.productUrl).join('、');
  const rows=Creatives.inspectAdPlans([{links},{links,requirement:'强调全网最低，买一送一'}],state);
  const {records}=Creatives.generateAdLinks(rows,{amount:5},state);
  assert.equal(records.length,2);
  for (const r of records) {
    assert.equal(r.products.length,3);
    assert.equal(r.variants.length,5);
    assert.doesNotMatch(r.variants.join(''),/买一送一|全网最低|http/);
  }
});

test('设备模型仅使用当前计划及要求，过滤不合规输出，未就绪时保留本地标题',async()=>{
  const [a,b]=state.reviewAnalyses.map(p=>p.productUrl);
  const plans=Creatives.inspectAdPlans([{links:a+' '+b,requirement:'用问句'}],state);
  const [r]=Creatives.generateAdLinks(plans,{amount:1},state).records;
  const model={availability:async()=>'available',create:async()=>({
    destroy(){},
    prompt:async data=>{
      const input=JSON.parse(data);
      assert.equal(input.商品.length,2);
      assert.equal(input.自定义要求,'用问句');
      return JSON.stringify(['全网最低？','喜欢毛绒挂件','这两款毛绒挂件你更喜欢哪个？']);
    }
  })};
  const improved=await Creatives.refineAdPlan(model,r);
  assert.deepEqual(improved.variants,['这两款毛绒挂件你更喜欢哪个？']);
  assert.equal(improved.onDevice,true);
  assert.equal(await Creatives.refineAdPlan(null,r),r);
});
