// Isolated parser, validation, incoming ID reservation and impact checks.
'use strict';
const assert=require('node:assert/strict');
globalThis.window=globalThis;
require('../validation.js');
const c=FolioChecks;
const base={key:'source',type:'pdf',pages:1,textPages:1,name:'Note.pdf',title:'Note',id:'E01',date:'2025-03-12',description:'',refs:[],bytes:new Uint8Array(1),sha:'one'};
const other={...base,key:'target',id:'E09',name:'Response.pdf',title:'Response',sha:'two'};
function verify(text,want){
 assert.deepEqual(c.refs(text),want,text);
 for(const input of [{title:text},{description:text},{refs:c.refs(text)},{name:text+'.pdf',title:c.defaultTitle(text+'.pdf')}]){
  const source={...base,...input};
  const docs=[source,other];
  const missing=c.check(docs).find(p=>p.code==='ref');
  assert.deepEqual(missing?.missing||[],want,text);
  assert.deepEqual([...c.reservedIDs(docs)],want,text);
  for(const id of ['E14','E12','EX1','E16','E1W']){
   const links=c.linkChanges(docs,other,{...other,id});
   assert.deepEqual(links.map(x=>[x.source.id,x.gained]),want.includes(id)?[['E01',id]]:[],text);
  }
 }
}
for(const text of [
 'For details see exhibit E14 3rd paragraph.',
 'See exhibit E14 2nd line of the schedule.',
 'Exhibit: E14 1st entry','See exhibit No. E14 4th clause',
 'See E14 3rd page', 'See E14 page 3', '[E14] 3rd page',
 'London E14 5AB. See E14. [2019] 1 WLR 123',
 'Refer to E14 3rd sentence', 'Exhibit E14 5th sheet', 'See also E14 6th attachment',
 'E14 2nd line','E14 3rd paragraph', 'EXHIBIT E14 8TH \nsection'
]){
 for(const variant of [text,text.toUpperCase(),text.toLowerCase(),text.replaceAll(' ','\u00a0'),text.replaceAll(' ','\n')])verify(variant,['E14']);
}
for(const s of ['London E14 3RD','Stratford E12 1ST','E12 3RD Street','Exeter EX1 2ND',
 'Address: E12 4TH','See address E16 2ND','E14 5AB. [2019] 1 WLR 123',
 'London E1W 1AA. [2024] EWCA Civ 9 at [6]', 'See E12 5AB','EX1 2ND, EX1 4TH'])verify(s,[]);
verify('E14 3RD. See EXHIBIT E12 1st section. [2019] 1 WLR 123',['E12']);
verify('Exhibit E12 2nd row. Address E12 3RD. See [E16] and E3, E03.',['E12','E16','E3','E03']);
verify('Exeter EX1 2ND. See exhibit EX1 2nd line. [2024] UKSC 5 at [10].',['EX1']);
verify('See exhibit E1W 3rd line. E1W 1AA.',['E1W']);
verify('Evidence ID E16 3rd item. [AB_23]',['E16','AB_23']);
assert.deepEqual(c.refs('E12 3RD\0Page 1 of 1'),[]);
assert.deepEqual(c.refs('See exhibit E12 3rd paragraph\0Page 1 of 1'),['E12']);
assert.deepEqual(c.refs('Exhibit\0E12 3RD'),[]);
console.log('PASS local citation cues, ordinals, wrapped and non-breaking whitespace, postcodes, bracketed and legal citations, titles, descriptions, allocation and impact.');
