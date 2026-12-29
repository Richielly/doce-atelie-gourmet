const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../month-closing-ui.js'),'utf8');
const keys=['sales_cents','cost_cents','fixed_cents','fees_cents','taxes_cents','other_cents'];
function setup(){
 const calls=[],storage=new Map(),nodes=new Map(),fields=Object.fromEntries(keys.map(k=>[k,{value:''}]));fields.confirmed={checked:false};
 const form={elements:fields,append:el=>{nodes.set(el.id,el);}},status={textContent:''},preview={textContent:''},fieldset={disabled:false};
 nodes.set('month-closing-form',form);nodes.set('closing-save-status',status);nodes.set('closing-preview',preview);nodes.set('closing-fields',fieldset);
 const document={getElementById:id=>nodes.get(id),createElement:()=>{const buttons=new Map();const node={setAttribute(){},remove(){nodes.delete(node.id);},querySelector:s=>{if(!buttons.has(s))buttons.set(s,{disabled:false,focus(){}});return buttons.get(s);},querySelectorAll:()=>[...buttons.values()]};return node;}};
 let html='',key='store-a',fail=false,resolveRead=null;
 const result={revision:0,source:{source_hash:'a'.repeat(64),sales_cents:10000,cost_cents:6000,delivered_count:1,undated_count:0,missing_cost_count:0,estimated_count:0},closing:null};
 const ctx={window:{DOCE_MODE:'admin',adminApi:{key:()=>key,name:()=>key,request:async(route,method='GET',body)=>{calls.push({route,method,body});if(method==='PUT'&&fail)throw Error('offline');if(resolveRead)return new Promise(r=>{resolveRead.resolve=r;});return result;}}},document,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},showModal:s=>{html=s;},esc:s=>String(s),money:n=>'R$ '+n.toFixed(2),notify(){},showConfirm(){},FormData:class{constructor(f){this.f=f;}get(k){return this.f.elements[k]?.value??null;}has(k){return this.f.elements[k]?.checked===true;}},Date,Number,JSON};
 vm.createContext(ctx);vm.runInContext(source,ctx);Object.assign(ctx,ctx.window);
 const input=()=>{for(const [i,k]of keys.entries())fields[k].value=String([100,60,10,3,5,2][i]);fields.confirmed.checked=true;};
 return {ctx,calls,storage,nodes,fields,form,status,preview,fieldset,input,get html(){return html;},setKey:k=>{key=k;},setFail:b=>{fail=b;},delayRead:()=>{resolveRead={};return resolveRead;}};
}
test('opening a month performs only GET and does not restore or send pending writes',async()=>{
 const s=setup();await s.ctx.window.openMonthClosing('2026-12');assert.equal(s.calls.length,1);assert.equal(s.calls[0].method,'GET');assert.match(s.html,/Fechamento do mês/);assert.match(s.html,/Informe 0/);
});
test('net requires every amount; zero is explicit and negative result remains visible',async()=>{
 const s=setup();await s.ctx.window.openMonthClosing('2026-12');s.input();s.ctx.window.previewMonthClosing();assert.match(s.preview.textContent,/R\$ 20.00/);s.fields.fixed_cents.value='';s.ctx.window.previewMonthClosing();assert.match(s.preview.textContent,/Preencha todos/);s.fields.fixed_cents.value='100';s.ctx.window.previewMonthClosing();assert.match(s.preview.textContent,/Prejuízo/);s.fields.fixed_cents.value='0';s.ctx.window.previewMonthClosing();assert.match(s.preview.textContent,/Lucro/);
});
test('saving requires confirmation and cancel returns to the same form without a write',async()=>{
 const s=setup();await s.ctx.window.openMonthClosing('2026-12');s.input();s.ctx.window.saveMonthClosing({preventDefault(){},target:s.form});assert.equal(s.calls.length,1);assert.equal(s.fieldset.disabled,true);s.nodes.get('closing-approval').querySelector('[data-closing-cancel]').onclick();assert.equal(s.fieldset.disabled,false);assert.equal(s.calls.length,1);
});
test('failed write is saved by store and month and recovered only by user action',async()=>{
 const s=setup();await s.ctx.window.openMonthClosing('2026-12');s.input();s.setFail(true);s.ctx.window.saveMonthClosing({preventDefault(){},target:s.form});await s.nodes.get('closing-approval').querySelector('[data-closing-confirm]').onclick();assert.equal(s.calls.filter(c=>c.method==='PUT').length,1);assert.equal(s.storage.size,1);assert.match(s.status.textContent,/guardados neste aparelho/);assert.equal(s.fields.fixed_cents.value,'10');
 s.fields.fixed_cents.value='';await s.ctx.window.openMonthClosing('2026-12');assert.equal(s.fields.fixed_cents.value,'');assert.match(s.html,/Recuperar valores/);assert.equal(s.calls.filter(c=>c.method==='PUT').length,1);s.ctx.window.recoverMonthClosing();assert.equal(s.fields.fixed_cents.value,'10.00');assert.equal(s.fields.confirmed.checked,false);
 s.setKey('store-b');await s.ctx.window.openMonthClosing('2026-12');assert.doesNotMatch(s.html,/Recuperar valores/);
});
test('responses and confirmation from a different shop cannot update the active screen or write',async()=>{
 const s=setup(),pending=s.delayRead(),load=s.ctx.window.openMonthClosing('2026-12');s.setKey('store-b');pending.resolve({});await load;assert.doesNotMatch(s.html,/Custo dos produtos/);
 const a=setup();await a.ctx.window.openMonthClosing('2026-12');a.input();a.ctx.window.saveMonthClosing({preventDefault(){},target:a.form});a.setKey('store-b');await a.nodes.get('closing-approval').querySelector('[data-closing-confirm]').onclick();assert.equal(a.calls.length,1);
});
