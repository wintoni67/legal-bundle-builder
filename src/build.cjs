// Build with Node.js. Runtime dependencies, fonts and demo files are inlined.
const fs=require('fs'), path=require('path');
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n?/g,'\n');
const manifest=require('../package.json'),lock=require('../package-lock.json');
// Refuse to label a bundle with stale software notices or silently use a
// different runtime when NODE_PATH points at developer-installed packages.
for(const name of ['pdf-lib','pdfjs-dist','lucide']){
 const expected=manifest.devDependencies[name];
 const installed=require(name+'/package.json').version;
 if(installed!==expected||lock.packages['node_modules/'+name]?.version!==expected)
  throw Error('Dependency mismatch for '+name+'. Check package-lock.json and run npm ci.');
}
const pdf=path.dirname(require.resolve('pdfjs-dist/package.json'));
const lib=path.dirname(require.resolve('pdf-lib/package.json'));
const lucide=require('lucide');
const icons={};
const names='ArrowDown ArrowUp ArrowDownUp ChevronDown ChevronsUpDown Check CheckCheck CircleCheck CircleCheckBig CircleHelp CircleAlert TriangleAlert CircleX ShieldCheck Vault CloudOff LockKeyhole FileCheck2 FolderOpen FolderPlus FolderInput FolderDot Save FilePlus2 Files FileStack FileText Files ListOrdered ListChecks TableProperties LayoutList ClipboardList BookOpen BookOpenCheck Download Upload UploadCloud FileDown Plus Minus Search SlidersHorizontal ListFilter Filter CalendarDays Calendar Clock ArrowUpRight ArrowRight GripVertical X Ellipsis EllipsisVertical MoreHorizontal Pencil PenLine SquarePen Trash2 Copy CopyCheck CopyPlus CopyMinus Info LoaderCircle ChevronRight ChevronLeft ChevronsRight ChevronsLeft Maximize2 Minimize2 ZoomIn ZoomOut Scan SearchCheck ScanText ScanLine CircleMinus Image Images RotateCcw Eye FileSpreadsheet FilePenLine FileOutput FileArchive FileWarning Archive PackageOpen Folder Settings2 Menu Import Undo2 Layers Layers3 TextQuote BadgeCheck HardDrive PanelTop FileQuestionMark RefreshCw CheckCircle2 MoveVertical MoveUp MoveDown NotebookPen ShieldAlert ShieldQuestionMark CircleDashed BookMarked SquareArrowOutUpRight CornerDownRight'.split(' ');
for(const key of new Set(names)) {
 if(!lucide[key]) continue;
 icons[key]=lucide[key].map(([tag,attrs])=>'<' +tag+' '+Object.entries(attrs).filter(([k])=>k!=='key').map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('');
}
const assets={}, licences=[];
function license(file,label) {licences.push(label+'\n\n'+read(file));}
license(path.join(__dirname,'..','LICENSE'),'Folio • Original code and documentation');
license(path.join(lib,'LICENSE.md'),'pdf-lib 1.17.1');
license(path.join(__dirname,'vendor-notices.txt'),'pdf-lib dependencies');
licences.push('PDF.js worker bundle modified for local operation. The build substitutes self.location.href for import.meta.url and removes the module export to run as a classic worker.');
license(path.join(path.dirname(require.resolve('lucide/package.json')),'LICENSE'),'Lucide 1.8.0');
license(path.join(pdf,'LICENSE'),'PDF.js 5.6.205 • Copyright Mozilla Foundation contributors');
for(const sub of ['cmaps','standard_fonts','wasm']){
 for(const file of fs.readdirSync(path.join(pdf,sub)).sort()){
  const full=path.join(pdf,sub,file);
  if(file.startsWith('LICENSE')) license(full,sub+'/'+file);
  else if(/\.(?:bcmap|ttf|pfb|wasm)$/.test(file)) assets[file]=fs.readFileSync(full).toString('base64');
 }
}
for(const required of ['Gailly and Mark Adler','Niklas von Hertzen','Christopher Brown','Devon Govett','Glyph & Cog','Cole Bemis','LICENSE_FOXIT','LICENSE_LIBERATION','cmaps/LICENSE','LICENSE_JBIG2','LICENSE_QCMS','LICENSE_OPENJPEG']){
 if(!licences.some(notice=>notice.includes(required)))throw Error('Missing software notice for '+required);
}
function js(s){return s.replace(/<\/script/gi,'<\\/script')}
// Bundle PDF.js as a classic, CSP-compatible blob worker for file:// launches.
const worker='/* Modified for Folio: classic offline worker, module URL and export adapted. */\n'+
 read(path.join(pdf,'build/pdf.worker.min.mjs')).replaceAll('import.meta.url','self.location.href').replace('export{WorkerMessageHandler};','');
if(worker.includes('import.meta.')||worker.includes('export{'))throw Error('Verify the PDF.js worker format before packaging.');
const runtime=read(path.join(pdf,'build/pdf.min.mjs'));
const pdfLib=read(path.join(lib,'dist/pdf-lib.min.js'));
process.chdir(__dirname);
const app=['demo.js','validation.js','core.js','export.js','xlsx.js','ui.js'].map(read).join('\n;\n');
const page=read('index.html').replace('/* STYLE */',()=>read('style.css'))
.replace('<!-- JS -->',()=>`<script>${js(pdfLib)}</script>
<script type="module">
${js(runtime)}
</script>
<script id="worker" type="text/plain">${js(worker)}</script>
<script>const ICONS=${JSON.stringify(icons)}, embeddedAssets=${JSON.stringify(assets)}, legalNotices=${js(JSON.stringify(licences.join('\n\n----------\n\n')))};
${js(app)}</script>`);
if(process.argv[2]==='--check'){
 if(!fs.readFileSync('../index.html').equals(Buffer.from(page)))
  throw Error('index.html differs from the current build. Rebuild and rerun the tests.');
 console.log('Verified index.html against source and dependency versions.');
}else{
 const out=process.argv[2]||'../index.html';
 fs.writeFileSync(out,page);
 console.log(out,Buffer.byteLength(page),'bytes');
}

