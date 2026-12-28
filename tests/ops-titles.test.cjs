'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Titles = require('../ops-titles.js');
const Store = require('../ops-hub-store.js');
const storage = () => ({getItem(){ return this.data; },setItem(key,value){ this.data = value; }});
const state = Store.createStore(storage()).getState();
const example = {
  productName:'吉伊卡哇睡衣系列毛绒挂件',oldTitle:'全网最低吉伊卡哇毛绒挂件',
  sellingPoints:'乌萨奇 小八 书包挂饰 生日礼物',compassWords:'吉伊卡哇毛绒挂件、未确认的联名',
  mustInclude:'吉伊卡哇', banWords:'限量'
};

test('五项检查，四版标题保留整词，不插入未核实的搜索词',()=>{
  const r=Titles.create(example,state);
  const report=Titles.analyse(r);
  assert.equal(report.checks.length,5);
  assert.match(report.summary,/全网最低/);
  assert.equal(new Set(r.variants).size,4);
  for(const title of r.variants) {
    assert.ok(Titles.validate(title,r).ok);
    assert.match(title,/吉伊卡哇/);
    assert.doesNotMatch(title,/未确认|联名|全网最低|限量/);
  }
  assert.match(r.variants[1],/^吉伊卡哇毛绒挂件/);
  assert.match(r.variants[2],/^书包挂饰/);
  assert.ok(!r.variants[1].endsWith('挂饰'));
});

test('新建标题与优化原标题按任务区分，商品名称和商品链接均可用于新建',()=>{
  const {productUrl,productName} = state.reviewAnalyses[0];
  for (const input of [{productUrl},{productName}]) {
    const created = Titles.create({...input,titleMode:'create',oldTitle:'旧草稿'},state);
    assert.equal(created.titleMode,'create');
    assert.equal(created.oldTitle,'');
    assert.equal(created.productName,productName);
    assert.doesNotMatch(Titles.analyse(created).summary,/原标题|旧草稿/);
  }
  assert.throws(()=>Titles.create({titleMode:'create',oldTitle:'旧草稿'},state),/商品名称/);
  assert.throws(()=>Titles.create({titleMode:'optimize',productName},state),/原标题/);
  assert.equal(Titles.create({titleMode:'optimize',productUrl},state).oldTitle,productName);
});

test('简介支持自然语言、分行规格和使用场景，保留图片，不带入否定属性',()=>{
  const r=Titles.create({titleMode:'create',productName:'吉伊卡哇睡衣系列毛绒挂件',
    sellingPoints:'规格：15 cm\n材质：短毛绒，金属挂扣，适合挂在书包上，不防水',
    photos:['data:image/jpeg;base64,AAAA','data:text/html;base64,AAAA']},state);
  assert.deepEqual(r.photos,['data:image/jpeg;base64,AAAA']);
  assert.deepEqual(r.sampleWords,['吉伊卡哇睡衣毛绒挂件']);
  assert.match(r.variants[1],/^吉伊卡哇睡衣毛绒挂件/);
  assert.doesNotMatch(Titles.analyse(r).keys.phrases.join(''),/毛绒毛绒/);
  assert.equal(new Set(r.variants.filter(Boolean)).size,4);
  assert.match(r.newTitle,/15cm.*短毛绒.*金属挂扣/);
  assert.match(r.variants[3],/^短毛绒/);
  assert.doesNotMatch(r.variants.join(''),/防水|材质|规格/);
  assert.ok(Titles.analyse(r).keys.phrases.includes('书包毛绒挂件'));
  const watch = Titles.create({titleMode:'create',productName:'运动手表',sellingPoints:'黑色'},state);
  assert.equal(watch.newTitle,'运动手表 黑色');
  assert.deepEqual(Titles.analyse(watch).keys.scenes,[]);
  assert.ok(Titles.create({productName:'保温杯',sellingPoints:'不锈钢'},state).newTitle.includes('不锈钢'));
});

