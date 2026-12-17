// 样品库存。原型使用浏览器本地数据，订单状态是占用和发货的唯一依据。
(() => {
  'use strict';
  const S = window.CRMStore, today = S.todayIso, orders = S.getSampleOrders;
  const key = 'chaoren-crm-commerce-v1';
  const id = () => crypto.randomUUID();
  const now = () => new Date().toLocaleString('sv-SE').slice(0,16);
  const e = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = n => n == null || n === '' ? '—' : Number(n).toLocaleString('zh-CN',{maximumFractionDigits:2});
  const sum = (rows,field) => rows.reduce((n,r)=>n+(Number(r[field])||0),0);
  const unique = list => [...new Set(list.filter(Boolean))];
  const byId = (rows,k) => rows.find(r=>r.id===k);
  const toast = msg => window.__crmBridge.showToast(msg);
  const user = () => S.getCurrentAccount().name;
  const stockKey = it => it.stockId || 'main:' + (it.merchantCode || JSON.stringify([it.sku,it.spec]));
  const reserved = o => ['待审核','待发货'].includes(o.status);
  const shipped = o => ['已发货','已签收'].includes(o.status);
  const empty = () => ({stocks:[],moves:[]});
  let db = JSON.parse(localStorage.getItem(key) || 'null');
  function save(){
    try { localStorage.setItem(key, JSON.stringify(db)); }
    catch (err) {
      db = JSON.parse(localStorage.getItem(key) || 'null') || empty();
      throw Error('本地空间不足，本次更改未保存');
    }
  }
  function init(){
    if (db) return;
    db = empty();
    const opening = new Map();
    for(const o of orders()) for(const it of o.items){
      const k = stockKey(it);
      if(!opening.has(k)){
        const index = db.stocks.length;
        db.stocks.push({id:k,sku:it.sku,spec:it.spec,warehouse:'重庆样品仓',code:it.merchantCode || 'SP-'+(index+101),
          barcode69:(o.barcode69||'').split(/[,、\s]+/)[o.items.indexOf(it)]||'',category:o.category,unitPrice:it.unitPrice,limit:3});
        opening.set(k,[16,2,0,8,1,6][index] ?? 0);
      }
      if (shipped(o)||reserved(o)) opening.set(k,opening.get(k)+Number(it.qty));
    }
    opening.forEach((qty,stockId)=>db.moves.push({stockId,qty,kind:'期初入库',at:'2026-10-01 09:00',actor:'系统',note:'演示库存'}));
    db.stocks.push({id:'demo-one',sku:'草莓熊毛绒钥匙扣',spec:'粉色 · 10cm',warehouse:'广州样品仓',code:'DIS-KEY-P',category:'迪士尼-毛绒',barcode69:'6977653621590',unitPrice:19.9,limit:2});
    db.moves.push({stockId:'demo-one',qty:1,kind:'期初入库',at:'2026-12-01 09:00',actor:'系统',note:'演示库存'});
    save();
  }
  function inventory(skip){
    init();
    const moves = [...db.moves];
    for(const o of orders()){
      if(o.id===skip || !(reserved(o)||shipped(o))) continue;
      for(const item of o.items) moves.push({stockId:stockKey(item),qty:reserved(o)?0:-item.qty,held:reserved(o)?+item.qty:0,
        kind:reserved(o)?'申样占用':'寄样出库',note:o.id+' · '+o.creatorName,actor:o.sender,
        at:reserved(o)?o.createdAt:o.stockOutAt?new Date(o.stockOutAt).toLocaleString('sv-SE').slice(0,16):o.shippedAt});
    }
    return db.stocks.map(s=>{
      const events=moves.filter(m=>m.stockId===s.id).sort((a,b)=>b.at.localeCompare(a.at));
      const physical=sum(events,'qty'), held=sum(events,'held'), available=physical-held;
      return {...s,events,physical,held,available,state:available<=0?'缺货':available<=s.limit?'库存紧张':'充足'};
    });
  }
  function validate(items,count,skip,type){
    const stock=inventory(skip), need=new Map();
    if(!items.length || !count) return '请选择样品和达人';
    for(const it of items){
      const k=stockKey(it);
      if(!byId(stock,k)) return '请从库存中选择商品及仓库';
      if(!Number.isSafeInteger(+it.qty)||+it.qty<1) return '申样数量须为正整数';
      need.set(k,(need.get(k)||0)+it.qty*count);
    }
    for(const [k,n] of need){
      const s=byId(stock,k);
      if(n>s.available) return `${s.sku} · ${s.warehouse} 仅可寄 ${s.available} 件，本次共需 ${n} 件`;
    }
    return window.GoalModel.validateItems(items,count,skip,type);
  }
  function bindStock(row,it,people=1){
    const find=k=>row.querySelector(`[data-key="${k}"],[data-i-field="${k}"]`);
    const input=find('sku'), qty=find('qty'), stocks=inventory();
    const list=document.createElement('div'), hint=document.createElement('small');
    list.className='bz-stock-picker';
    list.setAttribute('popover','manual');
    list.setAttribute('role','listbox');
    list.id='stock-'+id();
    input.setAttribute('role','combobox');
    input.setAttribute('aria-expanded','false');
    input.setAttribute('aria-controls',list.id);
    input.setAttribute('aria-autocomplete','list');
    input.placeholder='搜索样品 / SKU / 条码';
    input.autocomplete='off';
    hint.className='biz-available';
    input.after(list,hint);
    const goal=document.createElement('div');
    goal.className='g-assignment';
    (row.matches('tr')?input.closest('td'):row).append(goal);
    const syncGoal=window.CrmGoals.bindItem(row,it,people,goal);
    const label=s=>`${s.sku} · ${s.spec} · ${s.warehouse} [${s.code}]`;
    let choices=[],active=-1;
    function hide(){
      list.hidePopover();
      input.setAttribute('aria-expanded','false');
      input.removeAttribute('aria-activedescendant');
      window.removeEventListener('scroll',position,true);
      window.removeEventListener('resize',position);
    }
    function position(){
      if(!input.isConnected)return hide();
      const rect=input.getBoundingClientRect();
      const width=Math.min(innerWidth-24,Math.max(rect.width,425));
      const above=innerHeight-rect.bottom<260&&rect.top>innerHeight-rect.bottom;
      Object.assign(list.style,{width:width+'px',left:Math.min(rect.left,innerWidth-width-12)+'px',
        top:above?'auto':(rect.bottom+5)+'px',bottom:above?(innerHeight-rect.top+5)+'px':'auto',
        maxHeight:Math.min(288,above?rect.top-18:innerHeight-rect.bottom-18)+'px'});
    }
    function show(search){
      const q=search.trim().toLowerCase();
      choices=stocks.filter(s=>(label(s)+' '+s.barcode69).toLowerCase().includes(q));
      active=-1;
      list.innerHTML=choices.map((s,i)=>`<div role="option" id="${list.id}-${i}" data-index="${i}" aria-selected="false">
        <div><strong>${e(s.sku)}</strong><small>${e([s.spec,s.code,s.warehouse].join(' · '))}</small></div>
        ${tag(s.available?'可寄 '+s.available+' 件':'缺货',s.available?'ok':'bad')}</div>`).join('')||'<div>未找到样品，请先在库存管理中新增</div>';
      if(!list.matches(':popover-open'))list.showPopover();
      input.setAttribute('aria-expanded','true');
      position();
      window.addEventListener('scroll',position,true);
      window.addEventListener('resize',position);
    }
    function pick(s){
      input.value=s.sku;
      it.stockId=s.id;
      sync();
      hide();
    }
    list.onmousedown=ev=>ev.preventDefault();
    list.onclick=ev=>{
      ev.preventDefault();
      const option=ev.target.closest('[role=option]');
      if(option)pick(choices[option.dataset.index]);
    };
    input.onkeydown=ev=>{
      if(ev.isComposing)return;
      if(ev.key==='Escape')return hide();
      if(ev.key==='Enter'){
        ev.preventDefault();
        if(active>=0||choices.length===1)pick(choices[Math.max(active,0)]);
        qty.focus();qty.select();return;
      }
      if(!['ArrowDown','ArrowUp'].includes(ev.key))return;
      ev.preventDefault();
      if(!list.matches(':popover-open'))show('');
      if(!choices.length)return;
      if(active>=0)list.children[active].setAttribute('aria-selected','false');
      active=ev.key==='ArrowDown'?(active+1)%choices.length:(active<=0?choices.length:active)-1;
      const option=list.children[active];
      option.setAttribute('aria-selected','true');
      input.setAttribute('aria-activedescendant',option.id);
      option.scrollIntoView({block:'nearest'});
    };
    function sync(){
      const v=input.value.trim();
      const chosen=byId(stocks,it.stockId);
      const hits=chosen && v===chosen.sku ? [chosen] : stocks.filter(s=>v && [label(s),s.code,s.sku,s.barcode69].includes(v));
      const s=hits.length===1?hits[0]:null;
      it.stockId=input.dataset.stockId=s?.id||'';
      it.sku=s?.sku||v;
      for(const k of ['spec','category','barcode69']){
        it[k]=s?.[k]||'';
        if(find(k)){find(k).readOnly=true;find(k).value=it[k];}
      }
      const n=+qty.value*people;
      hint.textContent=s?`${s.warehouse} · 可寄 ${s.available} 件${n>s.available?'，缺 '+(n-s.available)+' 件':people>1?'，共需 '+n+' 件':''}`:v?'请选择库存中的样品及规格':'按仓库和规格匹配库存';
      hint.classList.toggle('low',!!s && n>s.available);
      input.title=s?label(s):v;
      syncGoal();
    }
    if(it.stockId) input.value=byId(stocks,it.stockId)?.sku||'';
    input.addEventListener('focus',()=>{input.select();show('');});
    input.addEventListener('click',()=>{if(!list.matches(':popover-open'))show('');});
    input.addEventListener('blur',hide);
    input.addEventListener('change',()=>{const s=byId(stocks,it.stockId);if(s)input.value=s.sku;});
    input.addEventListener('input',()=>{sync();show(input.value);});
    qty.addEventListener('input',sync);
    sync();
  }
  const itemFromRow = row=>{
    const s=byId(db.stocks,row.querySelector('[data-key=sku]').dataset.stockId);
    return s?{stockId:s.id,...row.goalValues(),sku:s.sku,merchantCode:s.code,unitPrice:s.unitPrice,warehouse:s.warehouse}:{};
  };

  let root, f={}, handlers=[];
  const title = (a,b='')=>`<strong>${e(a||'—')}</strong>${b?`<small>${e(b)}</small>`:''}`;
  const tag = (name,tone='')=>`<span class="bz-tag ${tone}">${e(name)}</span>`;
  const btn = (text,fn,style='link')=>`<button type="button" class="bz-${style}" data-bz="${handlers.push(fn)-1}">${e(text)}</button>`;
  const main = (text,fn)=>btn(text,fn,'primary');
  const alt = (text,fn)=>btn(text,fn,'alt');
  const options=(list,val='')=>list.map(it=>{
    const [v,t]=Array.isArray(it)?it:[it,it];
    return `<option value="${e(v)}" ${val===v?'selected':''}>${e(t)}</option>`;
  }).join('');
  const field=(key,label,control,full=false)=>`<label class="${full?'bz-full':''}"><span>${label}${control.includes(' required')?'<i> *</i>':''}</span>${control}</label>`;
  const input=(k,l,val='',attr='',wide=false)=>field(k,l,`<input name="${k}" value="${e(val)}" ${attr}>`,wide);
  const number=(k,l,v='',attr='required')=>input(k,l,v,`type="number" min="0" ${attr}`);
  const hint=t=>`<div class="bz-note bz-full">${e(t)}</div>`;
  const filter=(key,label,items)=>`<select aria-label="${label}" name="${key}">${options([['',label],...items],f[key])}</select>`;
  const keyword=placeholder=>`<input type="search" name="q" value="${e(f.q)}" placeholder="${placeholder}" aria-label="${placeholder}">`;
  const dates=()=>`<div class="bz-dates"><input aria-label="开始日期" type="date" name="from" value="${e(f.from)}">至<input aria-label="结束日期" type="date" name="to" value="${e(f.to)}"></div>`;
  const within=date=>(!f.from||date>=f.from)&&(!f.to||date.slice(0,10)<=f.to);
  const match=(...parts)=>!f.q || parts.join(' ').toLowerCase().includes(f.q.toLowerCase());
  const check=(key,val)=>!f[key]||f[key]===val;
  const tabs=(key,choices)=>`<div class="bz-tabs">${choices.map(([k,l])=>btn(l,()=>{f[key]=k;paint();},(f[key]||choices[0][0])===k?'selected':'tab')).join('')}</div>`;
  function table(cols,rows){
    return `<div class="bz-scroll"><table><thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')||`<tr><td class="bz-empty" colspan="${cols.length}">暂无记录</td></tr>`}</tbody></table></div>`;
  }
  function page(name,actions,stats,filters,nav,renderTable,foot=''){
    root.innerHTML=`<div class="biz-page" data-view="inventory">
      <div class="crmi-head"><h1>${name}</h1><div class="crmi-actions">${actions}</div></div>
      <section class="bz-kpis">${stats.map(([l,v,desc,tone])=>`<div><span>${l}</span><b class="${tone||''}">${e(v)}</b><small>${e(desc)}</small></div>`).join('')}</section>
      <section class="bz-panel">
        <form class="bz-filters">${filters}<button type="submit" class="bz-primary">搜索</button></form>
        <div class="bz-toolbar">${nav}</div><div class="bz-results"></div>${foot?`<div class="bz-foot">${foot}</div>`:''}
      </section></div>`;
    const box=root.querySelector('.biz-page');
    box.onclick=ev=>{const b=ev.target.closest('[data-bz]');if(b) handlers[b.dataset.bz]();};
    const form=box.querySelector('form');
    const results=box.querySelector('.bz-results');
    const firstRowHandler=handlers.length;
    function updateTable(){
      // 保留工具栏按钮，仅替换结果行及其操作。
      handlers.length=firstRowHandler;
      results.innerHTML=renderTable();
    }
    updateTable();
    form.onsubmit=ev=>{
      ev.preventDefault();
      const filters=read(form);
      if(filters.from && filters.to && filters.from>filters.to) return toast('结束日期不能早于开始日期');
      Object.assign(f,filters);updateTable();
    };
    form.onchange=ev=>{if(!ev.target.matches('[type=search]'))form.requestSubmit();};
    const search=form.elements.q;
    const updateSearch=()=>{
      const q=search.value.trim();
      if(q===(f.q||'')) return;
      f.q=q;
      updateTable();
    };
    search.oninput=ev=>{if(!ev.isComposing)updateSearch();};
    search.oncompositionend=updateSearch;
  }
  function read(form){return Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,typeof v==='string'?v.trim():v]));}
  function modal(name,html,ok,submit='保存',width=640){
    const {body,close}=window.__crmV3.openModalShell(name,`<form class="bz-form">${html}
      <div class="bz-error bz-full" role="alert"></div><footer class="bz-full"><button type="button" class="bz-alt">取消</button><button class="bz-primary">${submit}</button></footer></form>`,width);
    const form=body.querySelector('form');
    form.querySelector('footer button').onclick=close;
    form.onkeydown=ev=>{if(ev.key==='Escape') close();};
    form.onsubmit=async ev=>{
      ev.preventDefault();
      const button=form.querySelector('footer .bz-primary');
      button.disabled=true;
      try{
        const after=await ok(read(form),form);
        save();
        close();
        if(typeof after==='function') after(); else {paint();toast(after||'保存成功');}
      } catch(err){form.querySelector('.bz-error').textContent=err.message;button.disabled=false;}
    };
    return form;
  }
  function requireThat(test,msg){if(!test)throw Error(msg);}
  const upsert=(arr,row)=>{const old=byId(arr,row.id); if(old) Object.assign(old,row); else arr.unshift(row);};
  const group=(rows,getKey)=>{
    const m=new Map();
    for(const r of rows){const k=getKey(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);}
    return [...m];
  };
  function stockForm(s={}){
    modal(s.id?'编辑样品资料':'新增样品',
      input('sku','样品名称',s.sku,'required',true)+input('code','SKU 编码',s.code,'required')+input('spec','规格',s.spec,'required')+
      input('warehouse','仓库',s.warehouse||'重庆样品仓','required')+input('barcode69','69码（商品条码）',s.barcode69)+
      input('category','品类',s.category,'list="bz-goal-cats"')+`<datalist id="bz-goal-cats">${window.GoalModel.get(window.GoalModel.current()).live.cats.map(c=>`<option value="${e(c.name)}"></option>`).join('')}</datalist>`+number('unitPrice','样品成本（元）',s.unitPrice||0,'step="0.01" required')+
      number('limit','安全库存（件）',s.limit??3)+(s.id?'':number('qty','当前库存（件）',0))+
      window.__crmOps.noteField(s.note),
      v=>{
        requireThat(v.sku&&v.code&&v.spec&&v.warehouse,'请完整填写样品资料');
        requireThat(!db.stocks.some(x=>x.id!==s.id&&x.code===v.code&&x.warehouse===v.warehouse),'此仓库已有该样品，请在列表中修改库存');
        const stockId=s.id||id();
        upsert(db.stocks,{...v,id:stockId});
        if(!s.id) db.moves.unshift({stockId,qty:+v.qty,actor:user(),at:now(),kind:'期初入库'});
        f={};
      });
  }
  function adjust(s){
    const form=modal('修改库存',
      `<div class="bz-full bz-stock-summary">${title(s.sku,[s.spec,s.warehouse].join(' · '))}
        <div>当前库存 <b>${fmt(s.physical)} 件</b>　已占用 <b>${fmt(s.held)} 件</b></div>
      </div>`+
      input('qty','修改后库存（件）','','type="number" min="0" step="1" required placeholder="填写实际总数，包含已占用的样品"',true)+
      '<div class="bz-full bz-stock-preview" role="status"></div>'+
      input('note','修改原因（选填）','','maxlength="160" placeholder="例如，到货补充或样品损坏"',true),
      v=>{
        const current=byId(inventory(),s.id);
        const total=Number(v.qty);
        requireThat(v.qty!=='' && Number.isSafeInteger(total) && total>=0,'请输入 0 或正整数');
        requireThat(total>=current.held,`已有 ${current.held} 件被占用，库存不能低于此数量`);
        requireThat(total!==current.physical,'库存数量没有变化');
        db.moves.unshift({stockId:s.id,kind:'修改库存',qty:total-current.physical,before:current.physical,after:total,
          note:v.note,at:now(),actor:user()});
        return `库存已改为 ${fmt(total)} 件，可寄 ${fmt(total-current.held)} 件`;
      },'确认修改',450);
    const qty=form.elements.qty, preview=form.querySelector('.bz-stock-preview');
    const submit=form.querySelector('footer .bz-primary');
    function update(){
      const n=qty.valueAsNumber;
      const error=qty.validity.badInput||qty.value!==''&&(!Number.isSafeInteger(n)||n<0)?'请输入 0 或正整数':
        n<s.held?`已有 ${fmt(s.held)} 件被占用，库存至少要填 ${fmt(s.held)} 件`:'';
      preview.classList.toggle('invalid',!!error);
      preview.textContent=error || (qty.value===''?`当前可寄 ${fmt(s.available)} 件`:
        n===s.physical?'库存数量没有变化':`修改后可寄 ${fmt(n-s.held)} 件`);
      submit.disabled=!!error||qty.value===''||n===s.physical;
    }
    qty.oninput=update;
    update();
    qty.focus();
  }
  function stockRecords(s){
    const rows=s.events.map(m=>[
      e(m.at),e(m.kind),m.held?`占用 ${fmt(m.held)} 件`:
        m.before!=null?`${fmt(m.before)} → ${fmt(m.after)} 件`:`${m.qty>0?'+':''}${fmt(m.qty)} 件`,
      e(m.actor),e(m.note||'—')]);
    const {mask}=window.__crmV3.openModalShell('库存记录',
      `<div class="biz-page bz-stock-history">${title(s.sku,[s.spec,s.warehouse].join(' · '))}
        ${table(['时间','操作','数量','操作人 / 跟进人','原因 / 关联单号'],rows)}</div>`,780);
    mask.querySelector('[data-modal-close]').onkeydown=ev=>{if(ev.key==='Escape')mask.classList.remove('open');};
    mask.querySelector('[data-modal-close]').focus();
  }
  const reviewed = r=>db.moves.some(m=>m.returnId===r.id);
  function inspect(r,done){
    init();
    const o=byId(orders(),r.sampleOrderId);
    if(!o || !shipped(o) || o.creatorName!==r.creatorName) return toast('请先在退样管理中核对并关联同一达人的已发货申样单');
    const items=group(o.items,stockKey).map(([k,rows])=>({k,sku:rows[0].sku,spec:rows[0].spec,
      max:sum(rows,'qty')-sum(db.moves.filter(m=>m.orderId===o.id&&m.stockId===k),'checked')}));
    modal('退样验收',hint(o.id+' · '+r.creatorName+' ｜ '+r.itemsText)+items.map((it,i)=>
      `<strong class="bz-full">${e(it.sku)} · ${e(it.spec)}（最多 ${it.max} 件）</strong>`+
      number('ok'+i,'合格入库',0)+number('bad'+i,'异常隔离',0)).join('')+
      input('note','验收备注','','',true),v=>{
        const moves=items.map((it,i)=>{
          const qty=+v['ok'+i],bad=+v['bad'+i],checked=qty+bad;
          requireThat(checked<=it.max,'验收数量超出剩余可退件数');
          return {stockId:it.k,qty,bad,checked,returnId:r.id,orderId:o.id,actor:user(),at:now(),kind:'退样验收',note:[r.id,bad?'隔离 '+bad+' 件':'',v.note].filter(Boolean).join(' · ')};
        }).filter(m=>m.checked);
        requireThat(moves.length&&!reviewed(r),'请输入验收数量，已处理的退样单不能重复验收');
        db.moves.unshift(...moves);
        return ()=>{done();toast('已验收，仅合格样品计入可寄库存');};
      },'确认验收');
  }
  function stockTable(all){
    const rows=all.filter(s=>match(s.sku,s.code,s.spec,s.barcode69,s.category)&&check('warehouse',s.warehouse));
    if(f.tab==='moves'){
      const moves=rows.flatMap(s=>s.events.map(m=>({...m,s}))).filter(m=>within(m.at)).sort((a,b)=>b.at.localeCompare(a.at));
      return table(['时间','样品 / 规格','仓库','业务','库存变化','占用数量','操作人 / 跟进人','关联单号 / 原因'],moves.map(m=>[
        e(m.at),title(m.s.sku,m.s.spec),e(m.s.warehouse),tag(m.kind),tag((m.qty>0?'+':'')+m.qty,m.qty<0?'warn':'ok'),fmt(m.held||0),e(m.actor),e(m.note||'—')]));
    }
    return table(['样品名称','69码','品类','规格','当前库存','已占用','可寄数量','备注','操作'],rows.map(s=>[
      btn(s.sku,()=>stockForm(s),'stock-name')+`<small>${e(s.code)}</small>`,
      `<span class="bz-stock-barcode">${e(s.barcode69||'-')}</span>`,e(s.category||'-'),
      title(s.spec,s.warehouse),fmt(s.physical),fmt(s.held),
      `<span class="bz-stock-count ${s.available<=0?'empty':s.state==='充足'?'enough':'low'}" title="${e(s.state)}">${fmt(s.available)} 件</span>`,
      btn(s.note||'+ 添加备注',()=>window.__crmOps.editRecordNote(s.sku,s.note,note=>{
        byId(db.stocks,s.id).note=note;
        save();
        paint();
      }),'record-note sample-note'),
      btn('修改库存',()=>adjust(s))+btn('查看记录',()=>stockRecords(s))]));
  }
  function stockPage(){
    const all=inventory();
    const nav=tabs('tab',[['list','库存明细'],['moves','库存记录']]);
    const filters=keyword('样品名称 / SKU / 69码 / 品类')+filter('warehouse','全部仓库',unique(all.map(s=>s.warehouse)))+(f.tab==='moves'?dates():'');
    page('库存管理',alt('发起申样',apply)+main('＋ 新增样品',()=>stockForm()),
      [['当前库存',fmt(sum(all,'physical')),all.length+' 款样品'],['已占用',fmt(sum(all,'held')),'待审核与待发货'],['可寄数量',fmt(sum(all,'available')),'当前库存 − 已占用','blue']],filters,nav,()=>stockTable(all),'申样时自动占用，撤回或驳回后释放。发货后自动扣减库存，退样验收合格后自动补回。');
  }

  function apply(){
    window.__crmOps.openNewSampleApply({source:'commerce'});
    window.__crmSwitchExtView('samples');
  }
  function paint(){
    handlers=[];
    stockPage();
  }
  function render(el){
    init();
    root=el;
    f={};
    paint();
  }
  window.CrmCommerce={
    openStock(k){
      window.__crmSwitchExtView('inventory');
      const s=byId(inventory(),k);
      if(s){f={q:s.code,warehouse:s.warehouse};paint();}
    },
    itemInfo:k=>{const s=byId(db.stocks,k);return {merchantCode:s.code,unitPrice:s.unitPrice,warehouse:s.warehouse};},
    render,validate,bindStock,itemFromRow,inventory,inspect,reviewed:r=>{init();return reviewed(r);}};
})();
