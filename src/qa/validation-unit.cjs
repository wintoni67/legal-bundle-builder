// Pure validation checks, with no browser or external modules.
const assert=require('node:assert/strict');
globalThis.window=globalThis;
require('../validation.js');
const {check,sortDocs,refs,extractDate,nextID,reservedIDs}=FolioChecks;
const doc=(id,overrides={})=>({
 key:id,id,date:'2024-01-01',title:id,description:'',name:id+'.pdf',pages:1,type:'pdf',
 bytes:Uint8Array.of(1,2,3),textPages:1,sha:id,...overrides
});
const a=doc('E01',{sha:'same'});
const b=doc('E04',{sha:'same',date:'2024-01-02'});
const c=doc('E02',{sha:'same',bytes:Uint8Array.of(1,2,4)});
const d=doc('E03',{description:'Refer to E04 and [ AB-812 ].'});
for(const order of [[a,b,c,d],[b,a,c,d],[c,d,b,a]]){
 const findings=check(order);
 const duplicates=findings.filter(p=>p.code==='copy');
 assert.equal(duplicates.length,1);
 assert.equal(duplicates[0].key,'E01');
 assert.equal(duplicates[0].other,'E04');
 assert(findings.some(p=>p.code==='meta'&&p.title.includes('Different dates')));
 assert(findings.some(p=>p.code==='ref'&&p.message.includes('AB-812')));
}
assert.equal(check([a,c]).filter(p=>p.code==='copy').length,0,'Equal hash alone is insufficient');
assert.equal(check([a,doc('E01')]).filter(p=>p.level==='error').length,2);
assert(check([a,b,doc('')]).some(p=>p.code==='gap'));
assert(check([a,b,doc('')]).some(p=>p.code==='id'));
assert.equal(nextID([a,c],1),'E03');
assert.equal(nextID([a,c],12),'E12');
assert.deepEqual([...reservedIDs([d])].sort(),['AB-812','E04']);
assert.deepEqual(refs('EV-2 E01 [ abc-7 ] e01 [ZZ-1] [E02.1] pizzaE05'),['EV-2','E01','ABC-7','ZZ-1','E02.1']);
const many=Array.from({length:4500},(_,i)=>'E'+(1000+i));
assert.equal(refs(many.join(' ')).length,4097);
assert(check([doc('E01',{refs:many.slice(0,4096),refsTruncated:true})]).some(p=>p.code==='ref-limit'));
const scan=doc('E07',{pages:9,textPages:5,noTextPages:[2,3,4,7],sparsePages:[5,8,9]});
const status=check([scan]).find(p=>p.code==='scan');
assert(status.level==='review'&&status.message.includes('2–4, 7')&&status.message.includes('5, 8–9'));
const undated=doc('E06',{date:''});
const order=[undated,c,b,d,a];
sortDocs(order,'newest');
assert.deepEqual(order.map(x=>x.id),['E04','E02','E03','E01','E06']);
sortDocs(order,'old');
assert.deepEqual(order.map(x=>x.id),['E02','E03','E01','E04','E06']);
for(const [raw,want] of [
 ['Date: 29 February 2024','2024-02-29'],['Date: 29 February 2025',''],
 ['Date: 2 Jan 2024','2024-01-02'],['Dated 23rd September 2024','2024-09-23'],
 ['Issued on 08.09.2024','2024-09-08'],['Date: 31/13/2024',''],['Date: 31/12-2024',''],
 ['Date: 10 Sept. 2024','2024-09-10'],['Date: 1 Octopus 2025',''],
 ['Expiry date: 12 Jan 2025 Date: 15 Oct 2024','2024-10-15'],['Due date: 1 June 2026',''],
 ['Date: 2025-04-31',''],['Date of birth: 10 January 2024','']
])assert.equal(extractDate(raw,'page'),want,raw);
assert.equal(extractDate('invoice-2024-02-29.pdf','filename'),'2024-02-29');
assert.equal(extractDate('invoice-2023-02-29.pdf','filename'),'');
// Rules shared by allocation and validation. Check each occurrence independently.
assert.deepEqual(refs('London E14 5AB\nLondon e1 6an. London E1W 1AA. See E14, E03 and E3.'),['E14','E03','E3']);
assert.deepEqual(refs('E14 5AB and [E14] / E1 6AN. [17].'),['E14','17']);
assert.deepEqual(refs('[2019] 1 WLR 123 [1993] AC 593 [2020] ICR 45 [2019] UKEAT 0012_19 [2019]'),['2019']);
assert.deepEqual(refs('Exhibit 3, E3 E03 EX44A EV-12 [AB_23]'),['E3','E03','EX44A','EV-12','AB_23']);
const {defaultTitle,conversionWarning}=FolioChecks;
for(const [name,want] of [
 ['See [AB_23].pdf',['AB_23']],['See [E14_23].pdf',['E14_23']],
 ['Follow_up_to_E02.pdf',['E02']],['E02 - Bill.pdf',['E02']],
 ['x'.repeat(107)+' E1234.pdf',['E1234']],['x'.repeat(113)+' E02.pdf',['E02']]
]){
 const entry=doc('',{name,title:defaultTitle(name)});
 assert(entry.title.length<=110);
 assert.deepEqual([...reservedIDs([entry])],want);
 assert.equal(check([entry]).filter(x=>x.code==='ref').length,1);
 entry.title='Corrected';
 assert.deepEqual([...reservedIDs([entry])],[]);
}
assert.equal(conversionWarning(0,3),'');
assert.match(conversionWarning(1,1),/^1 of 1 source page will be exported as an image/);
console.log('PASS reference, duplicate, chronology, date, metadata and manual review checks.');