test('新建和优化共用五组关键词，长尾词合并首尾重叠的字，不把历史搜索词当作热搜',()=>{
  const watch={productName:'运动手表',sellingPoints:'硅胶表带，适合日常运动',compassWords:'运动手表'};
  for (const oldTitle of ['', '运动手表']) {
    const {summary,keywordGroups,variants}=Titles.analyse(Titles.create({...watch,oldTitle},state));
    assert.equal(variants[2].text,'日常运动手表 硅胶表带');
    assert.match(summary,/硅胶表带/);
    assert.match(summary,/日常运动/);
    assert.doesNotMatch(summary,/\n|补充信息|生成更多/);
    assert.deepEqual(keywordGroups.map(group=>group.label),['核心词','属性词','场景词','长尾词','行业热搜词']);
    assert.deepEqual(keywordGroups.map(group=>group.words),[
      ['运动手表'],['硅胶表带'],['日常运动'],['硅胶表带运动手表','日常运动手表'],[]
    ]);
  }
  const sample=Titles.analyse(Titles.create({productName:'吉伊卡哇睡衣系列毛绒挂件'},state)).keywordGroups.at(-1);
  assert.equal(sample.example,true);
  assert.deepEqual(sample.words,['吉伊卡哇睡衣毛绒挂件']);
});

test('优化标题保留原文并去重，历史三版记录仍可读取',()=>{
  const oldTitle='吉伊卡哇毛绒挂件 挂件';
  const r=Titles.create({titleMode:'optimize',oldTitle,sellingPoints:'短毛绒，15cm，书包挂饰'},state);
  assert.equal(r.oldTitle,oldTitle);
  assert.equal(r.titleMode,'optimize');
  assert.ok(r.variants.every(t=>t.split('挂件').length===2));
  const old={...r,variants:r.variants.slice(0,3)};
  assert.deepEqual(Titles.analyse(old).variants.slice(0,3).map(v=>v.text),old.variants);
});

test('没有已确认场景时不虚构送礼词，标题和场景建议有明确边界',()=>{
  const r=Titles.create({oldTitle:'小鹿保温杯 500ml'},state);
  assert.equal(r.variants[2],'');
  assert.ok(!r.variants.join('').includes('送礼'));
  assert.match(Titles.answer(r,'突出送礼场景'),/没有礼赠信息/);
  assert.match(Titles.answer(r,'会提高多少转化率？'),/没有搜索量/);
  assert.match(Titles.answer(r,'精简标题'),/小鹿保温杯/);
});

test('长 ID 匹配本地商品，未知链接要求补填标题，不混入其他示例',()=>{
  const product = state.reviewAnalyses[0];
  const r=Titles.create({productUrl:product.productUrl,videoId:'vid-01'},state);
  assert.equal(r.productName,product.productName);
  assert.equal(r.productId,'3750620912119054828');
  assert.equal(r.feedback.length,2);
  assert.ok(r.feedback[0][1].includes('送礼'));
  assert.ok(!r.variants.join('').includes('送礼'));
  const productUrl='https://item.jd.com/3750620912119054828.html';
  assert.throws(()=>Titles.create({productUrl},state),/请补充商品标题/);
  const manual=Titles.create({productUrl,oldTitle:'白茶无火藤条香薰'},state);
  assert.deepEqual(manual.feedback,[]);
  assert.throws(()=>Titles.create({productUrl:'javascript:alert(1)'},state),/完整的商品链接/);
});

test('编辑实时检查必含词、禁用词和字符数，冲突不入库',()=>{
  assert.throws(()=>Titles.create({...example,mustInclude:'限量'},state),/必含词和禁用词/);
  assert.throws(()=>Titles.create({},state),/商品名称/);
  assert.equal(Titles.validate('吉伊卡哇'+'梳'.repeat(26),example).ok,true);
  assert.equal(Titles.validate('吉伊卡哇'+'梳'.repeat(26)+'A',example).ok,false);
  assert.equal(Titles.validate('限量保温杯',example).issues.length,2);
  assert.equal(Titles.validate('全 网 最 低 吉伊卡哇',example).ok,false);
});

