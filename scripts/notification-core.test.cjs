const {test}=require('node:test'),assert=require('node:assert/strict'),N=require('../notification-core.js');
const a={api:'https://servidor.exemplo',id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'},b={...a,id:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'};
test('agenda abre o ambiente do salão com loja, papel e atendimento preservados',()=>{for(const role of ['admin','professional','customer']){const url=new URL(N.route(a,role,{screen:'salon',appointment_id:'atendimento-123'},'https://app.exemplo/panel/index.html'));assert.equal(url.pathname,'/panel/salon.html');assert.equal(url.searchParams.get('role'),role);assert.equal(url.searchParams.get(role==='customer'?'loja':'shop'),a.id);assert.equal(url.searchParams.get('notification_item'),'atendimento-123');assert.equal(url.searchParams.has('admin'),false);}});
test('acesso profissional e cliente não compartilham cache de avisos',()=>{assert.notEqual(N.key(a,'professional'),N.key(a,'customer'));assert.notEqual(N.key(a,'professional'),N.key(a,'admin'));assert.notEqual(N.key(a,'professional'),N.key(b,'professional'));});
test('identidade de notificações separa loja, servidor e papel',()=>{assert.notEqual(N.key(a,'admin'),N.key(a,'customer'));assert.notEqual(N.key(a,'customer'),N.key(b,'customer'));assert.notEqual(N.key(a,'customer'),N.key({...a,api:'https://outro.exemplo'},'customer'));});
test('toque do cliente preserva loja e abre somente página permitida',()=>{const url=new URL(N.route(a,'customer',{screen:'orders',order_id:'order-123'},'https://app.exemplo/panel/index.html'));assert.equal(url.searchParams.get('loja'),a.id);assert.equal(url.searchParams.get('api'),a.api);assert.equal(url.searchParams.get('notification_page'),'orders');assert.equal(url.searchParams.get('notification_item'),'order-123');assert.equal(url.searchParams.has('admin'),false);assert.equal(new URL(N.route(a,'customer',{screen:'pantry'},url.href)).searchParams.get('notification_page'),'orders');});
test('toque administrativo não troca identidade de cliente nem aceita URL arbitrária',()=>{const url=new URL(N.route(b,'admin',{screen:'quotes'},'https://app.exemplo/index.html'));assert.equal(url.searchParams.get('shop'),b.id);assert.equal(url.searchParams.get('admin'),'1');assert.equal(url.searchParams.get('notification_page'),'booking');assert.equal(url.searchParams.has('loja'),false);assert.throws(()=>N.route({...a,api:'javascript:alert(1)'},'customer'));assert.throws(()=>N.route({...a,api:'https://usuario:senha@servidor.exemplo'},'customer'));assert.throws(()=>N.route(a,'master'));});
test('reconsulta não duplica eventos e aplica leitura mais recente',()=>{assert.deepEqual(N.merge([{id:1,read:false},{id:2,read:false}],[{id:2,read:true},{id:3,read:false}]),[{id:3,read:false},{id:2,read:true},{id:1,read:false}]);assert.equal(N.merge([],Array.from({length:400},(_,id)=>({id}))).length,400);});
test('ID Android é estável e mantém avisos de papéis e lojas separados',()=>{const x=N.nativeId(N.key(a,'admin')+':15');assert.equal(x,N.nativeId(N.key(a,'admin')+':15'));assert.notEqual(x,N.nativeId(N.key(a,'customer')+':15'));assert.ok(x>0&&x<2147483647);});

test('prévia mantém só cinco recentes sem apagar histórico ou alterar leitura',()=>{
 const rows=Array.from({length:12},(_,id)=>({id,created_at:new Date(2026,9,id+1).toISOString(),read:false}));const preview=N.previews(rows);assert.deepEqual(preview.map(n=>n.id),[11,10,9,8,7]);assert.equal(rows.length,12);assert.ok(rows.every(n=>!n.read));
});
test('Ver só existe para destinos conhecidos do papel autenticado',()=>{assert.equal(N.hasAction('customer',{}),false);assert.equal(N.hasAction('customer',{screen:'pantry'}),false);assert.equal(N.hasAction('admin',{screen:'pantry'}),true);assert.equal(N.hasAction('professional',{screen:'salon'}),true);assert.equal(N.hasAction('professional',{screen:'orders'}),false);});

test('prévia ignora lidas mais recentes e mantém cinco não lidas antigas',()=>{
 const items=Array.from({length:70},(_,id)=>({id,read:id>=10,created_at:new Date(2026,0,id+1).toISOString()}));assert.deepEqual(N.previews(items).map(n=>n.id),[9,8,7,6,5]);assert.equal(items.length,70);
});

test('encomenda usa tipo estruturado e faixa própria mesmo com título antigo',()=>{
 const n={category:'orders',title:'Novo pedido',target:{screen:'orders',kind:'preorder'}};
 assert.equal(N.appearance(n).kind,'preorder');assert.equal(N.lane('admin',n),'preorder');assert.equal(N.lanes.preorder.label,'Encomenda');
});
