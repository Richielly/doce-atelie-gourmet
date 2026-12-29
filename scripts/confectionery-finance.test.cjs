const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const panel=path.resolve(__dirname,'..'),F=require(path.join(panel,'confectionery-finance.js')),P=require(path.join(panel,'pantry-costs.js'));
test('margin is over selling price; markup is over cost, including negative and zero cases',()=>{
 const m=F.pricing(10,6);assert.equal(m.gross,4);assert.equal(m.margin,.4);assert.equal(m.markup,4/6);assert.equal(F.pricing(10,12).margin,-.2);assert.equal(F.pricing(10,0).known,false);assert.equal(F.pricing(10,0,{configured:true}).margin,1);assert.equal(F.pricing(10,0,{configured:true}).markup,null);assert.equal(F.pricing(0,1).margin,null);
});
test('contribution deducts all supplied variable expenses and target price meets the requested margin',()=>{
 const m=F.pricing(10,6,{configured:true,variableRate:.1,variableUnit:1});assert.equal(m.contribution,2);assert.equal(m.contributionMargin,.2);assert.equal(F.targetPrice(6,.2,.1,1),10);assert.equal(F.pricing(2,6,{configured:true,variableRate:.1,variableUnit:1}).contribution,-5.2);
 assert.equal(F.targetPrice(.015,.6,0,0,10000),.0375);assert.throws(()=>F.targetPrice(6,.6,.4),/100%/);assert.throws(()=>F.targetPrice(NaN,.3));assert.throws(()=>F.targetPrice(6,-.1));assert.throws(()=>F.targetPrice(6,.1,0,-1));
});
const row=(status,subtotal,cost,extra={})=>({status,subtotal,items:[{id:1,name:'Doce',qty:1,price:subtotal,cost,costRecorded:true}],...extra});
test('only completed revenue and its own historical costs enter delivered result',()=>{
 const d=F.summary([row('Entregue',10,12),row('Recebido',100,1),row('Cancelado',20,1)]);assert.equal(d.registered,110);assert.equal(d.revenue,10);assert.equal(d.result,-2);assert.equal(d.margin,-.2);assert.equal(d.openValue,100);assert.equal(d.ticket,10);assert.equal(d.cancelled.length,1);assert.equal(d.net,null);assert.equal(d.products[0].result,-2);
});
test('unknown cost blocks result; explicit free cost is different and incomplete sales never become zero cost',()=>{
 assert.equal(F.summary([row('Entregue',10,undefined)]).result,null);assert.equal(F.summary([row('Entregue',10,0)]).result,10);const unknown=row('Entregue',10,0);unknown.items[0].costRecorded=false;assert.equal(F.summary([unknown]).result,null);assert.equal(F.summary([row('Recebido',10,undefined)]).missingCost,0);assert.equal(F.summary([{status:'Entregue',subtotal:20,items:[]}]).result,null);
 assert.equal(F.known({cost:0}),false);assert.equal(F.known({cost:0,costConfigured:true}),true);assert.equal(F.known({cost:10,costConfigured:false}),false);
});
test('weighted margin is a ratio of totals, never an average of product percentages',()=>{
 const d=F.summary([row('Entregue',100,50),row('Entregue',10,9)]);assert.equal(d.result,51);assert.equal(d.margin,51/110);assert.notEqual(d.margin,(.5+.1)/2);
});
test('negotiated revenue and cents allocation reconcile exactly, without using current catalog prices',()=>{
 const order={status:'Entregue',subtotal:10.01,items:[{id:1,qty:1,price:5,cost:2,costRecorded:true},{id:2,qty:1,price:5,cost:3,costRecorded:true},{id:3,qty:1,price:5,cost:1,costRecorded:true}]};const d=F.summary([order]);assert.equal(d.result,4.01);assert.equal(Math.round(d.products.reduce((s,p)=>s+p.revenue,0)*100),1001);assert.equal(Math.round(d.products.reduce((s,p)=>s+p.result,0)*100),401);
});
test('splitting two cents over four products never assigns a negative sale to the last item',()=>{const d=F.summary([{status:'Entregue',subtotal:.02,items:[1,2,3,4].map(id=>({id,qty:1,price:1,cost:0,costRecorded:true}))}]);assert.ok(d.products.every(p=>p.revenue>=0));assert.equal(Math.round(d.products.reduce((s,p)=>s+p.revenue,0)*100),2);});
test('missing price weights or invalid amounts do not produce NaN or invented product results',()=>{const d=F.summary([{status:'Entregue',subtotal:10,items:[{id:1,qty:1,cost:2,costRecorded:true},{id:2,qty:1,price:3,cost:1,costRecorded:true}]}]);assert.ok(d.products.every(p=>p.result===null));assert.equal(F.summary([row('Entregue',null,2)]).result,null);});
test('new production cannot make an unknown old stock cost look complete; emptying the balance permits a clean new batch',()=>{
 const p={stock:5,cost:0,costConfigured:false};P.stockIn(p,5,10,true);assert.equal(p.inventoryCost,1);assert.equal(p.inventoryCostConfigured,false);p.stock=0;P.stockIn(p,5,10,true);assert.equal(p.inventoryCost,2);assert.equal(p.inventoryCostConfigured,true);
});
test('unknown ingredient costs remain unknown while zero-price purchases are explicit known data',()=>{
 const db={products:[{id:1,stock:0,cost:0}],pantry:[{id:1,unit:'g',qty:100,stockValue:0,lastUnitCost:0}],recipes:[{product:1,yieldQty:10,ingredients:[{id:1,qty:10}]}]};P.reconcile(db);assert.equal(db.products[0].costConfigured,false);const run=P.produce(db,db.recipes[0],1);assert.equal(run.costConfigured,false);assert.equal(db.products[0].inventoryCostConfigured,false);
 db.pantryMovements.push({id:1,kind:'Entrada',qty:100,total:0});P.reconcile(db);assert.equal(db.products[0].costConfigured,true);
});
test('manual preorder production has unknown cost, and releasing it never creates free stock',()=>{
 const db={products:[{id:1,stock:0,cost:2}],production:[]};P.markOrderProduced(db,'order',1,3);assert.equal(db.production[0].costConfigured,false);P.releaseOrderProduction(db,'order');assert.equal(db.products[0].inventoryCostConfigured,false);
});
function ui(){const context={window:{DOCE_MODE:'admin',BeelieveConfectioneryFinance:F},db:{products:[{id:1,name:'Doce',price:1.5,priceBasis:'cento',cost:1,costConfigured:true,stock:4}]},esc:String,displayPrice:()=> '150 / cento',money:String,showModal:html=>context.html=html,showConfirm:(...args)=>context.confirmation=args,save:()=>context.saved++,render(){},closeModal(){},notify:(...a)=>context.notice=a,saved:0,FormData:class{constructor(form){this.values=form.values;}get(k){return this.values[k];}}};vm.runInNewContext(fs.readFileSync(path.join(panel,'cost-review-ui.js'),'utf8'),context);return context;}
test('price simulation only changes price after confirmation, in the canonical unit basis',()=>{
 const h=ui();h.window.openCostReview(1);assert.match(h.html,/por unidade/);h.window.applyReviewedPrice({preventDefault(){},target:{dataset:{product:'1'},values:{unitCost:'1.2',variableRate:'0',variableUnit:'0',target:'60'}}});assert.equal(h.saved,0);h.confirmation[2]();assert.equal(h.saved,1);assert.equal(h.db.products[0].price,3);assert.equal(h.db.products[0].cost,1);
});
test('missing simulation inputs do not imply zero expenses or change prices',()=>{const h=ui();h.window.applyReviewedPrice({preventDefault(){},target:{dataset:{product:'1'},values:{unitCost:'1.2',target:'40'}}});assert.equal(h.saved,0);assert.match(h.notice[0],/Preencha/);assert.equal(h.db.products[0].price,1.5);});
test('stock revaluation is explicit and does not alter historical order snapshots',()=>{
 const h=ui(),historical={items:[{unit_cost:.6}]};h.db.orders=[historical];h.window.reviewInventoryCost({preventDefault(){},target:{values:{inventoryCost:'1.234567'}}},1);assert.equal(h.saved,0);h.confirmation[2]();assert.equal(h.db.products[0].inventoryCost,1.234567);assert.equal(h.db.products[0].inventoryCostConfigured,true);assert.equal(h.db.orders[0].items[0].unit_cost,.6);assert.equal(h.saved,1);
});
