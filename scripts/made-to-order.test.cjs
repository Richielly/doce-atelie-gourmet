const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const P=require('../pantry-costs.js'),U=require('../promotions-ui.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const fixture=()=>({products:[{id:1,name:'Brigadeiro',stock:4,cost:1}],pantry:[{id:1,name:'Leite',unit:'g',qty:4000,stockValue:40}],pantryLots:[],pantryMovements:[],production:[],
 recipes:[{id:1,product:1,yieldQty:20,ingredients:[{id:1,qty:400}]}]});

test('produção de encomenda fica fora do estoque de venda; só a sobra da receita entra',()=>{
 const db=fixture(),record=P.produceForOrder(db,'pedido-1',db.recipes[0],2,30);
 assert.equal(record.units,40);assert.equal(record.reservedUnits,30);assert.equal(record.orderId,'pedido-1');
 assert.equal(db.products[0].stock,4+10,'só as 10 de sobra vão à venda');
 assert.equal(P.orderProduced(db,'pedido-1',1),30);
 assert.equal(P.orderProduced(db,'outro-pedido',1),0);
 assert.equal(db.pantry[0].qty,3200,'os ingredientes das duas receitas foram consumidos');
});

test('produção exata para a encomenda não altera o estoque de venda',()=>{
 const db=fixture();P.produceForOrder(db,'pedido-1',db.recipes[0],1,20);
 assert.equal(db.products[0].stock,4);
 assert.throws(()=>P.produceForOrder(db,'pedido-1',db.recipes[0],1,0),/não precisa/);
 assert.throws(()=>P.produceForOrder(db,'',db.recipes[0],1,5),/não precisa/);
});

test('encomenda cancelada: a produção separada só vai à venda por decisão do lojista, uma vez',()=>{
 const db=fixture();P.produceForOrder(db,'pedido-1',db.recipes[0],1,20);
 assert.equal(P.releaseOrderProduction(db,'pedido-1'),20);
 assert.equal(db.products[0].stock,24);assert.equal(P.orderProduced(db,'pedido-1',1),0);
 assert.throws(()=>P.releaseOrderProduction(db,'pedido-1'),/Não há produção/);
 assert.equal(db.products[0].stock,24);
});

test('preço promocional: porcentagem sobre o original ou valor direto, sempre menor que o atual',()=>{
 assert.equal(U.parseCents('12,50'),1250);assert.equal(U.parseCents('R$ 8'),800);assert.equal(U.parseCents('7.9'),790);
 assert.equal(U.parseCents('abc'),null);assert.equal(U.parseCents(''),null);assert.equal(U.parseCents('1,234'),null);
 assert.equal(U.percentOff(300,10),270);assert.equal(U.percentOff(8550,10),7695);assert.equal(U.percentOff(999,15),849);
 const item={id:'a',price_cents:650};
 assert.equal(U.promoCents({discount_mode:'percent',discount_percent:10},'products',item),585);
 assert.equal(U.promoCents({discount_mode:'fixed',prices:{products:{a:500}}},'products',item),500);
 assert.equal(U.promoCents({discount_mode:'fixed',prices:{products:{a:650}}},'products',item),null);
 assert.equal(U.promoCents({discount_mode:'none'},'products',item),null);
 const at=Date.parse('2026-11-15T12:00:00'),data={products:[{id:'a',name:'Brigadeiro',price_cents:650}],services:[]};
 const form={name:'Black Friday',product_ids:['a'],service_ids:[],start_now:true,starts_local:'',ends_local:'2026-11-20T23:59',discount_mode:'fixed',prices:{products:{},services:{}}};
 assert.match(U.problem(form,at,data),/preço promocional de Brigadeiro/);
 assert.match(U.problem({...form,prices:{products:{a:700},services:{}}},at,data),/menor que o preço atual/);
 assert.equal(U.problem({...form,prices:{products:{a:499},services:{}}},at,data),'');
 assert.match(U.problem({...form,discount_mode:'percent',discount_percent:null},at,data),/porcentagem/);
 const sent=U.payload({...form,id:'12345678',label:'x',frame:'neon',color:'#111111',effect:'static',prices:{products:{a:499,outro:100},services:{}}});
 assert.deepEqual(sent.prices,{products:{a:499},services:{}});assert.equal(sent.discount_mode,'fixed');
 assert.deepEqual(U.payload({...form,id:'12345678',label:'x',discount_mode:'percent',discount_percent:15}).prices,{});
});

test('telas: pedido, encomenda e orçamento têm cor e etiqueta próprias; usar estoque pede confirmação',()=>{
 const index=read('index.html'),admin=read('admin-runtime.js'),customer=read('customer-runtime.js'),pantry=read('pantry-ui.js');
 for(const kind of ['kind-order','kind-preorder','kind-quote'])assert.match(index,new RegExp('\\.'+kind+'\\{--kind:#'));
 assert.match(admin,/kind-preorder':'kind-order'/);assert.match(admin,/kind-card kind-quote/);
 assert.match(customer,/kind-preorder':'kind-order'/);assert.match(customer,/kind-card kind-quote/);
 // Stock leaves for a made-to-order order only through the confirmed operation.
 const take=admin.slice(admin.indexOf('window.takeOrderStock'),admin.indexOf('const labels='));
 assert.match(take,/sendOperation\(\{kind:'order_stock'/);
 assert.match(admin,/items\.filter\(i=>!i\.made_to_order\)/,'encomenda não entra na demanda sobre o estoque de venda');
 assert.match(pantry,/P\.produceForOrder\(db,orderId,r,batches,need\)/);
 assert.match(index,/function priceHtml\(p\)/);assert.match(read('salon-ui.js'),/original_price_cents/);
});
