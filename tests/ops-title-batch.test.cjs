'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Batch = require('../ops-title-batch.js');
const Store = require('../ops-hub-store.js');
const XLSX = require('../vendor/sheetjs/xlsx.full.min.js');
const state = Store.createStore({getItem(){}}).getState();
const inspect = (data, media)=>Batch.inspect(data,state,media);
const productUrl = state.reviewAnalyses[0].productUrl;
const image = 'https://cdn.example.test/Photo.png?crop=20,30';

test('下载的商品卡模板第一行为说明，预检保留原行号并按原标题判断生成方式',()=>{
  const file=require('node:fs').readFileSync(require.resolve('../ops-assets/product-title-template.xlsx'));
  const sheet=XLSX.read(file,{type:'buffer'}).Sheets['商品标题'];
  assert.match(sheet.A1.v,/有原标题则优化，留空则新建/);
  assert.equal(sheet.A2.v,'商品名称');
  assert.equal(sheet.E2.v,'原标题');
  for (const data of [sheet, XLSX.read(XLSX.utils.sheet_to_csv(sheet),{type:'string',raw:true}).Sheets.Sheet1]) {
    const rows=Batch.sheetRows(Batch.readSheet(data,XLSX.utils));
    assert.deepEqual(rows.map(r=>r.line),[3,4,5]);
    assert.deepEqual(rows.map(r=>inspect(r.data).record.titleMode),['create','optimize','create']);
  }
});

test('Excel 和 CSV 识别五列、保留空行后的行号和两种生成方式',()=>{
  const values=[
    ['商品名称','商品图片链接','商品简介','商品链接','原标题'],
    ['保温杯',image,'500ml，304 不锈钢','',''],
    [],
    ['运动手表','','硅胶表带','','手表']
  ];
  for (const bookType of ['xlsx','csv']) {
    const book=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(values),'商品');
    const buffer=XLSX.write(book,{bookType,type:'buffer'});
    const sheet=XLSX.read(buffer,{type:'buffer',raw:true}).Sheets;
    const rows=Batch.sheetRows(Batch.readSheet(Object.values(sheet)[0],XLSX.utils));
    assert.deepEqual(rows.map(r=>r.line),[2,4]);
    assert.equal(rows[0].data.imageLinks,image);
    assert.equal(rows[0].data.productUrl,'');
    const first=inspect(rows[0].data,[{ok:true,url:image}]).record;
    assert.equal(first.titleMode,'create');
    assert.match(first.variants[0],/500ml/);
    assert.equal(inspect(rows[1].data).record.titleMode,'optimize');
  }
});

test('仅商品名时按信息量判断，缺少商品主体不能用数字、规格或占位词代替',()=>{
  for (const productName of ['保温杯','吉伊卡哇毛绒挂件','气囊按摩梳']) {
    assert.equal(inspect({productName}).status,'pending',productName);
  }
  for (const productName of ['新品001','500ml','黑色 500ml 304 不锈钢','不锈钢','商品','123456','']) {
    assert.equal(inspect({productName}).status,'error',productName);
  }
  assert.equal(inspect({productName:'500ml 304不锈钢保温杯'}).status,'ready');
  const incomplete={productName:'保温杯',sellingPoints:'暂无'};
  assert.match(inspect(incomplete).reason,/容量或材质/);
  assert.equal(inspect({...incomplete,sellingPoints:'陶瓷内胆'}).status,'ready');
});

test('图片分隔、校验和去重，不将未确认颜色当成卖点',()=>{
  const second='https://cdn.example.test/b.webp';
  const imageLinks=[image,second,image].join('; ');
  assert.deepEqual(Batch.images(imageLinks),[image,second]);
  assert.deepEqual(Batch.images([image,second,image].join('；')),[image,second]);
  const data={imageLinks,productName:'保温杯'};
  const checked=inspect(data,[{url:image,ok:true,color:'蓝色'},{url:second,ok:true}]);
  assert.equal(checked.status,'pending');
  assert.deepEqual(checked.record.imageLinks,[image,second]);
  assert.equal(checked.record.image,image);
  assert.doesNotMatch(checked.record.variants[0],/蓝色/);
  assert.match(inspect(data,[{ok:true},{ok:false}]).reason,/第 2 张图片无法加载/);
  for (const bad of ['file:///tmp/photo.jpg','javascript:alert(1)','https://user:pwd@example.test/a','https://bad url','no-link']) {
    assert.match(inspect({...data,imageLinks:image+';'+bad}).reason,/图片链接格式/);
  }
});

test('粘贴链接逐行匹配，未匹配可以补填，空白原标题按新建处理',()=>{
  const rows=Batch.linkRows(productUrl+'\n\nhttps://example.test/item/2\r\n无效');
  assert.deepEqual(rows.map(r=>r.line),[1,3,4]);
  const [ok,missing,invalid]=rows.map(row=>inspect(row.data));
  assert.equal(ok.status,'ready');
  assert.equal(ok.record.titleMode,'create');
  assert.equal(ok.record.productName,state.reviewAnalyses[0].productName);
  assert.match(missing.reason,/未匹配/);
  assert.match(invalid.reason,/格式/);
  assert.equal(inspect({...rows[1].data,productName:'短毛绒挂件'}).status,'ready');
});

test('仅导出未处理的行、行号和原因，修复后的表格可直接复用',()=>{
  const rows=Batch.sheetRows([
    {商品名称:'保温杯',商品图片链接:'',商品简介:''},
    {商品名称:'帆布包',商品图片链接:'',商品简介:'米色'},
    {商品名称:'毛绒挂件',商品图片链接:'失效链接',商品简介:'短毛绒'}
  ]).map(row=>({...row,...inspect(row.data)}));
  const problems=Batch.exportProblems(rows);
  assert.deepEqual(problems.map(row=>[row.原行号,row.预检状态]),[[2,'待补充'],[4,'异常']]);
  assert.match(problems[1].处理建议,/图片链接/);
  problems[0].商品简介='350ml';
  problems[1].商品图片链接='';
  assert.deepEqual(Batch.sheetRows(problems).map(row=>inspect(row.data).status),['ready','ready']);
});

test('拒绝不认识的表头，保留旧模板的文本 ID 并提示数字精度问题',()=>{
  assert.throws(()=>Batch.sheetRows([{商品图片链接:image}]),/表头/);
  const id=state.reviewAnalyses[0].productId;
  const [number,text]=Batch.sheetRows([{商品ID:Number(id)},{商品ID:id}]);
  assert.match(inspect(number.data).reason,/精度/);
  assert.equal(inspect(text.data).record.productId,id);
});
