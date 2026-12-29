const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),C=require('../notification-core.js');
function loadHarness(){const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8'),start=source.indexOf('async function load('),end=source.indexOf('// On the web',start),alerts=[];const context={loadUsage:async()=>{},C,dialog:null,native:false,push:null,osToken:'',save(){},paintBadge(){},alert:(ctx,n)=>alerts.push(n.id)};vm.runInNewContext(source.slice(start,end)+';this.load=load;',context);return {...context,alerts};}
const response=items=>({items,unread:items.filter(n=>!n.read).length,preferences:{categories:{},sound:true,push:false},shop:{name:'Teste'},push_configured:false,more:false});

test('sair remove só as prévias locais daquele acesso e preserva rascunhos e outra loja',()=>{
 const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8'),a={api:'https://a.test',id:'loja-a'},b={api:'https://a.test',id:'loja-b'},key=C.key(a,'admin');
 const ctx={store:a,role:'admin',items:[{id:1}],unread:1},other={store:b,role:'admin',items:[{id:2}],unread:1},contexts=new Map([[key,ctx],[C.key(b,'admin'),other]]);
 const saved=new Map([['doce-notices-v1:'+key,'private-preview'],['doce-notice-admin-stores',JSON.stringify([a,b])],['doce-admin-draft-v2:'+key,'preservar']]);
 const context={C,contexts,current:ctx,urgent:new Map(),localStorage:{getItem:k=>saved.get(k)||null,removeItem:k=>saved.delete(k),setItem:(k,v)=>saved.set(k,v)},paintBadge(){},dialog:null};
 vm.runInNewContext(source.slice(source.indexOf(' function disconnect('),source.indexOf(' function connect('))+';this.disconnect=disconnect;',context);
 context.disconnect(a,'admin');assert.equal(contexts.has(key),false);assert.equal(other.items.length,1);assert.equal(saved.has('doce-notices-v1:'+key),false);assert.equal(saved.get('doce-admin-draft-v2:'+key),'preservar');assert.equal(JSON.parse(saved.get('doce-notice-admin-stores')).length,1);assert.equal(ctx.readVersion,1);
});

function centerHarness(){
 class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.textContent='';this.attributes={};this.className='';}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(k,v){this.attributes[k]=v;}
 }
 const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8'),content=new Element('div'),badge=new Element('span'),bell=new Element('button'),requests=[],navigation=[];
 bell.querySelector=()=>badge;
 const a={store:{id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',api:'https://a.exemplo',name:'Loja A'},role:'customer',identity:'cliente-a',unread:200,preferences:{categories:{},sound:true},items:Array.from({length:12},(_,id)=>({id:id+1,title:'Aviso '+id,body:'Informação completa '.repeat(35),created_at:new Date(2026,9,id+1).toISOString(),read:false,target:{screen:'orders',order_id:'pedido-'+id}})),request:async(...args)=>{requests.push(args);},navigate:async target=>navigation.push(target)};
 const b={...a,store:{...a.store,id:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',api:'https://b.exemplo',name:'Loja B'},identity:'cliente-b',unread:17,items:[{id:31,title:'Outra loja',body:'Outro aviso',created_at:'2026-10-13T00:00:00Z',read:false,target:{screen:'quotes',quote_id:'quote-b'}}]};
 const contexts=new Map([[C.key(a.store,a.role),a],[C.key(b.store,b.role),b]]),dialog={open:true,showModal(){this.open=true;},close(){this.open=false;}};
 const context={openCenter(){},trackUsage(){},C,contexts,content,dialog,current:a,filter:'all',messageView:'unread',historyPage:0,load:async()=>{},selectedNotice:null,preferencesVisible:false,errorMessage:'',document:{createElement:tag=>new Element(tag),baseURI:'https://app.exemplo/index.html'},location:{href:'https://app.exemplo/index.html'},preferenceOpen:new Set(),native:false,window:{},draftRows:()=>[],save(){},mount(){},iconButton:bell,Date,console};
 vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf(' function totalUnread('),source.indexOf(' function mount(')),context);
 vm.runInContext(source.slice(source.indexOf(' function el('),source.indexOf(' let unlocked=')),context);
 const all=(node=content)=>[node,...node.children.flatMap(n=>all(n))];
 return {context,a,b,content,badge,requests,navigation,all};
}

test('central mostra cinco prévias e contador total, preservando avisos antigos',()=>{
 const h=centerHarness();h.context.render();h.context.paintBadge();const preview=h.all().filter(n=>n.className.startsWith('notice-preview')&&n.tagName==='button');assert.equal(preview.length,5);assert.equal(h.badge.textContent,'200');assert.equal(h.a.items.length,12);assert.equal(h.b.items.length,1);assert.equal(h.requests.length,0);
 assert.ok(h.all().some(n=>n.textContent==='200 não lidas neste estabelecimento · até 5 não lidas mais recentes'));assert.ok(!h.all().some(n=>n.className==='notice-preferences'));
});

test('tocar prévia abre detalhe completo e lê somente esse aviso; Ver navega depois',async()=>{
 const h=centerHarness(),n=h.context.rows().find(n=>n.ctx===h.a);await h.context.showNotice(n);assert.equal(h.a.unread,199);assert.equal(h.navigation.length,0);assert.equal(h.context.location.href,'https://app.exemplo/index.html');assert.equal(h.requests.length,1);
 assert.ok(h.all().some(e=>e.className==='notice-full-body'&&e.textContent===n.body));assert.ok(h.all().some(e=>e.tagName==='button'&&e.textContent==='Ver'));
 await h.context.openNotice(h.context.selectedEntry());assert.equal(h.navigation.length,1);assert.equal(h.navigation[0].order_id,n.target.order_id);assert.equal(h.requests.length,1);
});

test('aviso sem ação não oferece Ver e não inventa um destino',async()=>{
 const h=centerHarness(),n={...h.context.rows()[0],target:{}};n.ctx.items.find(x=>x.id===n.id).target={};await h.context.showNotice(n);assert.ok(!h.all().some(e=>e.tagName==='button'&&e.textContent==='Ver'));await h.context.openNotice(n);assert.equal(h.navigation.length,0);assert.equal(h.context.location.href,'https://app.exemplo/index.html');
});

test('outra loja não aparece e detalhe antigo não pode ler nem navegar',async()=>{const h=centerHarness();assert.ok(h.context.rows().every(n=>n.ctx===h.a));const n={...h.b.items[0],ctx:h.b};await assert.rejects(h.context.showNotice(n),/estabelecimento/);await assert.rejects(h.context.openNotice(n),/estabelecimento/);assert.equal(h.requests.length,0);assert.equal(h.navigation.length,0);assert.equal(h.b.unread,17);});

test('troca de identidade fecha detalhe antigo sem exibir dados do perfil anterior',async()=>{
 const h=centerHarness(),n=h.context.rows().find(n=>n.ctx===h.a);await h.context.showNotice(n);h.a.identity='novo-cliente';h.a.items=[];h.context.render();assert.equal(h.context.selectedNotice,null);assert.ok(!h.all().some(e=>e.className==='notice-full-body'));
});
test('primeiro histórico é silencioso mas primeiro evento após caixa vazia toca',async()=>{const h=loadHarness(),ctx={items:[],latest:0,loaded:false,request:async()=>response([])};await h.load(ctx);assert.deepEqual(h.alerts,[]);ctx.request=async()=>response([{id:10,read:false}]);await h.load(ctx);assert.deepEqual(h.alerts,[10]);await h.load(ctx);assert.deepEqual(h.alerts,[10]);});
test('restauração inicial não toca eventos históricos e falha não apaga a caixa',async()=>{const h=loadHarness(),ctx={items:[],latest:0,loaded:false,request:async()=>response([{id:3,read:false}])};await h.load(ctx);assert.deepEqual(h.alerts,[]);ctx.request=async()=>{throw Error('Offline')};await h.load(ctx);assert.equal(ctx.items[0].id,3);assert.equal(ctx.error,'Offline');assert.equal(ctx.loading,false);});
test('paginar avisos antigos não gera novo som nem reduz o cursor',async()=>{const h=loadHarness(),ctx={items:[{id:20,read:false}],latest:20,loaded:true,request:async()=>response([{id:7,read:false}])};await h.load(ctx,10);assert.deepEqual(h.alerts,[]);assert.equal(ctx.latest,20);assert.equal(ctx.items.length,2);});
test('trocar a identidade autorizada não mistura histórico nem cursores antigos',async()=>{const h=loadHarness(),ctx={identity:'old-person',items:[{id:100,read:false}],latest:100,loaded:true,registered:'old-token',request:async()=>({...response([{id:8,read:false}]),identity:'new-person'})};await h.load(ctx);assert.equal(ctx.items.length,1);assert.equal(ctx.items[0].id,8);assert.equal(ctx.latest,8);assert.equal(ctx.registered,'');assert.deepEqual(h.alerts,[]);});
test('abrir aviso já lido não decrementa novamente o contador nem faz nova gravação',async()=>{const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8'),start=source.indexOf('async function readOne('),end=source.indexOf('async function readAll(',start);let calls=0;const context={save(){},paintBadge(){},render(){}};vm.runInNewContext(source.slice(start,end)+';this.readOne=readOne;',context);const row={id:1,read:false},ctx={items:[row],unread:3,request:async()=>{calls++}},n={...row,ctx};await context.readOne(n);await context.readOne(n);assert.equal(ctx.unread,2);assert.equal(calls,1);});
test('toques simultâneos no mesmo aviso compartilham a gravação de leitura',async()=>{const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8'),start=source.indexOf('async function readOne('),end=source.indexOf('async function readAll(',start);let calls=0,finish;const context={save(){},paintBadge(){},render(){}};vm.runInNewContext(source.slice(start,end)+';this.readOne=readOne;',context);const row={id:2,read:false},ctx={items:[row],unread:4,request:()=>{calls++;return new Promise(r=>finish=r);}},n={...row,ctx};const a=context.readOne(n),b=context.readOne({...row,ctx});finish();await Promise.all([a,b]);assert.equal(ctx.unread,3);assert.equal(calls,1);});
test('rascunho agenda apenas um lembrete local e envio cancela sem chamar API',()=>{const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8'),start=source.indexOf('const draftKey='),end=source.indexOf('function markDraft(',start),store={api:'https://servidor.exemplo',id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'},values=new Map(),scheduled=[],cancelled=[];const ctx={store,role:'admin',preferences:{desktop:true,sound:true,categories:{drafts:true}}},context={C,contexts:new Map([[C.key(store,'admin'),ctx]]),localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)},local:{schedule:async value=>scheduled.push(value),cancel:async value=>cancelled.push(value)},paintBadge(){},Date};vm.runInNewContext(source.slice(start,end)+';this.draft=draft;this.draftRows=draftRows;',context);context.draft(store,true);context.draft(store,true);assert.equal(scheduled.length,1);assert.equal(context.draftRows().length,0);const key=[...values.keys()][0],value=JSON.parse(values.get(key));value.since=Date.now()-301000;values.set(key,JSON.stringify(value));assert.equal(context.draftRows().length,1);context.draft(store,false);assert.equal(values.size,0);assert.equal(cancelled.length,1);assert.equal(context.draftRows().length,0);});


test('falha de leitura preserva contador e detalhe completo sem navegar',async()=>{
 const h=centerHarness(),n=h.context.rows().find(n=>n.ctx===h.a);h.a.request=async()=>{throw Error('Offline')};await h.context.showNotice(n);assert.equal(h.a.unread,200);assert.equal(h.navigation.length,0);assert.ok(h.all().some(e=>e.className==='notice-full-body'&&e.textContent===n.body));assert.ok(h.context.errorMessage.includes('Offline'));
});
test('pedido, orçamento e agendamento novo são alerta de venda; sistema fica separado',()=>{
 assert.equal(C.lane('admin',{category:'orders',title:'Novo pedido'}),'order');assert.equal(C.lane('admin',{category:'on_way',title:'Cliente a caminho'}),'order');
 assert.equal(C.lane('admin',{category:'quotes',title:'Novo orçamento'}),'quote');assert.equal(C.lane('admin',{category:'salon',title:'Novo agendamento'}),'booking');
 for(const n of [{category:'inventory',title:'Ingrediente precisa de reposição'},{category:'orders',title:'Resumo da semana'},{category:'salon',title:'Atendimento concluído'},{category:'offers',title:'Campanha'},{local:true,category:'drafts',title:'Alterações não enviadas'}])assert.equal(C.lane('admin',n),'system',n.title);
 assert.equal(C.lane('customer',{category:'orders',title:'Pedido recebido'}),'system','cliente não recebe alerta de venda');
});
test('central do lojista filtra vendas e sistema e marca o tipo de cada aviso',()=>{
 const h=centerHarness();for(const c of [h.a,h.b])c.role='admin';h.context.contexts.clear();for(const c of [h.a,h.b])h.context.contexts.set(C.key(c.store,c.role),c);
 h.a.items=[{id:1,category:'orders',title:'Novo pedido',body:'R$ 12,00',created_at:'2026-11-08T10:00:00Z',read:false,target:{screen:'orders'}},{id:2,category:'inventory',title:'Ingrediente precisa de reposição',body:'Leite',created_at:'2026-11-08T09:00:00Z',read:false,target:{screen:'pantry'}}];h.b.items=[{id:3,category:'salon',title:'Novo agendamento',body:'Corte',created_at:'2026-11-08T08:00:00Z',read:false,target:{screen:'salon'}}];
 h.context.filter='sales';assert.equal(h.context.rows().map(n=>n.id).join(),'1');h.context.filter='system';assert.equal(h.context.rows().map(n=>n.id).join(),'2');
 h.context.filter='all';h.context.render();const chips=h.all().filter(n=>n.className.startsWith('notice-kind')).map(n=>n.textContent);assert.deepEqual(chips.map(x=>x.split(' ').slice(1).join(' ')),['Pedido','Estoque']);
 assert.ok(h.all().some(n=>n.tagName==='option'&&n.textContent==='Vendas, orçamentos e agenda'));
});

test('sino repõe prévia ao ler e histórico distingue lidas sem marcar outras',async()=>{
 const h=centerHarness();h.context.render();const first=h.context.rows()[0];await h.context.showNotice(first);h.context.selectedNotice=null;h.context.render();
 const previews=h.all().filter(n=>n.className.startsWith('notice-preview')&&n.tagName==='button');assert.equal(previews.length,5);assert.ok(!previews.some(n=>n.children.some(x=>x.textContent===first.title)));
 h.context.messageView='history';h.context.render();assert.equal(h.all().filter(n=>n.className.startsWith('notice-preview')&&n.tagName==='button').length,12);assert.ok(h.all().some(n=>n.className==='notice-read-state'&&n.textContent==='Lida'));assert.equal(h.requests.length,1);
});

test('histórico limita página a vinte sem apagar mensagens e próxima mantém estado',()=>{
 const h=centerHarness();h.b.items=[];h.a.items=Array.from({length:45},(_,id)=>({id:id+1,title:'Mensagem '+id,body:'Conteúdo',created_at:new Date(2026,0,id+1).toISOString(),read:id%2===0,target:{}}));h.context.messageView='history';h.context.render();
 const count=()=>h.all().filter(n=>n.className.startsWith('notice-preview')&&n.tagName==='button').length;
 assert.equal(count(),20);h.context.historyPage=1;h.context.render();assert.equal(count(),20);h.context.historyPage=2;h.context.render();assert.equal(count(),5);assert.equal(h.a.items.length,45);assert.equal(h.requests.length,0);
});

test('contador zerado pelo servidor remove prévias antigas do cache',async()=>{
 const h=loadHarness(),ctx={identity:'same',items:[{id:1,read:false}],latest:100,loaded:true,request:async()=>({...response([{id:100,read:true}]),identity:'same',unread_items:[]})};
 await h.load(ctx);assert.equal(ctx.unread,0);assert.equal(C.previews(ctx.items).length,0);assert.equal(ctx.previewItems.length,0);
});

test('sino usa as cinco não lidas autoritativas e não os itens antigos do histórico',async()=>{
 const h=centerHarness();h.a.previewItems=[];h.b.previewItems=[];h.context.render();assert.equal(h.all().filter(n=>n.tagName==='button'&&n.className.startsWith('notice-preview')).length,0);assert.equal(h.a.items.length,12);
});

test('restaurar alerta antigo é silencioso mesmo com som desbloqueado',()=>{
 const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8');let sound=0;
 const ctx={C,urgent:new Map(),Date,chime(){sound++;},paintUrgent(){},flashTitle(){},paintBadge(){},repeat(){},REPEAT_FOR:60000};
 vm.runInNewContext(source.slice(source.indexOf(' function saleAlert('),source.indexOf(' function dismissUrgent('))+';this.saleAlert=saleAlert;',ctx);
 const owner={role:'admin',store:{id:'test-shop',api:'https://test.example'},preferences:{sound:true}};
 ctx.current=owner;ctx.saleAlert(owner,{id:1},'order',false);assert.equal(sound,0);ctx.saleAlert(owner,{id:2},'order',true);assert.equal(sound,1);
});

test('consulta iniciada antes de uma leitura não ressuscita a prévia lida',async()=>{
 const h=loadHarness();let answer;const ctx={items:[{id:1,read:false}],latest:1,loaded:true,readVersion:0,request:()=>new Promise(resolve=>answer=resolve)};
 const pending=h.load(ctx);ctx.items[0].read=true;ctx.unread=0;ctx.readVersion++;
 answer({...response([{id:1,read:false}]),unread_items:[{id:1,read:false}]});await pending;
 assert.equal(ctx.unread,0);assert.equal(ctx.items[0].read,true);assert.equal(ctx.loading,false);
});
test('leitura em conjunto exige confirmação, preserva novas mensagens e não altera outra loja',async()=>{
 const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8'),a=source.indexOf(' async function readAll('),b=source.indexOf(' async function openNotice(',a);let confirmed=true,fail=false;const calls=[];
 const ctx={identity:'one',items:[{id:1,read:false},{id:8,read:false}],previewItems:[{id:8}],unread:3},other={items:[{id:2,read:false}],unread:1};
 ctx.request=async(path,method,body)=>{calls.push({path,method,body});if(method==='POST'&&fail)throw Error('offline');return {identity:'one',items:[{id:5}],unread:2};};
 const h={window:{confirm:()=>confirmed},current:ctx,noticeIdentity:()=> 'Loja A · Lojista',draftRows:()=>[],save(){},paintBadge(){},render(){},load:async()=>{},Math};vm.runInNewContext(source.slice(a,b)+';this.readAll=readAll;',h);
 confirmed=false;assert.equal(await h.readAll(ctx),false);assert.equal(calls.filter(c=>c.method==='POST').length,0);assert.equal(ctx.items[0].read,false);
 confirmed=true;fail=true;await assert.rejects(h.readAll(ctx),/offline/);assert.equal(ctx.unread,3);assert.equal(ctx.items[0].read,false);
 fail=false;assert.equal(await h.readAll(ctx),true);assert.equal(ctx.items[0].read,true);assert.equal(ctx.items[1].read,false);assert.equal(ctx.unread,1);assert.equal(other.unread,1);assert.equal(other.items[0].read,false);assert.equal(calls.at(-1).body.through,5);
});

test('salão com 2 e doçaria com 24: contador e leitura ficam no estabelecimento aberto',async()=>{
 const h=centerHarness();h.a.role=h.b.role='admin';h.a.unread=24;h.b.unread=2;h.context.current=h.b;h.context.window.confirm=()=>true;
 h.b.request=async(path,method,body)=>{h.requests.push({shop:'salon',path,method,body});return {identity:h.b.identity,items:[h.b.items[0]],unread:2};};
 h.context.paintBadge();assert.equal(h.badge.textContent,'2');assert.ok(h.context.rows().every(n=>n.ctx===h.b));
 await h.context.readAll(h.b);assert.equal(h.badge.textContent,'0');assert.equal(h.a.unread,24);assert.ok(h.a.items.every(n=>!n.read));assert.equal(h.requests.filter(r=>r.method==='POST').length,1);
 await assert.rejects(h.context.readAll(h.a),/estabelecimento/);assert.equal(h.requests.filter(r=>r.method==='POST').length,1);
 h.context.current=h.a;h.context.paintBadge();assert.equal(h.badge.textContent,'24');assert.ok(h.context.rows().every(n=>n.ctx===h.a));
});
test('mesmo estabelecimento com outro papel não soma nem expõe os avisos',()=>{const h=centerHarness();h.b.store={...h.a.store};h.b.role='admin';h.context.paintBadge();assert.equal(h.badge.textContent,'200');assert.ok(h.context.rows().every(n=>n.ctx===h.a));h.context.current=h.b;h.context.paintBadge();assert.equal(h.badge.textContent,'17');assert.ok(h.context.rows().every(n=>n.ctx===h.b));});
test('sem estabelecimento aberto não resta contador ou histórico da loja anterior',()=>{const h=centerHarness();h.context.current=null;h.context.paintBadge();assert.equal(h.badge.textContent,'0');assert.equal(h.context.rows().length,0);assert.equal(h.a.items.length,12);assert.equal(h.b.items.length,1);});

test('consulta periódica acessa somente a loja e papel abertos',async()=>{const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8'),calls=[],a={},b={};const h={polling:false,current:a,document:{hidden:false},activeContexts:()=>[h.current],load:async ctx=>calls.push(ctx),checkDrafts(){},paintUrgent(){}};vm.runInNewContext(source.slice(source.indexOf(' async function poll('),source.indexOf(' function totalUnread('))+';this.poll=poll;',h);await h.poll();assert.deepEqual(calls,[a]);h.current=b;await h.poll();assert.deepEqual(calls,[a,b]);h.current=null;await h.poll();assert.equal(calls.length,2);});
test('trocar de estabelecimento durante a consulta bloqueia leitura em conjunto',async()=>{const source=fs.readFileSync(require.resolve('../notifications.js'),'utf8');let reply,writes=0;const ctx={identity:'a',request:async(path,method)=>{if(method==='POST'){writes++;return;}return new Promise(resolve=>reply=resolve)}},h={current:ctx};vm.runInNewContext(source.slice(source.indexOf(' async function readAll('),source.indexOf(' async function openNotice('))+';this.readAll=readAll;',h);const pending=h.readAll(ctx);h.current={identity:'b'};reply({identity:'a',items:[{id:1}],unread:1});await assert.rejects(pending,/estabelecimento aberto mudou/);assert.equal(writes,0);});
