// Folio writes two independent, macro-free workbooks. No spreadsheet engine,
// network connection, extra fonts or installation is needed at runtime.
(function () {
 'use strict';
 const MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
 const MAIN='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const DOC='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const PKG='http://schemas.openxmlformats.org/package/2006/relationships';
 const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const letters='ABCDEFGHIJ';
 const encoder=new TextEncoder();

 // ZIP method 0 (stored). Only fixed ASCII package names go into ZIP headers.
 // Encode the worksheet in chunks. Avoid a second giant string or byte array.
 const crcTable=Uint32Array.from({length:256},(_,i)=>{
  let x=i;
  for(let j=0;j<8;j++)x=(x>>>1)^((x&1)?0xedb88320:0);
  return x;
 });
 function archive(entries){
  const data=[],index=[];
  let offset=0,indexSize=0;
  for(const [filename,content] of entries){
   const name=encoder.encode(filename);
   const chunks=typeof content==='string'?[encoder.encode(content)]:content;
   let size=0,crc=0xffffffff;
   for(const chunk of chunks){
    size+=chunk.length;
    for(let i=0;i<chunk.length;i++)crc=(crc>>>8)^crcTable[(crc^chunk[i])&255];
   }
   const local=new Uint8Array(30+name.length),h=new DataView(local.buffer);
   h.setUint32(0,0x04034b50,true);
   h.setUint16(4,20,true);
   h.setUint16(12,33,true); // DOS date 1980-01-01, fixed for reproducibility
   h.setUint32(14,crc^0xffffffff,true);
   h.setUint32(18,size,true);
   h.setUint32(22,size,true);
   h.setUint16(26,name.length,true);
   local.set(name,30);
   const dir=new Uint8Array(46+name.length),d=new DataView(dir.buffer);
   d.setUint32(0,0x02014b50,true);
   d.setUint16(4,20,true);
   dir.set(local.subarray(4,30),6);
   d.setUint32(42,offset,true);
   dir.set(name,46);
   data.push(local,...chunks);index.push(dir);
   offset+=local.length+size;indexSize+=dir.length;
  }
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  end.setUint16(8,entries.length,true);
  end.setUint16(10,entries.length,true);
  end.setUint32(12,indexSize,true);
  end.setUint32(16,offset,true);
  return new Blob([...data,...index,end.buffer],{type:MIME});
 }
 function relationships(entries){
  return XML+'<Relationships xmlns="'+PKG+'">'+entries.map(([kind,target],i)=>
   '<Relationship Id="rId'+(i+1)+'" Type="'+DOC+'/'+kind+'" Target="'+target+'"/>'
  ).join('')+'</Relationships>';
 }
 const types=XML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
  '<Default Extension="xml" ContentType="application/xml"/>'+
  ['workbook','styles','worksheets/sheet1'].map((path,i)=>
   '<Override PartName="/xl/'+path+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+
   ['sheet.main','styles','worksheet'][i]+'+xml"/>').join('')+'</Types>';

 function styles(){
  const font=(colour,bold)=>'<font>'+(bold?'<b/>':'')+'<sz val="10"/><color rgb="FF'+colour+'"/><name val="Calibri"/></font>';
  const solid=c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>';
  const xf=(f,b,align,fmt=0)=>'<xf numFmtId="'+fmt+'" fontId="'+f+'" fillId="'+b+
   '" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1">'+
   '<alignment vertical="center" horizontal="'+align+'" wrapText="1"/></xf>';
  // 0 normal, 1 header, 2-6 white and 7-11 pale blue (text, ID, page, date, hash).
  const series=fill=>xf(0,fill,'left',49)+xf(2,fill,'left',49)+xf(0,fill,'center',1)+xf(0,fill,'center',164)+xf(0,fill,'left',49);
  return XML+'<styleSheet xmlns="'+MAIN+'">'+
   '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts>'+
   '<fonts count="5">'+font('233B50',false)+font('FFFFFF',true)+font('205675',true)+font('8A4E07',true)+font('126644',true)+'</fonts>'+
   '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
   solid('142E51')+solid('F0F5FA')+solid('FFF0CD')+solid('DFF5EA')+'</fills>'+
   '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'+
   '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
   '<cellXfs count="14"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
   xf(1,2,'left')+series(0)+series(3)+xf(3,4,'center',49)+xf(4,5,'center',49)+'</cellXfs>'+
   '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 }

 // Literal "_xHHHH_" must remain literal when Excel decodes ST_Xstring.
 // Tabs and LF are valid XML. Encode CR and unsupported XML controls explicitly.
 function escapeText(s){
  return s.replace(/_(?=[xX][0-9a-fA-F]{4}_)/g,'_x005F_')
   .replace(/[\x00-\x08\x0b-\x1f\ufffe\uffff]/g,c=>'_x'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')+'_')
   .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 }
 function textCell(ref,style,value){
  const s=String(value??'');
  if(s.length>32767||!s.isWellFormed())throw Error('Excel cannot store a field in '+ref+' safely. Use CSV or shorten the field.');
  // Never infer numbers, hyperlinks, formulas or dates from arbitrary text.
  return '<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+escapeText(s)+'</t></is></c>';
 }
 function numberCell(ref,style,value){
  if(!Number.isSafeInteger(value))throw Error('Invalid page number or date at '+ref+'. Check the index.');
  return '<c r="'+ref+'" s="'+style+'" t="n"><v>'+value+'</v></c>';
 }
 function cell(ref,field,v,base){
  if(field==='Document date'&&v>='1900-01-01'&&FolioChecks.validDate(v)){
   // UTC days avoid time-zone shifts. Serial 60 is Excel's fictitious 29 Feb 1900.
   const serial=Date.parse(v)/86400000+(v<'1900-03-01'?25568:25569);
   return numberCell(ref,base+3,serial);
  }
  if(field==='Start page'||field==='End page'||field==='Page count')return numberCell(ref,base+2,v);
  if(field==='Status')return textCell(ref,v==='Manually checked'?13:12,v);
  return textCell(ref,base+(field==='Evidence ID'||field==='Source ID'?1:field==='SHA-256'?4:0),v);
 }
 function lineCount(value,width){
  const cols=Math.max(5,Math.floor((width-2)*.87));
  let count=0;
  for(const line of String(value??'').split(/\r\n?|\n/)){
   let used=0;count++;
   for(const word of line.split(/(\s+)/u)){
    let length=0;
    for(const ch of word)length+=ch==='\t'?4:ch.codePointAt(0)>0x2e80?2:1;
    if(used&&used+length>cols){count++;used=0}
    if(length>cols){count+=Math.floor((length-1)/cols);used=(length-1)%cols+1}
    else used+=length;
   }
  }
  return count;
 }

 async function build(bundle,report=false,findings){
  const {fields,records}=report?FolioChecks.reviewTable(bundle,findings):FolioChecks.evidenceTable(bundle);
  const name=report?'Review report':'Evidence index';
  const widths=report?[15,33,14,14,16,25,19,23,44,58]:[16,35,20,54,14,14,16,28,37];
  if(widths.length!==fields.length)throw Error('The export fields have changed. Use CSV.');
  const chunks=[];
  let bytes=0,n=1,buffer='<row r="1" ht="23" customHeight="1">'+
   fields.map((title,i)=>textCell(letters[i]+'1',1,title)).join('')+'</row>';
  function flush(){
   const chunk=encoder.encode(buffer);
   bytes+=chunk.length;
   if(bytes>128*1024*1024)throw Error('This workbook exceeds the local size limit. Use CSV for the full report.');
   chunks.push(chunk);buffer='';
  }
  for(const values of records){
   if(++n>1048576)throw Error('Too many rows for an Excel worksheet. Use CSV for the full report.');
   let lines=1,body='';
   for(let i=0;i<fields.length;i++){
    const v=values[i];
    lines=Math.max(lines,lineCount(v,widths[i]));
    body+=cell(letters[i]+n,fields[i],v,n%2?7:2);
   }
   buffer+='<row r="'+n+'" ht="'+Math.min(409,lines*15+7)+'" customHeight="1">'+body+'</row>';
   if(buffer.length>65536)flush();
   if(n%2048===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(buffer)flush();
  const ref='A1:'+letters[fields.length-1]+n;
  const start=XML+'<worksheet xmlns="'+MAIN+'">'+
   '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="'+ref+'"/>'+
   '<sheetViews><sheetView showGridLines="0" workbookViewId="0">'+
   '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'+
   '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>'+
   '<sheetFormatPr defaultRowHeight="15"/><cols>'+
   widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+
   '</cols><sheetData>';
  const end='</sheetData><autoFilter ref="'+ref+'"/>'+
   '<pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>'+
   '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
  const book=XML+'<workbook xmlns="'+MAIN+'" xmlns:r="'+DOC+'"><bookViews><workbookView activeTab="0"/></bookViews>'+
   '<sheets><sheet name="'+name+'" sheetId="1" r:id="rId1"/></sheets>'+
   '<definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">\''+name+'\'!$1:$1</definedName></definedNames></workbook>';
  return archive([
   ['[Content_Types].xml',types],
   ['_rels/.rels',relationships([['officeDocument','xl/workbook.xml']])],
   ['xl/workbook.xml',book],
   ['xl/_rels/workbook.xml.rels',relationships([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']])],
   ['xl/styles.xml',styles()],
   ['xl/worksheets/sheet1.xml',[encoder.encode(start),...chunks,encoder.encode(end)]]
  ]);
 }
 window.FolioExcel=Object.freeze({build});
})();
