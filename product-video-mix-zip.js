/* ZIP STORE 打包：视频文件已压缩，保持原始 MP4 内容及中文文件名。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ProductMixZip=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const table=new Uint32Array(256);
  for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0;}
  function crc32(bytes){let crc=0xffffffff;for(const byte of bytes)crc=table[(crc^byte)&255]^(crc>>>8);return(crc^0xffffffff)>>>0;}
  function createZip(files){
    if(!files.length||files.length>65535)throw new Error('请选择有效数量的视频。');
    const encoder=new TextEncoder(),entries=[],chunks=[];
    let offset=0;
    const now=new Date(),time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1),date=((Math.max(1980,now.getFullYear())-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
    for(const file of files){
      const name=encoder.encode(file.name),data=file.data instanceof Uint8Array?file.data:new Uint8Array(file.data);
      if(name.length>65535||data.length>0xffffffff)throw new Error('文件过大，无法打包。');
      const crc=crc32(data),header=new Uint8Array(30+name.length),view=new DataView(header.buffer);
      view.setUint32(0,0x04034b50,true);view.setUint16(4,20,true);view.setUint16(6,0x800,true);view.setUint16(10,time,true);view.setUint16(12,date,true);view.setUint32(14,crc,true);view.setUint32(18,data.length,true);view.setUint32(22,data.length,true);view.setUint16(26,name.length,true);header.set(name,30);
      entries.push({name,data,crc,offset});chunks.push(header,data);offset+=header.length+data.length;
    }
    const centralOffset=offset;
    for(const entry of entries){
      const header=new Uint8Array(46+entry.name.length),view=new DataView(header.buffer);
      view.setUint32(0,0x02014b50,true);view.setUint16(4,20,true);view.setUint16(6,20,true);view.setUint16(8,0x800,true);view.setUint16(12,time,true);view.setUint16(14,date,true);view.setUint32(16,entry.crc,true);view.setUint32(20,entry.data.length,true);view.setUint32(24,entry.data.length,true);view.setUint16(28,entry.name.length,true);view.setUint32(42,entry.offset,true);header.set(entry.name,46);chunks.push(header);offset+=header.length;
    }
    if(offset>0xffffffff)throw new Error('所选视频过大，请分批下载。');
    const end=new Uint8Array(22),view=new DataView(end.buffer);
    view.setUint32(0,0x06054b50,true);view.setUint16(8,entries.length,true);view.setUint16(10,entries.length,true);view.setUint32(12,offset-centralOffset,true);view.setUint32(16,centralOffset,true);chunks.push(end);
    const output=new Uint8Array(offset+end.length);let cursor=0;
    for(const chunk of chunks){output.set(chunk,cursor);cursor+=chunk.length;}
    return output;
  }
  return{createZip,crc32};
});
