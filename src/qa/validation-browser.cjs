// Run from the source kit root with node src/qa/validation-browser.cjs.
// Pass another built HTML path to exercise the same checks against a previous release.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const crypto=require('node:crypto');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const html=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'../../index.html');
const channel=process.env.CHANNEL||'chrome';
const failures=[];
function check(name,condition,observed=''){
  console.log(condition?'PASS':'FAIL',name,condition?'':JSON.stringify(observed));
  if(!condition)failures.push(name);
}
async function run(){
 const b=await chromium.launch({channel});
 try{
  console.log('Offline',channel,b.version());
  const p=await b.newPage({offline:true,viewport:{width:1440,height:900}});
  const logs=[];
  p.on('pageerror',e=>logs.push(e.message));
  p.on('request',r=>{if(!/^(file|data|blob|edge|chrome):/.test(r.url()))logs.push(r.url())});
  p.setDefaultTimeout(6500);
  const L=s=>p.locator(s);
  const button=async(name,base='')=>L(base+' [data-do="'+name+'"]').first().click();
  const ready=async()=>{await L('#busy').waitFor({state:'hidden'});await L('#paper canvas').waitFor()};
  const ids=()=>L('.docRow.line b').allTextContents();
  await p.goto(pathToFileURL(html).href);
  await ready();
  const pngStatus=await L('.line').nth(4).locator('.status').getAttribute('title');
  check('Standalone image has a manual review finding',await L('.line').nth(4).locator('.status.review').count()===1,pngStatus);
  await L('.line').nth(7).locator('.grip').dragTo(L('.line').first());
  assert.equal((await ids())[0],'E08');
  await button('validation','#tabs');
  const duplicate=await L('.finding.verified .ref').innerText();
  check('Reordering preserves the duplicate review target',duplicate.startsWith('E08'),duplicate);

  // Synthetic source generation independent of the fixture generator.
  const result=await p.evaluate(async()=>{
    async function pdf(lines) {
     const src=await PDFLib.PDFDocument.create();
     for(const txt of lines){
      const page=src.addPage([420,595]);
      if(txt===null){
       const image=await src.embedPng(Kit.bytes64(DEMO.docs[4].base64));
       page.drawImage(image,{x:60,y:28,width:300,height:540});
      }else if(txt){
       page.drawText(txt,{x:20,y:520,size:10});
      }
     }
     return src.save();
    }
    const docs=await Promise.all([
     ['bad',['Date: 1 Marching 2025']],
     ['good',['Date: 29 Sept 2024']],
     ['due',['Due date: 28 February 2024 Document date: 20 February 2024']],
     ['scan',[null]],
     ['mixed',['Date: 2 April 2023',null,null,'End of document','']],
     ['split',['Date: 2 April 2023 Evidence [ AB-246 ]']],
     ['many',[Array.from({length:170},(_,i)=>(i&&i%10===0?'\n':'')+'E'+(1000+i)).join(' ')]]
    ].map(async ([name,lines])=>Kit.inspect(name+'.pdf',await pdf(lines))));
    const [bad,good,due,scan,mixed,split,many]=docs;
    const [scanStatus,mixedStatus]=[scan,mixed].map(d=>Kit.check([{...d,date:'2024-09-02',id:'E01'}]).find(x=>x.code==='scan')?.message||'');
    const [first,middle,last]=[bad,good,due].map((d,i)=>({...d,id:'E0'+(i+1),title:'Chronology',date:i===1?'2024-01-02':'2024-01-01'}));
    const collision=Kit.check([first,middle,last]).find(x=>x.title==='Same title and date'&&x.key===last.key);
    const entries=['=1+1',' +1','\t@cmd','-7','\u200b=1+2','\u202e+1','＝3+2','＋1','＠A1','－1'];
    const rows=Kit.csv({docs:entries.map((v,i)=>({...first,id:'X'+i,title:v}))}).split('\r\n');
    const unsafe=entries.filter((v,i)=>!rows[i+1].startsWith('"X'+i+'","'+"'"+v+'"')).map(v=>v.codePointAt(0).toString(16));
    return {bad:bad.date,good:good.date,due:due.date,scanStatus,mixedStatus,custom:split.refs,lastRef:many.refs.at(-1),collision:Boolean(collision),unsafe};
  });
  check('Invalid month names cannot silently become March',result.bad==='',result.bad);
  check('UK month abbreviation Sept',result.good==='2024-09-29',result.good);
  check('Due date is not the document date',result.due==='2024-02-20',result.due);
  check('Image-only PDF has an explicit manual review finding',/manual review/i.test(result.scanStatus),result.scanStatus);
  check('Mixed scans and blank sheet have page-specific findings',/2[–-]3, 5/.test(result.mixedStatus),result.mixedStatus);
  check('Bracketed custom ID with extraction whitespace',result.custom.includes('AB-246'),result.custom);
  check('Unmatched citations after the first 150 are detected',result.lastRef==='E1169',result.lastRef);
  check('Repeated title/date pair separated by another date',result.collision);
  check('Formula-like values escaped including Unicode prefixes',result.unsafe.length===0,result.unsafe);
  await p.close();

  // A new UI session avoids carrying unsaved demo edits into the import.
  const q=await b.newPage({offline:true,viewport:{width:1440,height:900}});
  q.setDefaultTimeout(6500);
  q.on('pageerror',e=>logs.push(e.message));
  q.on('request',r=>{if(!/^(file|data|blob|edge|chrome):/.test(r.url()))logs.push(r.url())});
  await q.goto(pathToFileURL(html).href);
  await q.waitForSelector('#paper canvas');
  await q.locator('[data-do=bundles]').click();
  await q.locator('#popover [data-do=new]').click();
  await q.locator('#modal input[name=name]').fill('Validation regression');
  await q.locator('#modal [type=submit]').click();
  const imports=await q.evaluate(async()=>{
   const res=[];
   for(const line of ['Date: 1 July 2024   See E02','Date: 1 July 2024   Second text','Unlabelled','Date: 4 June 2024']){
    const doc=await PDFLib.PDFDocument.create();
    doc.addPage().drawText(line);
    res.push(Array.from(await doc.save()));
   }
   return res;
  });
  const filenames=['＝1.pdf','＋2.pdf','@3.pdf','-4.pdf'];
  await q.locator('#picker').setInputFiles(imports.map((arr,i)=>({name:filenames[i],mimeType:'application/pdf',buffer:Buffer.from(arr)})));
  await q.locator('#busy').waitFor({state:'hidden'});
  await q.waitForSelector('#paper canvas');
  const imported=await q.locator('.line b').allTextContents();
  check('Do not auto-fill an unresolved PDF citation with an unrelated file from the same batch',JSON.stringify(imported)===JSON.stringify(['E01','E03','E04','E05']),imported);
  for(const [order,indices] of [['old',[3,0,1,2]],['newest',[0,1,3,2]]]){
   await q.locator('[data-do=sort]').click();
   await q.locator('[data-do='+order+']').click();
   const after=await q.locator('.line b').allTextContents();
   check(order+' sort preserves ties, IDs and undated entries last',indices.every((j,i)=>after[i]===imported[j]),after);
  }
  await q.locator('#tabs [data-do=index]').click();
  const rows=[
   ['\u200b=SUM(1,2)','＝SUM(4,5)'],
   ['Quoted "title", £3','line A\n=1+2,"quoted"'],
   ['＠A1','+1'],
   ['-19','\u2060@A1']
  ];
  for(const [i,[title,description]] of rows.entries()){
   await q.locator('.indexRow.line').nth(i).locator('[data-do=edit]').first().click();
   await q.locator('#modal input[name=title]').fill(title);
   await q.locator('#modal textarea').fill(description);
   await q.locator('#modal [type=submit]').click();
  }
  await q.locator('#list [data-do=csv]').click();
  assert.match(await q.locator('#modal').innerText(),/E02.*missing/);
  const [download]=await Promise.all([q.waitForEvent('download'),q.locator('#modal [data-do=csv]').click()]);
  const out=path.join(__dirname,'validation-results');
  fs.mkdirSync(out,{recursive:true});
  await download.saveAs(path.join(out,'spreadsheet.csv'));
  assert.equal(await download.failure(),null);
  const hashes=imports.map(arr=>crypto.createHash('sha256').update(Buffer.from(arr)).digest('hex'));
  fs.writeFileSync(path.join(out,'source-hashes.json'),JSON.stringify(hashes));
  check('CSV download has the guard on the first title',fs.readFileSync(path.join(out,'spreadsheet.csv'),'utf8').includes('"\u0027\u200b=SUM(1,2)"'));
  check('No network requests or page errors',logs.length===0,logs);
  if(failures.length)throw Error(failures.length+' validation regression(s)'); 
 } finally {await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
