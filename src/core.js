'use strict';
const Kit=(()=>{
const MAX_BYTES=250*1024*1024, MAX_FILES=500, MAX_PAGES=2000;
const {showDate,validDate,extractDate,nextID,refs,check,csv,sortDocs,reservedIDs}=window.FolioChecks;
const clean=s=>s.replace(/[\x00-\x1F\x7f\u202A-\u202E\u2066-\u2069]/g,' ').trim();
const cleanName=name=>clean(name).toWellFormed();
const validID=s=>/^[A-Z0-9][A-Z0-9._-]{0,15}$/.test(s);
const bytes64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const sleep=()=>new Promise(r=>setTimeout(r,0));
let worker,boot;
class LocalData{
 async fetch({filename}) {
  if(!Object.hasOwn(embeddedAssets,filename))throw Error('PDF resource not available.');
  return bytes64(embeddedAssets[filename]);
 }
}
async function openPdf(bytes){
 if(!worker) {
  const uri=URL.createObjectURL(new Blob([document.getElementById('worker').textContent],{type:'text/javascript'}));
  const port=new Worker(uri);
  boot=new Promise((resolve,reject)=>{
   function abort(){
    clearTimeout(timer);URL.revokeObjectURL(uri);worker=null;port.terminate();
    reject(Error('PDF tools could not start. Reopen the file in desktop Chrome or Edge.'));
   }
   const timer=setTimeout(abort,15000);
   port.onerror=abort;
   port.addEventListener('message',()=>{clearTimeout(timer);URL.revokeObjectURL(uri);resolve()},{once:true});
  });
  worker=new pdfjsLib.PDFWorker({port});
 }
 await boot;
 return pdfjsLib.getDocument({data:bytes.slice(),worker,useWorkerFetch:false,BinaryDataFactory:LocalData,
  cMapPacked:true, useSystemFonts:false, isEvalSupported:false, enableXfa:false, stopAtErrors:true,
  verbosity:0, isOffscreenCanvasSupported:false});
}
async function withPdf(bytes,fn){
 const task=await openPdf(bytes);
 try{return await fn(await task.promise)}finally{await task.destroy().catch(()=>{})}
}
async function renderPage(doc,pageNo,pixelWidth){
 const canvas=document.createElement('canvas');
 const view=canvas.getContext('2d',{alpha:false});
 function resize(w,h){
  const scale=Math.min(pixelWidth?pixelWidth/w:200/72,Math.sqrt(14e6/(w*h)),8192/Math.max(w,h));
  // A new bitmap may round to a different aspect ratio. Preserve the
  // unrounded page box for the preview, independent of pixel resolution.
  if(pixelWidth)canvas.pageSize={width:w,height:h};
  canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
  view.fillStyle='#fff';view.fillRect(0,0,canvas.width,canvas.height);
  return scale;
 }
 if(doc.type==='pdf'){
  await withPdf(doc.bytes,async pdf=>{
   const page=await pdf.getPage(pageNo);
   const {width,height}=page.getViewport({scale:1});
   const scale=resize(width,height);
   await page.render({canvasContext:view,canvas,viewport:page.getViewport({scale}),annotationMode:pdfjsLib.AnnotationMode.ENABLE}).promise;
  });
 }else{
  const img=await createImageBitmap(new Blob([doc.bytes],{type:'image/'+(doc.type==='jpg'?'jpeg':'png')}));
  resize(img.width,img.height);
  view.drawImage(img,0,0,canvas.width,canvas.height); img.close();
 }
 return canvas;
}
window.FolioRaster=async(doc,n)=>{
 const c=await renderPage(doc,n);
 const png=await new Promise(r=>c.toBlob(r,'image/png'));
 if(!png)throw Error('Could not render this page. Please try a smaller PDF.');
 return new Uint8Array(await png.arrayBuffer());
};
// Check declared image size before asking the browser to allocate a bitmap.
function dimensions(bytes,type){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(type==='png'&&bytes.length>=24)return [v.getUint32(16),v.getUint32(20)];
 if(type==='jpg'){
  let i=2;
  while(i+8<bytes.length&&bytes[i]===255){
   while(bytes[i]===255)i++;
   const m=bytes[i++];
   if(m===217||m===218||i+7>=bytes.length)break;
   if((m>=208&&m<=215)||m===1)continue;
   const n=v.getUint16(i);
   if(n<2||i+n>bytes.length)break;
   if(m>=192&&m<=207&&![196,200,204].includes(m)&&n>=8)return [v.getUint16(i+5),v.getUint16(i+3)];
   i+=n;
  }
 }
 return [0,0];
}
function hasSignatureMarkers(bytes){
 const decoder=new TextDecoder('latin1');
 for(let i=0;i<bytes.length;i+=1048576){
  if(/\/ByteRange\s*\[/.test(decoder.decode(bytes.subarray(i,i+1048576+80))))return true;
 }
 return false;
}
// PDF.js can split a word across runs, or place a distant footer immediately
// after a postcode in reading order. Measure separation in local text heights.
// A hard boundary cannot be consumed by the whitespace in a citation rule.
function referenceText(items){
 let text='',last,space=false;
 for(const item of items){
  const part=item.str||'';
  if(!part.trim()){if(part||item.hasEOL)space=true;continue}
  let separator=last?' ':'';
  if(last?.transform&&item.transform){
   const [a,b,,,x,y]=last.transform;
   const dx=item.transform[4]-x,dy=item.transform[5]-y;
   const len=Math.hypot(a,b),em=Math.max(last.height,item.height);
   if(len&&em>0){
    // Use the writing direction so that rotated text follows the same rule.
    const across=Math.abs(a*dy-b*dx)/len;
    const gap=(a*dx+b*dy)/len-last.width;
    if(across>3*em||(across<.4*em&&gap>5*em))separator='\0';
    else if(!space&&across<.1*em&&Math.abs(gap)<.08*em)separator='';
   }
  }
  text+=separator+part;
  last=item;space=!!item.hasEOL;
 }
 return text;
}
async function inspect(name,bytes,metadata,onPage=()=>{},knownHash){
 const invalid=message=>{throw new Error(message)};
 name=cleanName(name);
 if(!name||name.length>1024)invalid('Use a filename between 1 and 1,024 characters before importing.');
 // Some earlier projects normalised a trailing space only after the extension
 // check. Recover a checked snapshot only for an unambiguous file signature.
 const wordSuffix=window.FolioChecks.wordName(name);
 const starts=(...s)=>s.every((n,i)=>bytes[i]===n);
 const signature=starts(0xff,0xd8,0xff)?'jpg':starts(137,80,78,71,13,10,26,10)?'png':starts(37,80,68,70,45)?'pdf':'';
 if(wordSuffix&&!(knownHash&&metadata&&signature)){
  const detected=signature||(new TextDecoder('latin1').decode(bytes.subarray(0,1024)).includes('%PDF-')?'pdf':'');
  if(detected)invalid('Filename and content do not match. The Word filename appears to contain a '+(detected==='jpg'?'JPEG':detected.toUpperCase())+' file. Check the original and import a copy with the correct extension.');
  invalid('Word files are not supported. Save as PDF in Word or LibreOffice, check the page breaks, then import the PDF.');
 }
 if(!bytes.length)invalid('The file is empty. Choose a complete copy.');
 const type=signature||(new TextDecoder('latin1').decode(bytes.subarray(0,1024)).includes('%PDF-')?'pdf':'');
 if(!type)invalid('Unrecognised or damaged file. Choose a valid PDF, JPEG or PNG.');
 const d={key:crypto.randomUUID(),id:'',name,title:window.FolioChecks.defaultTitle(name),date:'',description:'',bytes,type,pages:1,sha:knownHash||await hash(bytes),headerDate:'',fileDate:extractDate(name,'filename'),refs:[],reviews:[],flattened:0,textPages:0,noTextPages:[],sparsePages:[]};
 if(type==='pdf'){
  // Avoid silently accepting a partial incremental update or a missing PDF trailer.
  const end=new TextDecoder('latin1').decode(bytes.subarray(Math.max(0,bytes.length-8192)));
  if(!/%%EOF[\s\x00]*$/.test(end))invalid('Missing or incomplete PDF trailer. Check the original and obtain a complete copy.');
  let src;
  try{src=await PDFLib.PDFDocument.load(bytes.slice(),{updateMetadata:false})}
  catch(e){invalid(/encrypt|password/i.test(String(e))?'This PDF is encrypted. Use an authorised, unencrypted copy.':'Could not open this PDF. Check it in a PDF reader or save a new copy.')}
  if(src.catalog.lookup(PDFLib.PDFName.of('AcroForm'))?.has?.(PDFLib.PDFName.of('XFA')))invalid('XFA forms cannot be reliably reproduced. Export a static PDF first.');
  d.signed=hasSignatureMarkers(bytes);
  if(!src.getPageCount()||src.getPageCount()>MAX_PAGES)invalid('Choose a PDF with 1–2,000 pages.');
  try{
   await withPdf(bytes,async pdf=>{
    d.pages=pdf.numPages;
    if(!d.pages||d.pages!==src.getPageCount())throw Error('Page count mismatch');
    const found=new Set();
    for(let i=1;i<=d.pages;i++){
     const p=await pdf.getPage(i);
     if(FolioPDF.needsRaster(src,i-1))d.flattened++;
     const {items}=await p.getTextContent();
     const txt=items.map(x=>x.str||'').join(' ').replace(/\s+/g,' ').trim();
     const readChars=txt.match(/[\p{L}\p{N}]/gu)?.length||0;
     if(readChars){
      d.textPages++;
      if(readChars<12)d.sparsePages.push(i);
     }else d.noTextPages.push(i);
     if(i===1)d.headerDate=extractDate(txt.slice(0,900),'page');
     for(const ref of refs(referenceText(items))){
      if(found.size<4096)found.add(ref);
      else if(!found.has(ref)){d.refsTruncated=true;break}
     }
     p.cleanup();
     if(i%5===0||i===d.pages)onPage(i,d.pages);
    }
    d.refs=Array.from(found);
   });
  }catch(e){if(e.message?.startsWith('PDF tools'))throw e;invalid(/password/i.test(String(e))?'Password-protected PDF. Supply an authorised, unencrypted copy.':'Could not read all PDF pages. Open the file in a reader and export a fresh PDF.')}
 }else{
  const [w,h]=dimensions(bytes,type);
  if(!w||!h)invalid('Invalid image header. Choose a complete JPEG or PNG.');
  if(w*h>40000000)invalid('Image over 40 megapixels. Import a reduced copy.');
  if(Math.max(w,h)>65535)invalid('One side exceeds 65,535 pixels. Import a reduced copy.');
  let img;
  try{img=await createImageBitmap(new Blob([bytes],{type:type==='png'?'image/png':'image/jpeg'}))}
  catch{invalid('The image cannot be decoded. Save a fresh PNG or JPEG.')}
  const area=img.width*img.height;img.close();
  if(area>40000000)invalid('Image over 40 megapixels. Import a reduced copy.');
 }
 if(metadata){
  for(const [k,len] of [['title',110],['description',1200],['date',10],['id',16]]){
   if(typeof metadata[k]!=='string'||metadata[k].length>len)invalid('Invalid project metadata.');
   d[k]=metadata[k];
  }
  d.title=d.title.trim();
  if(!d.title||d.date&&!validDate(d.date)||d.id&&!validID(d.id))invalid('Invalid project title, date or identifier.');
 }else{
  d.date=d.headerDate||d.fileDate;
 }
 return d;
}
const fileName=s=>s.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').replace(/[. ]+$/,'').slice(0,100)||'Bundle';
// 1.2 keeps 1.1 framing. Review records live inside their own source item,
// alongside its exact original hash. Never use IDs, hashes or transient UI
// keys to look them up after reopening. 1.0 had no manifest checksum.
const CURRENT='Folio 1.2',OLD_HEADER=6e6,MAX_HEADER=OLD_HEADER+3e6;
function manifest(bundle,format=CURRENT,includeDemo=true,demo=bundle.docs.some(d=>d.demo)){
 const items=bundle.docs.map(({name,title,id,date,description,bytes,sha,reviews})=>{
  const item={name,title,id,date,description,length:bytes.byteLength,sha};
  if(format===CURRENT&&reviews?.length)item.reviews=reviews;
  return item;
 });
 const meta={format,name:bundle.name,next:bundle.next||1,items};
 if(includeDemo)meta.demo=demo;
 return JSON.stringify(meta);
}
async function project(bundle){
 const header=new TextEncoder().encode(manifest(bundle));
 if(header.length>MAX_HEADER)throw Error('Project metadata is too large. Shorten the notes before saving.');
 const checksum=await crypto.subtle.digest('SHA-256',header);
 const n=new Uint8Array(4);new DataView(n.buffer).setUint32(0,header.length);
 return new Blob([n,header,checksum,...bundle.docs.map(d=>d.bytes)],{type:'application/octet-stream'});
}
async function readProject(file,progress=()=>{},compareTo=null){
 const bad=(reason='Incomplete or invalid Folio project.')=>{throw Error(reason+' The current bundle is unchanged.')};
 if(file.size<10||file.size>MAX_BYTES+MAX_HEADER+36)bad();
 const n=new DataView(await file.slice(0,4).arrayBuffer()).getUint32(0);
 if(n<2||n>MAX_HEADER||n+4>file.size)bad();
 const raw=await file.slice(4,4+n).arrayBuffer();
 let header,meta;
 try{header=new TextDecoder('utf-8',{fatal:true}).decode(raw);meta=JSON.parse(header)}catch{bad()}
 if(!meta||!['Folio 1','Folio 1.1',CURRENT].includes(meta.format)||typeof meta.name!=='string'||!meta.name.trim()||meta.name.length>90||clean(meta.name)!==meta.name||!Array.isArray(meta.items)||meta.items.length>MAX_FILES)bad();
 const legacy=meta.format==='Folio 1',modern=meta.format===CURRENT;
 if(!modern&&n>OLD_HEADER)bad();
 if(modern&&(typeof meta.demo!=='boolean'||meta.next===undefined))bad();
 if(meta.demo!==undefined&&typeof meta.demo!=='boolean')bad();
 let offset=4+n;
 if(!legacy){
  const stored=new Uint8Array(await file.slice(offset,offset+32).arrayBuffer());
  const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
  if(!sum.every((v,i)=>stored[i]===v))bad('Project details failed their integrity check.');
  offset+=32;
 }
 if(compareTo&&!modern&&compareTo.docs.some(d=>d.reviews?.length))
  bad('This older copy does not contain the current review records. Choose the latest download.');
 if(compareTo&&header!==manifest(compareTo,meta.format,meta.demo!==undefined)){
  // A 1.1.1 snapshot may have recorded imported fictional originals as ordinary.
  // Accept its exact old header only when that flag was present on opening.
  // All hashes and every original byte are still checked below.
  const earlierFlag=meta.demo===false&&compareTo.demo===false&&compareTo.docs.some(d=>d.demo);
  if(!earlierFlag||header!==manifest(compareTo,meta.format,true,false))bad('This copy does not match your current changes. Choose the latest download.');
 }
 const ids=new Set();let expected=offset,reviewCount=0;
 for(const m of meta.items){
  if(!Number.isSafeInteger(m?.length)||m.length<1||m.length>MAX_BYTES||
     typeof m.name!=='string'||!m.name||m.name.length>1024||cleanName(m.name)!==m.name||
     typeof m.sha!=='string'||!/^[0-9a-f]{64}$/.test(m.sha)||
     typeof m.title!=='string'||!m.title.trim()||m.title.length>110||clean(m.title)!==(legacy?m.title.trim():m.title)||
     typeof m.id!=='string'||m.id&&(!validID(m.id)||ids.has(m.id))||
     typeof m.description!=='string'||m.description.length>1200||
     typeof m.date!=='string'||m.date&&!validDate(m.date))bad();
  if(m.reviews!==undefined){
   if(!modern||!Array.isArray(m.reviews)||!m.reviews.length||
      (reviewCount+=m.reviews.length)>window.FolioChecks.REVIEW_LIMIT)bad('Invalid review records.');
   const seen=new Set();
   for(const r of m.reviews){
    if(!window.FolioChecks.validReview(r)||seen.has(r.target))bad('Invalid review record.');
    seen.add(r.target);
   }
  }
  ids.add(m.id);expected+=m.length;
 }
 if(expected!==file.size||expected-offset>MAX_BYTES)bad('The project size does not match its file list.');
 if(meta.next!==undefined&&(!Number.isSafeInteger(meta.next)||meta.next<1||meta.next>99999999))bad();
 const docs=[];let total=0;
 for(const [i,m] of meta.items.entries()){
  progress(i,meta.items.length);
  const bytes=new Uint8Array(await file.slice(offset,offset+m.length).arrayBuffer());offset+=m.length;
  const sha=await hash(bytes);
  if(sha!==m.sha)bad('Original file '+(i+1)+' failed its integrity check.');
  if(compareTo){
   const original=compareTo.docs[i].bytes;
   if(original.length!==bytes.length||!original.every((v,j)=>v===bytes[j]))bad('The selected file contains different evidence.');
   continue;
  }
  const d=await inspect(m.name,bytes,m,undefined,sha);total+=d.pages;
  if(total>MAX_PAGES)bad('Project exceeds the 2,000 source page limit.');
  if(m.reviews){
   if(m.reviews.some(r=>!r.target)&&!window.FolioChecks.reviewText(d))bad('Visual check does not match this document.');
   d.reviews=m.reviews;
  }
  docs.push(d);
 }
 if(compareTo)return true;
 const next=meta.next??Math.max(0,...docs.map(d=>/^E\d{2,6}$/.test(d.id)?+d.id.slice(1):0))+1;
 return {name:meta.name,docs,next,legacy,demo:meta.demo};
}
return {openPdf,withPdf,renderPage,check,inspect,showDate,bytes64,clean,validID,validDate,sleep,nextID,sortDocs,reservedIDs,csv,fileName,project,readProject,MAX_BYTES,MAX_FILES,MAX_PAGES};
})();
