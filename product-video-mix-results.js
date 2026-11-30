/* 本地已有成片的结果演示：选择、ZIP 下载和大图视频预览。 */
(()=>{
  'use strict';
  const results=Array.isArray(window.ProductMixDemoResults)?window.ProductMixDemoResults:[];
  const view=document.getElementById('generatedView');
  if(!view||!results.length)return;
  const selected=new Set();let busy=false,page=1,pageSize=10;
  const $=id=>document.getElementById(id);
  const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const clock=seconds=>{const total=Math.round(seconds);return Math.floor(total/60)+':'+String(total%60).padStart(2,'0');};
  const size=bytes=>(bytes/1024/1024).toFixed(1)+' MB';
  const downloadIcon='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4"/></svg>';
  document.querySelector('#generatedTab .count-badge').textContent=results.length+' 条';
  const toolbar=document.createElement('div');toolbar.className='mix-result-toolbar';
  toolbar.innerHTML='<div class="mix-selection"><label title="选择所有分页中的视频"><input type="checkbox" id="mixSelectAll" aria-label="全选所有分页的视频">全选</label><span id="mixSelectionCount">已选 0 条</span></div><button type="button" id="mixBatchDownload" class="mix-batch-download" disabled>'+downloadIcon+'批量下载</button>';
  view.before(toolbar);
  const demoNote=results.some(result=>result.demoRepeat)
    ? '基于 '+new Set(results.map(result=>result.url)).size+' 条本地视频重复展示，共 '+results.length+' 条，用于查看分页效果。'
    : '以下为本地已有成片，用于预览和下载演示。';
  view.innerHTML='<div class="mix-demo-note"><span>演示成片</span>'+demoNote+'</div><div class="mix-result-grid"></div><p class="mix-download-status" id="mixDownloadStatus" role="status" aria-live="polite"></p>';
  const pagination=document.createElement('div');pagination.className='mix-results-pagination';
  view.closest('.results-body').after(pagination);
  function renderPage(){
    ({page,pageSize}=window.SharedPagination.normalize(results.length,page,pageSize));
    const offset=(page-1)*pageSize;
    view.querySelector('.mix-result-grid').innerHTML=results.slice(offset,offset+pageSize).map(result=>`
    <article class="mix-result-card" data-result-card="${escape(result.id)}">
      <div class="mix-result-cover">
        <button type="button" class="mix-preview-cover" data-preview="${escape(result.id)}" aria-label="放大查看${escape(result.title)}"><img src="${escape(result.poster)}" alt="${escape(result.title)}封面" loading="lazy"><span class="mix-play"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9 6 9 6-9 6V6Z" fill="currentColor"/></svg></span><span class="mix-duration">${clock(result.duration)}</span></button>
        <label class="mix-result-check"><input type="checkbox" data-select="${escape(result.id)}" aria-label="选择${escape(result.title)}"></label>
      </div>
      <div class="mix-result-info"><div class="mix-result-title"><h3>${escape(result.title)}</h3><span>已完成</span></div><p>${result.width} × ${result.height}<i>·</i>${size(result.size)}</p><div class="mix-result-actions"><a href="${escape(result.url)}" download="${escape(result.fileName)}">${downloadIcon}下载视频</a></div></div>
    </article>`).join('');
    syncSelection();
  }
  function renderPagination(){
    const first=results.length?(page-1)*pageSize+1:0,last=Math.min(page*pageSize,results.length);
    pagination.innerHTML='<span class="mix-page-summary" role="status">共 '+results.length+' 条，显示 '+first+'–'+last+' 条</span>'+window.SharedPagination.render({totalItems:results.length,page,pageSize,label:'视频结果分页',sizeLabel:'每页显示视频数量',disabled:busy});
  }
  function changePage(nextPage,nextSize=pageSize){
    if(busy)return;
    const restoreFocus=pagination.contains(document.activeElement),sizeChanged=nextSize!==pageSize;
    page=nextPage;pageSize=nextSize;renderPage();
    view.closest('.results-body').scrollTop=0;
    if(restoreFocus)pagination.querySelector(sizeChanged?'[data-selector-page-size]':'[aria-current="page"]')?.focus({preventScroll:true});
  }
  const viewer=document.createElement('dialog');viewer.id='mixResultViewer';viewer.className='mix-result-viewer';
  viewer.innerHTML='<div class="mix-viewer-heading"><div><h2 id="mixViewerTitle"></h2><p id="mixViewerMeta"></p></div><button type="button" id="mixCloseViewer" aria-label="关闭视频预览">×</button></div><div class="mix-viewer-stage"><video id="mixViewerVideo" controls playsinline preload="metadata"></video></div><div class="mix-viewer-footer"><span>本地已有演示成片</span><a id="mixViewerDownload">'+downloadIcon+'下载视频</a></div>';
  document.body.append(viewer);
  function syncSelection(){
    const count=selected.size,all=$('mixSelectAll');
    all.checked=count===results.length;all.indeterminate=count>0&&count<results.length;all.disabled=busy;
    $('mixSelectionCount').textContent='已选 '+count+' 条';
    $('mixBatchDownload').disabled=busy||count===0;
    if(!busy)$('mixBatchDownload').innerHTML=downloadIcon+'批量下载'+(count?'（'+count+'）':'');
    view.querySelectorAll('[data-select]').forEach(input=>{input.checked=selected.has(input.dataset.select);input.disabled=busy;input.closest('.mix-result-card').classList.toggle('selected',input.checked);});
    renderPagination();
  }
  function preview(id){
    const result=results.find(item=>item.id===id);if(!result)return;
    $('mixViewerTitle').textContent=result.title;
    $('mixViewerMeta').textContent=clock(result.duration)+' · '+result.width+' × '+result.height+' · '+size(result.size);
    const video=$('mixViewerVideo');video.src=result.url;video.poster=result.poster;
    $('mixViewerDownload').href=result.url;$('mixViewerDownload').download=result.fileName;
    viewer.showModal();video.play()?.catch(()=>{});
  }
  function directDownload(result){const link=document.createElement('a');link.href=result.url;link.download=result.fileName;document.body.append(link);link.click();link.remove();}
  function saveBlob(blob,name){const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  async function batchDownload(){
    if(busy||selected.size===0)return;
    const chosen=results.filter(result=>selected.has(result.id));
    if(location.protocol==='file:'){
      const archived=results.filter(result=>!result.demoRepeat);
      if(chosen.length===archived.length&&chosen.every(result=>!result.demoRepeat)){
        directDownload({url:'./product-video-mix-media/all-demo-videos.zip',fileName:'商品视频_'+chosen.length+'条.zip'});
        $('mixDownloadStatus').textContent='全部 '+chosen.length+' 条演示视频已打包，ZIP 下载已开始。';
        return;
      }
      chosen.forEach(directDownload);
      $('mixDownloadStatus').textContent='已请求下载 '+chosen.length+' 条视频。如浏览器提示，请允许下载多个文件。';
      return;
    }
    busy=true;syncSelection();
    try{
      const entries=[];
      for(let index=0;index<chosen.length;index++){
        $('mixBatchDownload').textContent='打包中 '+(index+1)+' / '+chosen.length;
        $('mixDownloadStatus').textContent='正在准备视频，请稍候…';
        const result=chosen[index],response=await fetch(result.url,{credentials:'same-origin'});
        if(!response.ok)throw new Error('视频文件读取失败：'+result.title);
        const bytes=new Uint8Array(await response.arrayBuffer());
        if(bytes.length!==result.size)throw new Error('视频文件不完整，请刷新后重试。');
        entries.push({name:result.fileName,data:bytes});
      }
      const bytes=window.ProductMixZip.createZip(entries);
      saveBlob(new Blob([bytes],{type:'application/zip'}),'商品视频_'+chosen.length+'条.zip');
      $('mixDownloadStatus').textContent='已打包 '+chosen.length+' 条视频，ZIP 下载已开始。';
    }catch(error){$('mixDownloadStatus').textContent=error.message||'下载失败，请重试。';}
    finally{busy=false;syncSelection();}
  }
  $('mixSelectAll').addEventListener('change',event=>{selected.clear();if(event.target.checked)results.forEach(result=>selected.add(result.id));syncSelection();});
  $('mixBatchDownload').addEventListener('click',batchDownload);
  pagination.addEventListener('click',event=>{const button=event.target.closest('[data-selector-page]');if(button&&!button.disabled)changePage(Number(button.dataset.selectorPage));});
  pagination.addEventListener('change',event=>{if(event.target.matches('[data-selector-page-size]'))changePage(1,Number(event.target.value));});
  view.addEventListener('change',event=>{const input=event.target.closest('[data-select]');if(!input)return;if(input.checked)selected.add(input.dataset.select);else selected.delete(input.dataset.select);syncSelection();});
  view.addEventListener('click',event=>{const button=event.target.closest('[data-preview]');if(button)preview(button.dataset.preview);});
  $('mixCloseViewer').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('close',()=>{$('mixViewerVideo').pause();$('mixViewerVideo').removeAttribute('src');$('mixViewerVideo').load();});
  viewer.addEventListener('click',event=>{if(event.target!==viewer)return;const rect=viewer.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)viewer.close();});
  renderPage();
})();
