'use strict';
const crypto=require('node:crypto');
const zlib=require('node:zlib');
const {BridgeError}=require('./store.cjs');
const fail=msg=>{throw new BridgeError(400,msg)};
function checkNames(files){
  const seen=new Set();
  for(const f of files){
    const key=f.name.normalize('NFC').toLowerCase();
    if(/[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(key)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/.test(key))fail('请更换无效附件名');
    if(seen.has(key))fail('同批附件重名，请更名后提交');
    seen.add(key);
  }
}
function missing(rule,files){
  if(!rule||rule==='report')return '';
  const valid=Array.isArray(files)&&files.length<=8&&files.some(f=>{
    if(typeof f?.data!=='string'||!f.data.length||f.data.length>1048576)return false;
    if(rule==='file')return true;
    const b=Buffer.from(f.data,'base64');
    if(/\.png$/i.test(f.name))return b.length>=57&&b.subarray(0,16).toString('hex')==='89504e470d0a1a0a0000000d49484452'&&b.readUInt32BE(16)>0&&b.readUInt32BE(20)>0&&b.includes(Buffer.from('IDAT'))&&b.subarray(-8).toString('hex')==='49454e44ae426082';
    return /\.jpe?g$/i.test(f.name)&&b.length>24&&b.readUIntBE(0,3)===0xffd8ff&&b.includes(Buffer.from([255,218]))&&b.readUInt16BE(b.length-2)===0xffd9;
  });
  return valid?'':'待补交 · 请附上'+(rule==='image'?'有效的 PNG 或 JPG 成稿':'至少一个非空成果文件')+'，执行报告不能替代附件。';
}
function crc32(data){
  let crc=-1;
  for(const octet of data){
    crc^=octet;
    for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return (~crc)>>>0;
}
// UTF-8, single disk, bounded by group storage. No external archiver or local file access.
function bundle(files){
  checkNames(files);
  const chunks=[],index=[];
  let offset=0,central=0;
  for(const f of files){
    const name=Buffer.from(f.name),raw=Buffer.from(f.data,'base64'),zip=zlib.deflateRawSync(raw);
    const local=Buffer.alloc(30),entry=Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20,4); local.writeUInt16LE(0x800,6);
    local.writeUInt16LE(8,8); local.writeUInt16LE(33,12); local.writeUInt32LE(crc32(raw),14);
    local.writeUInt32LE(zip.length,18); local.writeUInt32LE(raw.length,22); local.writeUInt16LE(name.length,26);
    entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(20,4); local.copy(entry,6,4); entry.writeUInt32LE(offset,42);
    chunks.push(local,name,zip);index.push(entry,name);
    offset+=local.length+name.length+zip.length;central+=entry.length+name.length;
  }
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);
  end.writeUInt32LE(central,12);end.writeUInt32LE(offset,16);
  const b=Buffer.concat([...chunks,...index,end]);
  return {id:crypto.randomUUID(),name:'任务附件.zip',count:files.reduce((n,f)=>n+(f.count||1),0),
          size:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex'),data:b.toString('base64')};
}
function download(state,id){
  const task=state.tasks.find(t=>t.id===id);
  const list=Object.values(task?.outputFiles||{}).flat().map(meta=>state.files?.[meta.id]);
  if(!list.length||list.some(f=>!f?.data&&f?.data!==''))throw new BridgeError(404,'未找到交付附件');
  if(list.length===1)return list[0];
  return bundle(list.map((f,i)=>({...f,name:(i+1)+'-'+f.name})));
}
module.exports={bundle,checkNames,download,missing};
