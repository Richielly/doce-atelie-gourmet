const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const panel=path.resolve(__dirname,'..'),S=require(path.join(panel,'smart-planner.js'));
test('cento is a display basis: stored 1.50 means 150 per hundred and a 20% production margin',()=>{
 const p={id:1,name:'Brigadeiro',price:1.5,priceBasis:'cento',active:true};const rows=S.margins({products:[p],recipes:[{product:1,yieldQty:100}]},()=>120,.6);
 assert.equal(S.unitPrice(p),1.5);assert.ok(Math.abs(rows[0].margin-.2)<1e-9);assert.ok(rows[0].suggested<10,'suggested price must remain per unit');
});
test('applying a hundred-based suggested price does not multiply the stored unit price',()=>{
 const p={id:1,name:'Brigadeiro',price:1.5,priceBasis:'cento',active:true},db={products:[p],recipes:[{product:1,yieldQty:100}],settings:{},pantryLots:[],pantry:[],orders:[]};
 const context={window:{DOCE_MODE:'admin',adminPlanner(){}},adminPlanner:()=>'',db,recipeCost:()=>120,recipeNeeds:()=>[],esc:String,money:String,displayPrice:p=>p.price*100+' / cento',save(){},render(){},notify(){},confirm:()=>true,navigator:{}};vm.runInNewContext(fs.readFileSync(path.join(panel,'smart-planner.js'),'utf8'),context);
 const row=S.margins(db,()=>120,.6)[0];context.window.useSuggestedPrice(1,row.suggested);assert.ok(p.price<10,'stored price must be unit-based, not 390 per unit');
});
test('dashboard does not recognize open orders as delivered gross result or hide losses',()=>{
 const html=fs.readFileSync(path.join(panel,'index.html'),'utf8'),code=html.slice(html.indexOf('function dashboardDate('),html.indexOf('function priceBasis('));
 const created=new Date().toISOString(),db={orders:[{id:'done',created,subtotal:10,status:'Entregue',items:[{id:1,name:'Doce com prejuízo',qty:1,price:10,cost:12,costRecorded:true}]},{id:'open',created,subtotal:100,status:'Recebido',items:[{id:1,name:'Doce',qty:1,price:100,cost:1,costRecorded:true}]}],products:[],pantry:[],pantryLots:[],pantryMovements:[],loyaltyVouchers:[]};
 const output=vm.runInNewContext(code+';adminDashboard()',{db,window:{ElumeCharts:require(path.join(panel,'elume-charts.js')),BeelieveConfectioneryFinance:require(path.join(panel,'confectionery-finance.js'))},dashboardPeriod:'all',dashboardView:'products',esc:String,money:n=>'R$ '+n.toFixed(2),daysUntil:()=>100});
 assert.match(output,/Resultado bruto das entregas/);assert.match(output,/R\$ -2\.00/);assert.doesNotMatch(output,/R\$ 97\.00/);assert.match(output,/Para ver o lucro líquido do mês.*Fechar mês e ver lucro/i);
});
