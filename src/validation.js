// Evidence validation, ordering and spreadsheet export. No code here reads disk or network.
window.FolioChecks=(()=>{
 'use strict';
 const isoLocal=dt=>[dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),String(dt.getDate()).padStart(2,'0')].join('-');
 const formatter=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 const showDate=s=>s?formatter.format(new Date(s+'T12:00:00Z')):'Undated';
 const validDate=s=>/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 const months='january february march april may june july august september october november december'.split(' ');
 function parseDate(value){
  if(validDate(value))return value;
  const uk=value.match(/^(\d\d?)\s*([./-])\s*(\d\d?)\s*\2\s*(\d{4})$/);
  const named=value.match(/^(\d\d?)(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?\s*,?\s+(\d{4})$/i);
  if(!uk&&!named)return '';
  const token=named?.[2].toLowerCase();
  const m=uk?Number(uk[3]):months.findIndex(name=>name===token||name.slice(0,3)===token||name==='september'&&token==='sept')+1;
  const raw=[uk?uk[4]:named[3],String(m).padStart(2,'0'),(uk?uk[1]:named[1]).padStart(2,'0')].join('-');
  return validDate(raw)?raw:'';
 }
 function extractDate(s,source){
  if(source==='filename'){
   const stamp=s.match(/(?:^|\D)(\d{4}-\d\d-\d\d)(?=\D|$)/)?.[1];
   return stamp&&validDate(stamp)?stamp:'';
  }
  // Avoid treating deadlines, personal dates and transaction dates as document dates.
  const text=s.replace(/\s+/g,' ');
  const labels=/\b(date(?:d)?|sent|issued)(?: on)?\s*[:\-]?\s*(\d{4}-\d\d-\d\d|\d\d?(?:st|nd|rd|th)? [a-z]{3,9}\.? *,? \d{4}|\d\d? *[/.-] *\d\d? *[/.-] *\d{4})\b/gi;
  for(const match of text.matchAll(labels)){
   const prefix=text.slice(Math.max(0,match.index-36),match.index);
   if(/\b(?:due|expiry|expiration|birth|payment|delivery|start|end|hearing|renewal|transaction|effective|appointment|return|closing|service|incident|deadline) $/i.test(prefix))continue;
   const parsed=parseDate(match[2]);
   if(parsed)return parsed;
  }
  return '';
 }
 function nextID(docs,first=1){
  const ids=new Set(docs.map(d=>d.id));
  for(let n=first;;n++){
   const id='E'+String(n).padStart(2,'0');
   if(!ids.has(id))return id;
  }
 }
 // Exclude only recognisable legal contexts. Bare [17] and [2024] remain
 // candidates so that numeric exhibit IDs still resolve against the index.
 const paragraphList=String.raw`\[\s*\d{1,6}\s*\](?:\s*(?:[-–—,]|and|to)\s*\[\s*\d{1,6}\s*\])*`;
 const neutral=String.raw`\[\s*(?:19|20)\d{2}\s*\]\s*(?:UKSC|UKHL|UKPC|EWCA\s+(?:Civ|Crim)|EWHC|EWFC|EWCOP|EWCC|UKUT|UKFTT|EAT|CSOH|CSIH|HCJAC|NICA|NIKB|NIQB)\s+\d+\b(?:\s*\([a-z]{1,12}\))?`;
 const report=String.raw`\[\s*(?:19|20)\d{2}\s*\]\s*(?:UKEAT\s+\d+(?:[_/]\d+)*|(?:\d+\s+)?(?:WLR|AC|ICR|All\s+ER|Ch|QB|KB)\s+\d+)\b`;
 const caseCitation=new RegExp(String.raw`(?:${neutral}|${report})(?:\s*,?\s*at\s*${paragraphList})?`,'gi');
 // Only discard the postcode occurrence. An explicit E14 elsewhere stays an ID.
 const postcode=/\bEX?[1-9]\d?[A-Z]?\s+\d[ABD-HJLNP-UW-Z]{2}\b/gi;
 // An inward code can be an ordinal. Look for an explicit local citation
 // or locator, without exempting a whole sentence from postcode filtering.
 const ordinal=/\s(?:1st|2nd|3rd|[4-9]th)$/i;
 const citationCue=/\b(?:exhibits?|evidence|document|annex|appendix|see(?:\s+also)?|refer(?:s|red)?\s+to)\b(?:\s+(?:no\.?|id))?[\s:–—#("'‘“-]*$/i;
 const labelledParagraph=new RegExp(String.raw`\bpara(?:graph)?s?\.?\s*${paragraphList}`,'gi');
 // One extra distinct result lets the caller report incomplete extraction.
 function refs(text,limit=4097){
  const found=new Set();
  text=text.replace(caseCitation,' ').replace(labelledParagraph,' ').replace(postcode,(match,at,s)=>{
   if(!ordinal.test(match))return ' ';
   const before=s.slice(Math.max(0,at-80),at);
   const locator=/^\s+(?:pages?|paragraphs?|lines?)\b/i.test(s.slice(at+match.length));
   return citationCue.test(before)||locator?match:' ';
  });
  for(const m of text.matchAll(/\[\s*([A-Z0-9][A-Z0-9._-]{0,15})\s*\]|\bE(?:X|V)?-?\d{1,6}[A-Z]?\b/gi)){
   const v=(m[1]||m[0]).toUpperCase();
   if(/\d/.test(v))found.add(v);
   if(found.size>=limit)break;
  }
  return [...found];
 }
 const stem=name=>name.replace(/\.[^.]+$/,'');
 const defaultTitle=name=>stem(name).replace(/_/g,' ').trim().slice(0,110).trimEnd().toWellFormed()||'Untitled document';
 function citations(d){
  // An edited title supersedes filename hints. For the generated title use
  // the full stem, treating underscores as spaces only outside bracketed IDs.
  const text=d.name&&d.title===defaultTitle(d.name)
   ?stem(d.name).replace(/\[[^\[\]]*\]|_/g,s=>s==='_'?' ':s)
   :d.title||'';
  return new Set([...(d.refs||[]),...refs(d.description||''),...refs(text)]);
 }
 // Compare the full link sets against the two IDs involved. A gap in a
 // numerical sequence is not a citation. Keep the entry identity separate
 // from the ID, including for self-references and simultaneous title edits.
 function linkChanges(docs,entry,proposed){
  if(proposed.id===entry.id)return [];
  const changes=[];
  for(const d of docs){
   const before=citations(d),after=d===entry?citations(proposed):before;
   const lost=entry.id&&before.has(entry.id)&&after.has(entry.id);
   const gained=proposed.id&&before.has(proposed.id)&&after.has(proposed.id);
   if(lost||gained)changes.push({source:d,lost:lost?entry.id:'',gained:gained?proposed.id:''});
  }
  return changes;
 }
 // A blank target is the visual check on this source. A named target
 // identifies a follow-up for exactly one reference, never a verification.
 const NOTE_LIMIT=400,REVIEW_LIMIT=2000;
 const reviewFor=(d,target='')=>d.reviews?.find(r=>r.target===target);
 function validReview(r){
  return r!==null&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===3&&
   typeof r.target==='string'&&(!r.target||/^[A-Z0-9][A-Z0-9._-]{0,15}$/.test(r.target)&&/\d/.test(r.target))&&
   typeof r.checked==='boolean'&&(!r.target||!r.checked)&&
   typeof r.note==='string'&&r.note.length<=NOTE_LIMIT&&r.note.isWellFormed()&&
   !/[\x00-\x08\x0b-\x1f\x7f]/.test(r.note)&&(r.checked||!!r.note.trim());
 }
 function updateReview(docs,d,target,checked,note){
  const keep=(d.reviews||[]).filter(r=>r.target!==target);
  if(checked||note.trim()){
   const record={target,checked,note};
   if(!validReview(record))throw Error('Use a note of up to '+NOTE_LIMIT+' characters without control codes.');
   if(docs.reduce((n,x)=>n+(x===d?keep.length:x.reviews?.length||0),0)>=REVIEW_LIMIT)
    throw Error('This project already has '+REVIEW_LIMIT+' review records. Clear an existing note or check before adding another.');
   keep.push(record);
  }
  return keep;
 }
 function reopenCheck(d){
  const scan=reviewFor(d);
  if(!scan?.checked)return;
  scan.checked=false;
  if(!scan.note.trim())d.reviews=d.reviews.filter(r=>r!==scan);
 }
 // Classify without changing the stored or on-disk name. Some invisible
 // format characters survive trim() and can follow a Word extension.
 const wordName=name=>/\.docx?[\s\p{Cf}\p{Cc}\p{Default_Ignorable_Code_Point}]*$/iu.test(name);
 function conversionWarning(count,total){
  if(!count)return '';
  const unit=count===1?'an image':'images',where=count===1?'that page':'those pages';
  return `${count} of ${total} source ${total===1?'page':'pages'} will be exported as ${unit}. Body text on ${where} may no longer be searchable, selectable or copyable.`;
 }
 function reservedIDs(docs){
  const reserved=new Set();
  // A document's own ID in its filename or footer is not a cross-reference.
  for(const d of docs)for(const r of citations(d))if(r!==d.id)reserved.add(r);
  return reserved;
 }
 function sortDocs(docs,order){
  if(order!=='old'&&order!=='newest')return docs;
  // Stable sort preserves manual tie order, including undated material in either direction.
  return docs.sort((a,b)=>{
   if(!a.date||!b.date)return Number(!a.date)-Number(!b.date);
   if(a.date===b.date)return 0;
   return (order==='old'?1:-1)*(a.date<b.date?-1:1);
  });
 }
 function ranges(pages){
  const spans=[];
  for(let i=0;i<pages.length;i++){
   const start=pages[i];
   while(i+1<pages.length&&pages[i+1]===pages[i]+1)i++;
   spans.push(pages[i]===start?String(start):start+'–'+pages[i]);
  }
  return spans.join(', ');
 }
 function reviewText(d,checked=false){
  if(checked&&d.type!=='pdf')return 'Image file. Folio does not run OCR. The manual check applies only to this image.';
  if(d.type!=='pdf')return 'This image requires manual review. Read its date and references against the original. Folio does not run OCR.';
  const empty=d.noTextPages||[],sparse=d.sparsePages||[];
  if(!empty.length&&!sparse.length&&!(d.textPages<d.pages))return '';
  const parts=[];
  if(empty.length)parts.push('No extractable text on '+(empty.length===1?'page ':'pages ')+ranges(empty)+'.');
  else if(d.textPages<d.pages)parts.push('Some pages have no extractable text.');
  if(sparse.length)parts.push('Very little text on '+(sparse.length===1?'page ':'pages ')+ranges(sparse)+'.');
  return checked?parts.join(' ')+' Visual check recorded. Folio does not run OCR.':
   'Manual review required. '+parts.join(' ')+' Check for scans, dates, references and blank pages. Folio does not run OCR.';
 }
 const rank=new Intl.Collator('en-GB',{numeric:true});
 function duplicateTargets(docs,cited){
  // The first row is not necessarily the reference copy. An order change must
  // leave the review target stable. Prefer a cited ID, then the lowest ID.
  const byHash=new Map(),duplicates=new Map();
  const ordered=[...docs].sort((a,b)=>Number(cited.has(b.id))-Number(cited.has(a.id))||
    Number(!a.id)-Number(!b.id)||rank.compare(a.id,b.id)||a.id.localeCompare(b.id));
  for(const d of ordered){
   const seen=byHash.get(d.sha)||[];
   const same=seen.find(x=>x.bytes.length===d.bytes.length&&x.bytes.every((b,i)=>b===d.bytes[i]));
   if(same)duplicates.set(d,same);
   else {seen.push(d);byHash.set(d.sha,seen)}
  }
  return duplicates;
 }
 function check(docs){
  const problems=[],ids=new Set(docs.map(d=>d.id)),titles=new Map(),now=isoLocal(new Date());
  const cited=reservedIDs(docs),duplicates=duplicateTargets(docs,cited);
  const sequence=docs.filter(d=>/^E\d{2,6}$/.test(d.id)).sort((a,b)=>+a.id.slice(1)-b.id.slice(1));
  const jumps=new Map();
  for(let i=1;i<sequence.length;i++){
   const prior=sequence[i-1].id,after=sequence[i].id;
   if(+after.slice(1)- +prior.slice(1)>1)jumps.set(after,prior);
  }
  for(const d of docs){
   const add=(code,title,message,level='review',other,detail)=>problems.push({key:d.key,code,title,message,level,other,...detail});
   if(!d.id)add('id','Missing evidence ID','Assign a unique ID before exporting.','error');
   else if(docs.some(x=>x!==d&&x.id===d.id))add('id','ID already used','Each document needs its own evidence ID.','error');
   const same=duplicates.get(d);
   if(same){
    const citedWarning=cited.has(d.id)?' This ID is cited. Review those references before removing the file.':'';
    add('copy','Identical file',`This file is byte-for-byte identical to ${same.id||same.title}. Check whether both copies belong in this bundle.${citedWarning}`,'verified',same.key);
    if(d.date!==same.date)add('meta','Different dates on identical files','Compare the recorded dates with '+(same.id||same.title)+'.','review',same.key);
   }
   const scan=reviewText(d,!!reviewFor(d)?.checked);
   if(scan)add('scan','Manual review required',scan,'review',undefined,{checked:!!reviewFor(d)?.checked});
   if(jumps.has(d.id))add('gap','Gap in evidence IDs','The sequence jumps from '+jumps.get(d.id)+' to '+d.id+'. Check for omitted evidence. Keep intentional gaps to preserve existing citations.');
   const titleKey=JSON.stringify([d.title.trim().toLowerCase(),d.date]);
   const prior=titles.get(titleKey);
   if(prior&&prior.sha!==d.sha)add('meta','Same title and date',`${prior.id||prior.name} has the same title and date but different file contents.`,'review',prior.key);
   else if(!prior)titles.set(titleKey,d);
   if(!d.date)add('date','Date missing','Review the original and add a date if known. Undated documents are listed last when sorting.');
   else {
    if(d.date>now)add('date','Future date','The recorded date is later than today. Check it against the original.');
    if(d.headerDate&&d.date!==d.headerDate)add('date','Date mismatch',`The first page suggests ${showDate(d.headerDate)}. The index says ${showDate(d.date)}. Check the original before editing.`);
    if(d.fileDate&&d.date!==d.fileDate&&d.headerDate!==d.fileDate)add('date','Filename date differs',`The filename contains ${showDate(d.fileDate)}. Check whether it identifies the document date.`);
   }
   const missing=Array.from(citations(d)).filter(r=>!ids.has(r));
   if(missing.length){
    const label=missing.slice(0,40).join(', ')+(missing.length>40?' and '+(missing.length-40)+' more':'');
    const guidance=missing.some(id=>/^\d+$/.test(id))
     ?'Bracketed numbers may refer to paragraphs or years. Check whether the text refers to evidence.'
     :'Check the text and index for a missing document or a mistyped reference.';
    add('ref','Unrecognised reference',`${label} ${missing.length===1?'does':'do'} not match any evidence ID. ${guidance}`,'review',undefined,{missing});
   }
   if(d.refsTruncated)add('ref-limit','Reference check incomplete','The document contains more than 4,096 distinct reference candidates. Check the remaining references manually.');
   if(d.signed)add('sign','Possible digital signature','Signatures cannot be verified or carried over to the assembled PDF. Keep the signed original.');
   if(d.flattened)add('flat','Check rendered pages',conversionWarning(d.flattened,d.pages)+' Check visible marks and form values. Pop-up notes and attachments may be omitted.');
   if(wordName(d.name))add('filename','Check recovered filename','The original filename suggests a Word document. Folio identified a '+d.type.toUpperCase()+' file from the stored bytes. Check it against the original.');
  }
  return problems;
 }
 function tableCSV(fields,records,asFile=false){
  function cell(value){
   const v=String(value);
   // Inspect a compatibility-normalised copy to detect full-width operators.
   // Preserve the original field, even when prefixing it for spreadsheet import.
   const dangerous=/^[\s\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]*[=+@\-\t\r\n]/u.test(v.normalize('NFKC'));
   return '"'+(dangerous?"'":'')+v.replaceAll('"','""')+'"';
  }
  const line=row=>row.map(cell).join(',')+'\r\n';
  let text='\uFEFF'+line(fields);
  // A very long review report can contain one row for each reference.
  // Encode bounded chunks instead of retaining every row as a JS array.
  const parts=[],encoder=asFile&&new TextEncoder();
  for(const row of records){
   text+=line(row);
   if(asFile&&text.length>=65536){parts.push(encoder.encode(text));text=''}
  }
  return asFile?new Blob([...parts,text],{type:'text/csv;charset=utf-8'}):text;
 }
 // Both formats consume the same raw fields and pagination. Never include
 // private decision notes in the evidence table, even in a hidden column.
 function evidenceTable(bundle){
  const rows=FolioPDF.plan(bundle).rows;
  const fields=['Evidence ID','Title','Document date','Description','Start page','End page','Page count','Original filename','SHA-256'];
  const records=bundle.docs.map((d,i)=>[d.id,d.title,d.date,d.description,rows[i].start,rows[i].end,d.pages,d.name,d.sha]);
  return {fields,records};
 }
 function reviewTable(bundle,findings=check(bundle.docs)){
  const fields=['Source ID','Title','Start page','End page','Page range','Finding','Referenced ID','Status','Decision note','Details'];
  const rows=FolioPDF.plan(bundle).rows;
  const sources=new Map(bundle.docs.map((d,i)=>[d.key,{d,row:rows[i]}]));
  function* records(){
   for(const p of findings){
    const {d,row}=sources.get(p.key);
    const status=p.level==='error'?'Blocking error':p.checked?'Manually checked':'Open';
    const notes=new Map((d.reviews||[]).map(r=>[r.target,r.note]));
    // Group related citations on screen, but give each target a separate row.
    for(const target of p.missing||[sources.get(p.other)?.d.id||'']){
     const note=p.code==='ref'||p.code==='scan'?notes.get(target)||'':'';
     const detail=p.code==='ref'?target+' is missing from the index.':p.message;
     yield [d.id,d.title,row.start,row.end,row.range,p.code==='scan'?(d.type==='pdf'?'Limited PDF text':'Image file'):p.title,target,status,note,detail];
    }
   }
  }
  return {fields,records:records()};
 }
 function csv(bundle){
  const {fields,records}=evidenceTable(bundle);
  return tableCSV(fields,records);
 }
 function reviewCSV(bundle,findings){
  const {fields,records}=reviewTable(bundle,findings);
  return tableCSV(fields,records,true);
 }
 return {showDate,validDate,extractDate,nextID,refs,check,evidenceTable,reviewTable,csv,sortDocs,reservedIDs,defaultTitle,conversionWarning,
  linkChanges,reviewFor,validReview,updateReview,reopenCheck,NOTE_LIMIT,REVIEW_LIMIT,reviewText,wordName,reviewCSV};
})();
