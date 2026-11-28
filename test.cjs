'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const C=require('./core.js');
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'cards.json'),'utf8'));
const guide=JSON.parse(fs.readFileSync(path.join(__dirname,'guide.json'),'utf8'));
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const app=fs.readFileSync(path.join(__dirname,'app.js'),'utf8');
const names=C.sortNames(Object.keys(data));
let passed=0;
function test(name,fn){fn();passed++;console.log('✓ '+name);}
function copy(value){return JSON.parse(JSON.stringify(value));}
test('Full deck: 22 majors and 14 cards of each suit',()=>{assert.equal(names.length,78);assert.equal(names.filter(n=>C.group(n)==='Старшие арканы').length,22);for(const suit of ['Жезлы','Кубки','Мечи','Пентакли'])assert.equal(names.filter(n=>C.group(n)===suit).length,14);});
test('All 936 thematic readings and every dossier validate',()=>assert.equal(C.validate(data),data));
test('Meanings do not contain old position-specific fields',()=>{for(const c of Object.values(data))assert.ok(!Object.keys(c).some(k=>/^pos\d/.test(k)));});
test('All orientations have independent editorial content',()=>{for(const c of Object.values(data))for(const key of Object.keys(C.topics))assert.notEqual(c.upright[key],c.reversed[key]);});
test('No card repeats another card’s general meaning',()=>{for(const orientation of ['upright','reversed'])assert.equal(new Set(Object.values(data).map(c=>c[orientation].general)).size,78);});
test('Every card has a substantial dossier, not empty headings',()=>{for(const [name,c] of Object.entries(data)){const words=[...Object.values(c.upright),...Object.values(c.reversed),c.nuance,...c.symbols,...c.questions].join(' ').split(/\s+/).length;assert.ok(words>=230,name+': only '+words+' words');}});
test('All 156 situation examples are present and orientation-specific',()=>{for(const c of Object.values(data)){assert.ok(c.examples.upright.length>=100);assert.ok(c.examples.reversed.length>=100);assert.notEqual(c.examples.upright,c.examples.reversed);}});
test('Malformed and incomplete meanings fail explicitly',()=>{for(const value of [null,[],{},'x',{bad:null},{bad:{pos1:'old'}}])assert.throws(()=>C.validate(value));const broken=copy(data);broken[names[0]].reversed.finance='';assert.throws(()=>C.validate(broken));});
test('Shared guide validates all suits, ranks and sources',()=>assert.equal(C.validateGuide(guide),guide));
test('Missing guide sections fail before UI rendering',()=>{const broken=copy(guide);delete broken.numbers[8];assert.throws(()=>C.validateGuide(broken));});
test('Fool starts the deck and courts sort correctly',()=>{assert.equal(names[0],'0 Шут');assert.equal(names[1],'I Маг');assert.equal(names[21],'XXI Мир');assert.equal(names[22],'Туз Жезлы');assert.equal(names[35],'Король Жезлы');assert.equal(names.at(-1),'Король Пентакли');});
test('Numeric ranks use numeric order',()=>assert.ok(names.indexOf('9 Мечи')<names.indexOf('10 Мечи')));
test('Correspondences include provenance rather than claims of diagnosis',()=>{for(const c of Object.values(data)){const m=c.correspondences;assert.ok(m.associationSystem.includes('авторские'));assert.ok(Number.isInteger(m.number));assert.ok(m.astrologySystem&&m.elementSystem&&m.numberSystem);}});
test('Major astrological order uses Strength VIII and Justice XI',()=>{assert.equal(data['VIII Сила'].correspondences.astrology,'Лев');assert.equal(data['XI Справедливость'].correspondences.astrology,'Весы');assert.equal(data['I Маг'].correspondences.astrology,'Меркурий');});
test('Each minor card resolves suit and number or court context',()=>{for(const c of Object.values(data))if(c.arcana==='minor')assert.equal(C.background(c,guide,false).length,3);});
test('Eight spread schemas have valid independent position lenses',()=>{assert.equal(C.spreads.length,8);assert.equal(new Set(C.spreads.map(s=>s.id)).size,8);for(const s of C.spreads)for(const p of s.positions)assert.ok(p.title&&p.hint&&C.lenses[p.lens]);assert.equal(C.getSpread('cross').positions.length,10);assert.equal(C.getSpread('unknown').id,'nine');});
test('Restoring removes unknown cards and duplicates at any spread size',()=>{for(const size of [1,3,5,6,9,10]){const restored=C.restore([{name:names[0],reversed:true},{name:names[0]},{name:'missing'}],names,size);assert.equal(restored.length,size);assert.equal(restored[0].name,names[0]);assert.equal(restored[0].reversed,true);if(size>1)assert.equal(restored[1].name,'');}});
test('Malformed saved state restores safely',()=>{for(const value of [null,{},'bad',[],[null,42,{name:[]}]])assert.equal(C.restore(value,names).filter(c=>c.name).length,0);});
test('2000 variable-length draws preserve size and never repeat cards',()=>{for(let i=0;i<2000;i++){const size=[1,3,5,6,9,10][i%6],result=C.draw(C.empty(size),names,true);assert.equal(result.length,size);assert.equal(new Set(result.map(c=>c.name)).size,size);assert.ok(result.every(c=>names.includes(c.name)));}});
test('Partial draw preserves manual cards and reversals without mutating input',()=>{const state=C.empty(5);state[2]={name:names[0],reversed:true};const result=C.draw(state,names,false);assert.deepEqual(result[2],state[2]);assert.ok(result.filter((_,i)=>i!==2).every(c=>!c.reversed));assert.equal(state[0].name,'');});
test('Complete draw does not change existing choices',()=>{const state=C.draw(C.empty(10),names,true);assert.deepEqual(C.draw(state,names,true),state);});
test('Insufficient deck fails explicitly',()=>assert.throws(()=>C.draw(C.empty(10),names.slice(0,9),false)));
test('Reversal option controls only newly drawn cards',()=>{assert.ok(C.draw(C.empty(3),names,false,()=>0).every(c=>!c.reversed));assert.ok(C.draw(C.empty(3),names,true,()=>0).every(c=>c.reversed));});
test('Every topic resolves in either orientation for every spread position',()=>{for(const s of C.spreads)for(const p of s.positions)for(const c of Object.values(data))for(const reversed of [true,false])for(const key of Object.keys(C.topics))assert.ok(C.orientation(c,reversed)[key]);});
test('JavaScript parses and static DOM references resolve',()=>{new vm.Script(app);const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);for(const [,id] of app.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),'Missing '+id);});
test('Removed marketing header and obsolete incomplete-deck notice stay absent',()=>{assert.ok(!html.includes('class="hero"'));assert.ok(!html.includes('Пока отсутствуют'));assert.ok(!html.includes('Для каждой позиции есть отдельная трактовка'));});

