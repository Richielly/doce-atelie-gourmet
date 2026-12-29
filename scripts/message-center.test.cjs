const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),C=require('../notification-core.js');
class E{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.value='';this.textContent='';this.open=false;this.handlers={};const classes=new Set();this.classList={add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,v)=>v?classes.add(x):classes.delete(x)};}
 append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}setAttribute(k,v){this.attributes[k]=v;}addEventListener(k,f){this.handlers[k]=f;}showModal(){this.open=true;}close(){this.open=false;this.handlers.close?.();}focus(){}reset(){}get all(){return this.children.flatMap(n=>[n,...n.all]);}get elements(){return Object.fromEntries(this.all.filter(n=>n.name).map(n=>[n.name,n]));}get options(){return this.children;}querySelectorAll(s){return this.all.filter(n=>s==='[data-tab]'&&n.dataset.tab);}
}
function setup({readFail=false}={}){
 const document={head:new E('head'),body:new E('body'),activeElement:new E('button'),createElement:tag=>new E(tag)},requests=[],reads=[],opens=[],bulk=[],otherRequests=[];
 const ctx={store:{id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',api:'https://test.example',name:'Loja A'},identity:'identity-a',role:'admin',items:[],unread:2};
 const rows=[1,2].map(id=>({id,read:false,category:'orders',kind:'order',title:'Evento '+id,body:'Corpo '+id,created_at:'2026-12-05T12:00:00Z',target:{screen:'orders',order_id:'order-a'}}));
 ctx.request=async url=>{requests.push(url);return {identity:ctx.identity,items:url.includes('thread=')?rows.slice().reverse():[{...rows[1],thread:'order:order-a',event_count:2,unread_count:2,action_required:true}],more:false,cursor:0};};
 const window={};vm.runInNewContext(fs.readFileSync(require.resolve('../message-center.js'),'utf8'),{window,document,URLSearchParams,Date,Map,Promise});
 const other={...ctx,store:{...ctx.store,id:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',name:'Outra loja'},request:async(...args)=>{otherRequests.push(args);return {items:[]}}};let active=ctx;const bridge={contexts:()=>[ctx,other],active:()=>active,core:C,drafts:()=>[],refresh:async()=>{},settings(){},readAll:async ctx=>{bulk.push(ctx);return true;},read:async n=>{reads.push(n.id);if(readFail)throw Error('offline');n.read=true;},action:async n=>opens.push(n.id)};
 window.BeelieveMessages.open(bridge);
 const all=()=>[document.body,...document.body.all],find=(cls)=>all().find(n=>n.className?.split(' ').includes(cls));
 return {window,ctx,requests,reads,opens,bulk,otherRequests,other,setActive:value=>active=value,all,find};
}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
test('abrir central consulta GET; selecionar assunto lê somente a atualização escolhida',async()=>{
 const h=setup();await flush();assert.equal(h.reads.length,0);assert.ok(h.requests[0].includes('state=action'));assert.ok(h.find('mc-row'));
 await h.find('mc-row').onclick();await flush();assert.deepEqual(h.reads,[2]);assert.equal(h.opens.length,0);assert.equal(h.ctx.items.filter(x=>!x.read).length,1);
 assert.ok(h.all().some(n=>n.textContent==='Ação pendente · consultar situação atual'));
 const event=h.all().find(n=>n.className==='mc-event'&&n.children.some(x=>x.textContent==='Evento 1'));await event.onclick();assert.deepEqual(h.reads,[2,1]);assert.equal(h.opens.length,0);
 const open=h.all().find(n=>n.textContent==='Abrir pedido');await open.onclick();assert.deepEqual(h.opens,[1]);
});
test('falha ao gravar leitura mantém mensagem não lida e nunca reenvia ao consultar',async()=>{
 const h=setup({readFail:true});await flush();await h.find('mc-row').onclick();await flush();assert.deepEqual(h.reads,[2]);assert.ok(h.all().some(n=>n.textContent.includes('Leitura não registrada')));assert.equal(h.opens.length,0);
 const tab=h.all().find(n=>n.dataset.tab==='all');await tab.onclick();await flush();assert.deepEqual(h.reads,[2]);assert.ok(h.requests.at(-1).includes('state=all'));
});
test('trocar a identidade autorizada invalida a mensagem antes de abrir seu destino',async()=>{
 const h=setup();await flush();await h.find('mc-row').onclick();await flush();const open=h.all().find(n=>n.textContent==='Abrir pedido');h.ctx.identity='identity-b';await open.onclick();assert.equal(h.opens.length,0);
});

test('atualizar consulta a operação novamente e fecha o detalhe anterior',async()=>{
 const h=setup();await flush();await h.find('mc-row').onclick();await flush();assert.ok(h.all().some(n=>n.textContent==='Abrir pedido'));
 const refresh=h.all().find(n=>n.textContent==='↻ Atualizar');await refresh.onclick();await flush();assert.ok(!h.all().some(n=>n.textContent==='Abrir pedido'));assert.equal(h.reads.length,1);
});

test('marcar todas usa apenas o acesso selecionado e só após ação humana',async()=>{const h=setup();await flush();assert.equal(h.bulk.length,0);await h.all().find(n=>n.textContent==='Marcar todas como lidas').onclick();await flush();assert.deepEqual(h.bulk,[h.ctx]);assert.equal(h.reads.length,0);assert.equal(h.opens.length,0);});

test('central não consulta, lista ou oferece seleção de outro estabelecimento salvo',async()=>{const h=setup();await flush();assert.equal(h.otherRequests.length,0);assert.ok(!h.all().some(n=>n.textContent.includes('Outra loja')));await h.all().find(n=>n.textContent==='↻ Atualizar').onclick();await flush();assert.equal(h.otherRequests.length,0);});
test('mudança do estabelecimento invalida detalhe e impede sua ação antiga',async()=>{const h=setup();await flush();await h.find('mc-row').onclick();await flush();const open=h.all().find(n=>n.textContent==='Abrir pedido');h.setActive(h.other);await open.onclick();assert.equal(h.opens.length,0);});