test('批量与手动修改保留顺序，刷新和删除不影响其他历史',()=>{
  const db=storage(), store=Store.createStore(db);
  const initial=store.getState().titleHistory.length;
  const entries=['012345678912345678','022222222222222222'].map(productId=>Titles.create({...example,productId},state));
  store.saveTitleOptimizations(entries);
  store.saveTitleOptimizations([{...entries[1],qa:[{q:'推荐',a:'手动记录'}]}]);
  const restored=Store.createStore(db).getState().titleHistory;
  assert.equal(restored.length,initial+2);
  assert.equal(restored[0].productId,'012345678912345678');
  assert.equal(restored[1].qa[0].a,'手动记录');
  store.deleteTitleOptimization(entries[0].id);
  assert.equal(Store.createStore(db).getState().titleHistory.length,initial+1);
  db.setItem=()=>{throw new Error('quota');};
  assert.throws(()=>store.saveTitleOptimizations(entries),/未保存/);
  assert.equal(store.getState().titleHistory.length,initial+1);
});

test('仅接受已确认词组组成的设备端标题，不可用时回退到本地规则',async()=>{
  const r=Titles.create(example,state);
  let destroyed=0;
  const model={ availability:async()=> 'available', create:async()=>({
    prompt:async()=>JSON.stringify([['吉伊卡哇','毛绒挂件','乌萨奇'],['未授权','吉伊卡哇'],['不存在的场景']]),
    destroy:()=>{destroyed++;}
  })};
  const updated=await Titles.refine(model,r);
  assert.equal(updated.onDevice,true);
  assert.match(updated.newTitle,/毛绒挂件.*乌萨奇/);
  assert.deepEqual(updated.variants.slice(1),r.variants.slice(1));
  assert.equal(destroyed,1);
  assert.equal(await Titles.refine(null,r),r);
  assert.equal((await Titles.ask(null,r,'怎么精简标题')).onDevice,false);
});

const Creatives = require('../ops-title-creatives.js');

test('商品卡按成交词、引流词和行业词排序，移除不相关词，不重复组合商品名',()=>{
  const r=Titles.create({...example,orderWords:'吉伊卡哇毛绒挂件',trafficWords:'小八',compassWords:'乌萨奇、香薰'},state);
  const {keys}=Titles.analyse(r);
  assert.deepEqual(keys.search,['吉伊卡哇毛绒挂件','小八','乌萨奇']);
  assert.deepEqual(keys.unmatched,['香薰']);
  assert.match(r.variants[1],/^吉伊卡哇毛绒挂件/);
  assert.equal(r.variants[0].match(/吉伊卡哇/g).length,1);
  assert.doesNotMatch(r.variants.join(''),/香薰/);
});

test('短视频按发布目的选首条，话题限定在原文，锚点与发布正文分开',()=>{
  const r=Creatives.video({...Creatives.samples.video,goal:'互动',topicWords:'乌萨奇、无火香薰'});
  assert.equal(r.directions[0],'互动提问');
  assert.equal(r.angle,'开箱');
  assert.equal(r.variants.length,4);
  assert.ok(r.topics.includes('#乌萨奇'));
  assert.doesNotMatch(Creatives.caption(r),/无火香薰/);
  assert.equal(Creatives.caption({...r,anchor:'另填锚点'}),[r.newTitle,r.topics.join(' ')].join('\n'));
  assert.equal(Creatives.video({script:'今天开箱一台咖啡机'}).anchor,'');
  const exported=Creatives.exportRows([{...r,newTitle:r.variants[2]}]);
  assert.deepEqual(exported.filter(row=>row.已选用).map(row=>row.发布标题),[r.variants[2]]);
});

