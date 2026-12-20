(function(){
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const icon=(k,z=18)=>`<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]||ICONS.Info}</svg>`;
for(const el of $$('[data-icon]'))el.innerHTML=icon(el.dataset.icon,el.dataset.size);
const btn=(act,ic,label='',cls='',tip='',more='',size=17)=>`<button type="button" class="${cls}${!label?' square':''}" data-do="${act}" ${tip?'title="'+esc(tip)+'" aria-label="'+esc(tip)+'"':''} ${more}>${ic?icon(ic,size):''}${label}</button>`;
const fileIcon=(type)=>`<svg class="file ${type}" viewBox="0 0 30 34" width="29" height="33" aria-hidden="true"><path d="M6.5 1.5h11l9 9v19a3 3 0 0 1-3 3h-17a3 3 0 0 1-3-3v-25a3 3 0 0 1 3-3Z" stroke="currentColor" stroke-width="1.6" fill="white"/><path d="M17.5 2v6a2.5 2.5 0 0 0 2.5 2.5h6.5" stroke="currentColor" stroke-width="1.6" fill="none"/><text x="15" y="24.5" fill="currentColor" font-family="Arial" text-anchor="middle" font-size="9.1" font-weight="bold">${type.toUpperCase()}</text></svg>`;
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
let bundle={name:'Untitled bundle',docs:[]},dirty=false,sel=null,tab='docs',page=1,zoom=1,query='',filter='all',issues=[],plan,sort='manual',dragKey,modalFn,undo,toastTimer,renderNum=0;
// A new download does not make a previously checked, unchanged bundle dirty.
let copyState='',initialFields=null,previewJob=Promise.resolve();
const demoHashes=new Set();
const isDemo=()=>bundle.docs.some(d=>d.demo);
const orderKeys=()=>bundle.docs.map(d=>d.key);
const sameOrder=keys=>keys&&keys.length===bundle.docs.length&&bundle.docs.every((d,i)=>keys[i]===d.key);
// Session-only key lists. Manual order and the last clean order may differ.
let manualOrder=[],cleanOrder=null,cleanLabel='';
function markClean(label=''){
 cleanOrder=orderKeys();dirty=false;copyState=cleanLabel=label;
}
const byKey=k=>bundle.docs.find(x=>x.key===k),current=()=>byKey(sel);
const Checks=window.FolioChecks;
const modal=$('#modal'),busy=$('#busy'),popup=$('#popover'),paper=$('#paper');
function notify(text,canUndo=false,ic="CircleCheck"){
 const t=$('#toast');clearTimeout(toastTimer);
 t.innerHTML=icon(ic,18)+'<span>'+esc(text)+'</span>'+(canUndo?btn('undo','Undo2','Undo','ghost'):'')+btn('hide-toast','X','','ghost','Dismiss');
 t.hidden=false;toastTimer=setTimeout(()=>t.hidden=true,canUndo?10000:4200);
}
function showModal(title,body,foot='',fn=null,wide=false){
 hidePopup();modal.goBack=null;modalFn=fn;modal.className=wide?'wide':'';
 modal.innerHTML=`<form id="dialogForm" autocomplete="off"><div class="modalHead flex"><h2 id="modalTitle">${esc(title)}</h2>${btn('close','X','','ghost','Close')}</div><div class="content">${body}<div id="formError" role="alert" hidden></div></div>${foot?'<div class="modalFoot flex">'+foot+'</div>':''}</form>`;
 initialFields=fn?formFields():null;
 if(!modal.open)modal.showModal();
 const auto=modal.querySelector('[autofocus]');if(auto){auto.focus();auto.select?.()}
}
function formFields(){
 return JSON.stringify([...modal.querySelectorAll('input:not([type=file]),textarea')].map(el=>el.type==='checkbox'?el.checked:el.value));
}
function draftChanged(){return modal.open&&initialFields!==null&&formFields()!==initialFields}
function closeDialog(){
 if(modal.goBack){modal.goBack();return}
 if(!draftChanged()){modal.close();return}
 const msg=$('#formError');
 msg.hidden=false;
 msg.innerHTML='<p>Discard the changes in this form?</p><div class="flex">'+btn('resume','','Keep editing','secondary compact')+btn('drop-draft','','Discard edits','link danger')+'</div>';
 msg.querySelector('button').focus();
}
modal.addEventListener('cancel',ev=>{if(draftChanged()){ev.preventDefault();closeDialog()}});
modal.addEventListener('close',()=>{
 if(!modal.open){modal.goBack=null;modalFn=null;initialFields=null;modal.replaceChildren()}
});
const cancel=()=>btn('close','','Cancel','secondary');
const submit=label=>`<button type="submit" class="primary">${label}</button>`;
function errorBox(e,title="Couldn't complete this step"){
 showModal(title,`<p>${esc(e?.message||e)}</p>`,btn('close','','Close','primary'));
}
modal.addEventListener('submit',ev=>{ev.preventDefault();if(modalFn)modalFn(new FormData(ev.target))});
busy.addEventListener('cancel',e=>e.preventDefault());
function progress(title,text='',done=0,total=0){
 $('#doing').textContent=title;$('#progressText').textContent=text;
 const p=$('progress');if(total){p.max=total;p.value=done}else p.removeAttribute('value');
 if(!busy.open)busy.showModal();
}
async function run(fn){
 if(busy.open)return;
 hidePopup();
 try{await fn()}catch(e){busy.close();errorBox(e)}finally{busy.close()}
}
function hidePopup(){
 if(popup.ref)popup.ref.setAttribute('aria-expanded','false');
 popup.hidden=true;popup.textContent='';
}
function menu(el,html,key){
 const same=!popup.hidden&&popup.ref===el;
 hidePopup();if(same)return;
 popup.ref=el;el.setAttribute('aria-expanded','true');popup.dataset.key=key||'';popup.innerHTML=html;popup.hidden=false;
 const {left,right,bottom,top}=el.getBoundingClientRect(),w=popup.offsetWidth,h=popup.offsetHeight;
 popup.style.left=Math.max(10,Math.min(innerWidth-w-10,left<200?left:right-w))+'px';
 popup.style.top=Math.max(8,bottom+6+h>innerHeight?top-h-6:bottom+6)+'px';
 popup.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
}
function choose(k){sel=k;page=1;zoom=1}
function resetView(){
 query='';filter='all';sort='manual';tab='docs';undo=null;$('#toast').hidden=true;
 choose(bundle.docs[0]?.key||null);expanded(false);draw();
}
function replace(next){
 // Detect the same embedded originals even if a previous writer stored demo=false.
 for(const d of next.docs)d.demo=demoHashes.has(d.sha);
 bundle=next;bundle.next??=Math.max(0,...bundle.docs.map(d=>/^E\d{2,6}$/.test(d.id)?Number(d.id.slice(1)):0))+1;manualOrder=orderKeys();markClean();resetView();
}
function mutate(orderOnly=false){
 // Sorting back can restore the clean state only if no content has changed.
 if(!orderOnly)cleanOrder=null;
 else if(!dirty)cleanLabel=copyState;
 dirty=!sameOrder(cleanOrder);copyState=dirty?'':cleanLabel;
 undo=null;$('#toast').hidden=true;syncSaveState();
}
function syncSaveState(){
 const label=$('#saveState');
 label.textContent=copyState==='verified'?'Copy verified':copyState?'Copy unverified':dirty?'Unsaved changes':'';
 label.hidden=!label.textContent;
 label.classList.toggle('verified',copyState==='verified');
 const nav=$('header [data-do=save]');
 nav.classList.toggle('dirty',dirty);
 nav.setAttribute('aria-label',label.hidden?'Save project':'Save project. '+label.textContent);
}
function draw(){
 syncSaveState();
 plan=FolioPDF.plan(bundle);issues=Kit.check(bundle.docs);
 const n=bundle.docs.length,total=plan.total,open=issues.filter(p=>!p.checked).length,done=issues.length-open;
 const reviewLabel=open?open+' to review':done?'':'Checks passed';
 $('#summary').innerHTML=`<div class="titleBlock"><div class="titleLine flex"><h1>${esc(bundle.name)}</h1>${btn('rename','Pencil','','ghost','Rename bundle','',16)}${isDemo()?'<span class="demo">'+(bundle.docs.every(d=>d.demo)?'Demo case':'Contains demo files')+'</span>':''}</div>
 <div class="stats flex"><span>${icon('Files',16)}${plural(n,'document')}</span><i></i><span title="Includes ${plural(plan.tocPages,'contents page')}">${icon('BookOpen',17)}${plural(total,'page')}</span>${n?' <i></i>'+btn('validation',open?'TriangleAlert':'CircleCheck',reviewLabel+(done?(open?' · ':'')+done+' manually checked':''),'stat '+(open?'warning':'good'),'','',16):''}</div></div>
 <div class="actions flex">${btn('add','Plus','Add documents','secondary','','',19)}${btn('export','Download','Export bundle','primary','',n?'':'disabled',18)}</div>`;
 $('#tabs').innerHTML=[['docs','Files','Documents'],['index','ListOrdered','Evidence index'],['validation','ShieldCheck','Validation']].map(([a,k,l])=>btn(a,k,l+(a==='validation'&&open?' <b>'+open+'</b>':''),'tab '+(tab===a?'on':''),'','aria-pressed="'+(a===tab)+'"',18)).join('');
 const tools=$('#toolbar');
 tools.hidden=tab!=='docs'||!n;
 if(!tools.hidden)tools.innerHTML=`<label class="search flex">${icon('Search',17)}<input id="search" placeholder="Search documents…" type="search" aria-label="Search documents" value="${esc(query)}"></label><div class="spacer"></div>${btn('sort','ArrowDownUp',(sort==='manual'?'Sort':sort==='old'?'Oldest first':'Newest first')+icon('ChevronDown',14),'secondary compact')}${btn('filter','SlidersHorizontal','','secondary compact '+(filter!=='all'?'active':''),'Filter documents')}`;
 drawList();drawPreview();
}
const names={all:'All documents',flag:'Needs review',clear:'No findings',pdf:'PDF files',image:'Images'};
// Keep the chosen follow-up with its entry for the current session. Large
// lists are filled on first use so that hundreds of documents can be shown.
const chosenTargets=new WeakMap();
function loadChoices(e){
 const select=e.target.closest('.targetChoice select');
 if(!select||select.options.length>1)return;
 const p=issues[Number(select.closest('.finding').dataset.finding)],value=select.value;
 select.replaceChildren(...p.missing.map(id=>new Option(id,id,false,id===value)));
}
$('#list').addEventListener('focusin',loadChoices);
$('#list').addEventListener('pointerdown',loadChoices);
$('#list').addEventListener('change',e=>{
 const select=e.target.closest('.targetChoice select');
 if(select)chosenTargets.set(byKey(select.closest('.finding').dataset.key),select.value);
});
function findingCard(p){
 const d=byKey(p.key),number=issues.indexOf(p),scan=p.code==='scan',ref=p.code==='ref';
 const notes=(d.reviews||[]).filter(r=>r.note&&(scan?!r.target:p.missing?.includes(r.target)));
 const noteList=notes.map(r=>`<div class="decision"><b>${esc(r.target||'Decision note')}</b> ${esc(r.note)}</div>`).join('');
 const multi=ref&&p.missing.length>1;
 const selected=multi&&(p.missing.includes(chosenTargets.get(d))?chosenTargets.get(d):p.missing[0]);
 const choices=multi&&(p.missing.length>128?[selected]:p.missing);
 const target=multi?`<label class="targetChoice">Reference <select aria-label="Reference for a follow-up note">${choices.map(id=>`<option${id===selected?' selected':''}>${esc(id)}</option>`).join('')}</select></label>`:'';
 let tools='';
 if(scan)tools=btn('record','ClipboardList',p.checked?'Edit check':d.type==='pdf'?'Review scan':'Review image','link')+
  (p.checked?btn('reopen','Undo2','Reopen check','link'):'');
 if(ref)tools=target+btn('record','NotebookPen',!multi&&notes.length?'Edit follow-up':'Follow-up note','link');
 if(p.code==='copy')tools=btn('compare','Files','View '+esc(byKey(p.other).id||'match'),'link','','data-target="'+p.other+'"')+btn('remove','Trash2','Remove copy','link danger');
 const glyph=p.checked?'FileCheck2':p.code==='copy'?'Copy':p.level==='error'?'CircleX':'TriangleAlert';
 const title=p.checked?'Manually checked':p.title;
 return `<article class="finding ${p.checked?'checked':p.level} ${sel===p.key?'selected':''}" data-key="${d.key}" data-finding="${number}" tabindex="-1" aria-label="${esc(title+' · '+(d.id||d.title))}">
 <div class="flex">${icon(glyph,17)}<strong>${esc(title)}</strong><span class="spacer"></span><button data-do="select" class="ref">${esc(d.id||'No ID')} · ${esc(d.title)}</button></div>
 <p>${esc(p.message)}</p>${notes.length>2?`<details class="storedNotes"><summary>${notes.length} follow-up notes</summary>${noteList}</details>`:noteList}
 <div class="flex findActions">${btn('select','Eye','Preview','link')}${btn('edit','Pencil','Edit details','link')}${tools}</div></article>`;
}
function revealFinding(i){
 const card=$('#list [data-finding="'+i+'"]');
 if(card){card.scrollIntoView({block:'nearest'});card.focus({preventScroll:true})}
}
function reviewRecord(card,undoCheck=false){
 const i=Number(card.dataset.finding),p=issues[i],d=byKey(p.key);
 const scan=p.code==='scan',target=scan?'':card.querySelector('select')?.value||p.missing[0];
 const current=Checks.reviewFor(d,target);
 function apply(checked,note){
  // A blank, unchecked note creates no project record.
  if(!checked&&!note.trim())note='';
  if(checked!==(current?.checked||false)||note!==(current?.note||'')){
   try{d.reviews=Checks.updateReview(bundle.docs,d,target,checked,note)}catch(e){formError(e.message);return}
   mutate();
  }
  if(modal.open)modal.close();
  if(sel!==d.key)choose(d.key);
  draw();revealFinding(i);
 }
 if(undoCheck){apply(false,current?.note||'');return}
 showModal(scan?'Visual check':'Follow-up note',
  `<p><b>${esc(d.id||'No ID')} · ${esc(d.title)}</b></p>
  ${scan?`<p>${esc(p.message)}</p><label class="checkControl"><input type="checkbox" name="checked" ${current?.checked?'checked':''}>Manually checked</label>
  <p class="note">Only select this after comparing the image or scan with the original. This records your visual check only.</p>`:
  `<p>${esc(target)} is missing from the index. Adding a note leaves this reference open.</p>`}
  <label class="field">${scan?'Decision note':'Follow-up for '+esc(target)} (optional, up to ${Checks.NOTE_LIMIT} characters)
  <textarea name="note" rows="4" maxlength="${Checks.NOTE_LIMIT}" ${scan?'':'autofocus'}></textarea></label>
  <p class="note">Private notes are saved in the unencrypted project and included in the separate review report for current findings. The PDF and evidence index omit them.</p>`,
  cancel()+submit(scan?'Save check':'Save note'),f=>apply(f.has('checked'),f.get('note')));
 // The HTML parser discards an initial newline in a textarea. Use its
 // value property so a saved decision is editable without losing a line.
 modal.querySelector('[name=note]').value=current?.note||'';
 initialFields=formFields();
}
function drawList(){
 const list=$('#list'),foot=$('#listFoot'),n=bundle.docs.length;
 const oldScroll=list.scrollTop;
 const visible=bundle.docs.map((d,i)=>({d,i,probs:issues.filter(p=>p.key===d.key)})).filter(({d,probs})=>tab!=='docs'||([d.title,d.date,Kit.showDate(d.date),d.name,d.id,d.description].join(' ').toLowerCase().includes(query.toLowerCase().trim())&&({all:true,flag:probs.some(p=>!p.checked),clear:!probs.length,pdf:d.type==='pdf',image:d.type!=='pdf'})[filter]));
 const filtered=filter!=='all'||!!query;
 if(n&&((tab==='docs'&&!visible.some(v=>v.d.key===sel))||(!current()&&visible.length)))choose(visible[0]?.d.key??null);
 list.className=tab+(visible.length===8?' eight':'');
 foot.hidden=!n;
 if(!n){
  list.innerHTML=`<div class="empty dropbox" data-do="add"><span>${icon('Upload',26)}</span><h3>Drop your documents here</h3><p>Choose one or more PDF, JPG or PNG files.</p>${btn('add','Plus','Add documents','primary')}</div>`;return;
 }
 if(tab==='validation'){
  list.innerHTML=`<div class="findings"><p class="intro">Checks run automatically. Confirm findings against the original documents.</p>`+
   [['error','Fix before export'],['verified','Verified matches'],['review','For human review'],['checked','Manually checked']].map(([severity,label])=>{
    const items=issues.filter(p=>(p.checked?'checked':p.level)===severity);
    if(!items.length)return '';
    return `<h3>${label} <span>${items.length}</span></h3>`+items.map(findingCard).join('');
   }).join('')+(issues.length?'':`<div class="empty"><span>${icon('CircleCheck',28)}</span><h3>No findings</h3><p>Still check originals, references and page ranges before sharing.</p></div>`)+`<p class="note">Checks read PDF text and your index entries. Images and scans require visual review. No OCR or legal compliance check is performed.</p></div>`;
  foot.innerHTML=`${icon('ShieldCheck',16)} ${plural(n,'document')} screened <span class="spacer"></span>${btn('help','CircleHelp','About checks','link')}`;
 }else if(tab==='index'){
  list.innerHTML=`<div class="indexInfo flex">${icon('BookOpen',17)} Contents ${plan.tocPages===1?'on page 1':'on pages 1–'+plan.tocPages}<span class="spacer"></span>${btn('csv','FileDown','Export index','secondary compact')}</div>
   <div class="grid indexRow head"><span>ID</span><span>Document &amp; description</span><span>Date</span><span>Pages</span><span></span></div>`+
   visible.map(({d,i})=>`<div class="grid indexRow line ${d.key===sel?'selected':''}" data-key="${d.key}" data-do="select"><b>${esc(d.id||'—')}</b><div><button data-do="edit" class="plain" title="Edit index entry">${esc(d.title)}</button><small class="mobileMeta">${Kit.showDate(d.date)}</small><small>${esc(d.description)||'Add description…'}</small></div><span class="date">${Kit.showDate(d.date)}</span><span>${plan.rows[i].range}</span>${btn('edit','Pencil','','ghost','Edit '+d.title,'',16)}</div>`).join('');
  foot.innerHTML=`${icon('Pencil',15)} Select a title to edit the index <span class="spacer"></span>${plan.total} pages`;
 }else{
  list.innerHTML=`<div class="grid docRow head"><span></span><span>ID</span><span>Document</span><span>Date</span><span>Pages</span><span>Status</span><span></span></div>`+
   visible.map(({d,i,probs})=>{
    const p=probs.find(q=>q.level==='error')||probs.find(q=>!q.checked)||probs[0];
    const str=p?probs.map(v=>v.checked?'Manually checked':v.title).join(' · '):d.textPages<d.pages?'Visual review required':'No findings';
    const state=!p||p.checked?'good':p.level==='error'?'bad':p.code==='copy'?'duplicate':'review';
    return `<div class="grid docRow line ${d.key===sel?'selected':''}" data-key="${d.key}" data-do="select">
     <span class="grip" draggable="${!filtered}" title="${filtered?'Clear filters to drag':'Drag to reorder'}">${icon('GripVertical',18)}</span>
     <b title="${esc(d.id)}">${esc(d.id||'—')}</b>
     <button class="docTitle" data-do="select" aria-pressed="${d.key===sel}" aria-label="${esc((d.id||'No ID')+', '+d.title+', '+Kit.showDate(d.date)+', '+plural(d.pages,'page'))}" title="${esc(d.title)} · ${esc(d.name)}">${fileIcon(d.type)}<span>${esc(d.title)}<small class="mobileMeta">${Kit.showDate(d.date)} · ${plural(d.pages,'page')}</small></span></button>
     <span class="date">${Kit.showDate(d.date)}</span><span class="count">${d.pages}</span>
     ${btn('status',p?.checked?'FileCheck2':p?p.level==='error'?'CircleX':p.code==='copy'?'Copy':'TriangleAlert':'CircleCheck','','status '+state,str,p?'data-finding="'+issues.indexOf(p)+'"':'',19)}
     ${btn('more','Ellipsis','','ghost','Options for '+d.title,'aria-haspopup="true"',20)}</div>`;
   }).join('')+(visible.length?'':`<div class="empty">${icon('Search',26)}<h3>No matching documents</h3>${btn('reset','','Clear search and filters','link')}</div>`);
  foot.innerHTML=(filtered?btn('reset','X',filter==='all'?'Clear search':names[filter],'link'):icon('GripVertical',16)+' Drag to reorder')+`<span class="spacer"></span>${filtered?visible.length+' of ':''}${plural(n,'document')}`;
 }
 list.scrollTop=oldScroll;
}
function expanded(v){
 document.body.classList.toggle('expanded',v);
 for(const node of $$('header,#summary,.listing,#toast'))node.inert=v;
}
function drawPreview(){
 const d=current(),full=document.body.classList.contains('expanded');
 $('#previewHead').innerHTML=`<h2>${full&&d?esc(d.id+' · '+d.title):'Preview'}</h2><div class="spacer"></div>${d?btn('edit','Pencil','Edit details','secondary compact','','',15):''}${btn('expand',full?'Minimize2':'Maximize2','','ghost',full?'Close full preview':'Expand preview',d?'':'disabled',18)}`;
 const v=$('#viewer');
 const info=$('#reviewNotice');
 const scan=d&&issues.find(p=>p.key===d.key&&p.code==='scan');
 info.hidden=!scan;
 info.classList.toggle('checked',!!scan?.checked);
 info.textContent=scan?(scan.checked?'Manually checked · ':'Manual review required · ')+(d.type!=='pdf'?'image file':d.textPages===0?'no extractable text':'limited text on some pages'):'';
 info.title=scan?.checked?'View the manual check in Validation':scan?.message||'';
 if(!d){paper.innerHTML=`<div class="empty">${icon('FileText',36)}<p>Select a document to preview it</p></div>`;v.innerHTML='';renderNum++;return}
 v.innerHTML=btn('prev','ChevronLeft','','ghost','Previous page',page===1?'disabled':'')+`<span class="pageOf">Page <b>${page}</b> of ${d.pages}</span>`+btn('next','ChevronRight','','ghost','Next page',page===d.pages?'disabled':'')+`<div class="spacer"></div>`+btn('minus','Minus','','ghost','Zoom out',zoom<=.5?'disabled':'')+btn('fit','',Math.round(zoom*100)+'%','ghost zoom','Fit page')+btn('plus','Plus','','ghost','Zoom in',zoom>=4?'disabled':'');
 const token=++renderNum;
 const key=d.key+'-'+page;
 const requested=page;
 const same=paper.firstElementChild?.dataset?.render===key;
 const resolution=Math.min(3000,Math.max(1200,Math.ceil(paper.offsetWidth*zoom*2)));
 if(same){
  const display=paper.firstElementChild;
  display.setAttribute('aria-label',d.title+', page '+page);
  fitPaper();
  if(display.requested>=resolution)return;
 }else{
  paper.innerHTML=`<div class="empty">${icon('LoaderCircle',22)}</div>`;paper.scrollTop=0;paper.scrollLeft=0;
 }
 // Keep just the newest queued render. Superseded requests must not replace the active page.
 previewJob=previewJob.then(async()=>{
  if(token!==renderNum)return;
  const src=await Kit.renderPage(d,requested,resolution);
  if(token!==renderNum)return;
  const display=same?paper.firstElementChild:document.createElement('canvas');
  display.dataset.render=key;
  display.setAttribute('aria-label',d.title+', page '+page);
  display.setAttribute('role','img');
  display.original=src;
  display.requested=resolution;
  display.painted=false;
  if(!same)paper.replaceChildren(display);
  fitPaper();
 }).catch(()=>{
  // An optional higher-resolution redraw must not remove a working preview.
  if(token===renderNum&&!same)paper.innerHTML='<div class="empty"><p>Preview unavailable. Check this page in the original before exporting.</p>'+btn('original','Download','Download original','secondary')+'</div>';
 });
}
// The scrollbars occupy the content box. The border box stays constant
// when a bar appears, so a fitted page cannot trigger a two-size loop.
function previewSize(boxWidth,boxHeight,src,scale){
 const w=Math.max(1,boxWidth-42),h=Math.max(1,boxHeight-40);
 const width=Math.max(1,Math.floor(Math.min(w,h*src.width/src.height)*scale));
 return {width,height:Math.max(1,Math.round(Math.min(h*scale,width*src.height/src.width)))};
}
function scrollTarget(offset,oldMax,newMax){
 if(oldMax<=0)return newMax/2;
 if(offset<=1)return 0;
 if(oldMax-offset<=1)return newMax;
 return newMax*offset/oldMax;
}
function fitPaper(){
 const c=paper.querySelector('canvas'),src=c?.original;
 if(!src||!paper.offsetWidth||!paper.offsetHeight)return;
 const {width,height}=previewSize(paper.offsetWidth,paper.offsetHeight,src.pageSize||src,zoom);
 const pixels=Math.min(src.width,Math.ceil(width*devicePixelRatio));
 const resized=c.style.width!==width+'px'||c.style.height!==height+'px';
 if(!resized&&c.painted&&c.width===pixels)return;
 const left=paper.scrollLeft,top=paper.scrollTop;
 const oldX=paper.scrollWidth-paper.clientWidth,oldY=paper.scrollHeight-paper.clientHeight;
 const first=!c.style.width;
 // Apply the CSS geometry together, before changing the backing bitmap.
 c.style.width=width+'px';c.style.height=height+'px';
 if(!c.painted||c.width!==pixels){
  c.width=pixels;c.height=Math.max(1,Math.round(pixels*src.height/src.width));
  const ctx=c.getContext('2d');
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(src,0,0,c.width,c.height);
  c.painted=true;
 }
 if(first){
  paper.scrollTop=0;paper.scrollLeft=0;
 }else if(resized){
  paper.scrollLeft=scrollTarget(left,oldX,paper.scrollWidth-paper.clientWidth);
  paper.scrollTop=scrollTarget(top,oldY,paper.scrollHeight-paper.clientHeight);
 }
}
new ResizeObserver(fitPaper).observe(paper,{box:'border-box'});
new ResizeObserver(fitPaper).observe(paper);
// Only a deliberate keyboard action in this toolbar may move focus.
function viewerAction(el,keyboard){
 const action=el.dataset.do;
 const restore=keyboard&&document.activeElement===el;
 if(action==='next'||action==='prev')page+=action==='next'?1:-1;
 else zoom=action==='fit'?1:zoom+(action==='plus'?.25:-.25);
 drawPreview();
 if(restore){
  const peer={next:'prev',prev:'next',plus:'minus',minus:'plus'};
  const button=a=>$('#viewer [data-do="'+a+'"]:enabled');
  (button(action)||button(peer[action])||button('fit'))?.focus({preventScroll:true});
 }
}
function selectDoc(key){
 if(!byKey(key))return;
 if(key!==sel){choose(key);drawPreview()}
 for(const el of $$('#list [data-key]')){
  el.classList.toggle('selected',el.dataset.key===sel);
  el.querySelector('.docTitle')?.setAttribute('aria-pressed',String(el.dataset.key===sel));
 }
 if(innerWidth<=860&&tab!=='index')$('.preview').scrollIntoView({behavior:'smooth',block:'start'});
}
function showTab(name){
 tab=name;$('#list').scrollTop=0;draw();$('#tabs .on')?.focus({preventScroll:true});
}
function reveal(){
 const el=$('#list .selected');if(el)el.scrollIntoView({block:'nearest'});
}
function field(label,name,value,opts=''){
 return `<label class="field">${label}<input name="${name}" value="${esc(value)}" ${opts}></label>`;
}
function formError(msg){
 const e=$('#formError');e.textContent=msg;e.hidden=false;
}
// Keep the draft intact while explaining the consequences. No edit,
// selection change, sorting or project mutation until explicit confirmation.
function confirmLinks(d,next,changes,commit){
 const title=$('#modalTitle'),body=$('#modal .content'),foot=$('#modal .modalFoot');
 const previous=title.textContent,actions=foot.innerHTML;
 $('#formError').hidden=true;
 const fields=$('#editFields');
 fields.hidden=true;
 const panel=document.createElement('div');
 title.textContent='Check citation changes';
 const list=changes.map(({source,lost,gained})=>`<li><b>${esc(source.id||'No ID')} · ${esc(source.title)}</b>${lost?`<div>${esc(lost)} will no longer point to this file and will be missing from the index.</div>`:''}${gained?`<div>${esc(gained)} is missing now and will point to this file.</div>`:''}</li>`).join('');
 panel.innerHTML=`<p><strong>${esc(d.id||'No ID')} → ${esc(next.id||'No ID')}</strong> · ${esc(next.title)}</p>
 <div class="notice">Matching an ID cannot establish that this is the intended evidence. Check the original citations before continuing.</div>
 <h3>${changes.length} affected ${changes.length===1?'entry':'entries'}</h3><ul class="linkImpact">${list}</ul>
 <p class="note">Only the edited entry will change. Other entries and source files stay unchanged.</p>`;
 body.append(panel);body.scrollTop=0;
 foot.innerHTML=btn('cancel-id','','Cancel','secondary')+btn('confirm-id','','Confirm ID change','primary');
 modal.goBack=()=>{
  modal.goBack=null;panel.remove();fields.hidden=false;title.textContent=previous;foot.innerHTML=actions;
  fields.querySelector('[name=id]').focus();
 };
 $('#modal [data-do=cancel-id]').onclick=modal.goBack;
 $('#modal [data-do=confirm-id]').onclick=()=>{modal.goBack=null;commit()};
 $('#modal [data-do=cancel-id]').focus({preventScroll:true});
}
function storedNotes(d){
 const notes=(d.reviews||[]).filter(r=>r.target&&!issues.some(p=>p.key===d.key&&p.missing?.includes(r.target)));
 if(!notes.length)return '';
 return `<details class="storedNotes"><summary>Stored follow-ups (${notes.length})</summary>
 <p class="note">These references are no longer flagged. Their private notes stay in the project only. Select a note to remove it on save.</p>
 ${notes.map(r=>`<label><input type="checkbox" name="remove-note" value="${esc(r.target)}"> Remove ${esc(r.target)} · ${esc(r.note)}</label>`).join('')}</details>`;
}
function edit(d){
 const hint=issues.filter(p=>p.key===d.key).map(p=>`<p class="notice">${esc(p.message)}</p>`).join('');
 showModal(tab==='index'?'Edit index entry':'Edit document details',
 `<div id="editFields"><div class="source flex">${fileIcon(d.type)}<span>${esc(d.name)} · ${plural(d.pages,'page')}</span>${btn('original','Download','','ghost','Download original','data-key="'+d.key+'"')}</div>
 ${field('Document title','title',d.title,'required maxlength="110" autofocus')}
 <div class="pair">${field('Evidence ID','id',d.id,'maxlength="16" placeholder="e.g. E01" autocapitalize="characters"')}${field('Document date','date',d.date,'type="date" min="0001-01-01" max="9999-12-31"')}</div>
 <label class="field">Description<textarea name="description" rows="3" maxlength="1200" placeholder="Add context or cite another document, e.g. E02"></textarea></label>
 <p class="note">Descriptions appear in the Excel and CSV evidence index. Changing an ID leaves references in other entries unchanged.</p>${Checks.reviewFor(d)?.checked?'<p class="notice">Editing these details will reopen the visual check. Its note will stay with the document.</p>':''}${storedNotes(d)}${hint}</div>`,
 cancel()+submit('Save changes'),f=>{
  const id=f.get('id').trim().toUpperCase(),title=Kit.clean(f.get('title')),date=f.get('date');
  // Opening a textarea can normalise line endings. Preserve the original
  // description verbatim when its effective value has not changed.
  const entered=f.get('description').trim();
  const description=entered===initialDescription?d.description:entered;
  if(!title)return formError('Enter a document title.');
  if(id&&!Kit.validID(id))return formError('Use up to 16 letters A–Z, digits, dots, hyphens or underscores. Start with a letter or digit.');
  if(id&&bundle.docs.some(x=>x!==d&&x.id===id))return formError('That evidence ID is already assigned. Enter a unique ID.');
  if(date&&!Kit.validDate(date))return formError('Enter a valid calendar date.');
  if(modal.goBack)return;
  const clear=new Set(f.getAll('remove-note'));
  const removing=d.reviews?.some(r=>r.target&&clear.has(r.target));
  const changed=d.date!==date||d.id!==id||d.title!==title||d.description!==description;
  // An unchanged submission must not reset verification, Undo or the preview.
  if(!changed&&!removing){modal.close();return}
  const next={...d,id,title,date,description};
  const commit=()=>{
   if(d.date!==date)sort='manual';
   if(changed)Checks.reopenCheck(d);
   if(removing)d.reviews=d.reviews.filter(r=>!r.target||!clear.has(r.target));
   Object.assign(d,{id,title,date,description});mutate();choose(d.key);
   modal.close();draw();notify(id?'Index updated in this tab':'ID missing. Assign one before export.',false,id?'Pencil':'TriangleAlert');
  };
  const impact=Checks.linkChanges(bundle.docs,d,next);
  if(impact.length)confirmLinks(d,next,impact,commit);
  else commit();
 });
 // As for review notes, avoid HTML parsing which discards an initial
 // newline and substitutes a replacement character for an embedded NUL.
 const fieldValue=modal.querySelector('[name=description]');
 fieldValue.value=d.description;
 const initialDescription=fieldValue.value.trim().toWellFormed();
 initialFields=formFields();
}
function confirmSwitch(next){
 if(!dirty){next();return}
 showModal('Leave this bundle?',`<p>Your latest changes have no verified project copy. Save and verify a copy before switching, or explicitly discard these changes.</p>`,
  cancel()+btn('discard','','Discard changes','secondary danger')+btn('keep','Save','Save project','primary'));
 $('#modal [data-do="discard"]').onclick=()=>{modal.close();next()};
 $('#modal [data-do="keep"]').onclick=()=>saveDialog();
}
function nameDialog(create){
 showModal(create?'New bundle':'Rename bundle',field('Bundle name','name',create?'':bundle.name,'maxlength="90" required autofocus placeholder="Enter a case or matter name"')+(create?'<p class="note">This starts an empty bundle in this tab. Save a local project file to return to it later.</p>':''),cancel()+submit(create?'Create bundle':'Save changes'),f=>{
  const name=Kit.clean(f.get('name'));if(!name)return formError('Enter a bundle name.');
  modal.close();
  if(create){replace({name,docs:[]});mutate()}else if(name!==bundle.name){bundle.name=name;mutate();draw()}
 });
}
function remove(d){
 showModal('Remove document?',`<p>Remove <strong>${esc(d.id+' · '+d.title)}</strong> from the bundle? The original file stays on your device. Other IDs will stay the same.</p>`,cancel()+`<button class="primary destructive" type="submit">Remove document</button>`,()=>{
  modal.close();const at=bundle.docs.indexOf(d),manualAt=manualOrder.indexOf(d.key);
  mutate();undo={d,at,manualAt};bundle.docs.splice(at,1);manualOrder.splice(manualAt,1);
  if(sel===d.key)choose((bundle.docs[at]||bundle.docs.at(-1))?.key);
  if(!bundle.docs.length){query='';filter='all';tab='docs';expanded(false)}
  draw();notify('Document removed',true);
 });
}
function move(d,to){
 const docs=bundle.docs,from=docs.indexOf(d);
 if(from===to||to<0||to>=docs.length)return;
 docs.splice(from,1);docs.splice(to,0,d);manualOrder=orderKeys();mutate(true);sort='manual';choose(d.key);draw();reveal();
}
function reorder(order){
 const before=orderKeys();
 if(order==='manual'){
  const rank=new Map(manualOrder.map((key,i)=>[key,i]));
  bundle.docs.sort((a,b)=>rank.get(a.key)-rank.get(b.key));
 }else Kit.sortDocs(bundle.docs,order);
 sort=order;
 if(!sameOrder(before))mutate(true);
 draw();$('#list').scrollTop=0;
 notify(order==='manual'?'Manual order restored.':'Sorted by date. Evidence IDs are unchanged.');
}
function download(data,name,mime='application/octet-stream'){
 const blob=data instanceof Blob?data:new Blob([data],{type:mime});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);
 try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
}
const stem=()=>Kit.fileName(bundle.name);
// A download alone cannot establish that the current order and contents are saved.
function saveDialog(){
 const pendingCopy=copyState==='requested';
 if(!$('#toast').querySelector('[data-do=undo]'))$('#toast').hidden=true;
 const warning='<div class="notice"><strong>Unencrypted file</strong><p>Anyone with the .folio file can read every original, filename and private review note. Choose a private location. Your Downloads folder may sync to another device.</p></div>';
 const intro=pendingCopy?'<p role="status"><b>Download requested. Completion is unverified.</b> Select the downloaded .folio file to compare it with this bundle. If you cannot find it, try again.</p>':'<p>Download a copy of <strong>'+esc(bundle.name)+'</strong>. Select it again to verify the contents before closing this tab.</p>';
 showModal('Save project',intro+warning+
 '<input type="file" id="verifyFile" hidden accept=".folio"><p class="note">Verification reads your selected file locally. It does not replace your work.</p>',
 btn('close','','Close','ghost')+btn('download-project','Download',pendingCopy?'Retry download':'Download copy',pendingCopy?'secondary':'primary')+btn('verify','FileCheck2','Verify copy',pendingCopy?'primary':'secondary'));
 $('#verifyFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)verifyCopy(f)};
}
async function requestProject(){
 if(busy.open)return;
 cleanLabel='';copyState='unchecked';syncSaveState();
 progress('Preparing project','Assembling a private copy in this tab');
 try{
  const data=await Kit.project(bundle);
  download(data,stem()+'.folio');
  copyState='requested';syncSaveState();busy.close();saveDialog();
 }catch{
  busy.close();formError('The download request failed. Your work is still open. Check your browser settings and try again.');
 }
}
async function verifyCopy(file){
 if(busy.open)return;
 cleanLabel='';if(copyState!=='requested')copyState='unchecked';
 syncSaveState();progress('Verifying copy','Checking project details');
 try{
  await Kit.readProject(file,(i,total)=>progress('Verifying copy','Checking original '+(i+1)+' of '+total,i,total),bundle);
  markClean('verified');syncSaveState();busy.close();modal.close();
  notify('Copy verified. The selected file matches the current project.');
 }catch(e){
  busy.close();formError('Copy not verified. '+e.message+' Choose the latest copy or retry the download.');
 }
}
function findingSummary(p){
 const d=byKey(p.key),id=d.id||'“'+d.title+'”';
 if(p.code==='ref'){
  if(p.missing.length===1)return id+' refers to '+p.missing[0]+', which is missing from the index.';
  const names=p.missing.slice(0,4).join(', ')+(p.missing.length>4?' and '+(p.missing.length-4)+' more':'');
  return id+' refers to IDs missing from the index ('+names+').';
 }
 if(p.code==='scan')return d.type==='pdf'?id+' may contain scans or sparse pages. Check against the original.':id+' is an image. Check it against the original.';
 if(p.code==='copy'){
  const other=byKey(p.other);
  return id+' is identical to '+(other.id||other.title)+'. Check whether both should be included.';
 }
 if(p.code==='gap')return id+' · '+p.message;
 if(p.code==='flat')return id+' · Check rendered pages against the original.';
 return id+' · '+p.title+'. '+p.message;
}
function exportFindings(){
 const open=issues.filter(p=>!p.checked),checked=issues.length-open.length;
 const rank={error:0,verified:1,review:2};
 open.sort((a,b)=>rank[a.level]-rank[b.level]);
 function item(p){
  const kind={error:'Blocking error',verified:'Identical file',review:'Human review'}[p.level];
  return `<button type="button" class="findingLink ${p.level}" data-do="review" data-finding="${issues.indexOf(p)}">
   <b>${kind}</b><span>${esc(findingSummary(p))}</span>${icon('ChevronRight',16)}</button>`;
 }
 const more=open.length>3?`<details><summary>Show ${open.length-3} more</summary>${open.slice(3).map(item).join('')}</details>`:'';
 return `<section class="exportFindings"><h3>${plural(open.length,'open finding')}${checked?' · '+checked+' manually checked':''}</h3>
  ${open.slice(0,3).map(item).join('')}${more}</section>`;
}
function exportDialog(indexOnly=false){
 const block=issues.some(p=>p.level==='error');
 const converted=bundle.docs.reduce((n,d)=>n+d.flattened,0);
 const warning=Checks.conversionWarning(converted,plan.total-plan.tocPages);
 const disabled=block?'disabled':'';
 function spreadsheet(report){
  const label=report?'Review report':'Evidence index';
  const detail=report?'Includes private decision notes for current findings.':'Descriptions, filenames, hashes and page ranges.';
  const id=report?'reportDetail':'indexDetail';
  function option(action,format,style){
   return btn(action,'Download',format,style+' compact','Download '+label.toLowerCase()+' ('+format+')',
    'aria-describedby="'+id+'" '+disabled,15);
  }
  return `<div role="group" aria-label="${label}" class="choice sheetChoice${report?' privateSheet':''}">
   ${icon(report?'ClipboardList':'TableProperties',23)}
   <span><strong>${label}</strong><small id="${id}">${detail}</small></span>
   <div class="sheetActions">${option(report?'report-xlsx':'xlsx','Excel','primary')}${option(report?'report':'csv','CSV','secondary')}</div>
  </div>`;
 }
 const pdf=`<button class="choice" data-do="pdf" type="button" ${disabled}>${icon('FileDown',23)}<span><strong>Download PDF bundle</strong><small>Linked contents, bookmarks and continuous page numbers</small></span>${icon('Download',18)}</button>`;
 showModal(indexOnly?'Export evidence index':'Export bundle',`<div class="exportSummary"><strong>${esc(bundle.name)}</strong><p>${plural(bundle.docs.length,'document')} · ${plural(plan.total,'page')} including ${plural(plan.tocPages,'contents page')}</p></div>
 ${exportFindings()}
 ${block?'<p class="notice blocker">Assign missing or duplicate evidence IDs before exporting.</p>':''}
 ${warning&&!indexOnly?`<p class="notice">${esc(warning)}</p>`:''}
 <p class="note exportScope">All indexed documents are included, even if filtered or duplicated. The PDF and evidence index omit review notes and warnings.</p>
 ${indexOnly?'':pdf}
 ${spreadsheet(false)}
 ${indexOnly?'':spreadsheet(true)}
 <p class="note">Choose Excel (.xlsx) for ready-to-use columns. Check each file before sharing. Folio does not redact content or certify compliance.</p>`,
 '<span id="exportStatus" role="status"></span>'+btn('close','','Done','secondary'),null,true);
 modal.querySelector('.content').classList.add('exportBody');
}
async function exportSheet(report,excel){
 if(busy.open||!modal.open||issues.some(p=>p.level==='error'))return;
 const name=report?'Review report':'Evidence index';
 const message=(excel?'Excel':'CSV')+' download requested. Check your downloads.';
 const full=!!modal.querySelector('[data-do=pdf]');
 $('#exportStatus').textContent='';
 $('#formError').hidden=true;
 try{
  if(excel)progress('Preparing Excel workbook',name);
  const data=excel?await FolioExcel.build(bundle,report,issues):
   (report?Checks.reviewCSV(bundle,issues):Kit.csv(bundle));
  download(data,stem()+' - '+name+(excel?'.xlsx':'.csv'),excel?data.type:'text/csv;charset=utf-8');
 }catch(e){
  formError(e.message||'Could not download the file. Check your browser settings and try again.');
  $('#formError').scrollIntoView({block:'nearest'});
  return;
 }finally{
  if(excel)busy.close();
 }
 if(full)$('#exportStatus').textContent=message;
 else{modal.close();notify(message,false,'Download')}
}
function exportPDF(){
 if(issues.some(p=>p.level==='error'))return;
 modal.close();
 run(async()=>{
  progress('Preparing bundle','Building the table of contents');await Kit.sleep();
  const pdf=await FolioPDF.build(bundle,(p,n)=>progress('Assembling PDF','Page '+p+' of '+n,p,n));
  progress('Checking PDF','Reading the assembled pages');await Kit.sleep();
  await Kit.withPdf(pdf,async reader=>{
   if(reader.numPages!==plan.total)throw Error('The PDF page count does not match the index. Export stopped.');
   for(let i=1;i<=reader.numPages;i++){
    const p=await reader.getPage(i);await p.getOperatorList();p.cleanup();
    if(i%5===0)progress('Checking PDF','Page '+i+' of '+reader.numPages,i,reader.numPages);
   }
  });
  download(pdf,stem()+' - Bundle.pdf','application/pdf');notify('PDF download requested · '+plan.total+' pages. Check your downloads.',false,'Download');
 });
}
function loadDemo(){
 run(async()=>{
  const docs=[];progress('Opening demonstration','Reading the fictional case');await Kit.sleep();
  for(const m of DEMO.docs){
   progress('Opening demonstration',m.title,docs.length,DEMO.docs.length);
   docs.push(await Kit.inspect(m.name,Kit.bytes64(m.base64),m));
  }
  for(const d of docs)demoHashes.add(d.sha);
  replace({name:DEMO.name,docs,demo:true});
 });
}
function addFiles(files,confirmed=false){
 const items=Array.from(files);if(!items.length)return;
 if(items.length===1&&/\.folio$/i.test(items[0].name)){confirmSwitch(()=>openProject(items[0]));return}
 if(isDemo()&&!confirmed){
  showModal('Where should these files go?', '<p>This case contains fictional files and may also contain private documents. Start a new bundle to keep your documents separate.</p>'+field('New bundle name','name','','maxlength="90" required autofocus placeholder="Enter a case or matter name"'),
   btn('append-demo','','Add to demo','secondary')+submit('Create &amp; add files'),f=>{
     const name=Kit.clean(f.get('name'));if(!name)return formError('Enter a bundle name.');
     modal.close();confirmSwitch(()=>{replace({name,docs:[]});addFiles(items,true)});
   });
  $('#modal [data-do="append-demo"]').onclick=()=>{modal.close();addFiles(items,true)};
  return;
 }
 run(async()=>{
  const docs=[...bundle.docs],failures=[],original=docs.length;
  let next=bundle.next||1;
  let bytes=docs.reduce((v,d)=>v+d.bytes.length,0),pages=docs.reduce((v,d)=>v+d.pages,0);
  for(const [i,file] of items.entries()){
   const update=(p,n)=>progress(`Reading file ${i+1} of ${items.length}`,file.name+(n?' · Page '+p+' of '+n:''),i+(n?p/n:0),items.length);
   update();await Kit.sleep();
   try{
    if(bytes+file.size>Kit.MAX_BYTES||docs.length>=Kit.MAX_FILES)throw Error('Bundle limit reached. Use up to 500 files and 250 MiB of sources.');
    const d=await Kit.inspect(file.name,new Uint8Array(await file.arrayBuffer()),null,update);
    if(pages+d.pages>Kit.MAX_PAGES)throw Error('This would exceed 2,000 source pages. Split the bundle.');
    d.demo=demoHashes.has(d.sha);
    pages+=d.pages;bytes+=file.size;docs.push(d);
   }catch(e){failures.push([file.name,e.message])}
  }
  const added=docs.length-original;
  if(added){
   // Use the same titles, descriptions and PDF references as Validation.
   // Even a filename that looks like an exhibit label needs manual confirmation.
   const reserved=Kit.reservedIDs(docs);
   for(const d of docs.slice(original)){
    do{d.id=Kit.nextID(docs,next);next=Number(d.id.slice(1))+1}while(reserved.has(d.id));
   }
   manualOrder.push(...docs.slice(original).map(d=>d.key));
   bundle.docs=docs;bundle.next=next;mutate();
   sort='manual';query='';filter='all';choose(docs[original].key);showTab('docs');reveal();
  }
  busy.close();
  if(failures.length)showModal('Some files could not be added',`<p>${added} added · ${failures.length} skipped</p>${failures.map(([name,msg])=>`<p class="notice"><strong>${esc(name)}</strong><br>${esc(msg)}</p>`).join('')}`,btn('close','','Done','primary'));
  else notify(plural(added,'document')+' added');
 });
}
function openProject(file){
 if(!file)return;
 run(async()=>{
  progress('Opening project','Checking the project file');await Kit.sleep();
  const next=await Kit.readProject(file,(n,total)=>progress('Opening project','Checking file '+(n+1)+' of '+total,n,total));
  replace(next);
  if(next.legacy)showModal('Project opened from Folio 1.0','<p>Original file hashes matched. This format has no checksum for names, order, IDs or notes. Review those details, then download a new 1.2 copy.</p>',btn('close','','Continue','primary'));
  else notify('Local project opened. Integrity checks passed.');
 });
}
function instructions(privacy){
 showModal(privacy?'Local processing':'Using Folio',privacy?`<h3>Documents stay in this browser tab</h3>
 <p>Folio contains its own tools, type resources and fictional case. It makes no uploads or analytics requests. It has no account, cloud storage or automatic saving.</p>
 <h3>Keep downloaded files private</h3><p>Project files include the originals and review notes, without encryption. The evidence index includes descriptions and filenames. The separate review report includes private decision notes. Downloads may be synced by your device. Use an appropriate private folder.</p>
 <p>PDF assembly is not redaction. Hidden or cropped content may remain recoverable. Check all outputs before sharing. Original files on disk are never edited.</p>`:
 `<h3>Build a bundle</h3><p>Choose <b>Bundles → New bundle</b> to start an empty case. Add PDF, JPEG or PNG files, or drop them onto the page. For Word documents, save a PDF locally and check the layout first.</p>
 <h3>Organise evidence</h3><p>Select a row to preview it. Edit details to confirm dates, IDs and descriptions. Drag the dotted handles, use the row menu, or sort by date. IDs stay with each document. Choose <b>Sort → Restore manual order</b> to return to the arrangement before date sorting. A manual move sets a new order. Added documents go at the end. Reopening starts from the saved order. Check gaps and keep intentional ones.</p>
 <h3>Review findings</h3><p>Identical files are compared byte for byte. Missing IDs block export. Date suggestions use labelled first-page dates or a YYYY-MM-DD filename. References are checked in searchable PDF text, titles and descriptions. For an automatically generated title, Folio checks the full filename stem. Editing the title replaces that hint.</p>
 <p>Use E, EV or EX with an optional hyphen, 1–6 digits and an optional final letter, such as E03, EV-12 or EX7A. E3 and E03 are distinct. For other references, use brackets and include a digit, such as [AB_23]. IDs can have 1–16 letters A–Z, digits, dots, hyphens or underscores and must start with a letter or digit. Confirm ambiguous wording such as “Exhibit 3” yourself. Folio tries to skip common postcodes and legal citations. An explicit cue such as “see exhibit” or a nearby locator such as “3rd page” can indicate a reference. “London E14 3RD” alone is treated as an address. PDF spacing helps separate distant footers. Reading order, unusual layouts and ambiguous addresses can still mislead these checks. Check numeric paragraphs, scans and unrecognised formats yourself. Folio can miss references. It checks up to 4,096 distinct candidates per PDF.</p>
 <p>Changing an ID can break links or match a missing reference. Review the affected entries before confirming. An ID match does not prove the intended file is present. A gap in numbering alone does not mean a document is missing.</p>
 <h3>Record a check</h3><p>Use <b>Review image</b> or <b>Review scan</b> in Validation after comparing with the original. <b>Manually checked</b> records that limited check. Reopen it there or edit the document details to reopen it. Images and pages with fewer than 12 extractable letters or numbers are flagged. There is no OCR.</p>
 <p>A follow-up note leaves the reference open. For several missing IDs, choose the target first. Notes for references no longer flagged stay in the project. You can remove them in Edit details. Notes are optional, up to 400 characters each. A project can store 2,000 review records.</p>
 <h3>Export and return</h3><p>Use <b>Export bundle</b> for the PDF, evidence index and optional review report. Choose <b>Excel</b> to save each spreadsheet as an .xlsx file with filters and a fixed header row. Use <b>CSV</b> for comma-separated text. If the text appears in one column, choose Excel instead. Contents pages count towards the total. Only listed entries are included, even if duplicated. The PDF and evidence index omit review notes and warnings. The separate report lists current findings and any private notes on those findings. It shows the current position only.</p>
 <p>Check every output against the originals and any filing directions. Forms, annotations and layers may be converted to images, losing searchable text. Export cannot preserve signatures or interactive elements. Hidden content can remain. Folio does not redact or certify compliance.</p>
 <h3>Save privately</h3><p>Choose <b>Save project</b>, then <b>Download copy</b>. Select <b>Verify copy</b> and choose the downloaded .folio file before closing this tab. All originals and notes are unencrypted. Older projects open in 1.2. New copies require 1.2. Reopen via <b>Bundles → Open project</b>. No automatic saves.</p>`,btn('about','','About Folio','link')+btn('licences','','Software notices','link')+'<span class="spacer"></span>'+btn('close','','Done','primary'),null,true);
}
const item=(a,ic,label,disabled=false)=>btn(a,ic,label,'option','',disabled?'disabled':'');
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do]');
 if(!el){hidePopup();return}
 const a=el.dataset.do,owner=el.closest('[data-key]'),key=owner?.dataset.key||sel,d=byKey(key);
 if(!['bundles','sort','more','filter'].includes(a))hidePopup();
 if(a.startsWith('filter-')){filter=a.slice(7);draw();return}
 switch(a){
  case 'bundles':menu(el,item('new','FolderPlus','New bundle')+item('open','FolderOpen','Open project')+item('save','Save','Save project')+'<hr>'+item('demo','RotateCcw','Load demo case'));break;
  case 'new':confirmSwitch(()=>nameDialog(true));break;
  case 'open':confirmSwitch(()=>$('#opener').click());break;
  case 'save':saveDialog();break;
  case 'download-project':requestProject();break;
  case 'verify':$('#verifyFile').click();break;
  case 'resume':$('#formError').hidden=true;modal.querySelector('input:not([type=file]),textarea')?.focus();break;
  case 'drop-draft':modal.close();break;
  case 'demo':confirmSwitch(loadDemo);break;
  case 'rename':nameDialog(false);break;
  case 'help':instructions(false);break;
  case 'privacy':instructions(true);break;
  case 'about':showModal('About Folio','<h3>Folio 1.2.2 · Legal bundle builder and validator</h3><p>A Legal Operations portfolio project for assembling case files, checking citations and keeping index ranges in step with the PDF. Ellis v Northline Fibre and all its documents are fictional.</p><h3>How it works</h3><p>PDF.js reads and previews documents. Web Crypto hashes the originals and an exact comparison confirms matches. A shared page plan drives the PDF, built with pdf-lib, and both Excel and CSV exports. Everything runs in the browser tab.</p><h3>Scope and development</h3><p>OpenAI Codex was used to design, implement and test the application and create the fictional case. No AI service processes your evidence. This tool cannot judge relevance, authenticity or compliance with court directions.</p>',btn('close','','Done','primary'));break;
  case 'licences':showModal('Software notices','<pre>'+esc(legalNotices)+'</pre>',btn('close','','Done','primary'),null,true);break;
  case 'add':$('#picker').click();break;
  case 'docs':case 'index':case 'validation':showTab(a);break;
  case 'status':
   if(!issues.some(q=>q.key===key)){selectDoc(key);notify('No findings for '+d.id+'. Review the original for completeness.');break}
   // A flagged status opens its finding in context.
  case 'review':{
   const i=el.dataset.finding!==undefined?Number(el.dataset.finding):issues.findIndex(p=>p.key===key&&p.code==='scan');
   modal.close();expanded(false);
   if(i>=0)choose(issues[i].key);else if(key)choose(key);
   showTab('validation');if(i>=0)revealFinding(i);else reveal();
   break;
  }
  case 'select':selectDoc(key);break;
  case 'record':case 'reopen':reviewRecord(el.closest('.finding'),a==='reopen');break;
  case 'compare':selectDoc(el.dataset.target);break;
  case 'sort':{
   const restore=!sameOrder(manualOrder);
   menu(el,[['manual',restore?'Restore manual order':'Manual order'],['old','Oldest first'],['newest','Newest first']].map(([v,l])=>item(v,sort===v&&!(v==='manual'&&restore)?'Check':v==='manual'?'GripVertical':'CalendarDays',l)).join(''));break;
  }
  case 'old':case 'newest':case 'manual':reorder(a);break;
  case 'filter':menu(el,Object.entries(names).map(([v,l])=>item('filter-'+v,filter===v?'Check':v==='image'?'Image':v==='flag'?'TriangleAlert':v==='clear'?'CircleCheck':'Files',l)).join(''));break;
  case 'reset':filter='all';query='';draw();break;
  case 'more':{
   const i=bundle.docs.indexOf(d);
   menu(el,item('edit','Pencil','Edit details')+item('original','Download','Download original')+'<hr>'+item('up','ArrowUp','Move up',!i)+item('down','ArrowDown','Move down',i===bundle.docs.length-1)+'<hr>'+item('remove','Trash2','Remove document'),key);
   break;
  }
  case 'up':case 'down':move(d,bundle.docs.indexOf(d)+(a==='up'?-1:1));break;
  case 'original':{
   let name=Kit.fileName(d.name);
   if(!(d.type==='jpg'?/\.jpe?g$/i.test(name):name.toLowerCase().endsWith('.'+d.type)))name+='.'+d.type;
   download(d.bytes,name);break;
  }
  case 'remove':remove(d);break;
  case 'undo':if(undo){const {d,at,manualAt}=undo;bundle.docs.splice(at,0,d);manualOrder.splice(manualAt,0,d.key);choose(d.key);mutate();draw();reveal()}break;
  case 'edit':edit(d);break;
  case 'export':exportDialog();break;
  case 'pdf':exportPDF();break;
  case 'csv':if(modal.contains(el))exportSheet(false,false);else exportDialog(true);break;
  case 'report':exportSheet(true,false);break;
  case 'xlsx':exportSheet(false,true);break;
  case 'report-xlsx':exportSheet(true,true);break;
  case 'expand':expanded(!document.body.classList.contains('expanded'));drawPreview();$('[data-do=expand]').focus({preventScroll:true});break;
  case 'next':case 'prev':case 'fit':case 'plus':case 'minus':viewerAction(el,e.detail===0);break;
  case 'close':closeDialog();break;
  case 'hide-toast':$('#toast').hidden=true;break;
 }
});
document.addEventListener('keydown',ev=>{
 if(ev.key==='Escape'){
  if(!popup.hidden){popup.ref?.focus();hidePopup()}
  else if(!modal.open&&!busy.open&&document.body.classList.contains('expanded')){expanded(false);drawPreview();$("[data-do=expand]").focus({preventScroll:true})}
 }
 if(ev.key==='Tab'&&!popup.hidden&&!popup.contains(ev.target))hidePopup();
 if(['ArrowUp','ArrowDown'].includes(ev.key)&&!popup.hidden){
  ev.preventDefault();const opts=$$('#popover button:enabled');opts[(opts.indexOf(document.activeElement)+(ev.key==='ArrowDown'?1:-1)+opts.length)%opts.length]?.focus();
 }
});
$('#toolbar').oninput=ev=>{const previous=sel;query=ev.target.value;drawList();if(previous!==sel)drawPreview();$('#list').scrollTop=0};
$('#picker').onchange=e=>{addFiles(e.target.files);e.target.value=''};
$('#opener').onchange=e=>{openProject(e.target.files[0]);e.target.value=''};
window.addEventListener('beforeunload',e=>{if(dirty||draftChanged()||busy.open){e.preventDefault();e.returnValue=''}});
window.addEventListener('resize',hidePopup);
document.addEventListener('scroll',e=>{if(e.target!==popup)hidePopup()},true);
document.addEventListener('dragstart',e=>{
 const grip=e.target.closest('.grip[draggable=true]');if(!grip)return;
 const row=grip.closest('.line');dragKey=row.dataset.key;e.dataTransfer.setData('text/plain',dragKey);
 e.dataTransfer.effectAllowed='move';e.dataTransfer.setDragImage(row,20,row.clientHeight/2);
});
function clearDrag(){
 for(const el of $$('.over,.after'))el.classList.remove('over','after');
 $('#drop').hidden=true;
}
document.addEventListener('dragover',e=>{
 e.preventDefault();
 if(busy.open||modal.open)return;
 if(e.dataTransfer.types.includes('Files')){$('#drop').hidden=false;e.dataTransfer.dropEffect='copy';return}
 if(!dragKey)return;
 clearDrag();const row=e.target.closest('.line');
 if(row&&row.dataset.key!==dragKey){
  row.classList.add('over');if(bundle.docs.indexOf(byKey(row.dataset.key))>bundle.docs.indexOf(byKey(dragKey)))row.classList.add('after');
 }
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)clearDrag()});
document.addEventListener('dragend',()=>{clearDrag();dragKey=null});
document.addEventListener('drop',e=>{
 e.preventDefault();clearDrag();if(busy.open||modal.open)return;
 if(e.dataTransfer.files.length){addFiles(e.dataTransfer.files);return}
 const key=e.target.closest('.line')?.dataset.key;
 if(key&&dragKey)move(byKey(dragKey),bundle.docs.indexOf(byKey(key)));
 dragKey=null;
});
window.addEventListener('DOMContentLoaded',()=>{
 if(!window.pdfjsLib||!crypto.subtle||!crypto.randomUUID||!window.PDFLib){
  errorBox('Open this file directly in a current desktop version of Chrome or Edge, or serve it over HTTPS or localhost.','Browser support needed');return;
 }
 loadDemo();
});
})();


