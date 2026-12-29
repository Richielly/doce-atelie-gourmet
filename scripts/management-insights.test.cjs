const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../management-insights.js');
const now=Date.parse('2026-12-15T15:00:00-03:00');
const order=(id,date,subtotal=100,extra={})=>({id,created:date,status:'Entregue',subtotal,items:[{qty:2,cost:10,costRecorded:true}],...extra});
test('comparison uses equal calendar periods in the shop timezone and includes today',()=>{
 const m=M.confectionery({now,days:7,orders:[order('a','2026-12-09T03:00:00Z'),order('b','2026-12-15T15:00:00Z'),order('c','2026-12-09T02:59:59Z',50),order('d','2026-12-01T15:00:00Z',999)]});
 assert.equal(m.current.count,2);assert.equal(m.current.revenue,200);assert.equal(m.previous.revenue,50);assert.equal(M.comparison(200,50),300);assert.equal(M.comparison(10,0),null);
});
test('cancelled orders do not inflate sales, missing costs stay unavailable and zero cost is valid',()=>{
 let m=M.confectionery({now,orders:[order('a','2026-12-15',100,{status:'Cancelado'}),order('b','2026-12-15',20,{items:[{qty:1,cost:0,costRecorded:true}]})]});assert.equal(m.current.revenue,20);assert.equal(m.current.gross,20);
 m=M.confectionery({now,orders:[order('a','2026-12-15',100,{items:[{qty:1,cost:0,costRecorded:false}]})]});assert.equal(m.current.gross,null);assert.equal(m.current.missing,1);
});
test('attention ignores inactive stock, empty lots and fulfilled orders, and orders urgent work first',()=>{
 const m=M.confectionery({now,orders:[order('a','2026-12-15',100,{status:'Em preparo',scheduledDate:'2026-12-14'}),order('b','2026-12-15',100,{scheduledDate:'2026-12-14'})],products:[{stock:0,active:false},{stock:2,active:true}],lots:[{qty:2,expiry:'2026-12-14'},{qty:0,expiry:'2026-12-01'}],quotes:[{status:'Solicitado'},{status:'Aguardando cliente'}]});
 assert.equal(m.tasks[0].count,1);assert.equal(m.tasks[0].severity,'urgent');assert.equal(m.tasks[1].count,1);assert.equal(m.tasks.find(t=>t.target==='stock').count,1);assert.equal(m.tasks.find(t=>t.target==='booking').count,1);
});
test('all-history and invalid dates are explicit, without invented previous-period figures',()=>{
 const m=M.confectionery({now,days:'all',orders:[order('id','invalid')]});assert.equal(m.undated,1);assert.equal(m.previous,null);assert.match(M.confectioneryView(m),/Escolha 7, 30 ou 90 dias/);assert.match(M.confectioneryView(m),/sem data válida/);
});
test('salon averages use only stored own share and exclude unconfigured rules',()=>{
 const m=M.salon({now,role:'professional',management:{unconfigured_count:1,records:[{own_amount_cents:4000,price_cents:99999,salon_cents:99999},{own_amount_cents:0},{own_amount_cents:null}]},items:[{start:'2026-12-15T10:00:00-03:00',status:'confirmed'},{start:'2026-12-15T09:00:00-03:00',status:'cancelled'}]});
 assert.equal(m.average,20);assert.equal(m.known,2);assert.equal(m.missing,1);assert.equal(m.todayCount,1);assert.doesNotMatch(M.salonView(m,'professional'),/99999|faturamento/);
});
test('salon priority distinguishes recovery from a late start without sending a proposal',()=>{
 const m=M.salon({now,items:[{status:'confirmed',needs_reassignment:true,start:'2026-12-15T10:00:00-03:00'}]});assert.equal(m.tasks.length,1);assert.match(m.tasks[0].label,/remanejamento/);assert.match(M.salonView(m,'professional'),/data-action="page"/);
});
test('CSV neutralizes formulas, quotes fields and preserves numeric negative amounts',()=>{
 const csv=M.csv([[' =HYPERLINK("x")','+cmd','@sum','-cmd',-12,'a;b\nc']]);assert.ok(csv.startsWith('\ufeff'));assert.match(csv,/' =HYPERLINK\(""x""\)/);assert.match(csv,/'\+cmd/);assert.match(csv,/"-12"/);assert.match(csv,/"a;b\nc"/);
});
test('professional export contains only own share, never colleague names or other shares',()=>{
 const csv=M.salonReport({period_days:30,records:[{date:'2026-12-15',service:'Unhas',professional:'Colega secreto',own_amount_cents:3000,price_cents:999999,salon_cents:777777,configured:true}]},{shop:'Salão',role:'professional'});
 assert.match(csv,/Meu repasse/);assert.doesNotMatch(csv,/Colega secreto|999999|777777/);assert.match(csv,/"30"/);
});
test('sales export omits customer details, discloses draft and does not fabricate missing costs',()=>{
 const m=M.confectionery({now,orders:[order('id','2026-12-15',100,{customer:'PRIVATE',phone:'SECRET',items:[{qty:1,costRecorded:false}]})]});const csv=M.confectioneryReport(m,{shop:'Loja',dirty:true});assert.doesNotMatch(csv,/PRIVATE|SECRET/);assert.match(csv,/Sem custo histórico/);assert.match(csv,/Configuração local pendente";"Sim/);
});
test('rendering escapes user-provided text in managerial labels and CSV metadata',()=>{
 const m=M.confectionery({now});m.tasks=[{label:'<script>alert(1)</script>',count:1,target:'stock',severity:'attention'}];assert.doesNotMatch(M.confectioneryView(m),/<script>/);assert.match(M.confectioneryView(m),/&lt;script&gt;/);
});
test('invalid calendar dates do not become an expired lot on a different date',()=>{assert.equal(M.day('2026-02-30'),null);assert.equal(M.day('not-a-date'),null);assert.equal(M.day('2026-12-15T01:00:00Z'),'2026-12-14');assert.match(M.csv([[12.35]]),/"12,35"/);});
function salonActions({role='professional',fail=false,allowed=true}={}){
 const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync(require.resolve('../salon-ui.js'),'utf8'),calls=[];
 const context={role,management:{period_days:30,records:[]},managementDays:30,managementRequest:0,managementLoading:false,page:'dashboard',store:{name:'My salon'},window:{ElumePlan:{included:()=>allowed},BeelieveManagement:{salonReport:(data,scope)=>{calls.push({exportScope:scope});return 'csv';},download:()=>calls.push({download:true})}},salon:()=>'/professional/shops/current/salon',today:()=>'',render(){},raw:async(path,method)=>{calls.push({path,method});if(fail)throw Error('offline');return {period_days:7,records:[]};}};
 context.ElumePlan=context.window.ElumePlan;
 vm.runInNewContext('this.run=async function(action,id){'+source.slice(source.indexOf("  if(action==='management-csv')"),source.indexOf("  if(action==='agenda-shift')"))+'}',context);return {context,calls};
}
test('salon period control uses only GET and updates the report to the selected server period',async()=>{const h=salonActions();await h.context.run('management-period','7');assert.equal(h.context.managementDays,7);assert.equal(h.context.management.period_days,7);assert.equal(h.context.managementLoading,false);assert.equal(h.calls[0].path,'/professional/shops/current/salon/dashboard?days=7');assert.equal(h.calls[0].method,undefined);});
test('failed period read retains existing report and restores the selected period',async()=>{const h=salonActions({fail:true});await assert.rejects(h.context.run('management-period','7'),/offline/);assert.equal(h.context.managementDays,30);assert.equal(h.context.management.period_days,30);assert.equal(h.context.managementLoading,false);});
test('customer and owner without the management feature cannot trigger report export or period reads',async()=>{for(const config of [{role:'customer'},{role:'admin',allowed:false}]){const h=salonActions(config);await h.context.run('management-csv');await h.context.run('management-period','7');assert.equal(h.calls.length,0);}});
test('professional export uses authenticated professional scope and blocks while changing periods',async()=>{const h=salonActions();await h.context.run('management-csv');assert.equal(h.calls[0].exportScope.role,'professional');assert.equal(h.calls[1].download,true);h.context.managementLoading=true;await h.context.run('management-csv');assert.equal(h.calls.length,2);});
test('empty and owner states distinguish zero, absent costs and unconfigured settlement',()=>{
 assert.match(M.salonView(M.salon(),'admin'),/Sem base/);assert.equal(M.confectionery().current.count,0);
 const csv=M.salonReport({period_days:7,records:[{date:'2026-12-15',service:'Corte',professional:'Minha equipe',own_amount_cents:0,configured:true},{own_amount_cents:null}]},{shop:'Loja',role:'admin'});
 assert.match(csv,/Minha equipe/);assert.match(csv,/Parcela do salão/);assert.match(csv,/Sem regra/);
 const m=M.confectionery({now,orders:[order('a','2026-12-15',20,{items:[]}),order('b','2026-12-15',10,{status:'Cancelado'})]});assert.match(M.confectioneryReport(m),/Não calculado/);
});
test('download creates a local CSV and revokes its temporary URL without any network operation',()=>{
 const prior={document:global.document,setTimeout:global.setTimeout,create:URL.createObjectURL,revoke:URL.revokeObjectURL},events=[];
 try{global.document={createElement:()=>({click(){events.push('click');},remove(){events.push('remove');}}),body:{append(a){assert.equal(a.download,'report.csv');}}};global.setTimeout=fn=>fn();URL.createObjectURL=blob=>{assert.equal(blob.type,'text/csv;charset=utf-8');return 'blob:local';};URL.revokeObjectURL=url=>events.push(url);M.download('a;b','report.csv');assert.deepEqual(events,['click','remove','blob:local']);}
 finally{global.document=prior.document;global.setTimeout=prior.setTimeout;URL.createObjectURL=prior.create;URL.revokeObjectURL=prior.revoke;}
});