// Minimal DOM harness: exercise application state, events and persistence without a browser package.
function makeHarness(initialStorage={},options={}){
 class Node{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.style={};this.dataset={};this.attributes={};this.hidden=false;this.disabled=false;this.checked=false;this._value='';this._text='';this.open=false;this.classList={toggle:()=>{}};}
  set textContent(v){this._text=String(v);this.children=[];}get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
  set value(v){this._value=String(v);}get value(){return this._value;}
  get options(){return this.children.flatMap(c=>c.tagName==='OPTION'?[c]:c.options);}
  append(...items){for(let item of items){if(typeof item==='string'){const t=new Node('#text');t.textContent=item;item=t;}this.children.push(item);}if(this.tagName==='SELECT'&&!this._value&&this.options.length)this._value=this.options[0].value;}
  prepend(...items){this.children.unshift(...items);}
  replaceChildren(...items){this.children=[];this._text='';this._value='';this.append(...items);}
  addEventListener(type,fn){(this.listeners[type]||=[]).push(fn);}
  emit(type){for(const fn of this.listeners[type]||[])fn({target:this});}
  setAttribute(k,v){this.attributes[k]=String(v);}
  focus(){}scrollIntoView(){}showModal(){this.open=true;}close(){this.open=false;}click(){this.emit('click');}remove(){}
 }
 const body=new Node('body'),nodes={};for(const [,id]of html.matchAll(/\bid="([^"]+)"/g)){const before=html.slice(0,html.indexOf('id="'+id+'"'));const tag=before.match(/<([a-z]+)[^<>]*$/)?.[1]||'div';const n=new Node(tag);n.id=id;nodes[id]=n;body.append(n);}nodes.allowReverse.checked=true;nodes.reading.hidden=true;const nav=['spread','library'].map(view=>{const n=new Node('button');n.dataset.view=view;return n;});
 function find(node,id){if(node.id===id)return node;for(const c of node.children){const result=find(c,id);if(result)return result;}return null;}
 const storage=new Map(Object.entries(initialStorage));const document={body,getElementById:id=>find(body,id),createElement:tag=>new Node(tag),createTextNode:text=>{const n=new Node('#text');n.textContent=text;return n;},querySelectorAll:()=>nav};
 const sandbox={TarotCore:C,document,Option:function(text,value){const n=new Node('option');n.textContent=text;n.value=value===undefined?text:value;return n;},localStorage:{getItem:key=>{if(options.storageFail)throw new Error('denied');return storage.get(key)||null;},setItem:(key,value)=>{if(options.storageFail)throw new Error('denied');storage.set(key,value);}},fetch:async url=>({ok:!options.fetchFail,status:options.fetchFail?404:200,json:async()=>copy(url.includes('guide')?guide:data)}),setTimeout:()=>0,clearTimeout:()=>{},matchMedia:()=>({matches:true}),location:{protocol:'http:'},console,Blob,URL};
 const context=vm.createContext(sandbox);vm.runInContext(app,context);return {context,nodes,storage,read:expression=>vm.runInContext(expression,context),settle:()=>new Promise(resolve=>setImmediate(resolve))};
}
(async()=>{
 const h=makeHarness();await h.settle();
 test('App loads all 78 cards and eight schemes',()=>{assert.equal(h.read('names.length'),78);assert.equal(h.nodes.spreadSelect.options.length,8);assert.equal(h.nodes.workspace.hidden,false);});
 h.nodes.randomBtn.emit('click');
 test('App random button fills current spread and enables reading',()=>{assert.equal(h.read('selected.filter(c=>c.name).length'),9);assert.equal(h.nodes.generateBtn.disabled,false);});
 h.nodes.question.value='Проверка вопроса';h.nodes.question.emit('input');h.nodes.generateBtn.emit('click');
 test('Reading renders nine independent card meanings and the question',()=>{assert.equal(h.nodes.interpretationText.children.length,9);assert.equal(h.nodes.reading.hidden,false);assert.equal(h.nodes.readingQuestion.textContent,'Проверка вопроса');});
 test('Export includes complete domains, associations and provenance',()=>{const text=h.read('readingText()');for(const fragment of ['ДЕНЬГИ И РЕСУРСЫ','СИМВОЛИЧЕСКИЕ СООТВЕТСТВИЯ','Камень-образ','ИСТОЧНИКИ','Golden Dawn'])assert.ok(text.includes(fragment),fragment);assert.ok(!text.includes('undefined'));});
 h.nodes.spreadSelect.value='one';h.nodes.spreadSelect.emit('change');h.nodes.randomBtn.emit('click');
 test('Switching to one-card spread changes board and draw size',()=>{assert.equal(h.read('selected.length'),1);assert.equal(h.nodes.spreadGrid.children.length,1);assert.equal(h.nodes.generateBtn.disabled,false);});
 h.nodes.spreadSelect.value='nine';h.nodes.spreadSelect.emit('change');
 test('Switching back restores cards and question without cross-spread loss',()=>{assert.equal(h.read('selected.filter(c=>c.name).length'),9);assert.equal(h.nodes.question.value,'Проверка вопроса');});
 h.nodes.readingTopic.value='relationships';h.nodes.readingTopic.emit('change');h.nodes.generateBtn.emit('click');
 test('Topic change retains cards and renders selected domain',()=>{assert.equal(h.read('selected.filter(c=>c.name).length'),9);assert.ok(h.nodes.interpretationText.textContent.includes('Отношения'));});
 h.read('openCard(selected[0].name,false)');const direct=h.nodes.dialogContent.textContent;h.nodes.dialogReversed.checked=true;h.nodes.dialogReversed.emit('change');
 test('Card dossier switches orientation and includes symbols and associations',()=>{assert.notEqual(h.nodes.dialogContent.textContent,direct);assert.ok(h.nodes.dialogContent.textContent.includes('Символы изображения RWS'));assert.ok(h.nodes.dialogContent.textContent.includes('Палитра ауры'));});
 h.nodes.search.value='Рыцарь Жезлы';h.nodes.search.emit('input');
 test('Library finds the newly added court card',()=>{assert.equal(h.nodes.libraryGrid.children.length,1);assert.ok(h.nodes.libraryGrid.textContent.includes('Рыцарь Жезлы'));});
 h.nodes.search.value='абракадабра-не-найдётся';h.nodes.search.emit('input');
 test('Empty search reports no matches',()=>assert.equal(h.nodes.noCards.hidden,false));
 const legacy={cards:C.draw(C.empty(),names,false),question:'Старый вопрос',allowReverse:false};const migrated=makeHarness({'nine-gates.reading.v1':JSON.stringify(legacy)});await migrated.settle();
 test('Legacy nine-card save migrates without loss',()=>{assert.equal(migrated.nodes.question.value,'Старый вопрос');assert.equal(migrated.read('selected[0].name'),legacy.cards[0].name);assert.equal(migrated.nodes.allowReverse.checked,false);assert.ok(migrated.storage.has('nine-gates.reading.v2'));});
 const reloaded=makeHarness(Object.fromEntries(h.storage));await reloaded.settle();
 test('V2 reload preserves active spread, topic and other spread drafts',()=>{assert.equal(reloaded.read('spread.id'),'nine');assert.equal(reloaded.nodes.readingTopic.value,'relationships');assert.equal(reloaded.read('savedSpreads.one.cards.length'),1);});
 const corrupt=makeHarness({'nine-gates.reading.v2':'{broken'});await corrupt.settle();
 test('Corrupt JSON save opens clean functional board',()=>{assert.equal(corrupt.nodes.workspace.hidden,false);assert.equal(corrupt.read('selected.filter(c=>c.name).length'),0);});
 const denied=makeHarness({}, {storageFail:true});await denied.settle();
 test('Denied storage still permits reading and reports persistence limitation',()=>{assert.equal(denied.nodes.workspace.hidden,false);assert.ok(denied.nodes.saveState.textContent.includes('недоступно'));denied.nodes.randomBtn.emit('click');assert.equal(denied.nodes.generateBtn.disabled,false);});
 const missing=makeHarness({}, {fetchFail:true});await missing.settle();
 test('Failed data fetch displays useful error instead of broken workspace',()=>{assert.equal(missing.nodes.errorState.hidden,false);assert.equal(missing.nodes.workspace.hidden,true);assert.ok(missing.nodes.errorText.textContent.includes('HTTP 404'));});
 for(const s of C.spreads){h.nodes.spreadSelect.value=s.id;h.nodes.spreadSelect.emit('change');h.nodes.clearBtn.emit('click');h.nodes.randomBtn.emit('click');h.nodes.generateBtn.emit('click');test('UI completes '+s.id+' with '+s.positions.length+' independent positions',()=>{assert.equal(h.read('selected.length'),s.positions.length);assert.equal(h.nodes.spreadGrid.children.length,s.positions.length);assert.equal(h.nodes.interpretationText.children.length,s.positions.length);assert.equal(h.nodes.generateBtn.disabled,false);assert.ok(!h.read('readingText()').includes('undefined'));});}
 console.log('\n'+passed+' checks passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