test('短视频链接和文件名不能替代内容，危险链接、禁用词和重复编辑失败',()=>{
  assert.throws(()=>Creatives.video({videoUrl:'https://example.test/a',assetName:'a.mp4'}),/口播/);
  assert.throws(()=>Creatives.video({script:'产品展示',videoUrl:'javascript:1'}),/链接/);
  const r=Creatives.video({...Creatives.samples.video,banWords:'限量'});
  assert.ok(!Creatives.check('限量礼盒',r).ok);
  assert.ok(!Creatives.check(r.variants[0],r,1).ok);
  assert.ok(Creatives.check(r.variants[0],r,0).ok);
});

test('千川按计划匹配账户和商品，去重范围包含本计划草稿和手动导入的历史标题',()=>{
  const plan=state.adPlans[0];
  const input={...Creatives.samples.ad,planId:plan.id,accountName:plan.accountName,amount:5};
  assert.throws(()=>Creatives.ad({...input,accountName:'其他账户'},state),/确认账户/);
  const first=Creatives.ad(input,state);
  assert.equal(first.productId,plan.productId);
  assert.equal(first.variants.length,5);
  const r=Creatives.ad({...input,historyText:first.variants[1]+'！ | 100 | 500'},
    {...state,titleHistory:[{...first,draft:[first.variants[0]]}]});
  assert.equal(r.history.length,2);
  assert.equal(r.history[0].roi,5);
  assert.ok(!r.variants.includes(first.variants[0]));
  assert.ok(!r.variants.includes(first.variants[1]));
  assert.ok(r.variants.every((v,i)=>Creatives.check(v,r,i).ok));
  assert.equal(Creatives.exportRows([r]).length,r.variants.length);
});

test('历史标题没有消耗时不编造 ROI，优惠、送礼等方向只用已确认资料',async()=>{
  const list=Creatives.parseHistory('同一条文案\n同一条文案！\n新文案 | 0 | 5\n第三条 | ￥1,200 | 4,800');
  assert.deepEqual(list.map(v=>v.roi),[null,null,4]);
  const r=Creatives.ad({productName:'茶颜冷泡茶',amount:5},state);
  assert.equal(r.variants.length,5);
  assert.doesNotMatch(r.variants.join(''),/优惠|送礼|礼物/);
  assert.match((await Creatives.ask(null,r,'生成5条送礼文案')).a,/补充/);
  assert.match((await Creatives.ask(null,r,'分析历史消耗')).a,/没有可核实/);
  const more=await Creatives.ask(null,r,'再来 3 条');
  assert.equal(more.options.length,3);
  const sale=Creatives.ad({...r,offer:'满99减10'},state);
  assert.match(sale.newTitle,/满99减10/);
  assert.throws(()=>Creatives.ad({...r,offer:'全网最低'},state),/风险词/);
});

test('旧版仅商品卡用户升级后保留原记录，三类独立保存，删掉的示例不会重生',()=>{
  const db=storage();
  const entry=Titles.create(example,state);
  Store.createStore(db).saveTitleOptimizations([entry]);
  const upgraded=Store.createStore(db,Creatives.examples);
  const list=upgraded.getState().titleHistory;
  assert.ok(list.some(r=>r.id===entry.id));
  assert.deepEqual(list.filter(r=>r.kind).map(r=>r.kind),['video','ad']);
  const v=Creatives.video(Creatives.samples.video);
  const ad=Creatives.ad({...Creatives.samples.ad,amount:2},state);
  upgraded.saveTitleOptimizations([v,{...ad,draft:ad.variants.slice(0,2)}]);
  upgraded.deleteTitleOptimization('ttl-sample-video');
  const restored=Store.createStore(db,Creatives.examples).getState().titleHistory;
  assert.equal(restored.filter(r=>r.kind==='video').length,1);
  assert.equal(restored.find(r=>r.id===ad.id).draft.length,2);
  assert.ok(restored.some(r=>r.id===entry.id));
});