test('Android export uses the native document picker, preserving the exact scoped report',async()=>{
 const prior=global.Capacitor,calls=[];
 try{global.Capacitor={isNativePlatform:()=>true,Plugins:{BeelieveReports:{save:async report=>{calls.push(report);return {saved:true};}}}};const result=await M.download('only-own-share','report.csv');assert.equal(result.saved,true);assert.deepEqual(calls,[{content:'only-own-share',filename:'report.csv'}]);}
 finally{global.Capacitor=prior;}
});
test('Android without the report plugin gives an update instruction instead of a silent blob download',()=>{
 const prior=global.Capacitor;try{global.Capacitor={isNativePlatform:()=>true,Plugins:{}};assert.throws(()=>M.download('x','report.csv'),/Atualize o aplicativo/);}finally{global.Capacitor=prior;}
});

test('painel separa o dia da loja do período, preserva a fila e prioriza o que começou',()=>{
 const visit=(id,status,start)=>({id,status,start,customer_id:id,professional_id:'p',professional:'Ana'});
 const items=[visit('a','confirmed','2026-12-16T02:30:00Z'),visit('b','arrived','2026-12-15T18:00:00Z'),visit('c','in_service','2026-12-15T19:00:00Z'),visit('d','completed','2026-12-15T15:00:00Z'),visit('e','cancelled','2026-12-15T16:00:00Z'),visit('f','no_show','2026-12-15T17:00:00Z'),visit('g','confirmed','2026-12-16T04:00:00Z')];
 const snapshot=JSON.stringify(items);
 const m=M.workday({items,now:Date.parse('2026-12-15T19:30:00Z')});
 assert.deepEqual(m.queue.map(v=>v.id),['c','b','a']);
 assert.equal(m.next.id,'g');assert.equal(m.done,1);assert.equal(m.remaining,3);assert.equal(m.missed,1);
 assert.equal(m.scheduled,5);assert.equal(m.byStaff.length,0);
 const team=M.workday({items,role:'admin',now:Date.parse('2026-12-15T19:30:00Z')});
 assert.equal(team.byStaff[0].left,3);assert.equal(team.byStaff[0].done,1);assert.deepEqual(team.returns,[]);
 assert.equal(snapshot,JSON.stringify(items));
});
test('retornos ignoram horários futuros e propostas já vinculadas, sem inferir pelo nome',()=>{
 const row=(id,customer_id,status='completed')=>({id,customer_id,professional_id:'p',status,start:'2026-12-'+id+'T12:00:00Z',customer_name:'Mesmo nome'});
 const items=[row(10,'a'),row(11,'a'),row(12,'b'),row(13,'c'),row(14,'d'),row(16,'d','confirmed')];
 const offers=[{source_id:12,kind:'return',status:'pending',expires:'2026-12-16T12:00:00Z'},{source_id:13,kind:'return',status:'accepted'}];
 const m=M.workday({items,offers,now:Date.parse('2026-12-15T12:00:00Z')});
 assert.deepEqual(m.returns.map(v=>v.id),[11]);assert.equal(m.open.length,1);
 assert.equal(M.workday().scheduled,0);
});

test('produção prioriza prazos de todos os períodos sem contar entregas ou cancelamentos',()=>{
 const orders=['2025-04-08','2026-12-15','2026-12-16',null,'2026-12-15','2026-12-15'].map((scheduledDate,i)=>
  order(String(i),'2025-04-01',1,{scheduledDate,status:i===4?'Entregue':i===5?'Cancelado':'Em produção'}));
 const result=M.confectionery({orders,now,days:7});
 assert.deepEqual(result.workload,{due:1,overdue:1,upcoming:1,unscheduled:1});
 assert.equal(result.current.count,0);
 assert.match(M.confectioneryView(result),/Gerenciar pedidos/);
});
