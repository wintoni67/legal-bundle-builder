'use strict';
const assert=require('node:assert/strict');
globalThis.window=globalThis;
require('../validation.js');
const C=FolioChecks;
const doc=(id,details={})=>({
 key:'key-'+id,id,name:'Plain file.pdf',title:'Record '+id.slice(1),description:'',sha:'hash-'+id,
 type:'pdf',pages:1,textPages:1,date:'2025-01-02',bytes:Uint8Array.of(1),refs:[],reviews:[],...details
});
for(const text of ['See E14 1st page','See E14 2nd page','See E14 3rd page','See E14 4th page','See E14 page 3','[E14] 3rd page','See E14\u00a03rd\npage','See e14 3rd pages']){
 for(const s of [text,text.toUpperCase(),text.toLowerCase()]){
  assert.deepEqual(C.refs(s),['E14']);
  for(const source of [{title:s},{description:s},{name:s+'.pdf',title:C.defaultTitle(s+'.pdf')},{refs:C.refs(s)}]){
   const d=doc('E01',source);
   assert.deepEqual(C.check([d]).find(p=>p.code==='ref')?.missing,['E14']);
   assert.deepEqual([...C.reservedIDs([d])],['E14']);
  }
 }
}
for(const [s,want] of [
 ['London E14 5AB',[]],['London E14 3RD',[]],['E14 3rd',[]],['London E14 1ST. Exeter EX1 2ND',[]],
 ['London E14 3RD. See E14 3rd page.', ['E14']],
 ['London E14 5AB. See E14. [2019] 1 WLR 123',['E14']],
 ['London E14 3RD. See [E14]. [2024] EWCA Civ 1 at [3]. E3 and E03.', ['E14','E3','E03']],
 ['E14 3RD STREET. London E14 5AB. E14 1st page. See [AB_23].', ['E14','AB_23']],
 ['EX1 2ND and EX1 2nd page [17] [2024] UKSC 12 at [18].',['EX1','17']],
 ['See E14 3rd page. E14 3rd page. [E14] E14.',['E14']]
])assert.deepEqual(C.refs(s),want,s);
const file=doc('E03'),cites=doc('E01',{refs:['E03',...Array.from({length:4094},(_,i)=>'EV'+(1000+i)),'E09']});
const more=doc('E05',{description:'See E09. See E03.'});
const list=[cites,file,more],proposed={...file,id:'E09'};
const finding=C.check(list).find(x=>x.key===cites.key&&x.code==='ref');
assert.equal(finding.missing.length,4095);assert(!finding.message.includes('E09'));
assert.deepEqual(C.linkChanges(list,file,proposed).map(e=>[e.source.id,e.lost,e.gained]),
 [['E01','E03','E09'],['E05','E03','E09']]);
assert.deepEqual(C.linkChanges(list,file,{...file,title:'Unrelated edit'}),[]);
assert.deepEqual(C.linkChanges([doc('E01'),file],file,proposed),[],'A gap is not a citation');
assert.deepEqual(C.linkChanges([cites,file],file,{...file,id:''}).map(c=>c.lost),['E03']);
const self=doc('E03',{description:'See E03, E09.'});
assert.deepEqual(C.linkChanges([self],self,{...self,id:'E09',description:''}),[]);
assert.equal(C.check([self]).find(x=>x.code==='ref').missing[0],'E09');
const yes={target:'',note:'',checked:true},follow={target:'E09',note:'A\nnote',checked:false};
assert(C.validReview(yes));assert(C.validReview(follow));
for(const record of [false,[],null,{}, {...yes,checked:1},{...yes,checked:false},{...follow,checked:true},
 {...follow,target:'__proto__'},{...follow,target:'notes'},{...follow,note:'\u0000text'},
 {...follow,note:'x'.repeat(401)},{...follow,note:'\ud833'},{...follow,note:' '},{...follow,extra:'unexpected'}]){
 assert.equal(C.validReview(record),false);
}
const scan=doc('E01',{textPages:0,noTextPages:[1],reviews:[{...yes,note:'Checked'},follow]});
C.reopenCheck(scan);
assert.deepEqual(scan.reviews,[{target:'',checked:false,note:'Checked'},follow]);
assert.equal(C.updateReview([scan],scan,'',false,'').length,1);
const limit=doc('E02',{reviews:Array.from({length:C.REVIEW_LIMIT},(_,i)=>({...follow,target:'E'+i}))});
assert.throws(()=>C.updateReview([limit],limit,'E99999',false,'extra'),/already has/);
assert.equal(C.updateReview([limit],limit,'E1',false,'changed').length,C.REVIEW_LIMIT);
for(const suffix of ['','\t','\u00a0','\u200b','\u200e','\u2060','\ufeff','\u202f\u200B ']){
 assert(C.wordName('Record.DOC'+suffix));assert(C.wordName('Record.docx'+suffix));
 assert(!C.wordName('Record.doc'+suffix+'.pdf'));
}
globalThis.FolioPDF={plan:({docs})=>({rows:docs.map(()=>({start:2,end:2,range:'2'}))})};
for(const prefix of ['\u034f','\uFE0F','\u200B',' \u2060','\t']){
 const title=prefix+'＝SUM(1,2)';
 assert(C.csv({docs:[doc('E01',{title})]}).includes(`"'${title}"`),'Invisible formula prefix');
}
console.log('PASS full citation sets through entry 4,096, ordinal pages, postcode controls, self-links, note schema, checks, limits and invisible suffixes.');
