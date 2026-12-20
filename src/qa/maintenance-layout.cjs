// Independently generated searchable PDFs, including changes of font inside a word.
'use strict';
const {PDFDocument,StandardFonts,degrees}=require('pdf-lib');
const {session,assert,file}=require('./release-session.cjs');
async function synthetic(tag,rows){
 const doc=await PDFDocument.create(),sheet=doc.addPage([600,842]);
 const normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 sheet.drawText('Date: 5 March 2025. Synthetic '+tag,{font:normal,x:30,y:802,size:11});
 for(const [parts,y,x=36,angle=0] of rows){
  let offset=0;
  for(const [i,text] of (Array.isArray(parts)?parts:[parts]).entries()){
   const font=i%2===0?normal:bold;
   sheet.drawText(text,{x:x+(angle?0:offset),y:y+(angle?offset:0),font,size:12,rotate:degrees(angle)});
   offset+=font.widthOfTextAtSize(text,12);
  }
 }
 return file('Control.pdf',Buffer.from(await doc.save()));
}
session(async({fs,path,p,l,fresh,add,ids,edit,click,tab,finding,modal,submit})=>{
 const layouts=[
  ['exhibit',true,[['See EXHIBIT E12 3rd sentence of the contract.',705]]],
  ['wrapped',true,[['For details see Exhibit',707],['E12 2nd',690],['line of the schedule.',673]]],
  ['bare wrap',true,[['E12 3rd',707],['page',689]]],
  ['split word',true,[[['See exhi','bit E','12',' 4th item'],620]]],
  ['split number',true,[[['For details see exhibit E1','2',' 2nd line'],615]]],
  ['split postcode',false,[[['Street address E1','2',' 2ND'],612],['Page 4 of 9',32,445]]],
  ['caps NBSP',true,[['SEE\u00a0EXHIBIT\u00a0E12\u00a02ND\u00a0LINE.',606]]],
  ['bracketed',true,[['[E12] 3rd page. [2024] EWCA Civ 19 at [14].',483]]],
  ['postcode and law',false,[['Street address E12 5AB. [2019] 1 WLR 123.',667]]],
  ['distant footer',false,[['Manor Park E12 2ND',600],['Page 3 of 9',42,420]]],
  ['separate column',false,[['Manor Park E12 2ND',566],['Page 5 of 9',566,430]]],
  ['distant prefix',false,[['See exhibit',786],['E12 2ND',312]]],
  ['address and citation',true,[['Manor Park E12 2ND',600],['See exhibit E12 3rd row.',466],['Page 1 of 1',42,420]]],
  ['rotated wrap',true,[['E12 3rd',296,88,90],['page',296,105,90]]],
  ['rotated footer',false,[['Manor Park E12 3RD',112,52,90],['Page 3 of 9',112,465,90]]],
  ['ordinary',false,[['Independent evidence for checking the layout.',705]]]
 ];
 const controls=new Map();
 for(const [label,present,rows] of layouts){
  const f=await synthetic(label,rows);controls.set(label,f);
  // Real PDF.js and browser version of Kit.inspect. The UI flow below
  // separately checks actual allocation and export warnings.
  const observed=await p.evaluate(async input=>{
   const bytes=Kit.bytes64(input),d=await Kit.inspect('Control.pdf',bytes);
   const parts=await Kit.withPdf(bytes,async reader=>(await (await reader.getPage(1)).getTextContent()).items.map(t=>t.str).filter(Boolean));
   return {refs:d.refs,parts,date:d.headerDate};
  },f.buffer.toString('base64'));
  assert.deepEqual(observed.refs,present?['E12']:[],label+' '+JSON.stringify(observed.parts));
  assert.equal(observed.date,'2025-03-05');
  if(label.startsWith('split'))assert(observed.parts.length>=4,label+' must retain separate runs');
 }
 console.log('PASS '+layouts.length+' generated PDF.js layouts. Multi-font fragments, wrapping, rotation, remote columns, footers, NBSP, legal and mixed text.');
 const pool=Array.from({length:11},(_,i)=>path.join(__dirname,'postcodes/common',String(i+2).padStart(2,'0')+'.pdf'));
 const neutral=pool.map(f=>file(path.basename(f),fs.readFileSync(f)));
 const first11=Array.from({length:11},(_,i)=>'E'+String(i+1).padStart(2,'0'));
 for(const [kind,value,present] of [
  ['title','See EXHIBIT\u00a0E12 3RD schedule entry',true],
  ['description','See exhibit\nE12\u00a02nd sentence.',true],
  ['description','Manor Park E12 3RD',false],
  ['pdf','split number',true],['pdf','distant footer',false],['pdf','wrapped',true]
 ]){
  await fresh('Additional controls');
  await add([controls.get(kind==='pdf'?value:'ordinary'),...neutral.slice(0,-1)]);
  assert.deepEqual(await ids(),first11);
  if(kind!=='pdf')await edit('E01',{[kind]:value});
  await add(neutral.slice(-1));assert.deepEqual(await ids(),[...first11,present?'E13':'E12']);
  await tab('validation');
  assert.equal(await finding('E01','Unrecognised reference').count(),Number(present));
  await click('export','#summary');assert.equal((await modal()).includes('E01 refers to E12'),present);await click('close','#modal');
 }
 console.log('PASS additional E12 allocation and warnings in the UI for titles, descriptions, address-only text and PDF fragments.');
}).catch(e=>{console.error(e);process.exitCode=1})
